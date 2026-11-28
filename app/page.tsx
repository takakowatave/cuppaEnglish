'use client'

// ホーム = RootLink のデッキ画面 (DeckClient) の骨格。
// 進捗ドーナツ + 出題範囲 + クイズ設定 + 開始ボタン + 表現一覧。
// RootLink との違い: ログイン・課金・章ロックなし。正誤は端末に保存 (lib/quizHistory)。

import { useCallback, useEffect, useMemo, useState } from 'react'
import CardShell from '@/components/CardShell'
import QuizProgressPanel from '@/components/QuizProgressPanel'
import type { QuizScope } from '@/components/QuizScopeSelector'
import QuizSession, { PhraseDetailModal, buildQuizCards, shuffleCards, type QuizCard } from '@/components/QuizSession'
import { usePhrases } from '@/lib/phrases'
import { displayPhrase } from '@/lib/phraseDisplay'
import { classifyForDonut, classifyQuizStatus } from '@/lib/quizScope'
import { loadQuizRows, saveQuizResult } from '@/lib/quizHistory'
import { QUIZ_SETTINGS_DEFAULTS, loadQuizSettings, saveQuizSettings, type QuizSettings } from '@/lib/quizSettings'
import type { QuizResultRow } from '@/lib/quizScope'

// 初期表示は30件 + 「もっと見る」(RootLink の一覧と同じ)
const PAGE_SIZE = 30

export default function HomePage() {
  const PHRASES = usePhrases()
  const [rows, setRows] = useState<QuizResultRow[]>([])
  const [settings, setSettings] = useState<QuizSettings>(QUIZ_SETTINGS_DEFAULTS)
  const [loaded, setLoaded] = useState(false)
  const [scope, setScope] = useState<QuizScope>('all')
  const [quizCards, setQuizCards] = useState<QuizCard[] | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)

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
  const donut = useMemo(() => classifyForDonut(status, wrongCount, keys), [status, wrongCount, keys])

  const scopeSource = useMemo(() => {
    const hard = PHRASES.filter((p) => (wrongCount.get(p.phrase) ?? 0) >= 2)
    const review = PHRASES.filter(
      (p) => status.get(p.phrase) === 'review' && (wrongCount.get(p.phrase) ?? 0) < 2,
    )
    const unseen = PHRASES.filter((p) => status.get(p.phrase) === 'unseen')
    return { all: PHRASES, unseen, review, hard, recent: PHRASES }
  }, [PHRASES, status, wrongCount])

  const source = scopeSource[scope]
  const questionCountMax = Math.max(5, Math.min(100, source.length))
  const questionCount = Math.min(settings.questionCount, questionCountMax)

  const updateSettings = (patch: Partial<QuizSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }))
    saveQuizSettings(patch)
  }

  const startQuiz = () => {
    if (source.length === 0) return
    const take = Math.min(questionCount, source.length)
    setQuizCards(buildQuizCards(shuffleCards(source)).slice(0, take))
  }

  const handleAnswer = (word: string, correct: boolean) => {
    // 画面上の集計は終了時にまとめて読み直す。ここでは端末に積むだけ。
    saveQuizResult(word, correct)
  }

  const quitQuiz = async () => {
    setQuizCards(null)
    await reload()
  }

  if (quizCards) {
    return (
      <QuizSession
        initialCards={quizCards}
        onQuit={quitQuiz}
        onAnswer={handleAnswer}
        initialMode={settings.defaultMode}
        autoPlayExampleAudio={settings.autoPlayAudio}
        autoPlayHeadwordAudio={settings.autoPlayHeadword}
      />
    )
  }

  return (
    <main className="min-h-screen pt-[env(safe-area-inset-top)]">
      <header className="mx-auto max-w-[600px] px-4 pt-4 pb-2">
        <h1 className="text-xl font-bold text-gray-950">Cuppa English</h1>
        <p className="text-sm text-muted">イギリス英語の会話表現 {PHRASES.length}表現</p>
      </header>

      <QuizProgressPanel
        compact
        mastered={donut.mastered}
        review={donut.review}
        hard={donut.hard}
        unseen={donut.unseen}
        scopeItems={[
          { key: 'all', count: scopeSource.all.length },
          { key: 'unseen', count: scopeSource.unseen.length },
          { key: 'review', count: scopeSource.review.length },
          { key: 'hard', count: scopeSource.hard.length },
        ]}
        selectedScope={scope}
        onScopeChange={setScope}
        buttonLabel="クイズをはじめる"
        buttonDisabled={!loaded || source.length === 0}
        onStart={startQuiz}
        settings={loaded ? {
          defaultMode: settings.defaultMode,
          onDefaultModeChange: (v) => updateSettings({ defaultMode: v }),
          questionCount,
          onQuestionCountChange: (v) => updateSettings({ questionCount: v }),
          questionCountMax,
          questionCountMin: 5,
          autoPlayAudio: settings.autoPlayAudio,
          onAutoPlayAudioChange: (v) => updateSettings({ autoPlayAudio: v }),
          autoPlayHeadword: settings.autoPlayHeadword,
          onAutoPlayHeadwordChange: (v) => updateSettings({ autoPlayHeadword: v }),
        } : undefined}
        afterSettings={
          <CardShell>
            <h2 className="px-1 pb-1 text-sm font-semibold text-gray-800">表現一覧</h2>
            <div className="flex flex-col">
              {PHRASES.slice(0, visible).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDetailId(p.id)}
                  className="flex items-center gap-3 py-2.5 border-b border-line last:border-0 text-left hover:bg-primary-subtle px-1 rounded"
                >
                  <span className="font-semibold text-gray-800 w-40 truncate">{displayPhrase(p.phrase)}</span>
                  <span className="text-gray-400 text-sm truncate flex-1">{p.meaning_ja}</span>
                  <span className="text-gray-300 text-base leading-none">›</span>
                </button>
              ))}
            </div>
            {visible < PHRASES.length && (
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="mt-2 w-full py-2 text-sm font-medium text-primary"
              >
                もっと見る
              </button>
            )}
          </CardShell>
        }
      />

      {detailId && <PhraseDetailModal phraseId={detailId} onBack={() => setDetailId(null)} />}
    </main>
  )
}
