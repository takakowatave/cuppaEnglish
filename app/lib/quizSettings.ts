'use client'

import { readJson, writeJson } from '@/lib/storage'

export type QuizDefaultMode = 'compose' | 'example' | 'word'

export type QuizSettings = {
  defaultMode: QuizDefaultMode
  questionCount: number
  autoPlayAudio: boolean
  autoPlayHeadword: boolean
  /** 英作文モードの頭文字ヒント (m____ a_ w___) */
  composeHint: boolean
}

export const QUIZ_SETTINGS_DEFAULTS: QuizSettings = {
  defaultMode: 'compose',
  questionCount: 10,
  autoPlayAudio: false,
  autoPlayHeadword: false,
  composeHint: true,
}

// v2: 英作文モードを既定にした時に切り替え (v1 の defaultMode は引き継がない)
const KEY = 'cuppa.quizSettings.v2'
const LEGACY_KEY = 'cuppa.quizSettings.v1'

export async function loadQuizSettings(): Promise<QuizSettings> {
  const saved = await readJson<Partial<QuizSettings> | null>(KEY, null)
  if (saved) return { ...QUIZ_SETTINGS_DEFAULTS, ...saved }
  // v1 からは出題数・自動再生だけ引き継ぐ
  const legacy = await readJson<Partial<QuizSettings>>(LEGACY_KEY, {})
  const { defaultMode: _ignored, ...rest } = legacy
  void _ignored
  return { ...QUIZ_SETTINGS_DEFAULTS, ...rest }
}

export async function saveQuizSettings(patch: Partial<QuizSettings>): Promise<void> {
  const current = await loadQuizSettings()
  await writeJson(KEY, { ...current, ...patch })
}
