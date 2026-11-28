'use client'

import { Preferences } from '@capacitor/preferences'

// 端末内の保存 (ログインなし・サーバーなし)。
// native では @capacitor/preferences (iOS: UserDefaults / Android: SharedPreferences)、
// Web (開発時のブラウザ確認) では localStorage に落ちる。
// 端末をまたいだ同期はしない (Cuppa English の方針)。

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const { value } = await Preferences.get({ key })
    if (value == null) return fallback
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await Preferences.set({ key, value: JSON.stringify(value) })
  } catch {
    // 保存に失敗しても学習は続けられるので握りつぶす
  }
}
