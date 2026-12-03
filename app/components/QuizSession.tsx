'use client'

// RootLink の QuizSession をフレーズ専用・オフライン用に移植したもの。
// 変更点: Supabase / Cloud Run 音声 / 語源表示 / 単語ページを外し、
// 同梱データ (app/data/phrases.json) と同梱 mp3 を使う。カードの見た目は RootLink と同じ。

import { useCallback, useEffect, useState } from 'react'
import { HiX } from 'react-icons/hi'
import { HiSpeakerWave } from 'react-icons/hi2'
import { MdArrowBackIosNew } from 'react-icons/md'
import Button from '@/components/Button'
import ModalShell from '@/components/ModalShell'
import PhraseDetail from '@/components/PhraseDetail'
import PhraseExplanation from '@/components/PhraseExplanation'
import { colors } from '@/lib/colors'
import { displayPhrase, splitByPhrase } from '@/lib/phraseDisplay'
import { splitJaHighlight } from '@/lib/jaHighlight'
import { useAudio } from '@/lib/useAudio'
import { getPhrase } from '@/lib/phrases'
import { readJson, writeJson } from '@/lib/storage'
import { useDisplayLocale } from '@/lib/useDisplayLocale'
import { messages } from '@/lib/i18n/messages'
import type { Phrase } from '@/types/Phrase'

const QUIZ_CARD_TUTORIAL_KEY = 'cuppa.quizCardTutorialSeen.v1'

// ─── Public types ────────────────────────────────────────────────────────────

export type QuizCard = {
  id: string
  word: string
  meaning: string
  meaningEn: string
  example?: string
  exampleJa?: string
  headwordAudio: string | null
  exampleAudio: string | null
}

export function buildQuizCards(phrases: Phrase[]): QuizCard[] {
  const cards: QuizCard[] = []
  for (const p of phrases) {
    const meaning = p.meaning_ja ?? p.meaning_en ?? ''
    if (!meaning) continue
    cards.push({
      id: p.id,
      word: p.phrase,
      meaning,
      meaningEn: p.meaning_en ?? '',
      example: p.example_en ?? undefined,
      exampleJa: p.example_ja ?? undefined,
      headwordAudio: p.headword_audio,
      exampleAudio: p.example_audio,
    })
  }
  return cards
}

// Fisher-Yates (RootLink の sort(random) は偏るので置き換え)
export function shuffleCards<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ─── Internal sub-components ──────────────────────────────────────────────────

type QuizMode = 'compose' | 'example' | 'word'

// 英作文モードの空欄。ヒント ON は頭文字だけ残す (might as well → m____ a_ w___)、
// OFF は 1 語 = ___ 。アポストロフィ・ハイフンは残す (don't → d__'_)。
export function blankPhrase(hit: string, hint: boolean): string {
  return hit
    .split(/\s+/)
    .filter(Boolean)
    .map(w => {
      if (!hint) return (w.match(/^[^A-Za-z0-9]*/)?.[0] ?? '') + '___'
      let first = true
      return w.replace(/[A-Za-z0-9]/g, c => {
        if (first) { first = false; return c }
        return '_'
      })
    })
    .join(' ')
}

const SPARKLE_COLORS = [colors.primary, colors.primaryMid, colors.primaryLight, '#FFD700', '#FF9F43', '#a29bfe', '#fd79a8']

function Sparkles({ show }: { show: boolean }) {
  if (!show) return null
  const items = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: 6 + Math.random() * 10,
    color: SPARKLE_COLORS[Math.floor(Math.random() * SPARKLE_COLORS.length)],
    delay: Math.random() * 0.8,
    duration: 1.2 + Math.random() * 0.8,
  }))
  return (
    <>
      <style>{`
        @keyframes sparkle-pop {
          0% { transform: scale(0) rotate(0deg); opacity: 0; }
          40% { transform: scale(1.3) rotate(180deg); opacity: 1; }
          100% { transform: scale(0) rotate(360deg); opacity: 0; }
        }
        .sparkle { animation: sparkle-pop var(--dur) var(--delay) ease-in-out forwards; }
      `}</style>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {items.map(s => (
          <div key={s.id} className="sparkle absolute"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, color: s.color, '--dur': `${s.duration}s`, '--delay': `${s.delay}s` } as React.CSSProperties}>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" /></svg>
          </div>
        ))}
      </div>
    </>
  )
}

