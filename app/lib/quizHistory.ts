'use client'

import { readJson, writeJson } from '@/lib/storage'
import type { QuizResultRow } from '@/lib/quizScope'

// RootLink の quiz_results テーブルの代わり。1 回答 = 1 行を端末に積む。
// quizScope.ts の classifyQuizStatus は「answered_at desc で並んだ行」を前提にしているので、
// 読み出し時に新しい順で返す。
const KEY = 'cuppa.quizResults.v1'
// 1 表現あたりの判定に要るのは最新の正誤と不正解回数だけなので、古い行は捨ててよい。
const MAX_ROWS = 5000

type StoredRow = QuizResultRow & { answeredAt: number }

export async function loadQuizRows(): Promise<QuizResultRow[]> {
  const rows = await readJson<StoredRow[]>(KEY, [])
  return rows.slice().sort((a, b) => b.answeredAt - a.answeredAt)
}

export async function saveQuizResult(word: string, correct: boolean): Promise<void> {
  const rows = await readJson<StoredRow[]>(KEY, [])
  rows.push({ word, correct, answeredAt: Date.now() })
  await writeJson(KEY, rows.slice(-MAX_ROWS))
}
