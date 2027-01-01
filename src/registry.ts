/**
 * Workspace-level project registry.
 *
 * The registry is not a cache: it is the only list of projects the workbench
 * and the agent tools will address. A project root is a path relative to the
 * workspace, so a workspace may itself be one project (`.`) or contain several
 * disjoint project folders. No code in this file knows a specific project.
 */
import { mkdir, readFile, readdir, realpath, rename, rm, stat, unlink, writeFile, lstat } from 'node:fs/promises'
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { dump, load } from 'js-yaml'

export const REGISTRY_DIR = '.research-os'
export const REGISTRY_FILE = 'registry.yaml'
export const REGISTRY_PATH = `${REGISTRY_DIR}/${REGISTRY_FILE}`
export const LEGACY_REGISTRY_PATH = 'research/projects.yaml'
export const PROJECT_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/

export type Lifecycle = 'adopting' | 'active'

export interface ProjectEntry {
  readonly id: string
  readonly root: string
  readonly title?: string
  readonly lifecycle: Lifecycle
  readonly created?: string
  readonly demo?: boolean
  readonly legacy?: boolean
  /** Archived projects stay registered (files untouched) but leave the active list. */
  readonly archived?: boolean
}

export interface ProjectInfo extends ProjectEntry {
  readonly title: string
  readonly stage: string
  readonly broken?: boolean
}

export interface WorkspaceInfo {
  readonly id: string
  readonly path: string
  readonly title: string
  readonly current?: boolean
}

export interface RegistryRead {
  readonly entries: ProjectEntry[]
  readonly source: 'new' | 'legacy' | 'none'
  readonly path: string
  readonly warnings: string[]
  /** False when a write would discard an unparsed row or an unreadable file. */
  readonly valid: boolean
}

export interface RootInfo {
  /** POSIX-style path relative to the workspace; `.` for the workspace itself. */
  readonly root: string
  readonly absolute: string
  readonly exists: boolean
  readonly empty: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && PROJECT_ID_RE.test(value)
}

/** Parse one registry entry, dropping a malformed row instead of guessing. */
function normalizeEntry(value: unknown, legacy: boolean): ProjectEntry | null {
  if (!isRecord(value) || !isProjectId(value.id)) return null
  const id = value.id
  const root = typeof value.root === 'string' && value.root.trim() !== ''
    ? value.root.trim()
    : legacy ? `research/${id}` : ''
  if (root === '') return null
  const lifecycle: Lifecycle = value.lifecycle === 'adopting' ? 'adopting' : 'active'
  return {
    id,
    root: root.replace(/\\/g, '/').replace(/^\.\/+/, ''),
    ...(typeof value.title === 'string' && value.title.trim() !== '' ? { title: value.title.trim() } : {}),
    lifecycle: legacy ? 'active' : lifecycle,
    ...(typeof value.created === 'string' ? { created: value.created } : {}),
    ...(value.demo === true ? { demo: true } : {}),
    ...(legacy || value.legacy === true ? { legacy: true } : {}),
    ...(value.archived === true ? { archived: true } : {}),
  }
}

export function normalizeEntries(value: unknown, legacy: boolean, warnings: string[]): { entries: ProjectEntry[]; valid: boolean } {
  const raw = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.projects) ? value.projects : null
  if (raw === null) {
    warnings.push('registry has no projects array')
    return { entries: [], valid: false }
  }
  const entries: ProjectEntry[] = []
  let valid = true
  for (const row of raw) {
    const entry = normalizeEntry(row, legacy)
    if (entry === null) {
      warnings.push('skipped a malformed project entry')
      valid = false
      continue
    }
    if (entries.some((candidate) => candidate.id === entry.id)) {
      warnings.push(`duplicate project id: ${entry.id}`)
      valid = false
      continue
    }
    entries.push(entry)
  }
  return { entries, valid }
}

/**
 * Read the workspace registry. A missing new registry falls back to the old
 * `research/projects.yaml` list without writing anything; the first mutation
 * persists the migrated entries into the new location.
 */
