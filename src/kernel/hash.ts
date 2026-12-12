/**
 * Content fingerprints for the V4 audit.
 *
 * `canonicalYamlHash` deliberately ignores key order and the fields a kernel
 * action is allowed to rewrite (`status`, `frozen`), so approving a prereg does
 * not change the hash of the scientific commitment itself. `fileSha256` is the
 * cheap run-manifest check: only declared inputs/outputs, size-capped, and
 * symlinks are never followed.
 */
import { createHash } from 'node:crypto'
import { lstat, readFile } from 'node:fs/promises'
import { isAbsolute, relative, resolve, sep } from 'node:path'

/** Files larger than this are reported as skipped, never silently hashed. */
export const MAX_HASH_BYTES = 8 * 1024 * 1024

export function sha256Text(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function canonicalValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map((item) => canonicalValue(item))
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(record).sort()) sorted[key] = canonicalValue(record[key])
    return sorted
  }
  return value
}

/** Stable JSON: object keys sorted recursively, array order preserved. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalValue(value))
}

/**
 * Hash a mapping while ignoring the named top-level fields.
 * A non-mapping value hashes its canonical JSON as-is.
 */
export function canonicalYamlHash(value: unknown, omit: readonly string[] = []): string {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const record = { ...(value as Record<string, unknown>) }
    for (const key of omit) delete record[key]
    return sha256Text(canonicalJson(record))
  }
  return sha256Text(canonicalJson(value))
}

export interface FileHash {
  readonly ok: boolean
  readonly sha256?: string
  readonly bytes?: number
  /** True when the file was deliberately not hashed (large/symlink/non-file). */
  readonly skipped?: boolean
  readonly reason?: string
}

/** Whether `path` stays inside `root` after resolution. */
export function isInside(root: string, path: string): boolean {
  if (isAbsolute(path)) return false
  const absolute = resolve(root, path)
  const rel = relative(root, absolute)
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith(`..${sep}`))
}

/** Hash one project-relative file without following symlinks or reading huge data. */
export async function fileSha256(root: string, path: string): Promise<FileHash> {
  const normalized = path.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (normalized === '' || normalized.includes('\0')) return { ok: false, reason: 'path 为空或含 NUL' }
  if (!isInside(root, normalized)) return { ok: false, reason: 'path 越出项目根' }
  try {
    const info = await lstat(resolve(root, normalized))
    if (info.isSymbolicLink()) return { ok: false, skipped: true, reason: '符号链接不哈希' }
    if (!info.isFile()) return { ok: false, skipped: true, reason: '不是普通文件' }
    if (info.size > MAX_HASH_BYTES) {
      return { ok: false, skipped: true, reason: `文件超过 ${String(MAX_HASH_BYTES)} 字节` }
    }
    const text = await readFile(resolve(root, normalized))
    return { ok: true, sha256: createHash('sha256').update(text).digest('hex'), bytes: info.size }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  }
}
