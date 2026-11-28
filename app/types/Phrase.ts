export type PhraseSense = {
  sense_id: string
  meaning_ja: string | null
  meaning_en: string | null
  explanation_ja: string | null
  explanation_en: string | null
  example_en: string | null
  example_ja: string | null
}

// scripts/export-phrases.mjs が書き出す app/data/phrases.json の 1 件
export type Phrase = {
  id: string
  volume: number
  position: number
  phrase: string
  type: string | null
  register: string | null
  locale: string | null
  meaning_ja: string | null
  meaning_en: string | null
  explanation_ja: string | null
  explanation_en: string | null
  example_en: string | null
  example_ja: string | null
  senses: PhraseSense[] | null
  us_equivalent: string | null
  headword_audio: string | null
  example_audio: string | null
}
