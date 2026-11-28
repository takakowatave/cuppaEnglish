'use client'

// ホーム = シーン別デッキの一覧。上に「すべての表現」、下にシーンのカードを並べる。
// カードを押すとそのシーンの表現だけでデッキ画面 (DeckView) を開く。
// 画面の切り替えは state で持つ (静的書き出し + Capacitor で URL に依存しないため)。
// 正誤・クイズ設定はここで読み、どのデッキでも共通に使う。

import { useCallback, useEffect, useMemo, useState } from 'react'
import { HiChevronRight } from 'react-icons/hi'
import DeckView from '@/components/DeckView'
import SceneCard from '@/components/SceneCard'
import TriDonutChart from '@/components/TriDonutChart'
import { usePhrases } from '@/lib/phrases'
import { classifyForDonut, classifyQuizStatus, type QuizResultRow } from '@/lib/quizScope'
import { loadQuizRows } from '@/lib/quizHistory'
import { QUIZ_SETTINGS_DEFAULTS, loadQuizSettings, type QuizSettings } from '@/lib/quizSettings'
import { SCENES, phrasesInScene } from '@/lib/scenes'
import type { Phrase } from '@/types/Phrase'

const ALL = '__all__'

export default function HomePage() {
  const PHRASES = usePhrases()
  const [rows, setRows] = useState<QuizResultRow[]>([])
  const [settings, setSettings] = useState<QuizSettings>(QUIZ_SETTINGS_DEFAULTS)
  const [loaded, setLoaded] = useState(false)
  const [openDeck, setOpenDeck] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([loadQuizRows(), loadQuizSettings()])
      setRows(r)
      setSettings(s)
    } catch {
      // 読めなくても初期状態で使える
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  // 正誤の集計キーは表現の文字列 (RootLink の quiz_results.word と同じ扱い)
  const keys = useMemo(() => PHRASES.map((p) => p.phrase), [PHRASES])
  const { status, wrongCount } = useMemo(() => classifyQuizStatus(rows, keys), [rows, keys])
  const donutOf = useCallback(
    (list: Phrase[]) => classifyForDonut(status, wrongCount, list.map((p) => p.phrase)),
    [status, wrongCount],
  )

  const decks = useMemo(
    () => SCENES.map((s) => ({ scene: s, phrases: phrasesInScene(PHRASES, s.slug) })),
    [PHRASES],
  )

  if (openDeck) {
    const deck = decks.find((d) => d.scene.slug === openDeck)
    const phrases = openDeck === ALL ? PHRASES : deck?.phrases ?? []
    const title = openDeck === ALL ? 'すべての表現' : deck?.scene.label ?? ''
    return (
      <DeckView
        key={openDeck}
        phrases={phrases}
        title={title}
        rows={rows}
        settings={settings}
        onSettingsChange={setSettings}
        loaded={loaded}
        onReload={reload}
        onBack={() => setOpenDeck(null)}
      />
    )
  }

  const all = donutOf(PHRASES)
  const allPct = PHRASES.length === 0 ? 0 : Math.round((all.mastered / PHRASES.length) * 100)

  return (
    <main className="min-h-screen pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-[600px] px-4 pt-4 pb-8">
        <header className="pb-3">
          <h1 className="text-xl font-bold text-gray-950">Cuppa English</h1>
          <p className="text-sm text-muted">イギリス英語の会話表現 {PHRASES.length}表現</p>
        </header>

        <button
          type="button"
          onClick={() => setOpenDeck(ALL)}
          className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] transition-colors hover:border-primary"
        >
          <TriDonutChart {...all} size={44} showLegend={false} showCenter={false} />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-900">すべての表現</p>
            <p className="text-xs text-muted">{PHRASES.length}表現 ・ 覚えた {allPct}%</p>
          </div>
          <HiChevronRight className="text-gray-300" size={22} />
        </button>

        <h2 className="pt-6 pb-2 text-sm font-semibold text-gray-800">シーンから選ぶ</h2>
        <div className="grid grid-cols-2 gap-3">
          {decks.map(({ scene, phrases }) => (
            <SceneCard
              key={scene.slug}
              label={scene.label}
              icon={scene.icon}
              image={scene.image}
              count={phrases.length}
              {...donutOf(phrases)}
              disabled={phrases.length === 0}
              onClick={() => setOpenDeck(scene.slug)}
            />
          ))}
        </div>
      </div>
    </main>
  )
}
