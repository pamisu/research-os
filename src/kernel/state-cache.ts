/**
 * A tiny cache for the read-only projection.
 *
 * A state read is expensive on a network filesystem (~1.4 s here): the audit
 * reads every contract file and seven stage gates validate the same handful of
 * YAML documents again. The workbench polls, so without a cache an open panel
 * pays that cost forever.
 *
 * Invalidation is exact for framework writes and time-bounded for everything
 * else. The kernel bumps a revision on every write it performs, so an approval
 * or a stage move is visible immediately; a file edited by hand (an editor, a
 * `git checkout`) shows up within {@link DEFAULT_TTL_MS}. Tools never read
 * through this cache — only the browser route does — so a model asking for
 * state always gets a fresh read.
 */
import type { ProjectEntry } from '../registry.js'
import type { ProjectState } from '../state.js'

/** Bumped by every kernel write; read by the cache on each request. */
let revision = 0

export function bumpRevision(): void {
  revision += 1
}

export function currentRevision(): number {
  return revision
}

export const DEFAULT_TTL_MS = 60_000

interface Entry {
  readonly revision: number
  readonly at: number
  readonly value: ProjectState
}

const cache = new Map<string, Entry>()

function keyOf(workspacePath: string, projectId: string): string {
  return `${workspacePath}\u0000${projectId}`
}

/**
 * Return a cached projection when nothing has been written since it was built
 * and it is younger than the TTL, otherwise rebuild it.
 */
export async function cachedState(
  workspacePath: string,
  entry: ProjectEntry,
  load: () => Promise<ProjectState>,
  options: { readonly ttlMs?: number; readonly now?: number } = {},
): Promise<ProjectState> {
  const ttl = options.ttlMs ?? DEFAULT_TTL_MS
  const now = options.now ?? Date.now()
  const key = keyOf(workspacePath, entry.id)
  const hit = cache.get(key)
  if (hit !== undefined && hit.revision === revision && now - hit.at < ttl) return hit.value
  const value = await load()
  cache.set(key, { revision, at: now, value })
  return value
}

/** Test seam: forget everything. */
export function resetStateCache(): void {
  cache.clear()
  revision = 0
}
