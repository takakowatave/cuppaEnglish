#!/usr/bin/env node
/**
 * 文の途中で切れていた Cuppa の音声 (scripts/qa/regen-targets-2026-12-26.json) を作り直す。
 *
 * - 原稿は Supabase の phrase_cards (見出し = phrase、例文 = example_en)
 * - 作り方は本番 rootlink_server (main) の /audio/phrase・/audio/phrase/headword と同じ
 *   (gpt-4o-mini-tts / shimmer / mp3 / speed 指定なし)。指示文だけ下の定数に差し替える。
 * - 1本ごとに rootlink_server の src/lib/speechPauses.ts と同じ判定で切れ目を測り、
 *   句読点以外で切れていれば作り直す (最大4回)。
 * - 合格したものだけ phrase-audio バケットに新しい名前で上げる (上書きしない)。
 *     例文: <id>_v2.mp3 / 見出し: <id>_headword_v2.mp3
 * - DB の audio_path / headword_audio_path は書き換えない。
 * - 結果は scripts/qa/regen-result-2026-12-26.json に1本ごとに追記保存する (途中で止めても再開できる)。
 *
 * 使い方:
 *   DOTENV_CONFIG_PATH=/path/to/rootlink_server/.env node scripts/regen-gap-audio.mjs [--max 2200] [--only <id>] [--limit N]
 *   node scripts/regen-gap-audio.mjs --dry-run      # API も DB も触らず、対象件数と指示文を出すだけ
 *
 * 環境変数 (値は表示しない): OPENAI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 * dotenv は rootlink_server の node_modules から読む (--deps-from で変更可)。
 */
import { spawn } from "node:child_process"
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const TARGETS = path.join(ROOT, "scripts", "qa", "regen-targets-2026-12-26.json")
const RESULT = path.join(ROOT, "scripts", "qa", "regen-result-2026-12-26.json")
const PHRASES_LOCAL = path.join(ROOT, "app", "data", "phrases.json")
const BUCKET = "phrase-audio"

const argv = process.argv.slice(2)
const flag = (n) => argv.includes(n)
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d)
const DRY = flag("--dry-run")
const MAX_CALLS = Number(opt("--max", "2200"))
const LIMIT = Number(opt("--limit", "0"))
const ONLY = opt("--only", null)
const DEPS_FROM = opt("--deps-from", "/Users/takakowatabe/github/rootlink_server")
const MAX_TRIES = 4
const MAX_CONSECUTIVE_FAILURES = 5

/* ---------- 指示文 ---------- */

/**
 * 例文用: rootlink_server ブランチ claude/project-thread-a4zmz0 (9688263) の
 * src/lib/generateTTS.ts SENTENCE_TTS_INSTRUCTIONS と同じ全文。
 */
const EXAMPLE_INSTRUCTIONS = [
  "This is an example sentence or a short phrase from an English vocabulary book. It may be a fragment without a period.",
  "Read it as a connected, natural utterance — not as a list of words or letters.",
  "Pronounce function words in their weak forms: a as /ə/, an as /ən/, the as /ðə/, and also keep to, of, for, and and unstressed.",
  "Never pronounce the article 'a' or any single-letter word as a letter of the alphabet. Never spell out any word.",
  "Native British English speaker (Received Pronunciation).",
  "Read it in one breath as a single smooth, connected phrase. Do not pause or break between words; pause only where there is a comma or full stop.",
  "Link words together and keep function words weak. Relaxed everyday conversational speed, not slow or careful.",
].join(" ")

/**
 * 見出し用: 本番 main (8554715) の見出しは SENTENCE_TTS_INSTRUCTIONS (下の前半5文) を使っており、
 * 「語と語の間で切らない」指定が無い。例文用の切らない指定を同じ言い回しで末尾に足したもの。
 */
