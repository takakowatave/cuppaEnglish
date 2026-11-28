'use client'

// ホームのシーン (デッキ) カード。上に表紙イラスト、下にシーン名・表現数・覚えた割合。
// 表紙イラストが未作成の間は、淡い地色にアイコンの仮表示。

import TriDonutChart from '@/components/TriDonutChart'

type Props = {
  label: string
  count: number
  icon: string
  image?: string
  mastered: number
  review: number
  hard: number
  unseen: number
  /** 表現がまだ無いシーン。押せない「準備中」表示 */
  disabled?: boolean
  onClick?: () => void
}

export default function SceneCard({ label, count, icon, image, mastered, review, hard, unseen, disabled = false, onClick }: Props) {
  const pct = count === 0 ? 0 : Math.round((mastered / count) * 100)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white text-left shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] transition-colors enabled:hover:border-primary disabled:opacity-60"
    >
      <div className="relative aspect-[4/3] w-full bg-primary-subtle">
        {image ? (
          // 静的書き出し (images.unoptimized) なので素の img で足りる
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-4xl" aria-hidden>{icon}</span>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-gray-900">{label}</p>
          <p className="text-xs text-muted">{disabled ? '準備中' : `${count}表現`}</p>
        </div>
        {!disabled && (
          <div className="flex shrink-0 items-center gap-1">
            <TriDonutChart mastered={mastered} review={review} hard={hard} unseen={unseen} size={28} showLegend={false} showCenter={false} />
            <span className="w-8 text-right text-xs font-semibold text-gray-600">{pct}%</span>
          </div>
        )}
      </div>
    </button>
  )
}