export async function readRegistry(workspacePath: string): Promise<RegistryRead> {
  const path = resolve(workspacePath, REGISTRY_PATH)
  try {
    const text = await readFile(path, 'utf8')
    const value = load(text)
    const warnings: string[] = []
    if (!isRecord(value) && !Array.isArray(value)) warnings.push('registry is not a mapping or list')
    const normalized = normalizeEntries(value, false, warnings)
    return { entries: normalized.entries, source: 'new', path, warnings, valid: normalized.valid }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      return {
        entries: [],
        source: 'new',
        path,
        warnings: [`registry unreadable: ${error instanceof Error ? error.message : String(error)}`],
        valid: false,
      }
    }
  }

  const legacyPath = resolve(workspacePath, LEGACY_REGISTRY_PATH)
  try {
    const text = await readFile(legacyPath, 'utf8')
    const warnings: string[] = ['using legacy research/projects.yaml; the next project write migrates it']
    const value = load(text)
    const normalized = normalizeEntries(value, true, warnings)
    return { entries: normalized.entries, source: 'legacy', path: legacyPath, warnings, valid: normalized.valid }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      return {
        entries: [],
        source: 'legacy',
        path: legacyPath,
        warnings: [`legacy registry unreadable: ${error instanceof Error ? error.message : String(error)}`],
        valid: false,
      }
    }
  }
  return { entries: [], source: 'none', path, warnings: [], valid: true }
}

/** Persist the registry; a failed atomic rename falls back to a direct write. */
export async function writeRegistry(workspacePath: string, entries: readonly ProjectEntry[]): Promise<void> {
  const path = resolve(workspacePath, REGISTRY_PATH)
  await mkdir(dirname(path), { recursive: true })
  const payload = dump({
    version: 1,
    projects: entries.map((entry) => ({
      id: entry.id,
      root: entry.root,
      ...(entry.title === undefined ? {} : { title: entry.title }),
      lifecycle: entry.lifecycle,
      ...(entry.created === undefined ? {} : { created: entry.created }),
      ...(entry.demo === true ? { demo: true } : {}),
      ...(entry.legacy === true ? { legacy: true } : {}),
      ...(entry.archived === true ? { archived: true } : {}),
    })),
  }, { lineWidth: 120 })
  const temporary = `${path}.tmp-${String(process.pid)}`
  try {
    await writeFile(temporary, payload, 'utf8')
    await rename(temporary, path)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'EXDEV') {
      await writeFile(path, payload, 'utf8')
      return
    }
    throw error
  }
}

function isInside(parent: string, child: string): boolean {
  return child === parent || child.startsWith(parent.endsWith(sep) ? parent : parent + sep)
}

/** Find the closest existing parent, canonicalizing it before creation. */
async function canonicalParent(target: string): Promise<string> {
  let current = dirname(target)
  for (;;) {
    try {
      return await realpath(current)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      const parent = dirname(current)
      if (parent === current) throw error
      current = parent
    }
  }
}

/**
 * Validate and normalize a project root. Existing paths are realpath-checked;
 * absent paths are checked through their closest existing parent, so a path
 * cannot escape the workspace through `..` or a symlink.
 */
