#!/usr/bin/env node
// scripts/bundled-audio-manifest.json の音声を public/audio/ に落とす（公開バケットなので鍵は不要）。
// app/data/phrases.json と manifest は Supabase から書き出し済みのものを使う。
//   node scripts/fetch-bundled-audio.mjs
import { readFile, writeFile, access, mkdir } from 'node:fs/promises'
import path from 'node:path'

const BASE = 'https://ybfdlsjuscgspkcgwist.supabase.co/storage/v1/object/public/'
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const dir = path.join(root, 'public', 'audio')
await mkdir(dir, { recursive: true })
const list = JSON.parse(await readFile(path.join(root, 'scripts', 'bundled-audio-manifest.json'), 'utf8'))
const exists = async (p) => { try { await access(p); return true } catch { return false } }

let done = 0, skipped = 0
const failed = []
const queue = [...list]
async function worker() {
  while (queue.length) {
    const t = queue.shift()
    const dest = path.join(dir, t.file)
    if (await exists(dest)) { skipped++; continue }
    try {
      const res = await fetch(BASE + t.path, { signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error(String(res.status))
      await writeFile(dest, Buffer.from(await res.arrayBuffer()))
      done++
    } catch (e) { failed.push(`${t.file}: ${e.message}`) }
  }
}
await Promise.all(Array.from({ length: 8 }, worker))
console.log(`取得 ${done} / 既存 ${skipped} / 失敗 ${failed.length}`)
if (failed.length) { console.log(failed.join('\n')); process.exit(1) }
