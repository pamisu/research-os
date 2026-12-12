#!/usr/bin/env node
/**
 * Recompute the hashes the fixtures declare about themselves.
 *
 * A fixture is a project that passes its gate, so it carries hashes: `run.yaml`
 * declares the digest of every input and output, and a frozen `prereg.yaml`
 * declares the digest of the commitment it encodes. Editing a fixture file
 * without updating those declarations breaks the gate in a way that looks like a
 * schema bug. This script puts them back in sync.
 *
 * It never touches a real project: only `evals/fixtures/*` and `demo/*`.
 *
 * Usage: node scripts/refresh-fixture-hashes.mjs [--check]
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { load, dump } from 'js-yaml'
import { canonicalYamlHash } from '../lib/types/kernel/hash.js'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = resolve(here, '..')
const check = process.argv.includes('--check')

const roots = []
for (const base of [join(pkg, 'evals/fixtures')]) {
  for (const name of await readdir(base).catch(() => [])) roots.push(join(base, name))
}

const fileSha = async (path) => createHash('sha256').update(await readFile(path)).digest('hex')
let changed = 0
let stale = 0

for (const root of roots) {
  for (const id of await readdir(join(root, 'experiments')).catch(() => [])) {
    const dir = join(root, 'experiments', id)
    const preregPath = join(dir, 'prereg.yaml')
    try {
      const parsed = load(await readFile(preregPath, 'utf8'))
      if (parsed !== null && typeof parsed === 'object' && parsed.frozen !== undefined) {
        const expected = canonicalYamlHash(parsed, ['status', 'frozen'])
        if (parsed.frozen.sha256 !== expected) {
          if (check) {
            stale += 1
            console.log(`STALE ${relative(pkg, preregPath)}: frozen.sha256`)
          } else {
            parsed.frozen = { ...parsed.frozen, sha256: expected }
            await writeFile(preregPath, dump(parsed, { lineWidth: 120 }), 'utf8')
            changed += 1
          }
        }
      }
    } catch {
      // no prereg, nothing to freeze
    }

    const runPath = join(dir, 'run.yaml')
    let runText = null
    try {
      runText = await readFile(runPath, 'utf8')
    } catch {
      continue
    }
    const run = load(runText)
    if (run === null || typeof run !== 'object') continue
    let touched = false
    for (const key of ['inputs', 'outputs']) {
      const rows = Array.isArray(run[key]) ? run[key] : []
      for (const row of rows) {
        if (row === null || typeof row !== 'object' || typeof row.path !== 'string') continue
        let actual
        try {
          actual = await fileSha(join(root, row.path))
        } catch {
          continue
        }
        if (row.sha256 !== actual) {
          if (check) {
            stale += 1
            console.log(`STALE ${relative(pkg, runPath)}: ${key} ${row.path}`)
          } else {
            row.sha256 = actual
            touched = true
          }
        }
      }
    }
    if (touched) {
      await writeFile(runPath, dump(run, { lineWidth: 120 }), 'utf8')
      changed += 1
    }
  }
}

if (check) {
  console.log(stale === 0 ? 'fixtures consistent' : `${String(stale)} stale declarations`)
  process.exit(stale === 0 ? 0 : 1)
}
console.log(`refreshed ${String(changed)} file(s)`)
