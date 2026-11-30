import type { DisplayLocale } from '@/types/DisplayLocale'

type LocalizedLabel = { en: string; ja: string }

export const TYPE_LABEL: Record<string, LocalizedLabel> = {
  idiom:             { en: 'Idiom',            ja: 'イディオム' },
  phrasal_verb:      { en: 'Phrasal verb',      ja: '句動詞' },
  fixed_expression:  { en: 'Fixed expression',  ja: '固定表現' },
  spoken_expression: { en: 'Spoken expression', ja: '会話表現' },
  collocation:       { en: 'Collocation',       ja: 'コロケーション' },
  pattern:           { en: 'Pattern',           ja: '構文パターン' },
  slang:             { en: 'Slang',             ja: 'スラング' },
  // イギリス特有の単語単体（blimey, bloke など）。phrase_cards の type='word'
  word:              { en: 'Word',              ja: '単語' },
}

export const REGISTER_LABEL: Record<string, LocalizedLabel> = {
  formal:   { en: 'Formal',   ja: 'フォーマル' },
  informal: { en: 'Informal', ja: 'カジュアル' },
  slang:    { en: 'Slang',    ja: 'スラング' },
  archaic:  { en: 'Archaic',  ja: '古語' },
  vulgar:   { en: 'Vulgar',   ja: '俗語' },
}

export const LOCALE_LABEL: Record<string, LocalizedLabel> = {
  'en-GB': { en: 'British English',  ja: 'イギリス英語' },
  'en-US': { en: 'American English', ja: 'アメリカ英語' },
}

export function pickLabel(map: Record<string, LocalizedLabel>, key: string | null | undefined, locale: DisplayLocale): string | null {
  if (!key) return null
  const entry = map[key]
  if (!entry) return key
  return locale === 'ja' ? entry.ja : entry.en
}

// Cuppa English: 新しさ・口語/文語・硬さのラベル (日本語のみ)
export const ERA_LABEL: Record<string, string> = {
  new: '新しい表現',
  standard: '定番',
  dated: 'やや古風',
  old_fashioned: '古風',
}

export const MODE_LABEL: Record<string, string> = {
  spoken: '口語',
  written: '文語',
  both: '口語・文語',
}

export const FORMALITY_LABEL: Record<number, string> = {
  1: 'とてもくだけた',
  2: 'くだけた',
  3: '普通',
  4: '硬め',
  5: 'とても硬い',
}
