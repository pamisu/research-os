/**
 * One artifact glob expander, shared by the gate and the audit.
 *
 * Two shapes are in use: a whole-segment star (the experiment prereg pattern)
 * and a star inside a segment (the comparison card pattern). The audit had its
 * own copy that only understood the first, so a card bound to a partial-star
 * path was never checked against its writing card — the check silently ran on
 * a literal path that never exists.
 */
import { readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
async function exists(path) {
    try {
        return (await stat(path)).isFile();
    }
    catch {
        return false;
    }
}
function segmentMatcher(segment) {
    const body = segment
        .split('*')
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*');
    return new RegExp(`^${body}$`);
}
/**
 * Expand one artifact pattern against a project.
 *
 * The table uses two shapes: a whole-segment star (the experiment prereg
 * pattern) and a star inside a segment (the comparison card pattern). The old implementation
 * only understood the first, and silently returned an empty list for the
 * second, which read as "the artifact is missing" no matter how many files the
 * author had written.
 */
export async function expandPattern(dir, pattern) {
    if (!pattern.includes('*'))
        return (await exists(resolve(dir, pattern))) ? [pattern] : [];
    const segments = pattern.split('/');
    let current = [''];
    for (const segment of segments) {
        const next = [];
        if (!segment.includes('*')) {
            for (const base of current)
                next.push(base === '' ? segment : `${base}/${segment}`);
            current = next;
            continue;
        }
        const matcher = new RegExp(`^${segment.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`);
        for (const base of current) {
            let names = [];
            try {
                names = await readdir(resolve(dir, base));
            }
            catch {
                names = [];
            }
            for (const name of names) {
                // `_targets.yaml` and friends are indexes for a directory, not members
                // of it: a leading underscore means "meta", so the artifact pattern in
                // the gate table matches only the real artifacts.
                if (name.startsWith('_') || name.startsWith('.'))
                    continue;
                if (!matcher.test(name))
                    continue;
                next.push(base === '' ? name : `${base}/${name}`);
            }
        }
        current = next;
    }
    const found = [];
    for (const relative of current) {
        if (await exists(resolve(dir, relative)))
            found.push(relative);
    }
    return found.sort();
}
/** Directory listing used by callers that need names, not paths. */
export async function listNames(dir) {
    try {
        return await readdir(dir);
    }
    catch {
        return [];
    }
}
