'use client'

// 起動時に RootLink の Supabase からデッキの最新の表現を読み、同梱データを上書きする。
// - 読み取りのみ (publishable / anon key、公開読み取りのテーブルと公開バケットだけ)。書き込みはしない
// - 失敗・タイムアウト・env 未設定のときは同梱データ (または前回取得分) のまま動く
// - 取得できた表現は端末に保存し、次回はオフラインでも使う
// - 音声は同梱ファイルがあればそれを使い、無ければ Supabase Storage の公開 URL (要オンライン)

import bundled from '@/data/phrases.json'
import { readJson, writeJson } from '@/lib/storage'
import { COLLECTIONS } from '@/lib/collections'
import type { CollectionKey, Phrase, PhraseSense } from '@/types/Phrase'

const CACHE_KEY = 'cuppa.remotePhrases.v2'
// 2,000 件近くを 50 件ずつ読むので、並列にしたうえで余裕を持たせる (超えたら同梱 / 前回分のまま)
const TIMEOUT_MS = 20000
const PARALLEL = 6

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const BUNDLED_PHRASES: Phrase[] = sortPhrases(bundled as Phrase[])

function sortPhrases(list: Phrase[]): Phrase[] {
  return list.slice().sort((a, b) => a.volume - b.volume || a.position - b.position)
}

type DeckWordRow = { position: number; phrase_card_id: string; deck: CollectionKey }
type PhraseCardRow = {
  id: string
  phrase: string
  type: string | null
  register: string | null
  locale: string | null
  meaning_ja: string | null
  meaning_en: string | null
  explanation_ja: string | null
  explanation_en: string | null
  example_en: string | null
  example_ja: string | null
  senses: PhraseSense[] | null
  us_equivalent: string | null
  audio_path: string | null
  headword_audio_path: string | null
  skip_reason: string | null
  us_example_en?: string | null
  us_example_ja?: string | null
  us_note_ja?: string | null
  scene_ja?: string | null
  era?: Phrase['era']
  mode?: Phrase['mode']
  formality?: number | null
  scenes?: string[] | null
}

const BASE_COLUMNS = 'id,phrase,type,register,locale,meaning_ja,meaning_en,explanation_ja,explanation_en,example_en,example_ja,senses,us_equivalent,audio_path,headword_audio_path,skip_reason'
// 解説強化の列。phrase_cards に未追加の間は PostgREST が 400 を返すので、そのときは BASE_COLUMNS で取り直す
const EXTRA_COLUMNS = 'us_example_en,us_example_ja,us_note_ja,scene_ja,era,mode,formality'
// シーン別デッキのタグ。列がまだ無ければ 400 になるので、その前の段で取り直す
const SCENE_COLUMNS = 'scenes'
const COLUMN_TIERS = [
  `${BASE_COLUMNS},${EXTRA_COLUMNS},${SCENE_COLUMNS}`,
  `${BASE_COLUMNS},${EXTRA_COLUMNS}`,
  BASE_COLUMNS,
]

async function rest<T>(query: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
    headers: { apikey: SUPABASE_KEY!, Authorization: `Bearer ${SUPABASE_KEY}` },
    signal,
  })
  if (!res.ok) throw new Error(`supabase ${res.status}`)
  return res.json() as Promise<T>
}

function storageUrl(path: string | null): string | null {
  return path ? `${SUPABASE_URL}/storage/v1/object/public/${path}` : null
}

async function fetchRemote(): Promise<Phrase[] | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    // 読むデッキは lib/collections.ts の一覧。同じ表現が複数デッキにあれば先のデッキを採用する
    const rows: DeckWordRow[] = []
    const seen = new Set<string>()
    for (const col of COLLECTIONS) {
      const decks = await rest<{ id: string }[]>(`decks?select=id&slug=eq.${col.deckSlug}&limit=1`, controller.signal)
      if (decks.length === 0) continue
      const deckRows = await rest<Omit<DeckWordRow, 'deck'>[]>(
        `deck_words?select=position,phrase_card_id&deck_id=eq.${decks[0].id}&phrase_card_id=not.is.null&order=position.asc&limit=3000`,
        controller.signal,
      )
      for (const r of deckRows) {
        if (seen.has(r.phrase_card_id)) continue
        seen.add(r.phrase_card_id)
        rows.push({ ...r, deck: col.key })
      }
    }
    if (rows.length === 0) return null
    const fetchCards = async (columns: string) => {
      const chunks: string[][] = []
      for (let i = 0; i < rows.length; i += 50) chunks.push(rows.slice(i, i + 50).map((r) => r.phrase_card_id))
      const out: PhraseCardRow[] = []
      for (let i = 0; i < chunks.length; i += PARALLEL) {
        const results = await Promise.all(chunks.slice(i, i + PARALLEL).map((ids) =>
          rest<PhraseCardRow[]>(`phrase_cards?select=${columns}&id=in.(${ids.join(',')})&limit=50`, controller.signal),
        ))
        results.forEach((r) => out.push(...r))
      }
      return out
    }
    let cards: PhraseCardRow[] | null = null
    for (const columns of COLUMN_TIERS) {
      try {
        cards = await fetchCards(columns)
        break
      } catch (e) {
        if (controller.signal.aborted) throw e
      }
    }
    if (!cards) return null
    const byId = new Map(cards.map((c) => [c.id, c]))
    const bundledById = new Map(BUNDLED_PHRASES.map((p) => [p.id, p]))
    const result: Phrase[] = []
    for (const row of rows) {
      const c = byId.get(row.phrase_card_id)
      if (!c || c.skip_reason) continue
      const local = bundledById.get(c.id)
      // 音声のそろっていない表現は出さない (同梱分か、見出しと例文の音声が両方ある表現だけ)。
      // デッキに先に入れて音声生成が後になっても、アプリに中途半端な表現が出ないようにする
      if (!local && (!c.headword_audio_path || !c.audio_path)) continue
      result.push({
        id: c.id,
        volume: COLLECTIONS.find((col) => col.key === row.deck)?.order ?? 1,
        position: row.position,
        phrase: c.phrase,
        type: c.type,
        register: c.register,
        locale: c.locale,
        meaning_ja: c.meaning_ja,
        meaning_en: c.meaning_en,
        explanation_ja: c.explanation_ja,
        explanation_en: c.explanation_en,
        example_en: c.example_en,
        example_ja: c.example_ja,
        senses: c.senses,
        us_equivalent: c.us_equivalent,
        headword_audio: local?.headword_audio ?? storageUrl(c.headword_audio_path),
        example_audio: local?.example_audio ?? storageUrl(c.audio_path),
        us_example_en: c.us_example_en ?? null,
        us_example_ja: c.us_example_ja ?? null,
        us_note_ja: c.us_note_ja ?? null,
        scene_ja: c.scene_ja ?? null,
        era: c.era ?? null,
        mode: c.mode ?? null,
        formality: c.formality ?? null,
        scenes: c.scenes ?? null,
        deck: row.deck,
      })
    }
    // 空配列は異常とみなして採用しない (同梱データで動かす)
    return result.length > 0 ? sortPhrases(result) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function loadCachedPhrases(): Promise<Phrase[] | null> {
  const cached = await readJson<Phrase[] | null>(CACHE_KEY, null)
  return cached && cached.length > 0 ? sortPhrases(cached) : null
}

export async function refreshPhrases(): Promise<Phrase[] | null> {
  const remote = await fetchRemote()
  if (remote) await writeJson(CACHE_KEY, remote)
  return remote
}
