/**
 * Stage capability table.
 *
 * Every contract artifact belongs to the stage that produces it. Writing it
 * earlier is an out-of-stage side effect: the write tool refuses it and the
 * gate reports the file as out of stage. This module has no runtime dependency
 * on `stage.ts` (only a type import), so `stage.ts` can import the table without
 * a module cycle.
 */
import type { Stage } from './stage.js';
/** Same order as `STAGES` in stage.ts; a unit test keeps the two in sync. */
export declare const STAGE_ORDER: readonly Stage[];
export declare function stageOrder(stage: Stage): number;
export interface ArtifactOwner {
    /** Project-relative glob; at most one `*` segment (experiment id / card id). */
    readonly pattern: string;
    /** Earliest stage allowed to produce it. */
    readonly stage: Stage;
}
/** File-level artifacts. Kept single-star so `expandPattern` can scan them. */
/**
 * Skills that read and advise, and write nothing.
 *
 * `/ros-next` exists so the model can look at the real project state and say
 * what to do next; a recommendation that quietly edits a file would make the
 * one command people trust for "what is the state" a writer. The mutating tools
 * refuse a turn armed by a read-only skill, so the rule is enforced by the
 * kernel rather than by the skill body.
 */
export declare const READ_ONLY_SKILLS: ReadonlySet<string>;
export declare function isReadOnlySkill(name: string): boolean;
export declare const ARTIFACT_OWNERS: readonly ArtifactOwner[];
/**
 * Figure directories: a non-empty directory is an artifact of its stage.
 *
 * Figures belong to the deliverable, so they have one home and one stage. A plot
 * made during 实证 would be redone once the venue, the column width and the
 * caption are known; keeping a second figure surface there only made 实证 able to
 * produce deliverable-shaped files early. 实证 stops at the raw numbers: the
 * data it writes is what a figure is drawn from later (see `ros-figure`).
 */
export declare const FIGURE_DIRS: readonly ArtifactOwner[];
/** Turn one artifact glob into an anchored regular expression. */
export declare function patternRegExp(pattern: string): RegExp;
export interface WriteCapability {
    readonly ok: boolean;
    readonly owner?: Stage;
    readonly reason?: string;
}
/** `other/` is the escape hatch the framework owns and is always writable. */
export declare function isFreePath(path: string): boolean;
/** The stage that first produces `path`, or undefined for a non-contract path. */
export declare function ownerStage(path: string): Stage | undefined;
/** Whether `stage` may write `path`; later stages may still write earlier artifacts. */
export declare function canWrite(stage: Stage, path: string): WriteCapability;
/** Throwing form used by the write tool; 403 marks an authorization failure. */
export declare function assertCanWrite(stage: Stage, path: string): void;
/**
 * What a permit may do, independent of the stage.
 *
 * `stage` is the ordinary class: one turn writes what its own stage produces.
 * `maintain` is the class `/ros-project adopt|rebuild` arms. Its job is to put a
 * whole project back into the current contract, and a whole project holds files
 * of all three stages, so no stage class can express it. Borrowing a stage skill
 * for that job was the defect: the rebuild turn could not touch two thirds of
 * the tree it was asked to reorganise.
 */
export type Authority = 'stage' | 'maintain';
/** Whether `authority` may write `path` while the project sits at `stage`. */
export declare function canWriteWith(authority: Authority, stage: Stage, path: string): WriteCapability;
/**
 * Whether this write reaches past the current stage.
 *
 * Maintenance may write a later stage's artifact, but only when the content is
 * carried over from something that already exists. The caller enforces that by
 * demanding a `rebuilt_from` source; this helper says when to demand it.
 */
export declare function crossesStage(authority: Authority, stage: Stage, path: string): boolean;
/** Throwing form of {@link canWriteWith}. */
export declare function assertCanWriteWith(authority: Authority, stage: Stage, path: string): void;
