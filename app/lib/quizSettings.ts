'use client'

import { readJson, writeJson } from '@/lib/storage'

export type QuizDefaultMode = 'example' | 'word'

export type QuizSettings = {
  defaultMode: QuizDefaultMode
  questionCount: number
  autoPlayAudio: boolean
  autoPlayHeadword: boolean
}

export const QUIZ_SETTINGS_DEFAULTS: QuizSettings = {
  defaultMode: 'example',
  questionCount: 10,
  autoPlayAudio: false,
  autoPlayHeadword: false,
}

const KEY = 'cuppa.quizSettings.v1'

export async function loadQuizSettings(): Promise<QuizSettings> {
  const saved = await readJson<Partial<QuizSettings>>(KEY, {})
  return { ...QUIZ_SETTINGS_DEFAULTS, ...saved }
}

export async function saveQuizSettings(patch: Partial<QuizSettings>): Promise<void> {
  const current = await loadQuizSettings()
  await writeJson(KEY, { ...current, ...patch })
}