export async function normalizeProjectRoot(workspacePath: string, rawRoot: string): Promise<RootInfo> {
  const workspace = await realpath(workspacePath)
  const value = rawRoot.trim().replace(/\\/g, '/')
  if (value.includes('\0')) throw new Error('project root contains NUL')
  if (isAbsolute(value)) throw new Error('project root must be relative to the workspace')
  const absolute = resolve(workspace, value === '' ? '.' : value)
  const rel = relative(workspace, absolute).replace(/\\/g, '/') || '.'
  if (rel === '..' || rel.startsWith('../') || isAbsolute(rel)) {
    throw new Error('project root escapes the workspace')
  }
  if (rel === REGISTRY_DIR || rel.startsWith(`${REGISTRY_DIR}/`)) {
    throw new Error(`project root cannot be inside ${REGISTRY_DIR}/`)
  }

  let info
  try {
    info = await lstat(absolute)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    const parent = await canonicalParent(absolute)
    if (!isInside(workspace, parent)) throw new Error('project root escapes the workspace through a symlink')
    return { root: rel, absolute, exists: false, empty: true }
  }

  if (info.isSymbolicLink()) throw new Error('project root cannot be a symbolic link')
  if (!info.isDirectory()) throw new Error('project root must be a directory')
  const canonical = await realpath(absolute)
  if (!isInside(workspace, canonical)) throw new Error('project root escapes the workspace through a symlink')
  let entries
  try {
    entries = await readdir(canonical)
  } catch (error) {
    throw new Error(`cannot read project root: ${error instanceof Error ? error.message : String(error)}`)
  }
  return { root: rel, absolute: canonical, exists: true, empty: entries.length === 0 }
}

