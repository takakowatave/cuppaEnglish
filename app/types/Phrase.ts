export type PhraseSense = {
  sense_id: string
  meaning_ja: string | null
  meaning_en: string | null
  explanation_ja: string | null
  explanation_en: string | null
  example_en: string | null
  example_ja: string | null
  // 和訳の中で光らせる部分（表現に対応する日本語）。前から順に探す。無ければアプリ側の推定で光らせる
  example_ja_highlight?: string[] | null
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
  // 解説強化用 (phrase_cards に列追加後に入る。未追加・未入力なら undefined / null)
  us_example_en?: string | null
  us_example_ja?: string | null
  us_note_ja?: string | null
  scene_ja?: string | null
  era?: PhraseEra | null
  mode?: PhraseMode | null
  formality?: number | null
  // シーン別デッキのタグ (lib/scenes.ts のスラッグ)。未分類なら null
  scenes?: string[] | null
  // どのデッキの表現か (lib/collections.ts)。同梱データの古い書き出しには無いので、無ければ british 扱い
  deck?: CollectionKey | null
}

export type CollectionKey = 'british' | 'office'

export type PhraseEra = 'new' | 'standard' | 'dated' | 'old_fashioned'
export type PhraseMode = 'spoken' | 'written' | 'both'
