'use client'

// ホームの横長のデッキカード。「すべての表現」と、デッキ (lib/collections.ts) ごとの行に使う。
// 左に覚えた割合のドーナツ、中央にデッキ名と表現数、右に矢印。

import { HiChevronRight } from 'react-icons/hi'
import TriDonutChart from '@/components/TriDonutChart'

type Props = {
  title: string
  subtitle?: string
  icon?: string
  count: number
  mastered: number
  review: number
  hard: number
  unseen: number
  onClick: () => void
}

export default function DeckRowCard({ title, subtitle, icon, count, mastered, review, hard, unseen, onClick }: Props) {
  const pct = count === 0 ? 0 : Math.round((mastered / count) * 100)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={count === 0}
      className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] transition-colors hover:border-primary disabled:opacity-50"
    >
      <TriDonutChart mastered={mastered} review={review} hard={hard} unseen={unseen} size={44} showLegend={false} showCenter={false} />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-gray-900">
          {icon && <span className="mr-1">{icon}</span>}
          {title}
        </p>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        <p className="text-xs text-muted">{count}表現 ・ 覚えた {pct}%</p>
      </div>
      <HiChevronRight className="text-gray-300" size={22} />
    </button>
  )
}
