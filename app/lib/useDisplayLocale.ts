'use client'

import type { DisplayLocale } from '@/types/DisplayLocale'

// Cuppa English は日本語 UI のみ。RootLink から移植したコンポーネントの
// messages[locale] 参照をそのまま使えるように 'ja' 固定で返す。
export function useDisplayLocale(): DisplayLocale {
  return 'ja'
}
