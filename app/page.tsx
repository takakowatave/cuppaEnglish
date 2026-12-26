'use client'

// ホーム = デッキの一覧。上に「すべての表現」とデッキ (イギリス英語・職場) の行、下にシーンのカードを並べる。
// カードを押すとそのシーンの表現だけでデッキ画面 (DeckView) を開く。
// 画面の切り替えは state で持つ (静的書き出し + Capacitor で URL に依存しないため)。
// 正誤・クイズ設定はここで読み、どのデッキでも共通に使う。

import { useCallback, useEffect, useMemo, useState } from 'react'
import DeckView from '@/components/DeckView'
import SceneCard from '@/components/SceneCard'
import DeckRowCard from '@/components/DeckRowCard'
import { COLLECTIONS, phrasesInCollection } from '@/lib/collections'
import { usePhrases } from '@/lib/phrases'
import { classifyForDonut, classifyQuizStatus, type QuizResultRow } from '@/lib/quizScope'
import { loadQuizRows } from '@/lib/quizHistory'
import { QUIZ_SETTINGS_DEFAULTS, loadQuizSettings, type QuizSettings } from '@/lib/quizSettings'
import { SCENES, phrasesInScene } from '@/lib/scenes'
import type { Phrase } from '@/types/Phrase'

const ALL = '__all__'

const PRIVACY_URL = 'https://www.rootlink.app/cuppa/app/privacy'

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

  const collections = useMemo(
    () => COLLECTIONS.map((c) => ({ collection: c, phrases: phrasesInCollection(PHRASES, c.key) })),
    [PHRASES],
  )

  if (openDeck) {
    const deck = decks.find((d) => d.scene.slug === openDeck)
    const col = collections.find((c) => `col:${c.collection.key}` === openDeck)
    const phrases = openDeck === ALL ? PHRASES : col ? col.phrases : deck?.phrases ?? []
    const title = openDeck === ALL ? 'すべての表現' : col ? col.collection.label : deck?.scene.label ?? ''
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

  return (
    <main className="min-h-screen pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-[600px] px-4 pt-4 pb-8">
        <header className="pb-3">
          <h1 className="text-xl font-bold text-gray-950">Cuppa English</h1>
          <p className="text-sm text-muted">イギリス英語と英米共通の会話表現 {PHRASES.length}表現</p>
        </header>

        <div className="space-y-2">
          <DeckRowCard title="すべての表現" count={PHRASES.length} {...donutOf(PHRASES)} onClick={() => setOpenDeck(ALL)} />
          {collections
            .filter(({ phrases }) => phrases.length > 0)
            .map(({ collection, phrases }) => (
              <DeckRowCard
                key={collection.key}
                title={collection.label}
                subtitle={collection.description}
                icon={collection.icon}
                count={phrases.length}
                {...donutOf(phrases)}
                onClick={() => setOpenDeck(`col:${collection.key}`)}
              />
            ))}
        </div>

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

        <footer className="pt-10 text-center">
          {/* Capacitor はアプリ外の URL を端末のブラウザで開く */}
          <a href={PRIVACY_URL} className="text-xs text-muted underline">
            プライバシーポリシー
          </a>
        </footer>
      </div>
    </main>
  )
}
