import { TextToSpeechClient } from '@google-cloud/text-to-speech'

// Google TTS voice config per language
// Using Neural2 voices for natural, high-quality speech
const VOICE_MAP = {
  es: { languageCode: 'es-ES', name: 'es-ES-Neural2-A', ssmlGender: 'FEMALE' },
  en: { languageCode: 'en-US', name: 'en-US-Neural2-C', ssmlGender: 'FEMALE' },
  fr: { languageCode: 'fr-FR', name: 'fr-FR-Neural2-A', ssmlGender: 'FEMALE' },
  pt: { languageCode: 'pt-BR', name: 'pt-BR-Neural2-A', ssmlGender: 'FEMALE' },
  de: { languageCode: 'de-DE', name: 'de-DE-Neural2-A', ssmlGender: 'FEMALE' },
  it: { languageCode: 'it-IT', name: 'it-IT-Neural2-A', ssmlGender: 'FEMALE' },
  ja: { languageCode: 'ja-JP', name: 'ja-JP-Neural2-B', ssmlGender: 'FEMALE' },
  zh: { languageCode: 'cmn-CN', name: 'cmn-CN-Wavenet-A', ssmlGender: 'FEMALE' }
}

let _client = null

function getClient() {
  if (!_client) {
    // En produccion (Render): usar GOOGLE_CREDENTIALS_JSON con el contenido del JSON
    // En desarrollo: usar GOOGLE_APPLICATION_CREDENTIALS con la ruta al archivo
    const credsJson = process.env.GOOGLE_CREDENTIALS_JSON
    _client = credsJson
      ? new TextToSpeechClient({ credentials: JSON.parse(credsJson) })
      : new TextToSpeechClient()
  }
  return _client
}

/**
 * Synthesizes text to PCM audio matching Android AudioPlayer expectations:
 *   - LINEAR16 (PCM 16-bit signed)
 *   - 24000 Hz sample rate
 *   - Mono
 *
 * Returns a Buffer of raw PCM bytes (no WAV header).
 */
export async function synthesizeSpeech(text, language) {
  const voice = VOICE_MAP[language] ?? {
    languageCode: language,
    ssmlGender: 'NEUTRAL'
  }

  const [response] = await getClient().synthesizeSpeech({
    input: { text },
    voice,
    audioConfig: {
      audioEncoding: 'LINEAR16',
      sampleRateHertz: 24000
    }
  })

  return Buffer.from(response.audioContent)
}
