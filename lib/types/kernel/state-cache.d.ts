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
import type { ProjectEntry } from '../registry.js';
import type { ProjectState } from '../state.js';
export declare function bumpRevision(): void;
export declare function currentRevision(): number;
export declare const DEFAULT_TTL_MS = 60000;
/**
 * Return a cached projection when nothing has been written since it was built
 * and it is younger than the TTL, otherwise rebuild it.
 */
export declare function cachedState(workspacePath: string, entry: ProjectEntry, load: () => Promise<ProjectState>, options?: {
    readonly ttlMs?: number;
    readonly now?: number;
}): Promise<ProjectState>;
/** Test seam: forget everything. */
export declare function resetStateCache(): void;
