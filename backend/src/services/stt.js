import { createClient, LiveTranscriptionEvents } from '@deepgram/sdk'

// Deepgram language codes mapped from app Language enum codes
const LANG_MAP = {
  es: 'es',
  en: 'en-US',
  fr: 'fr',
  pt: 'pt-BR',
  de: 'de',
  it: 'it',
  ja: 'ja',
  zh: 'zh-CN'
}

/**
 * Creates a Deepgram streaming STT connection.
 *
 * Android sends: PCM 16-bit, 16kHz, mono, ~100ms chunks (3200 bytes each)
 *
 * Callbacks:
 *   onConnected()          - Deepgram connection is open, ready for audio
 *   onInterim(text)        - Partial transcription (update UI in real-time)
 *   onFinal(text)          - Complete utterance, ready to translate
 *   onError(err)           - Error object
 */
export function createDeepgramSTT(language, { onConnected, onInterim, onFinal, onError }) {
  const dgLang = LANG_MAP[language] ?? language

  const deepgram = createClient(process.env.DEEPGRAM_API_KEY)

  const connection = deepgram.listen.live({
    language: dgLang,
    model: 'nova-2',
    smart_format: true,
    encoding: 'linear16',
    sample_rate: 16000,
    channels: 1,
    interim_results: true,
    // Trigger speech_final after 300ms of silence within an utterance
    endpointing: 300,
    // Trigger UtteranceEnd after 1000ms of silence
    utterance_end_ms: 1000
  })

  // Buffer audio that arrives before Deepgram is ready
  let isReady = false
  const audioQueue = []

  // Accumulate finalized segments until speech_final
  let accumulatedText = ''

  connection.on(LiveTranscriptionEvents.Open, () => {
    isReady = true
    audioQueue.forEach(buf => connection.send(buf))
    audioQueue.length = 0
    onConnected?.()
  })

  connection.on(LiveTranscriptionEvents.Transcript, (data) => {
    const transcript = data.channel?.alternatives?.[0]?.transcript
    if (!transcript) return

    if (data.is_final) {
      accumulatedText = accumulatedText
        ? `${accumulatedText} ${transcript}`
        : transcript

      if (data.speech_final) {
        const utterance = accumulatedText.trim()
        accumulatedText = ''
        if (utterance) onFinal(utterance)
      } else {
        onInterim(accumulatedText)
      }
    } else {
      // Interim: show accumulated finalized text + current partial
      const preview = accumulatedText
        ? `${accumulatedText} ${transcript}`
        : transcript
      onInterim(preview)
    }
  })

  // Fallback: if UtteranceEnd fires and we have accumulated text not yet sent
  connection.on(LiveTranscriptionEvents.UtteranceEnd, () => {
    if (accumulatedText.trim()) {
      const utterance = accumulatedText.trim()
      accumulatedText = ''
      onFinal(utterance)
    }
  })

  connection.on(LiveTranscriptionEvents.Error, (err) => {
    onError(new Error(err?.description ?? 'Deepgram error'))
  })

  connection.on(LiveTranscriptionEvents.Close, () => {
    isReady = false
  })

  return {
    sendAudio(buffer) {
      if (isReady) {
        connection.send(buffer)
      } else {
        audioQueue.push(buffer)
      }
    },
    close() {
      try { connection.requestClose() } catch (_) {}
    }
  }
}
