'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { BUNDLED_PHRASES, loadCachedPhrases, refreshPhrases } from '@/lib/remotePhrases'
import type { Phrase } from '@/types/Phrase'

// 表現リストの置き場所。最初は同梱データ、端末キャッシュ → Supabase の順に差し替わる。
let current: Phrase[] = BUNDLED_PHRASES
let byId = new Map(current.map((p) => [p.id, p]))
const listeners = new Set<() => void>()

function setPhrases(next: Phrase[]) {
  current = next
  byId = new Map(next.map((p) => [p.id, p]))
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function getPhrase(id: string): Phrase | null {
  return byId.get(id) ?? null
}

let started = false
async function syncOnce() {
  if (started) return
  started = true
  try {
    const cached = await loadCachedPhrases()
    if (cached) setPhrases(cached)
    const remote = await refreshPhrases()
    if (remote) setPhrases(remote)
  } catch {
    // 同梱データのまま動く
  }
}

// 画面から使うフック。マウント時に 1 回だけ最新化を試みる。
export function usePhrases(): Phrase[] {
  useEffect(() => { syncOnce() }, [])
  return useSyncExternalStore(subscribe, () => current, () => BUNDLED_PHRASES)
}
