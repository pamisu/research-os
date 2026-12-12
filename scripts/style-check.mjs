#!/usr/bin/env node
/**
 * Deterministic prose style check for research contract files.
 *
 * Usage:
 *   node scripts/style-check.mjs route-card.md literature/survey.md
 *   node scripts/style-check.mjs . --json
 *   node scripts/style-check.mjs . --strict
 *
 * The rules are heuristics (see src/kernel/style.ts). Warnings do not block a
 * gate; --strict makes the command exit 1 so it can be used in a shell loop.
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { checkStyle, lengthBaseline } from '../lib/types/kernel/style.js'

const args = process.argv.slice(2)
const json = args.includes('--json')
const strict = args.includes('--strict')
// --baseline <file> compares every draft's sentence lengths with the example
// paragraphs. Without it the length rule has no corpus to stand on, and the
// report says so rather than quoting a limit this package invented.
const baselineIndex = args.indexOf('--baseline')
const baselinePath = baselineIndex >= 0 ? args[baselineIndex + 1] : undefined
const paths = args.filter((arg, index) => !arg.startsWith('--') && !(baselineIndex >= 0 && index === baselineIndex + 1))

let baseline
if (baselinePath !== undefined) {
  const text = await readFile(resolve(baselinePath), 'utf8').catch(() => null)
  baseline = text === null ? undefined : lengthBaseline(text, baselinePath)
  if (baseline === undefined) {
    console.error(`baseline unusable (missing or fewer than 8 sentences): ${baselinePath}`)
    process.exit(2)
  }
}
if (paths.length === 0) {
  console.error('usage: node scripts/style-check.mjs <file-or-dir> [...] [--json] [--strict]')
  process.exit(2)
}

const EXTENSIONS = new Set(['.md', '.markdown', '.tex'])
const SKIP = new Set(['.git', 'node_modules', 'dist', 'lib', 'other/files', 'docs', 'packages', 'test', 'scripts', '.research', '.research-os'])

async function collect(path, out) {
  const info = await stat(path).catch(() => null)
  if (info === null) {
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

const files = []
for (const path of paths) await collect(resolve(path), files)
if (files.length === 0) {
  console.error('no .md/.tex files found')
  process.exit(2)
}

const reports = []
for (const file of files) {
  const text = await readFile(file, 'utf8')
  const report = checkStyle(text, { path: file, ...(baseline === undefined ? {} : { baseline }) })
  if (report.issues.length === 0) continue
  reports.push({ file: relative(process.cwd(), file), ...report })
}

if (json) {
  console.log(JSON.stringify({ files: reports.length, issues: reports.reduce((sum, item) => sum + item.issues.length, 0), reports }, null, 2))
} else {
  for (const report of reports) {
    const profile = report.lengths
    const shape = profile === undefined
      ? ''
      : ` 句长中位 ${String(profile.median)}、p90 ${String(profile.p90)}${baseline === undefined ? '' : `（示例 p90 ${String(baseline.p90)}）`}`
    console.log(`\n${report.file}  (${String(report.issues.length)} issues, ${String(report.paragraphs)} paragraphs${shape})`)
    for (const issue of report.issues) {
      console.log(`  L${String(issue.line)}  ${issue.code}  ${issue.message}`)
      console.log(`        ${issue.fix}`)
      console.log(`        > ${issue.excerpt}`)
    }
  }
  const total = reports.reduce((sum, item) => sum + item.issues.length, 0)
  // Report what was read, not what had issues: "0 files, 0 issues" for a clean
  // file reads like nothing was checked.
  console.log(`\n${String(files.length)} files, ${String(total)} style issues`)
}
process.exitCode = strict && reports.length > 0 ? 1 : 0
