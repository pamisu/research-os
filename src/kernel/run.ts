/**
 * Run-manifest reader for the V4 reproducibility audit.
 *
 * `run.yaml` is optional: a missing manifest is a warning, never a hard error,
 * so pre-V4 projects keep advancing. When it exists, every declared input and
 * output is hashed (size-capped, no symlinks) and a mismatch is an error.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { validateText } from './schemas.js'
import { fileSha256 } from './hash.js'

export const RUN_PATH = (id: string): string => `experiments/${id}/run.yaml`

/** Only execution reports supply actual seeds. A preregistration gives a budget. */
export function reportedSeeds(doc: Record<string, unknown> | null): (number | string)[] {
  const values = Array.isArray(doc?.seeds) ? doc.seeds : []
  const seeds = new Set<number | string>()
  for (const value of [...values, doc?.seed]) {
    if (typeof value === 'number' && Number.isSafeInteger(value)) seeds.add(value)
    if (typeof value === 'string' && value.trim()) {
      const key = value.trim()
      seeds.add(String(Number(key)) === key && Number.isSafeInteger(Number(key)) ? Number(key) : key)
    }
  }
  return [...seeds]
}

export interface RunCheck {
  readonly present: boolean
  readonly verified: boolean
  readonly errors: string[]
  readonly warnings: string[]
  readonly checked: number
}

const EMPTY: RunCheck = { present: false, verified: false, errors: [], warnings: [], checked: 0 }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hashRows(data: unknown): { path: string; sha256: string }[] {
  if (!Array.isArray(data)) return []
  const rows: { path: string; sha256: string }[] = []
  for (const item of data) {
    if (!isRecord(item)) continue
    if (typeof item.path !== 'string' || typeof item.sha256 !== 'string') continue
    rows.push({ path: item.path, sha256: item.sha256.trim().toLowerCase() })
  }
  return rows
}

/** Read and verify one experiment's run manifest. Never throws. */
export async function verifyRun(root: string, id: string): Promise<RunCheck> {
  let text: string
  try {
    text = await readFile(resolve(root, RUN_PATH(id)), 'utf8')
  } catch {
    return EMPTY
  }
  const validation = validateText('run/v1', text)
  if (!validation.ok) {
    return {
      present: true,
      verified: false,
      errors: validation.errors,
      warnings: [],
      checked: 0,
    }
  }
  const data = validation.data ?? {}
  const errors: string[] = []
  const warnings: string[] = []
  if (typeof data.experiment === 'string' && data.experiment !== id) {
    errors.push(`run.yaml 的 experiment=${data.experiment} 与目录 ${id} 不一致`)
  }
  let checked = 0
  for (const [label, rows] of [['input', hashRows(data.inputs)], ['output', hashRows(data.outputs)]] as const) {
    for (const row of rows) {
      if (!row.path.startsWith(`experiments/${id}/`)) {
        errors.push(`${label} ${row.path} 不在 experiments/${id}/ 内`)
        continue
      }
      const actual = await fileSha256(root, row.path)
      if (!actual.ok) {
        if (actual.skipped === true) warnings.push(`${label} ${row.path} 未校验：${actual.reason ?? '跳过'}`)
        else errors.push(`${label} ${row.path} 不可读：${actual.reason ?? '未知原因'}`)
        continue
      }
      checked += 1
      if (actual.sha256 !== row.sha256) {
        errors.push(`${label} ${row.path} 哈希不符（声明 ${row.sha256.slice(0, 12)}…，实际 ${(actual.sha256 ?? '').slice(0, 12)}…）`)
      }
    }
  }
  return {
    present: true,
    verified: errors.length === 0,
    errors,
    warnings,
    checked,
  }
}

/** Short UI/state projection of a run check. */
export interface RunSummary {
  readonly present: boolean
  readonly verified: boolean
  readonly checked: number
  readonly errors: string[]
}
