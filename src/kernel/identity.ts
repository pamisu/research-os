/**
 * Project identity: the one place a project id is allowed to change.
 *
 * The id is not a label: it is the key the registry, the ledger and every
 * `project:` field in the project share. A half-renamed project is worse than an
 * old name — the registry would point at a folder whose own `project.yaml` says
 * something else — so the rewrite happens in one function, on a human keystroke,
 * and reports every file it touched.
 *
 * Two things deliberately do not change here:
 *
 * - `ledger/events.jsonl`. History is append-only; the rows written before the
 *   rename keep the old id, and the rename appends one `project.rename` event.
 *   Rewriting them would make the ledger a second version of the conclusions.
 * - prose (descriptions, notes, paper text). A file that *mentions* the old id is
 *   reported, not edited: identity lives in `project:` fields, and a search of
 *   the body is how the human decides what the sentence meant.
 */
import { readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { dump, load } from 'js-yaml'

/** Files whose top-level `project:` field names this project. */
export const PROJECT_FIELD_FILES = [
  'claims/claims.yaml',
  'rulings/rulings.yaml',
  'lessons/lessons.yaml',
] as const

/** Directories that hold no project-id references worth reporting. */
const SKIP_DIRS = new Set([
  '.git', '.hg', '.svn', 'node_modules', '.venv', 'venv', '__pycache__',
  '.pytest_cache', 'dist', 'build', 'target', '.research-os', 'ledger',
  'other/assets', 'other/files',
])

/** Binary or generated file types: a match there is not a text reference. */
const SKIP_EXT = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.zip', '.gz', '.tar',
  '.bin', '.pt', '.pth', '.ckpt', '.npz', '.npy', '.pkl', '.parquet', '.db',
  '.sqlite', '.woff', '.woff2', '.ttf', '.ico', '.mp4',
])

const MAX_SCAN_FILES = 400
const MAX_SCAN_BYTES = 512 * 1024
const MAX_MENTIONS = 12

