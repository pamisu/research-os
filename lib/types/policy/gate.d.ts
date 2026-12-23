import type { ProjectRoot } from '../kernel/surface.js';
export type GateCode = 'ROS_CONTROLLED_SURFACE' | 'ROS_CONTROLLED_SHELL' | 'ROS_WORKSPACE_METADATA';
export type Verdict = {
    readonly kind: 'allow';
} | {
    readonly kind: 'deny';
    readonly reason: string;
    readonly code: GateCode;
    /** The absolute path that was refused, so the caller can log it. */
    readonly target?: string;
};
/** Where the call is running: the workspace and its registered project roots. */
export interface GateScope {
    readonly workspacePath: string;
    readonly roots: readonly ProjectRoot[];
    /** Limit detected command outputs to the project selected by the host. */
    readonly writeRoot?: string;
}
export interface InspectInput {
    readonly name: string;
    readonly args: unknown;
    readonly scope: GateScope;
}
/**
 * Resolve symlinks in the longest existing prefix of a path.
 *
 * A gate that compares the lexical path misses `other/link/claims.yaml` where
 * `other/link -> ../claims`: the text never mentions `claims/`, the write does.
 * The nearest existing ancestor is enough, because a file that does not exist
 * cannot be a symlink.
 */
export declare function canonicalTarget(absolute: string): string;
/** Verdict for one `write`/`edit` target: project surface plus workspace metadata. */
export declare function inspectPath(scope: GateScope, absolute: string): Verdict;
/**
 * Every path a shell command would write, as raw strings. Precision matters
 * here: flagging a read-only `cp` or a `grep` would train the caller to route
 * around the gate instead of asking for a permit.
 */
export declare function shellWriteTargets(command: string): string[];
/** Inspect one tool call. Pure: the caller supplies the resolved scope. */
export declare function inspect(input: InspectInput): Verdict;
