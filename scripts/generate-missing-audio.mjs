#!/usr/bin/env node
// Cuppa のデッキで音声が未生成の表現について、RootLink の Cloud Run に音声生成を頼む。
// 生成・保存 (Supabase Storage と phrase_cards.*audio_path) はサーバー側が行う。RootLink アプリが
// 表示時にオンデマンドで生成しているのと同じエンドポイント。
//   見出し: POST /audio/phrase/headword { phrase_card_id }
//   例文:   POST /audio/phrase          { phrase_card_id }
//
// 使い方 (Mac で。クラウドからは supabase.co / run.app に出られない):
//   set -a; . ./.env.local; set +a          # NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
//   node scripts/generate-missing-audio.mjs --dry-run     # 件数だけ
//   node scripts/generate-missing-audio.mjs --max 2100    # 実行 (OpenAI TTS の従量課金が発生する)
//
// 安全装置: --max の呼び出し回数で止まる (既定 50)。連続 5 回失敗したら止まる。失敗した ID はログに出す。

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY
const API = 'https://rootlink-server-v2-774622345521.asia-northeast1.run.app'
const DECKS = ['cuppa-british-english', 'cuppa-office-english']

const args = process.argv.slice(2)
const get = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null }
const dryRun = args.includes('--dry-run')
const maxCalls = parseInt(get('--max') ?? '50', 10)
const delayMs = parseInt(get('--delay') ?? '400', 10)

// --ids <file>: 対象を JSON [{id, endpoint}] で渡す (Supabase を読まないので env 不要)
const idsFile = get('--ids')
if (!idsFile && (!SUPABASE_URL || !KEY)) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY が未設定です (または --ids で対象を渡す)')
  process.exit(1)
}

async function rest(q) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res.json()
}

const todo = []
const seen = new Set()
if (idsFile) {
  const { readFileSync } = await import('node:fs')
  for (const t of JSON.parse(readFileSync(idsFile, 'utf8'))) todo.push({ id: t.id, phrase: t.id, endpoint: t.endpoint })
}
for (const slug of idsFile ? [] : DECKS) {
  const decks = await rest(`decks?select=id&slug=eq.${slug}&limit=1`)
  if (!decks.length) { console.warn(`deck ${slug} なし`); continue }
  const rows = await rest(`deck_words?select=phrase_card_id&deck_id=eq.${decks[0].id}&phrase_card_id=not.is.null&order=position.asc&limit=3000`)
  const ids = rows.map((r) => r.phrase_card_id).filter((id) => !seen.has(id))
  ids.forEach((id) => seen.add(id))
  for (let i = 0; i < ids.length; i += 50) {
    const cards = await rest(`phrase_cards?select=id,phrase,example_en,headword_audio_path,audio_path,skip_reason&id=in.(${ids.slice(i, i + 50).join(',')})&limit=50`)
    for (const c of cards) {
      if (c.skip_reason) continue
      if (!c.headword_audio_path) todo.push({ id: c.id, phrase: c.phrase, endpoint: '/audio/phrase/headword' })
      if (!c.audio_path && c.example_en) todo.push({ id: c.id, phrase: c.phrase, endpoint: '/audio/phrase' })
    }
  }
}

console.log(`未生成: ${todo.length} 件 (見出し ${todo.filter((t) => t.endpoint.endsWith('headword')).length} / 例文 ${todo.filter((t) => t.endpoint === '/audio/phrase').length})`)
if (dryRun) process.exit(0)

let calls = 0, ok = 0, failStreak = 0
const failed = []
for (const t of todo) {
  if (calls >= maxCalls) { console.log(`--max ${maxCalls} に達したので停止`); break }
  calls++
  try {
    const res = await fetch(`${API}${t.endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phrase_card_id: t.id }),
      signal: AbortSignal.timeout(60000), // 応答が返らないまま止まらないよう 60 秒で打ち切る
    })
    const data = await res.json().catch(() => null)
    if (data?.ok) { ok++; failStreak = 0 } else { failed.push(`${t.id} ${t.endpoint} ${res.status} ${data?.reason ?? ''}`); failStreak++ }
  } catch (e) {
    failed.push(`${t.id} ${t.endpoint} ${e}`); failStreak++
  }
  if (calls % 50 === 0) console.log(`${calls}/${Math.min(todo.length, maxCalls)} 成功 ${ok}`)
  if (failStreak >= 5) { console.log('5 回連続で失敗したので停止'); break }
  await new Promise((r) => setTimeout(r, delayMs))
}
console.log(`呼び出し ${calls} / 成功 ${ok} / 失敗 ${failed.length}`)
failed.forEach((f) => console.log('失敗', f))