const HEADWORD_INSTRUCTIONS = [
  "This is an example sentence or a short phrase from an English vocabulary book. It may be a fragment without a period.",
  "Read it as a connected, natural utterance — not as a list of words or letters.",
  "Pronounce function words in their weak forms: a as /ə/, an as /ən/, the as /ðə/, and also keep to, of, for, and and unstressed.",
  "Never pronounce the article 'a' or any single-letter word as a letter of the alphabet. Never spell out any word.",
  "Use a natural, clear British English accent with natural intonation and pacing.",
  "Read it in one breath as a single smooth, connected phrase. Do not pause or break between words; pause only where there is a comma or full stop.",
].join(" ")

const TTS = { model: "gpt-4o-mini-tts", voice: "shimmer", response_format: "mp3" }

/* ---------- 切れ目の判定 (rootlink_server src/lib/speechPauses.ts と同じ) ---------- */

const SAMPLE_RATE = 16000
const FRAME = SAMPLE_RATE / 100
const SILENCE_DB = -35
const MIN_PAUSE_SEC = 0.16
const PUNCTUATION_TOLERANCE = 0.15

function runFfmpeg(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args])
    const out = []
    let err = ""
    child.stdout.on("data", (c) => out.push(c))
    child.stderr.on("data", (c) => { err += c.toString() })
    child.on("error", reject)
    child.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg exited ${code}: ${err}`))))
    child.stdin.on("error", () => {})
    child.stdin.end(input)
  })
}

function findPauses(pcm) {
  const frames = []
  for (let i = 0; i + FRAME * 2 <= pcm.length; i += FRAME * 2) {
    let sum = 0
    for (let j = 0; j < FRAME; j++) sum += pcm.readInt16LE(i + j * 2) ** 2
    frames.push(Math.sqrt(sum / FRAME))
  }
  const threshold = Math.max(0, ...frames) * 10 ** (SILENCE_DB / 20)
  const loud = frames.map((rms) => rms > threshold)
  const first = loud.indexOf(true)
  const last = loud.lastIndexOf(true)
  const pauses = []
  if (first < 0) return { pauses, startSec: 0, endSec: 0 }
  let quietFrom = -1
  for (let i = first; i <= last; i++) {
    if (!loud[i]) {
      if (quietFrom < 0) quietFrom = i
    } else if (quietFrom >= 0) {
      const durationSec = (i - quietFrom) / 100
      if (durationSec >= MIN_PAUSE_SEC) pauses.push({ startSec: quietFrom / 100, durationSec })
      quietFrom = -1
    }
  }
  return { pauses, startSec: first / 100, endSec: (last + 1) / 100 }
}

function punctuationPositions(script) {
  const text = script.trim()
  const total = text.replace(/[^\p{L}\p{N}]/gu, "").length
  const positions = []
  for (const m of text.matchAll(/[,;:.!?…—–、。！？]+["'”’)]*(?=\s|\p{L}|$)|\s-\s/gu)) {
    const before = text.slice(0, m.index).replace(/[^\p{L}\p{N}]/gu, "").length
    if (before > 0 && before < total) positions.push(before / total)
  }
  return positions
}

async function findUnnaturalPauses(script, mp3) {
  const pcm = await runFfmpeg(["-i", "pipe:0", "-ac", "1", "-ar", String(SAMPLE_RATE), "-f", "s16le", "pipe:1"], mp3)
  const { pauses, startSec, endSec } = findPauses(pcm)
  const spoken = endSec - startSec - pauses.reduce((s, p) => s + p.durationSec, 0)
  const allowed = punctuationPositions(script)
  let silentSoFar = 0
  return pauses.filter((p) => {
    const position = (p.startSec - startSec - silentSoFar) / spoken
    silentSoFar += p.durationSec
    return !allowed.some((a) => Math.abs(a - position) <= PUNCTUATION_TOLERANCE)
  })
}

/* ---------- 本体 ---------- */

const targets = JSON.parse(fs.readFileSync(TARGETS, "utf8"))
  .filter((t) => !ONLY || t.id === ONLY)
const newName = (t) => (t.kind === "headword" ? `${t.id}_headword_v2.mp3` : `${t.id}_v2.mp3`)

/* 手元の mp3 で判定だけ試す: --check <mp3> "<原稿>" (API も DB も触らない) */
if (flag("--check")) {
  const file = opt("--check", null)
  const script = argv[argv.indexOf("--check") + 2]
  const bad = await findUnnaturalPauses(script, fs.readFileSync(file))
  console.log(bad.length ? `不合格: ${JSON.stringify(bad)}` : "合格")
  process.exit(0)
}

if (DRY) {
  const local = fs.existsSync(PHRASES_LOCAL) ? JSON.parse(fs.readFileSync(PHRASES_LOCAL, "utf8")) : []
  const byId = new Map(local.map((p) => [p.id, p]))
  const count = (k) => targets.filter((t) => t.kind === k).length
  console.log(`[dry-run] 対象 ${targets.length} 本 (見出し ${count("headword")} / 例文 ${count("example")})`)
  console.log(`[dry-run] 呼び出し上限 --max ${MAX_CALLS}、1本あたり最大 ${MAX_TRIES} 回、${MAX_CONSECUTIVE_FAILURES} 本連続でエラーなら停止`)
  console.log(`[dry-run] TTS: ${JSON.stringify(TTS)} (speed 指定なし)`)
  console.log(`[dry-run] 例文の指示文:\n  ${EXAMPLE_INSTRUCTIONS}`)
  console.log(`[dry-run] 見出しの指示文:\n  ${HEADWORD_INSTRUCTIONS}`)
  const missing = targets.filter((t) => !byId.has(t.id)).length
  console.log(`[dry-run] 同梱 phrases.json に無い id: ${missing} 本 (本番では原稿を phrase_cards から読む)`)
  for (const t of targets.slice(0, 3)) {
    const p = byId.get(t.id)
    const text = p ? (t.kind === "headword" ? p.phrase : p.example_en) : "(同梱データに無し)"
    console.log(`[dry-run] 例: ${t.kind} ${t.id} → ${BUCKET}/${newName(t)} | ${text}`)
  }
  process.exit(0)
}

/* 環境変数 (値は表示しない) */
const require = createRequire(path.join(DEPS_FROM, "package.json"))
require("dotenv").config({ path: process.env.DOTENV_CONFIG_PATH, quiet: true })
const need = ["OPENAI_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]
const lack = need.filter((k) => !process.env[k])
if (lack.length) {
  console.error(`環境変数が足りません: ${lack.join(", ")} (DOTENV_CONFIG_PATH を確認)`)
  process.exit(1)
}
const SB_URL = process.env.SUPABASE_URL.replace(/\/$/, "")
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const sbHeaders = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }

async function fetchCards(ids) {
  const out = new Map()
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const url = `${SB_URL}/rest/v1/phrase_cards?select=id,phrase,example_en,audio_path,headword_audio_path&id=in.(${chunk.join(",")})`
    const res = await fetch(url, { headers: sbHeaders })
    if (!res.ok) throw new Error(`phrase_cards 取得失敗: HTTP ${res.status} ${await res.text()}`)
    for (const row of await res.json()) out.set(row.id, row)
  }
  return out
}

async function objectExists(name) {
  const res = await fetch(`${SB_URL}/storage/v1/object/info/${BUCKET}/${name}`, { headers: sbHeaders })
  return res.ok
}

async function upload(name, mp3) {
  const res = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: { ...sbHeaders, "Content-Type": "audio/mpeg", "x-upsert": "false" },
    body: mp3,
  })
  if (!res.ok) throw new Error(`アップロード失敗: HTTP ${res.status} ${await res.text()}`)
}

async function tts(input, instructions) {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ...TTS, input, instructions }),
    signal: AbortSignal.timeout(60_000),
  })
  if (!res.ok) throw new Error(`OpenAI TTS HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
  return Buffer.from(await res.arrayBuffer())
}