// クイズ中/結果画面から開く表現の詳細。戻るは常にクイズに 1 手で復帰する。
export function PhraseDetailModal({ phraseId, onBack }: { phraseId: string; onBack: () => void }) {
  const t = messages[useDisplayLocale()].quizSession
  const phrase = getPhrase(phraseId)
  return (
    <ModalShell
      open
      onClose={onBack}
      headerLeft={
        <button
          onClick={onBack}
          className="flex items-center gap-1 pl-1 pr-3 py-2 rounded-full hover:bg-primary-subtle transition-colors text-gray-500"
        >
          <MdArrowBackIosNew size={18} />
          <span className="text-sm">{t.back}</span>
        </button>
      }
    >
      {phrase && <PhraseDetail phrase={phrase} />}
    </ModalShell>
  )
}

function CardView({
  card, onAnswer, current, total, mode, onModeChange, onQuit, autoPlayExampleAudio, autoPlayHeadwordAudio,
  composeHint, onComposeHintChange,
}: {
  card: QuizCard
  onAnswer: (correct: boolean) => void
  current: number
  total: number
  mode: QuizMode
  onModeChange: (m: QuizMode) => void
  onQuit: () => void
  autoPlayExampleAudio?: boolean
  autoPlayHeadwordAudio?: boolean
  composeHint: boolean
  onComposeHintChange: (v: boolean) => void
}) {
  const [revealed, setRevealed] = useState(false)
  const phrase = getPhrase(card.id)
  const locale = useDisplayLocale()
  const t = messages[locale].quizSession
  const q = messages[locale].quiz

  const headword = useAudio(card.headwordAudio)
  const example = useAudio(card.exampleAudio, 1.2)

  useEffect(() => {
    setRevealed(false)
    if (!card.example && mode !== 'word') onModeChange('word')
    // mode は切替のたびに見直す必要がないので依存に含めない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, card.example, onModeChange])

  // 例文モードで自動再生 ON のとき、カード切替のたびに例文音声を再生する。
  useEffect(() => {
    if (!autoPlayExampleAudio) return
    if (mode !== 'example') return
    if (!card.example) return
    example.play().catch(() => {})
    // example は identity が毎レンダー変わるため依存に含めない
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, mode, card.example, autoPlayExampleAudio])

  // 単語モードで自動再生 ON のとき、カード切替のたびに見出し語音声を再生する。
  useEffect(() => {
    if (!autoPlayHeadwordAudio) return
    if (mode !== 'word') return
    headword.play().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, mode, autoPlayHeadwordAudio])

  // 和訳は jaHighlightRanges で、語のまとまり・活用（急ぐ→急いで）ごとに光らせる
  const renderJaHighlighted = (ja: string) => {
    if (!card.meaning) return <>{ja}</>
    return (
      <>
        {splitJaHighlight(card.meaning, ja).map(([t, hit], i) =>
          hit ? <span key={i} className="text-quiz-review">{t}</span> : <span key={i}>{t}</span>
        )}
      </>
    )
  }

  // 英作文: 和文を出題し、英文の表現部分を空欄にする。答えを見ると空欄が英語に戻り例文音声が流れる。
  const reveal = () => {
    const next = !revealed
    setRevealed(next)
    if (next && mode === 'compose') example.play().catch(() => {})
  }

  const renderCompose = () => {
    const text = card.example
    if (!text) return null
    const [before, hit, after] = splitByPhrase(card.word, text)
    return (
      <div>
        {card.exampleJa && (
          <p className="text-2xl font-bold text-gray-800 leading-relaxed">{renderJaHighlighted(card.exampleJa)}</p>
        )}
        <p className="mt-4 text-xl text-gray-700 leading-relaxed">
          {before}
          {hit && (revealed
            ? <span className="font-bold text-quiz-review">{hit}</span>
            : <span className="font-bold text-quiz-review tracking-[0.15em] whitespace-nowrap">{blankPhrase(hit, composeHint)}</span>)}
          {after}
        </p>
        <div className="mt-2 flex items-center justify-between h-7 text-gray-400">
          {revealed ? (
            <button onClick={example.play} disabled={example.unavailable} className="p-1 hover:text-primary-dark transition-colors disabled:opacity-50">
              <HiSpeakerWave className="size-5" />
            </button>
          ) : <span />}
          <button
            type="button"
            onClick={() => onComposeHintChange(!composeHint)}
            aria-pressed={composeHint}
            className={`h-7 px-3 rounded-full border text-xs transition-colors ${
              composeHint ? 'border-primary-light bg-primary-light text-primary-hover font-bold' : 'border-gray-300 bg-transparent text-gray-400'
            }`}
          >
            {q.composeHintLabel} {composeHint ? 'ON' : 'OFF'}
          </button>
        </div>
        {revealed && (
          <div className="mt-5 pt-4 border-t border-line">
            <p className="text-2xl font-bold text-gray-800">{displayPhrase(card.word)}</p>
            <p className="mt-1 text-xl font-semibold text-gray-800">{card.meaning}</p>
            {phrase && <PhraseExplanation phrase={phrase} />}
          </div>
        )}
      </div>
    )
  }

  const renderExample = () => {
    const text = card.example
    if (!text) return null
    // 例文中の表現を 1 か所だけ強調する。活用形（get→got）・one's→his・don't・語の間の挿入語などは
    // findPhraseSpan 側で吸収し、余計な語の少ない一致を選ぶ。
    const [before, hit, after] = splitByPhrase(card.word, text)
    return (
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-relaxed">
          {before}
          {hit && <span className="text-quiz-review">{hit}</span>}
          {after}
        </p>
        <div className="mt-2 h-5 text-gray-400">
          <button onClick={example.play} disabled={example.unavailable} className="p-1 hover:text-primary-dark transition-colors disabled:opacity-50">
            <HiSpeakerWave className="size-5" />
          </button>
        </div>
        {revealed && card.exampleJa && (
          <p className="text-gray-600 text-base mt-2 leading-relaxed">{renderJaHighlighted(card.exampleJa)}</p>
        )}
        {revealed && (
          <div className="mt-5 pt-4 border-t border-line">
            <p className="text-2xl font-bold text-gray-800">{displayPhrase(card.word)}</p>
            <p className="mt-1 text-xl font-semibold text-gray-800">{card.meaning}</p>
            {phrase && <PhraseExplanation phrase={phrase} />}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      <header className="h-10 bg-white border-b border-line shadow-[0_1px_1px_rgba(0,0,0,0.05)] flex items-center px-2 shrink-0">
        <Button onClick={onQuit} variant="secondary" size="sm">{t.quit}</Button>
      </header>
      <div className="flex flex-col mx-auto w-full max-w-[700px] flex-1 min-h-0">
        <div className="mx-4 mt-4 flex items-center gap-2 shrink-0">
          <div className="flex-1 h-3 bg-line rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${(current / total) * 100}%` }} />
          </div>
          <p className="text-sm text-[#90a1b9] tabular-nums whitespace-nowrap">
            {current} / {total}
          </p>
        </div>
        <div className="flex-1 min-h-0 relative flex flex-col md:mx-4 md:mt-3 md:mb-3 md:rounded-2xl md:shadow-sm md:border md:border-line bg-white overflow-hidden">
          {/* SP: 回答ボタンと解説ボタンが画面下に fixed で居るので、スクロール最下部まで
              見えるように下部余白を広めに取る (解説ボタン h-10 + 回答ボタン lg + 境界 + safe-area)。
              PC は下部に静的配置なので最低限の余白のみ。 */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-[calc(8rem+env(safe-area-inset-bottom))] md:pb-5">
            <div className="inline-flex border border-divider rounded-[4px] overflow-hidden mb-4">
              {([
                { key: 'compose', label: q.defaultModeCompose, needsExample: true },
                { key: 'example', label: q.defaultModeExample, needsExample: true },
                { key: 'word', label: q.defaultModeWord, needsExample: false },
              ] as const).map(o => {
                const disabled = o.needsExample && !card.example
                return (
                  <button key={o.key} onClick={() => !disabled && onModeChange(o.key)} disabled={disabled}
                    className={`px-4 h-8 text-base transition-colors ${mode === o.key ? 'bg-primary-light text-primary-hover font-bold' : disabled ? 'bg-white text-gray-300 cursor-not-allowed' : 'bg-white text-dim font-normal'}`}>
                    {o.label}
                  </button>
                )
              })}
            </div>
            {mode === 'compose' && card.example ? renderCompose() : mode === 'example' && card.example ? renderExample() : (
              <div>
                <p className="text-4xl font-bold text-gray-800 tracking-wide">{displayPhrase(card.word)}</p>
                <div className="flex items-center gap-2 mt-2 h-5 text-gray-400">
                  <button onClick={headword.play} disabled={headword.unavailable} className="p-1 hover:text-primary-dark transition-colors disabled:opacity-50">
                    <HiSpeakerWave className="size-5" />
                  </button>
                </div>
              </div>
            )}
            {revealed && mode === 'word' && (
              <div className="mt-5 pt-4 border-t border-line">
                                <p className="text-xl font-semibold text-gray-800">{card.meaning}</p>
                {card.example && (
                  <div className="mt-3 bg-gray-50 rounded-xl p-3 text-base">
                    <p className="text-gray-700 leading-relaxed">{card.example}</p>
                    {card.exampleJa && <p className="text-gray-400 mt-1.5 leading-relaxed">{card.exampleJa}</p>}
                  </div>
                )}
                {phrase && <PhraseExplanation phrase={phrase} />}
              </div>
            )}
          </div>
        </div>
        {/* 下部固定バンドル。SP では画面下部に fixed、PC はカード直下に静的配置。
            「解説を見る / 解説を閉じる」+「まだ / 覚えた」が常に見える状態 (スクロールが
            長くなっても解説を閉じられる)。SP では safe-area-inset-bottom 分の余白と、
            カード/固定バーの境界線を入れる。 */}
        <div className="fixed md:static bottom-0 left-0 right-0 z-30 bg-white border-t border-line md:border-t-0 md:bg-transparent px-4 pt-3 md:pt-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-6 shrink-0">
          {/* 解説を見る / 閉じる (Figma 2421:9702 準拠)
              bg-primary-subtle + text-primary + rounded-full + h-10、text-sm 中央寄せ。
              回答ボタンに「ベッタリ」付けるため mb-2 のみ。 */}
          <button
            onClick={reveal}
            className="w-full h-10 rounded-full bg-primary-subtle text-primary text-sm font-medium px-6 mb-2 transition-colors active:scale-[0.98]"
          >
            {revealed ? t.hide : mode === 'compose' && card.example ? t.revealAnswer : t.reveal}
          </button>
          <div className="flex gap-3">
            <Button onClick={() => onAnswer(false)} variant="secondary" size="lg" className="flex-1">{t.notYet}</Button>
            <Button onClick={() => onAnswer(true)} variant="primary" size="lg" className="flex-1">{t.gotIt}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ResultScreen({
  cards, results, onRetryWrong, onBack, onOpenPhrase,
}: {
  cards: QuizCard[]
  results: boolean[]
  onRetryWrong: () => void
  onBack: () => void
  onOpenPhrase: (id: string) => void
}) {
  const locale = useDisplayLocale()
  const t = messages[locale].quizSession
  const correct = results.filter(Boolean).length
  const total = cards.length
  const correctCards = cards.filter((_, i) => results[i])
  const wrongCards = cards.filter((_, i) => !results[i])
  const pct = total > 0 ? correct / total : 0
  const showSparkles = pct >= 0.8
  const message = pct === 1 ? 'Perfect!' : pct >= 0.8 ? 'Fantastic!' : pct >= 0.6 ? 'Great!' : 'Keep going!'

  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-[700px] mx-auto px-4 py-8 relative">
        <Sparkles show={showSparkles} />
        <div className="relative bg-primary-subtle rounded-2xl p-6 mb-6 overflow-hidden flex flex-col items-center">
          <Sparkles show={showSparkles} />
          <p className="text-xs font-medium text-primary-hover bg-primary-light px-3 py-1 rounded-full mb-3">{t.correctCountLabel}</p>
          <p className="text-5xl font-bold text-gray-900 mb-1">{correct}<span className="text-2xl text-gray-400 font-normal">/{total}</span></p>
          <p className="text-base font-bold italic text-gray-600 mt-2">{message}</p>
        </div>
        <Button onClick={onBack} variant="primary" size="lg" fullWidth className="mb-6">{t.goHome}</Button>
        {wrongCards.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-500">{t.wrong(wrongCards.length)}</h3>
              <Button onClick={onRetryWrong} variant="secondary" size="sm"><span>↺</span> {t.retry(wrongCards.length)}</Button>
            </div>
            {wrongCards.map((card, i) => (
              <div key={`wrong-${card.word}-${i}`} onClick={() => onOpenPhrase(card.id)}
                className="flex items-center gap-3 py-2.5 border-b border-line last:border-0 cursor-pointer hover:bg-primary-subtle -mx-1 px-1 rounded">
                <span className="font-semibold text-gray-800 w-36 truncate">{displayPhrase(card.word)}</span>
                <span className="text-gray-400 text-sm truncate flex-1">{card.meaning}</span>
                <span className="text-gray-300 text-base leading-none">›</span>
              </div>
            ))}
          </div>
        )}
        {correctCards.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-primary-hover mb-2">{t.correct(correctCards.length)}</h3>
            {correctCards.map((card, i) => (
              <div key={`correct-${card.word}-${i}`} onClick={() => onOpenPhrase(card.id)}
                className="flex items-center gap-3 py-2.5 border-b border-line last:border-0 cursor-pointer hover:bg-primary-subtle -mx-1 px-1 rounded">
                <span className="font-semibold text-gray-800 w-36 truncate">{displayPhrase(card.word)}</span>
                <span className="text-gray-400 text-sm truncate flex-1">{card.meaning}</span>
                <span className="text-gray-300 text-base leading-none">›</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── QuizSession (main export) ────────────────────────────────────────────────

type Props = {
  initialCards: QuizCard[]
  onQuit: () => void
  onAnswer?: (word: string, correct: boolean) => void
  initialMode?: QuizMode
  autoPlayExampleAudio?: boolean
  autoPlayHeadwordAudio?: boolean
  composeHint?: boolean
  onComposeHintChange?: (v: boolean) => void
}

export default function QuizSession({
  initialCards, onQuit, onAnswer,
  initialMode = 'compose', autoPlayExampleAudio = false, autoPlayHeadwordAudio = false,
  composeHint: initialComposeHint = true, onComposeHintChange,
}: Props) {
  const [composeHint, setComposeHint] = useState(initialComposeHint)
  const handleComposeHintChange = useCallback((v: boolean) => {
    setComposeHint(v)
    onComposeHintChange?.(v)
  }, [onComposeHintChange])
  const tSession = messages[useDisplayLocale()].quizSession
  const [cards, setCards] = useState<QuizCard[]>(initialCards)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [done, setDone] = useState(false)
  const [mode, setMode] = useState<QuizMode>(initialMode)
  const [tutorialVisible, setTutorialVisible] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    readJson<boolean>(QUIZ_CARD_TUTORIAL_KEY, false).then((seen) => {
      if (!seen) timer = setTimeout(() => setTutorialVisible(true), 400)
    })
    return () => { if (timer) clearTimeout(timer) }
  }, [])

  const handleAnswer = (correct: boolean) => {
    const card = cards[currentIndex]
    onAnswer?.(card.word, correct)
    setResults((prev) => [...prev, correct])
    if (currentIndex + 1 >= cards.length) setDone(true)
    else setCurrentIndex((i) => i + 1)
  }

  const handleRetryWrong = () => {
    const wrongCards = cards.filter((_, i) => !results[i])
    setCards(shuffleCards(wrongCards))
    setCurrentIndex(0)
    setResults([])
    setDone(false)
  }

  const handleModeChange = useCallback((m: QuizMode) => setMode(m), [])

  const finishTutorial = () => {
    writeJson(QUIZ_CARD_TUTORIAL_KEY, true)
    setTutorialVisible(false)
  }

  const detailModal = detailId
    ? <PhraseDetailModal phraseId={detailId} onBack={() => setDetailId(null)} />
    : null

  if (done) {
    return (
      <>
        <ResultScreen
          cards={cards}
          results={results}
          onRetryWrong={handleRetryWrong}
          onBack={onQuit}
          onOpenPhrase={setDetailId}
        />
        {detailModal}
      </>
    )
  }

  return (
    <>
      <CardView
        key={`${currentIndex}-${cards[currentIndex]?.id}`}
        card={cards[currentIndex]}
        onAnswer={handleAnswer}
        current={currentIndex + 1}
        total={cards.length}
        mode={mode}
        onModeChange={handleModeChange}
        onQuit={onQuit}
        autoPlayExampleAudio={autoPlayExampleAudio}
        autoPlayHeadwordAudio={autoPlayHeadwordAudio}
        composeHint={composeHint}
        onComposeHintChange={handleComposeHintChange}
      />
      {detailModal}
      {tutorialVisible && (
        <div className="fixed inset-0 z-[100] pointer-events-none">
          <div className="fixed inset-0 bg-black/70 pointer-events-auto" />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
            <div className="relative bg-white rounded-2xl w-[min(340px,90vw)] p-6 shadow-2xl">
              <button onClick={finishTutorial} className="absolute top-3 right-3 p-1 text-muted hover:text-primary-dark transition-colors">
                <HiX className="size-4" />
              </button>
              <div className="text-3xl text-center mb-3 select-none">🎯</div>
              <h2 className="text-base font-bold text-center text-gray-900 mb-2">{tSession.howToTitle}</h2>
              <p className="text-sm text-gray-600 text-center leading-relaxed mb-5">
                {tSession.howToBody}
              </p>
              <button onClick={finishTutorial}
                className="w-full bg-primary text-white rounded-full py-2.5 text-sm font-semibold hover:bg-primary-hover transition-colors">
                {tSession.howToStart}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
