#!/usr/bin/env node
/**
 * Measure the sentence-length distribution of a text.
 *
 * The voice rule is "write sentences like the paper paragraphs you imitate",
 * so the limit comes from a corpus, not from this file. Point this at
 * other/assets/voice-examples.md to get the baseline, and at a draft to see
 * whether it sits inside the baseline.
 *
 * Usage:
 *   node scripts/voice-calibrate.mjs other/assets/voice-examples.md
 *   node scripts/voice-calibrate.mjs other/assets/voice-examples.md plan.md
 *   node scripts/voice-calibrate.mjs . --json
 */
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { lengthBaseline, sentenceLengths } from '../lib/types/kernel/style.js'

const args = process.argv.slice(2)
const json = args.includes('--json')
const paths = args.filter((arg) => !arg.startsWith('--'))
if (paths.length === 0) {
  console.error('usage: node scripts/voice-calibrate.mjs <file-or-dir> [...] [--json]')
  process.exit(2)
}

const EXTENSIONS = new Set(['.md', '.markdown', '.txt', '.tex'])
const SKIP = new Set(['.git', 'node_modules', 'dist', 'lib', 'other/files', 'docs', 'packages', 'test', 'scripts', '.research', '.research-os'])

async function collect(path, out) {
  let info
  try {
    info = await (await import('node:fs/promises')).stat(path)
  } catch {
    console.error(`skip missing: ${path}`)
    return
  }
  if (info.isFile()) {
    if (EXTENSIONS.has(path.slice(path.lastIndexOf('.')).toLowerCase())) out.push(path)
    return
  }
  const entries = await readdir(path, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue
    await collect(join(path, entry.name), out)
  }
}

function percentile(values, at) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((left, right) => left - right)
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(at * sorted.length) - 1))
  return sorted[index]
}

const files = []
for (const path of paths) await collect(resolve(path), files)
if (files.length === 0) {
  console.error('no .md/.txt/.tex files found')
  process.exit(2)
}

const rows = []
for (const file of files) {
  const text = await readFile(file, 'utf8')
  const lengths = sentenceLengths(text, file)
  if (lengths.length === 0) continue
  rows.push({
    file: relative(process.cwd(), file),
    sentences: lengths.length,
    median: percentile(lengths, 0.5),
    p75: percentile(lengths, 0.75),
    p90: percentile(lengths, 0.9),
    max: Math.max(...lengths),
    over60: lengths.filter((length) => length > 60).length,
    baseline: lengthBaseline(text, relative(process.cwd(), file), file) ?? null,
  })
}

if (json) {
  console.log(JSON.stringify({ files: rows.length, rows }, null, 2))
  process.exit(0)
}

for (const row of rows) {
  console.log(`${row.file}`)
  console.log(`  句数 ${String(row.sentences)}｜中位 ${String(row.median)} 字｜p75 ${String(row.p75)}｜p90 ${String(row.p90)}｜最长 ${String(row.max)}｜超过 60 字 ${String(row.over60)} 句`)
}

// When a corpus and a draft are both named, say whether the draft fits. The
// draft is the last path on the command line: that is the one being judged.
if (rows.length >= 2) {
  const draft = rows[rows.length - 1]
  const corpus = rows.slice(0, -1).reduce((best, row) => (row.sentences > best.sentences ? row : best), rows[0])
  const verdict = draft.p90 <= corpus.p90 * 1.5 ? '在示例范围内' : '超出示例：p90 超过示例的 1.5 倍'
  console.log(`\n对照：${draft.file} 的 p90 ${String(draft.p90)} 字，示例 ${corpus.file} 的 p90 ${String(corpus.p90)} 字 → ${verdict}`)
}
