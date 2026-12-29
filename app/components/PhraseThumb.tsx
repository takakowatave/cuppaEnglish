// 表現イラストの小さい角丸サムネ。一覧の行とクイズの答えで使う（詳細画面は PhraseDetail の大きい絵）。
// 絵のない表現では何も出さない。
import phraseImages from '@/data/phraseImages.json'

// { 表現id: 画像のkey }。使い回しの絵は同じ key を指す（scripts/sync-phrase-images.py が書く）
const IMAGE_KEY = phraseImages as Record<string, string>

export function phraseImageSrc(id: string): string | null {
  const key = IMAGE_KEY[id]
  return key ? `/phrases/${key}.jpg` : null
}

export default function PhraseThumb({ id, className = 'size-12' }: { id: string; className?: string }) {
  const src = phraseImageSrc(id)
  if (!src) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className={`${className} shrink-0 rounded-lg object-cover bg-surface`}
    />
  )
}
