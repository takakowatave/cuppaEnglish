// アプリに入れるデッキ (RootLink の decks.slug)。上から順にホームに並ぶ。
// 表現はデッキに関係なくシーン (lib/scenes.ts) にも入る。進捗は表現ごとなので、どこで解いても共通。
// order: 「すべての表現」で並べるときのデッキ順 (Phrase.volume に入れる)

import type { CollectionKey, Phrase } from '@/types/Phrase'

export type Collection = {
  key: CollectionKey
  deckSlug: string
  label: string
  description: string
  icon: string
  order: number
}

export const COLLECTIONS: Collection[] = [
  {
    key: 'british',
    deckSlug: 'cuppa-british-english',
    label: 'イギリス英語の会話表現',
    description: 'イギリスならではの言い方',
    icon: '🇬🇧',
    order: 1,
  },
  {
    key: 'office',
    deckSlug: 'cuppa-office-english',
    label: '職場で使える英語表現',
    description: 'イギリスでもアメリカでも通じる',
    icon: '💼',
    order: 2,
  },
]

export function deckOf(p: Phrase): CollectionKey {
  return p.deck ?? 'british'
}

export function phrasesInCollection(phrases: Phrase[], key: CollectionKey): Phrase[] {
  return phrases.filter((p) => deckOf(p) === key)
}
