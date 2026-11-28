// シーン別デッキの定義。表現は phrase_cards.scenes (text[]) に下のスラッグを持つ。
// 1 表現が複数シーンに入ってよい。進捗は表現ごとなので、どのシーンで解いても共通。
// image: scripts/sync-scene-images.py で public/scenes/<slug>.jpg に取り込んだ分だけ付く。無い間はアイコンの仮表示。
// 一覧は暫定 (表現を増やしているスレッドとそろえて確定する)。

import sceneImages from '@/data/sceneImages.json'
import type { Phrase } from '@/types/Phrase'

export type Scene = {
  slug: string
  label: string
  icon: string
  image?: string
}

const SCENE_LIST: Omit<Scene, 'image'>[] = [
  { slug: 'greeting', label: 'あいさつ', icon: '👋' },
  { slug: 'friends', label: '友だちと', icon: '🧑‍🤝‍🧑' },
  { slug: 'praise', label: '褒める', icon: '👏' },
  { slug: 'feelings', label: '気持ちを伝える', icon: '💭' },
  { slug: 'argument', label: '喧嘩・文句', icon: '💢' },
  { slug: 'travel', label: '旅行', icon: '✈️' },
  { slug: 'food', label: '食事・パブ', icon: '🍺' },
  { slug: 'shopping', label: '買い物', icon: '🛍️' },
  { slug: 'work', label: '仕事', icon: '💼' },
  { slug: 'home', label: '家・家族', icon: '🏠' },
]

const withImage = new Set<string>(sceneImages as string[])
export const SCENES: Scene[] = SCENE_LIST.map((s) => (withImage.has(s.slug) ? { ...s, image: `/scenes/${s.slug}.jpg` } : s))

export function phrasesInScene(phrases: Phrase[], slug: string): Phrase[] {
  return phrases.filter((p) => p.scenes?.includes(slug))
}
