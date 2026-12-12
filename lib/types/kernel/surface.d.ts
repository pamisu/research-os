/** The controlled surface, as project-relative globs. This is the only copy. */
export declare const CONTROLLED_PATTERNS: readonly string[];
/** Human labels used in denial messages and in the docs. */
export declare const CONTROLLED_LABELS: Readonly<Record<string, string>>;
/**
 * Normalize a path to the project-relative POSIX form the patterns match.
 * Returns `null` for anything that escapes (absolute, `..`, NUL) so callers
 * cannot accidentally treat a rejected path as a relative one.
 */
export declare function normalizeRel(path: string): string | null;
/** The matching controlled glob, or `undefined` when the path is free. */
export declare function controlledPattern(relPath: string): string | undefined;
/** Whether a project-relative path is on the controlled surface. */
export declare function isControlled(relPath: string): boolean;
/**
 * Workspace-level framework metadata, relative to the workspace. Not a project
 * root, so it is classified separately — but a raw tool rewriting the registry
 * would register a project the read-only UI cannot offer, which is the same
 * bypass the project surface guards.
 */
export declare const WORKSPACE_CONTROLLED_PATTERNS: readonly string[];
/** Whether a workspace-relative path is framework metadata. */
export declare function isWorkspaceControlled(relPath: string): boolean;
/**
 * The controlled surface the kernel itself owns: members a skill may never
 * write, only the kernel (a decision resolution, a stage advance) or a ledger
 * append can. Declared here so `write.ts` does not keep a second copy.
 */
export declare const KERNEL_OWNED_PATTERNS: readonly string[];
/** The kernel-owned glob a project-relative path matches, when it does. */
export declare function kernelOwnedPattern(relPath: string): string | undefined;
/** One registered project root: `root` is absolute. */
export interface ProjectRoot {
    readonly id: string;
    readonly root: string;
}
export type Classification = {
    readonly kind: 'outside';
} | {
    readonly kind: 'free';
    readonly rel: string;
    readonly root: string;
    readonly project: string;
} | {
    readonly kind: 'controlled';
    readonly rel: string;
    readonly root: string;
    readonly project: string;
    readonly pattern: string;
};
/**
 * Classify one absolute path against a single project root. A path outside the
 * root is `outside` — the gate never guesses which project a loose file belongs
 * to.
 */
export declare function classify(root: string, absPath: string): Classification;
/**
 * Classify against every registered root, preferring the deepest match so a
 * project nested inside another project's folder is classified by its own
 * rules.
 */
export declare function classifyAgainst(roots: readonly ProjectRoot[], absPath: string): Classification;
/** The fixed denial text; tests assert on it, so it lives here. */
export declare function denialText(rel: string): string;
