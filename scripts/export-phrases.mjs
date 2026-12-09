#!/usr/bin/env node
// RootLink の Supabase から Cuppa デッキの表現を書き出し、アプリに同梱する。
//   - app/data/phrases.json  : 表現データ
//   - public/audio/*.mp3     : 見出し語・例文の音声 (既に生成済みのものだけ)
//
// 使い方:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/export-phrases.mjs
// キーはコマンドラインに直接書かず、env ファイル等から読み込むこと。
// 読むのは公開読み取りのテーブル・公開バケットだけ (anon / publishable key で足りる)。

import { mkdir, writeFile, access } from 'node:fs/promises'
import path from 'node:path'

// app/lib/collections.ts と同じ並び。volume = デッキ順、deck = コレクションのキー
const DECKS = [
  { slug: 'cuppa-british-english', key: 'british', volume: 1 },
  { slug: 'cuppa-office-english', key: 'office', volume: 2 },
]

const SUPABASE_URL = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_ANON_KEY
if (!SUPABASE_URL || !KEY) {
  console.error('SUPABASE_URL / SUPABASE_ANON_KEY が未設定です')
  process.exit(1)
}

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const audioDir = path.join(root, 'public', 'audio')

async function rest(query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res.json()
}

async function exists(p) {
  try { await access(p); return true } catch { return false }
}

// audio_path は "phrase-audio/<id>.mp3" 形式 (先頭がバケット名)。
async function downloadAudio(storagePath, fileName) {
  if (!storagePath) return null
  const dest = path.join(audioDir, fileName)
  if (!(await exists(dest))) {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/public/${storagePath}`)
    if (!res.ok) {
      console.warn(`音声取得失敗 ${storagePath}: ${res.status}`)
      return null
    }
    await writeFile(dest, Buffer.from(await res.arrayBuffer()))
  }
  return `/audio/${fileName}`
}

const rows = []
const seenIds = new Set()
for (const deck of DECKS) {
  const found = await rest(`decks?select=id&slug=eq.${deck.slug}&limit=1`)
  if (found.length === 0) { console.warn(`deck ${deck.slug} が見つかりません`); continue }
  const deckRows = await rest(
    `deck_words?select=position,phrase_card_id&deck_id=eq.${found[0].id}&phrase_card_id=not.is.null&order=position.asc&limit=3000`,
  )
  for (const r of deckRows) {
    if (seenIds.has(r.phrase_card_id)) continue
    seenIds.add(r.phrase_card_id)
    rows.push({ ...r, deck: deck.key, volume: deck.volume })
  }
}
const ids = rows.map((r) => r.phrase_card_id)

const BASE_COLUMNS = 'id,phrase,type,register,locale,meaning_ja,meaning_en,explanation_ja,explanation_en,example_en,example_ja,senses,us_equivalent,audio_path,headword_audio_path,skip_reason'
// 解説強化の列 (phrase_cards に未追加なら 400 になるので BASE_COLUMNS で取り直す)
const EXTRA_COLUMNS = 'us_example_en,us_example_ja,us_note_ja,scene_ja,era,mode,formality'

async function fetchCards(columns) {
  const out = []
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50)
    out.push(...await rest(`phrase_cards?select=${columns}&id=in.(${chunk.join(',')})&limit=50`))
  }
  return out
}

// シーン別デッキのタグ (列がまだ無ければ一つ前の段で取り直す)
const SCENE_COLUMNS = 'scenes'
const tiers = [
  [`${BASE_COLUMNS},${EXTRA_COLUMNS},${SCENE_COLUMNS}`, null],
  [`${BASE_COLUMNS},${EXTRA_COLUMNS}`, 'scenes 列がまだ無いので、シーン無しで書き出します'],
  [BASE_COLUMNS, '解説強化の列もまだ無いので、既存の列だけで書き出します'],
]
let cards
for (const [columns, note] of tiers) {
  try {
    if (note) console.warn(note)
    cards = await fetchCards(columns)
    break
  } catch (e) {
    if (columns === BASE_COLUMNS) throw e
  }
}
const byId = new Map(cards.map((c) => [c.id, c]))

await mkdir(audioDir, { recursive: true })

const phrases = []
let missingAudio = 0
for (const row of rows) {
  const c = byId.get(row.phrase_card_id)
  if (!c || c.skip_reason) continue
  const headwordAudio = await downloadAudio(c.headword_audio_path, `${c.id}-headword.mp3`)
  const exampleAudio = await downloadAudio(c.audio_path, `${c.id}-example.mp3`)
  // 音声のそろっていない表現は同梱しない (起動時の取得側も同じ条件)
  if (!headwordAudio || !exampleAudio) { missingAudio++; continue }
  phrases.push({
    id: c.id,
    volume: row.volume,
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
    headword_audio: headwordAudio,
    example_audio: exampleAudio,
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

await mkdir(path.join(root, 'app', 'data'), { recursive: true })
await writeFile(path.join(root, 'app', 'data', 'phrases.json'), JSON.stringify(phrases, null, 2) + '\n')
console.log(`表現 ${phrases.length} 件を書き出しました (音声が欠けていて外した表現: ${missingAudio} 件)`)
