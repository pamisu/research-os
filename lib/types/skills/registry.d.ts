export declare const MAX_HUMAN_SKILLS = 7;
export declare const MAX_BODY_LINES = 120;
/**
 * The exact registered catalog size; a test locks it.
 *
 * Seven human-invocable skills plus one maintenance skill. `ros-check` joined
 * in 2026-12-10 as a read-only prose check the human fires by hand: it has no
 * output, so it cannot be folded into a stage skill without arming a write.
 * `ros-rebuild` is not
 * typed by a human: `/ros-project rebuild|adopt` arms it, because reorganising a
 * whole project is a different authority class from producing one stage (see
 * docs/permission-model.md). It does not count against MAX_HUMAN_SKILLS.
 */
export declare const EXPECTED_SKILL_COUNT = 8;
/** Shared on-demand procedure documents, outside any skill directory. */
export declare const REFERENCES_DIR = "references";
/** A primary skill may point at this many reference documents. */
export declare const MAX_REFERENCES = 8;
/**
 * There is no sub-skill tier: a detail procedure is a reference document, not
 * a skill. `sub` survives in the type only so a stale manifest fails with a
 * clear message instead of a parse error.
 */
export type SkillKind = 'router' | 'primary' | 'sub';
export type SkillStage = 'any' | 'frame' | 'prove' | 'present';
export interface SkillOutput {
    readonly path: string;
    readonly schema?: string;
}
export interface SkillDecisionSpec {
    readonly type: string;
    readonly min_options?: number;
    readonly approval?: 'human';
}
export interface SkillInvocation {
    readonly user: boolean;
    readonly model: boolean;
}
export interface SkillManifest {
    readonly name: string;
    readonly version: string;
    readonly kind: SkillKind;
    readonly stage: SkillStage;
    readonly description: string;
    readonly whenToUse?: string;
    readonly intents: string[];
    readonly requires: string[];
    readonly delegates: string[];
    readonly outputs: SkillOutput[];
    /** A skill that only reads and advises: it declares no outputs and may not write. */
    readonly readOnly: boolean;
    readonly decisions: SkillDecisionSpec[];
    readonly forbid: string[];
    readonly next?: string;
    readonly invocation: SkillInvocation;
    /** Absolute directory holding SKILL.md and references/. */
    readonly dir: string;
    /** Markdown body handed to the model. */
    readonly body: string;
    readonly bodyLines: number;
}
export interface SkillLoadError {
    readonly skill: string;
    readonly reason: string;
}
export interface SkillCatalog {
    readonly skills: Map<string, SkillManifest>;
    readonly errors: SkillLoadError[];
    /** Validated human-visible skills, ordered router → stage → cross-stage. */
    readonly human: SkillManifest[];
}
/** Load and validate every skill under the package `skills/` directory. */
export declare function loadCatalog(root?: string): SkillCatalog;
/** One candidate a provider offers for a lookup; the registry passes it back to `get`. */
export interface SkillCandidateLike {
    readonly name: string;
    readonly description: string;
    readonly whenToUse?: string;
    readonly invocation: {
        readonly modelInvocable: boolean;
        readonly userInvocable: boolean;
    };
    readonly source: string;
    readonly provider: string;
    readonly rank: number;
    readonly locator: unknown;
    readonly metadata?: Readonly<Record<string, unknown>>;
}
/** The subset of DSH's `SkillProvider` this package implements. */
export interface SkillProviderLike {
    readonly name: string;
    list(options: {
        readonly cwd?: string | undefined;
    }): Promise<readonly SkillCandidateLike[]>;
    get(candidate: SkillCandidateLike, options: {
        readonly cwd?: string | undefined;
    }): Promise<(SkillCandidateLike & {
        readonly content: string;
    }) | undefined>;
}
/** The subset of `ctx.skills` the provider path needs. */
export interface SkillProviderRegistryLike {
    registerProvider(create: (control: {
        readonly signal: AbortSignal;
        readonly invalidate: () => void;
    }) => SkillProviderLike): () => void;
}
/**
 * Whether this folder is inside a research workspace.
 *
 * Walks up from the session's cwd: a session may be opened at the workspace root
 * or inside a project subdirectory, and both should see the skills. The marker is
 * the same `.research-os/registry.yaml` the gate and the prompt read.
 */
export declare function isResearchWorkspace(cwd: string | undefined, maxDepth?: number): boolean;
/**
 * Register the eight skills as a provider rather than as eight global entries.
 *
 * DSH calls `list()` with the caller's cwd on every catalog read and caches per
 * cwd, so a workspace that never registered a project gets an empty list: no
 * `ros-*` names in that session's catalogue at all. `/ros-project new` calls
 * `invalidate()` so the same session picks them up without a restart.
 */
export declare function registerSkillProvider(registry: SkillProviderRegistryLike, catalog: SkillCatalog): {
    invalidate: () => void;
    dispose: () => void;
    errors: SkillLoadError[];
};
/** Resolve one skill start, enforcing the delegation whitelist. */
export interface SkillStart {
    readonly skill: SkillManifest;
    readonly parent?: SkillManifest;
}
export declare class SkillError extends Error {
    readonly status: number;
    constructor(message: string, status?: number);
}
export declare function resolveSkillStart(catalog: SkillCatalog, name: string): SkillStart;
/** Public summary for `GET /research-os/skills`. */
export declare function skillSummary(skill: SkillManifest): Record<string, unknown>;
