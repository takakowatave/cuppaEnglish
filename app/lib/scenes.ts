// シーン別デッキの定義。表現は phrase_cards.scenes (text[]) に下のスラッグを持つ。
// 1 表現が複数シーンに入ってよい。進捗は表現ごとなので、どのシーンで解いても共通。
// image: public/scenes/<slug>.png を置いたら埋める。無い間はアイコンの仮表示。
// 一覧は暫定 (表現を増やしているスレッドとそろえて確定する)。

import type { Phrase } from '@/types/Phrase'

export type Scene = {
  slug: string
  label: string
  icon: string
  image?: string
}

export const SCENES: Scene[] = [
  { slug: 'greeting', label: 'あいさつ', icon: '👋' },
  { slug: 'friends', label: '友だちと', icon: '🧑‍🤝‍🧑' },
  { slug: 'praise', label: '褒める', icon: '👏' },
  { slug: 'feelings', label: '気持ちを伝える', icon: '💭' },
  { slug: 'argument', label: '喧嘩・文句', icon: '💢' },
  { slug: 'travel', label: '旅行', icon: '✈️' },
  { slug: 'food', label: '食事・パブ', icon: '🍺' },
  { slug: 'shopping', label: '買い物', icon: '🛍️' },
  { slug: 'work', label: '仕事', icon: '💼' },
  { slug: 'weather', label: '天気', icon: '☔' },
]

export function phrasesInScene(phrases: Phrase[], slug: string): Phrase[] {
  return phrases.filter((p) => p.scenes?.includes(slug))
}
