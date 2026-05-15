import * as deepl from 'deepl-node'

// DeepL has separate source/target lang codes
// Source: no regional variant (e.g. 'EN', 'ES')
// Target: regional variant required for some (e.g. 'EN-US', 'PT-BR')
const SOURCE_LANG_MAP = {
  es: 'ES',
  en: 'EN',
  fr: 'FR',
  pt: 'PT',
  de: 'DE',
  it: 'IT',
  ja: 'JA',
  zh: 'ZH'
}

const TARGET_LANG_MAP = {
  es: 'ES',
  en: 'EN-US',
  fr: 'FR',
  pt: 'PT-BR',
  de: 'DE',
  it: 'IT',
  ja: 'JA',
  zh: 'ZH'
}

let _translator = null

function getTranslator() {
  if (!_translator) {
    _translator = new deepl.Translator(process.env.DEEPL_API_KEY)
  }
  return _translator
}

/**
 * Translates text from srcLang to tgtLang.
 * srcLang and tgtLang are app Language enum codes (es, en, fr, etc.)
 */
export async function translateText(text, srcLang, tgtLang) {
  const src = SOURCE_LANG_MAP[srcLang] ?? srcLang.toUpperCase()
  const tgt = TARGET_LANG_MAP[tgtLang] ?? tgtLang.toUpperCase()

  const result = await getTranslator().translateText(text, src, tgt)
  return result.text
}
