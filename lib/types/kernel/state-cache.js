/** Bumped by every kernel write; read by the cache on each request. */
let revision = 0;
export function bumpRevision() {
    revision += 1;
}
export function currentRevision() {
    return revision;
}
export const DEFAULT_TTL_MS = 60_000;
const cache = new Map();
function keyOf(workspacePath, projectId) {
    return `${workspacePath}\u0000${projectId}`;
}
/**
 * Return a cached projection when nothing has been written since it was built
 * and it is younger than the TTL, otherwise rebuild it.
 */
export async function cachedState(workspacePath, entry, load, options = {}) {
    const ttl = options.ttlMs ?? DEFAULT_TTL_MS;
    const now = options.now ?? Date.now();
    const key = keyOf(workspacePath, entry.id);
    const hit = cache.get(key);
    if (hit !== undefined && hit.revision === revision && now - hit.at < ttl)
        return hit.value;
    const value = await load();
    cache.set(key, { revision, at: now, value });
    return value;
}
/** Test seam: forget everything. */
export function resetStateCache() {
    cache.clear();
    revision = 0;
}