/** Whether two relative roots are equal or one contains the other. */
export function rootsOverlap(left: string, right: string): boolean {
  if (left === '.' || right === '.') return true
  return left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`)
}

/** Refuse a root that overlaps an existing registration. */
export function assertRootAvailable(entries: readonly ProjectEntry[], root: string, id?: string): void {
  for (const entry of entries) {
    if (entry.id === id) continue
    if (rootsOverlap(entry.root, root)) {
      throw new ProjectConflictError(`项目根与已登记项目 ${entry.id}（${entry.root}）重叠`)
    }
  }
}

export class ProjectConflictError extends Error {}

/** Count the files and bytes under a directory, for the removal receipt. */
async function treeSize(absolute: string): Promise<{ files: number; bytes: number }> {
  let files = 0
  let bytes = 0
  const walk = async (dir: string): Promise<void> => {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const child = resolve(dir, entry.name)
      if (entry.isDirectory()) await walk(child)
      else if (entry.isFile()) {
        files += 1
        try {
          bytes += (await stat(child)).size
        } catch {
          // an unreadable file still gets deleted; it just is not counted
        }
      }
    }
  }
  await walk(absolute)
  return { files, bytes }
}

export interface RemovedProject {
  readonly id: string
  readonly root: string
  /** Whether the project folder still existed at removal. */
  readonly directoryExisted: boolean
  /** Files and bytes deleted with the folder; zero when it was already gone. */
  readonly files: number
  readonly bytes: number
}

/**
 * Remove one registered project: its folder, its registry row and its adoption
 * records. Called only from a command handler, so it runs on a human keystroke.
 *
 * Fail-closed on the three ways a deletion can go wrong: a `root: .`
 * registration is the workspace itself and is refused outright; a root that no
 * longer resolves the way it was registered (a symlink appeared, the path
 * escaped) refuses and keeps the row; a folder that is simply gone removes the
 * row alone.
 */
export async function removeProject(workspacePath: string, entry: ProjectEntry): Promise<RemovedProject> {
  if (entry.root === '.') throw new Error('不能删除：root 为 . 的项目就是整个工作区')
  const info = await normalizeProjectRoot(workspacePath, entry.root)
  let files = 0
  let bytes = 0
  if (info.exists) {
    const size = await treeSize(info.absolute)
    files = size.files
    bytes = size.bytes
    await rm(info.absolute, { recursive: true, force: true })
  }
  await rm(resolve(workspacePath, REGISTRY_DIR, 'adoption', entry.id), { recursive: true, force: true })
  const remaining = (await readRegistry(workspacePath)).entries.filter((item) => item.id !== entry.id)
  await writeRegistry(workspacePath, remaining)
  return { id: entry.id, root: entry.root, directoryExisted: info.exists, files, bytes }
}

export interface MovedProject {
  readonly id: string
  readonly from: string
  readonly to: string
}

/**
 * Move one registered project folder and keep the registry pointing at it.
 *
 * Renaming the id and moving the folder are two different promises: the id is
 * what the ledger, the decisions and the human type; the root is where the files
 * are. Doing the move through this function is what keeps the two in step — a
 * bare `mv` leaves a registration pointing at a folder that no longer exists,
 * which the workbench reports as a broken project until someone fixes the file.
 *
 * Fail-closed: the folder moves first and the registry is written second; when
 * the write fails the folder is moved back, so a failed move does not leave a
 * registry row pointing at the old, now-empty path.
 */
export async function moveProject(
  workspacePath: string,
  entry: ProjectEntry,
  rawRoot: string,
): Promise<MovedProject> {
  const read = await readRegistry(workspacePath)
  const info = await normalizeProjectRoot(workspacePath, entry.root)
  if (!info.exists) throw new Error(`项目目录不存在：${entry.root}`)
  const target = await normalizeProjectRoot(workspacePath, rawRoot)
  if (target.exists) throw new Error(`目标已存在：${target.root}。搬到新目录请给它一个还不存在的路径`)
  if (target.root === info.root) throw new Error('新旧目录相同')
  if (rootsOverlap(info.root, target.root)) {
    throw new Error(`目标在项目目录里面：${target.root}。项目不能搬进自己`)
  }
  assertRootAvailable(read.entries, target.root, entry.id)
  await mkdir(dirname(target.absolute), { recursive: true })
  await rename(info.absolute, target.absolute)
  try {
    await writeRegistry(workspacePath, read.entries.map((item) => (
      item.id === entry.id ? { ...item, root: target.root } : item
    )))
  } catch (error) {
    // The registry write is the second half of the move. Putting the folder back
    // is the only chance to keep the row and the files in agreement, so when the
    // rollback fails too the error has to say where the folder actually is.
    try {
      await rename(target.absolute, info.absolute)
    } catch (rollback) {
      const reason = rollback instanceof Error ? rollback.message : String(rollback)
      throw new Error(`登记表写失败，目录回滚也失败：目录现在在 ${target.root}，登记表仍写 ${info.root}。先手工把 registry.yaml 的 root 改成 ${target.root}（或把目录挪回 ${info.root}）。回滚错误：${reason}`)
    }
    throw error
  }
  return { id: entry.id, from: info.root, to: target.root }
}

/** Resolve a registry-relative root to an absolute path, rejecting escapes. */
export function projectRootPath(workspacePath: string, root: string): string {
  const absolute = resolve(workspacePath, root)
  const rel = relative(resolve(workspacePath), absolute)
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error('project root escapes the workspace')
  }
  return absolute
}

/** Read a project's `project.yaml`; null means absent, unreadable, or non-mapping. */
export async function readProjectYaml(root: string): Promise<Record<string, unknown> | null> {
  try {
    const value = load(await readFile(resolve(root, 'project.yaml'), 'utf8'))
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

/** Project list for the switcher: registered entries only, with broken roots visible. */
export async function listProjects(workspacePath: string, read: RegistryRead): Promise<ProjectInfo[]> {
  const projects: ProjectInfo[] = []
  for (const entry of read.entries) {
    let root: string
    try {
      root = (await normalizeProjectRoot(workspacePath, entry.root)).absolute
    } catch {
      projects.push({
        ...entry,
        title: entry.title ?? entry.id,
        stage: 'survey',
        broken: true,
      })
      continue
    }
    const project = await readProjectYaml(root)
    const stage = typeof project?.stage === 'string' ? project.stage : 'survey'
    const title = entry.title ?? (typeof project?.title === 'string' ? project.title : entry.id)
    projects.push({
      ...entry,
      title,
      stage,
      ...(project === null ? { broken: true } : {}),
    })
  }
  return projects
}

/** Suggested ASCII id from a folder name; the client may override it. */
export function suggestId(root: string): string {
  const name = root === '.' ? '' : basename(root)
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return slug === '' ? '' : slug
}

/** Whether a directory exists (used by repair and tests). */
export async function directoryExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}
