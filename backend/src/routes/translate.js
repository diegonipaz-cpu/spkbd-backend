import { createDeepgramSTT } from '../services/stt.js'
import { translateText } from '../services/translator.js'
import { synthesizeSpeech } from '../services/tts.js'

// Size of each PCM chunk sent back to Android AudioTrack
const PCM_CHUNK_SIZE = 4096

/**
 * WebSocket route: /translate?src=es&tgt=en&session=UUID
 *
 * Android sends:  binary frames — raw PCM 16-bit 16kHz mono audio
 * Server sends:
 *   text frame  — { type: "transcription", text: "...", final: false }
 *   text frame  — { type: "transcription", text: "...", final: true }
 *   text frame  — { type: "translation",   text: "...", language: "en" }
 *   text frame  — { type: "error",         message: "..." }
 *   binary frame— PCM 16-bit 24kHz audio chunks (TTS output)
 */
export async function translateRoute(fastify) {
  fastify.get('/translate', { websocket: true }, (socket, request) => {
    const { src, tgt, session } = request.query

    if (!src || !tgt) {
      socket.send(JSON.stringify({ type: 'error', message: 'Missing src or tgt query params' }))
      socket.close(1008, 'Missing params')
      return
    }

    fastify.log.info({ session, src, tgt }, 'Translation session started')

    const stt = createDeepgramSTT(src, {
      onConnected() {
        socket.send(JSON.stringify({ type: 'connected' }))
      },

      onInterim(text) {
        if (isSocketOpen()) {
          socket.send(JSON.stringify({ type: 'transcription', text, final: false }))
        }
      },

      async onFinal(text) {
        if (!isSocketOpen()) return

        socket.send(JSON.stringify({ type: 'transcription', text, final: true }))

        try {
          const translatedText = await translateText(text, src, tgt)

          if (!isSocketOpen()) return
          socket.send(JSON.stringify({ type: 'translation', text: translatedText, language: tgt }))

          const audioPcm = await synthesizeSpeech(translatedText, tgt)

          if (!isSocketOpen()) return
          // Stream PCM in chunks so Android AudioTrack plays immediately
          for (let i = 0; i < audioPcm.length; i += PCM_CHUNK_SIZE) {
            socket.send(audioPcm.slice(i, i + PCM_CHUNK_SIZE))
          }
        } catch (err) {
          fastify.log.error({ err, session }, 'Pipeline error')
          if (isSocketOpen()) {
            socket.send(JSON.stringify({ type: 'error', message: err.message }))
          }
        }
      },

      onError(err) {
        fastify.log.error({ err, session }, 'STT error')
        if (isSocketOpen()) {
          socket.send(JSON.stringify({ type: 'error', message: err.message }))
        }
      }
    })

    socket.on('message', (data) => {
      if (Buffer.isBuffer(data)) {
        stt.sendAudio(data)
      }
    })

    socket.on('close', () => {
      fastify.log.info({ session }, 'Session closed')
      stt.close()
    })

    socket.on('error', (err) => {
      fastify.log.error({ err, session }, 'WebSocket error')
      stt.close()
    })

    function isSocketOpen() {
      return socket.readyState === socket.OPEN
    }
  })
}