export interface IdentityRename {
  readonly from: string
  readonly to: string
  /** Project-relative files whose `project:` field was rewritten. */
  readonly files: string[]
  readonly projectYaml: 'rewritten' | 'missing'
  /** The title written into `project.yaml`, when the human gave one. */
  readonly title: string | null
  /**
   * Files that still contain the old id as a word (prose, JSON payloads, other
   * manifests). Reported for the human to read; never edited by the kernel.
   */
  readonly mentions: string[]
  /** `true` when the scan for mentions stopped early. */
  readonly scanTruncated: boolean
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** `project: <id>` on its own line, quoted or not. */
function projectFieldPattern(id: string): RegExp {
  return new RegExp(`^project:[ \\t]*['"]?${escapeRegExp(id)}['"]?[ \\t]*$`, 'm')
}

/**
 * Write a small identity file through a temporary name.
 *
 * `project.yaml` holds both the id and the stage; a half-written YAML is a
 * project that reads as broken on the next tool call, and a rename is exactly
 * when the file is being replaced. The fallback keeps a lost `rename(2)` (a
 * Windows volume, a file held open) from turning into a lost file.
 */
async function writeTextAtomic(path: string, text: string): Promise<void> {
  const temporary = `${path}.tmp-${String(process.pid)}`
  try {
    await writeFile(temporary, text, 'utf8')
    await rename(temporary, path)
  } catch {
    await writeFile(path, text, 'utf8')
    await unlink(temporary).catch(() => undefined)
  }
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

/** Rewrite `project.yaml` in place; returns `missing` when the file cannot be read. */
async function rewriteProjectYaml(
  root: string,
  from: string,
  to: string,
  title: string | undefined,
): Promise<'rewritten' | 'missing'> {
  const file = resolve(root, 'project.yaml')
  const text = await readText(file)
  if (text === null) return 'missing'
  const parsed = load(text)
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return 'missing'
  const doc = parsed as Record<string, unknown>
  const id = typeof doc.id === 'string' ? doc.id : from
  const next: Record<string, unknown> = {
    ...doc,
    id: to,
    // `updated` says when the file last changed; a rename does change it, while
    // `created` keeps saying when the project started under its old name.
    updated: today(),
  }
  if (title !== undefined) next.title = title
  if (typeof next.title !== 'string' || next.title.trim() === '') next.title = to
  if (typeof next.schema !== 'string') next.schema = 'research-os/v1'
  if (id !== from && id !== to) {
    // The folder already disagreed with the registry before the rename. Say so
    // through the report rather than silently replacing a third name.
    throw new Error(`project.yaml 里的 id 是 "${id}"，既不是旧名 "${from}" 也不是新名 "${to}"；先核对身份再改名`)
  }
  await writeTextAtomic(file, dump(next, { lineWidth: 120 }))
  return 'rewritten'
}

interface MentionScan {
  readonly mentions: string[]
  readonly truncated: boolean
}

function isBinaryName(name: string): boolean {
  const dot = name.lastIndexOf('.')
  if (dot < 0) return false
  return SKIP_EXT.has(name.slice(dot).toLowerCase())
}

async function scanMentions(root: string, from: string, rewritten: ReadonlySet<string>): Promise<MentionScan> {
  const pattern = new RegExp(`(^|[^a-z0-9-])${escapeRegExp(from)}([^a-z0-9-]|$)`)
  const mentions: string[] = []
  let truncated = false
  let visited = 0
  const walk = async (relative: string): Promise<void> => {
    if (truncated) return
    let entries
    try {
      entries = await readdir(resolve(root, relative), { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      if (truncated) return
      const child = relative === '' ? entry.name : `${relative}/${entry.name}`
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(child) || SKIP_DIRS.has(entry.name)) continue
        await walk(child)
        continue
      }
      if (!entry.isFile() || rewritten.has(child) || isBinaryName(entry.name)) continue
      if (visited >= MAX_SCAN_FILES) {
        truncated = true
        return
      }
      visited += 1
      const file = resolve(root, child)
      try {
        if ((await stat(file)).size > MAX_SCAN_BYTES) continue
        const text = await readFile(file, 'utf8')
        if (pattern.test(text)) mentions.push(child)
        if (mentions.length >= MAX_MENTIONS) {
          truncated = true
          return
        }
      } catch {
        // unreadable files are not identity surfaces; the audit sees them
      }
    }
  }
  await walk('')
  return { mentions, truncated }
}

/**
 * Rewrite every `project:` field that names `from` into `to`, plus the identity
 * fields of `project.yaml`. Files that do not exist are skipped: a project at the
 * frame stage has no rulings yet, and creating empty ones would be the rename
 * inventing content.
 */
export async function renameIdentity(
  root: string,
  from: string,
  to: string,
  title?: string,
): Promise<IdentityRename> {
  const rewritten: string[] = []
  const projectYaml = await rewriteProjectYaml(root, from, to, title)
  if (from === to) return {from,to,files:[],projectYaml,title:title ?? null,mentions:[],scanTruncated:false}
  const pattern = projectFieldPattern(from)
  const candidates: string[] = [...PROJECT_FIELD_FILES]
  try {
    for (const name of await readdir(resolve(root, 'decisions'))) {
      if (name.endsWith('.yaml') || name.endsWith('.yml')) candidates.push(`decisions/${name}`)
    }
  } catch {
    // no decisions directory: nothing to rewrite
  }
  for (const relative of candidates) {
    const text = await readText(resolve(root, relative))
    if (text === null || !pattern.test(text)) continue
    await writeTextAtomic(resolve(root, relative), text.replace(pattern, `project: ${to}`))
    rewritten.push(relative)
  }
  const scan = await scanMentions(root, from, new Set(rewritten))
  return {
    from,
    to,
    files: rewritten,
    projectYaml,
    title: title ?? null,
    mentions: scan.mentions,
    scanTruncated: scan.truncated,
  }
}