const prev = fs.existsSync(RESULT) ? JSON.parse(fs.readFileSync(RESULT, "utf8")) : { results: [] }
const results = prev.results
const done = new Set(results.filter((r) => r.status === "passed" || r.status === "exists").map((r) => `${r.kind}:${r.id}`))
const save = () => {
  const summary = {
    passed: results.filter((r) => r.status === "passed").length,
    exists: results.filter((r) => r.status === "exists").length,
    failed_pauses: results.filter((r) => r.status === "failed_pauses").length,
    error: results.filter((r) => r.status === "error").length,
  }
  fs.writeFileSync(RESULT, JSON.stringify({ updated_at: new Date().toISOString(), summary, results }, null, 1))
}
const record = (r) => {
  const i = results.findIndex((x) => x.id === r.id && x.kind === r.kind)
  if (i >= 0) results[i] = r
  else results.push(r)
  save()
}

let todo = targets.filter((t) => !done.has(`${t.kind}:${t.id}`))
if (LIMIT > 0) todo = todo.slice(0, LIMIT)
console.log(`対象 ${targets.length} 本のうち、今回 ${todo.length} 本 (済み ${targets.length - todo.length} 本は飛ばす)`)
const cards = await fetchCards([...new Set(todo.map((t) => t.id))])

let calls = 0
let consecutiveErrors = 0
for (const [n, t] of todo.entries()) {
  const card = cards.get(t.id)
  const text = card ? (t.kind === "headword" ? card.phrase : card.example_en) : null
  const base = {
    id: t.id,
    kind: t.kind,
    text,
    old_path: card ? (t.kind === "headword" ? card.headword_audio_path : card.audio_path) : null,
    new_path: `${BUCKET}/${newName(t)}`,
    tries: 0,
    max_unnatural_pause_sec: null,
  }
  if (!text) {
    record({ ...base, new_path: null, status: "error", error: "phrase_cards に原稿が無い" })
    console.log(`[${n + 1}/${todo.length}] ${t.kind} ${t.id} 原稿なし`)
    continue
  }
  if (await objectExists(newName(t))) {
    record({ ...base, status: "exists" })
    console.log(`[${n + 1}/${todo.length}] ${t.kind} ${t.id} 既にあるので飛ばす (上書きしない)`)
    continue
  }
  const instructions = t.kind === "headword" ? HEADWORD_INSTRUCTIONS : EXAMPLE_INSTRUCTIONS
  let passed = false
  let worst = null
  let error = null
  for (let k = 1; k <= MAX_TRIES; k++) {
    if (calls >= MAX_CALLS) break
    calls++
    base.tries = k
    try {
      const mp3 = await tts(text, instructions)
      const bad = await findUnnaturalPauses(text, mp3)
      const maxPause = bad.length ? Math.max(...bad.map((p) => p.durationSec)) : 0
      worst = Math.round(maxPause * 100) / 100
      if (bad.length === 0) {
        await upload(newName(t), mp3)
        passed = true
        error = null
        break
      }
    } catch (e) {
      error = String(e.message || e)
    }
  }
  if (passed) {
    consecutiveErrors = 0
    record({ ...base, max_unnatural_pause_sec: worst, status: "passed" })
  } else if (error && worst === null) {
    consecutiveErrors++
    record({ ...base, new_path: null, status: "error", error })
  } else {
    consecutiveErrors = 0
    record({ ...base, new_path: null, max_unnatural_pause_sec: worst, status: "failed_pauses", ...(error ? { error } : {}) })
  }
  const last = results.find((r) => r.id === t.id && r.kind === t.kind)
  console.log(`[${n + 1}/${todo.length}] ${t.kind} ${t.id} ${last.status} (試行 ${base.tries}、切れ目 ${worst ?? "-"} 秒)${error ? " " + error : ""}`)
  if (consecutiveErrors >= MAX_CONSECUTIVE_FAILURES) {
    console.error(`${MAX_CONSECUTIVE_FAILURES} 本連続でエラーになったので止めます。`)
    break
  }
  if (calls >= MAX_CALLS) {
    console.error(`呼び出し上限 (--max ${MAX_CALLS}) に達したので止めます。`)
    break
  }
}
save()
const s = JSON.parse(fs.readFileSync(RESULT, "utf8")).summary
console.log(`完了: 合格 ${s.passed} / 既存 ${s.exists} / 切れ目で不合格 ${s.failed_pauses} / エラー ${s.error}、今回の呼び出し ${calls} 回`)
console.log(`結果: ${path.relative(ROOT, RESULT)} (DB の audio_path は書き換えていません)`)
