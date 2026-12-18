import type { StructureReport } from '../adoption.js';
import type { AuditReport } from './audit.js';
import type { ArtifactSchema } from './schemas.js';
import { schemaForPath } from './schemas.js';
import type { Validation } from './schemas.js';
import type { LedgerRead } from './ledger.js';
import { expandPattern } from './glob.js';
import type { RulingLedger, LessonLedger, PlanState } from './records.js';
export declare const STAGES: readonly ["frame", "prove", "present"];
export type Stage = (typeof STAGES)[number];
/** Rollbacks out of one stage before the gate says the problem is not the paperwork. */
export declare const STALL_LIMIT = 3;
export declare const STAGE_LABELS: Record<Stage, string>;
/** The primary human-visible skill that owns each stage. */
export declare const STAGE_SKILL: Record<Stage, string>;
/**
 * Stage names from the seven-stage era. A project created before the redesign
 * still says `survey` or `writing` in `project.yaml`; reading it as an unknown
 * stage would silently reset it to the first one, which is a data-loss bug
 * dressed as a default.
 */
export declare const LEGACY_STAGES: Readonly<Record<string, Stage>>;
export declare function isStage(value: unknown): value is Stage;
/** Map a legacy stage name to its three-stage equivalent; `undefined` if unknown. */
export declare function normalizeStage(value: unknown): Stage | undefined;
export declare function stageIndex(stage: Stage): number;
export declare function nextStage(stage: Stage): Stage | undefined;
export declare function previousStage(stage: Stage): Stage | undefined;
export interface ArtifactRequirement {
    readonly pattern: string;
    readonly note: string;
    readonly schema?: ArtifactSchema;
    /** Minimum body size for a contract file that has no schema. */
    readonly minBytes?: number;
}
export interface SchemaReport {
    readonly path: string;
    readonly ok: boolean;
    readonly errors: string[];
}
export interface StaleReport {
    readonly path: string;
    /** `null` when the file carries no `based_on_plan` at all. */
    readonly basedOn: number | null;
    readonly current: number;
}
export interface ComparisonCoverage {
    /** The slot the comparison catalogue must cover: 缺口 / 方法 / 小节名. */
    readonly at: string;
    readonly covered: boolean;
    readonly ids: string[];
}
export interface StageGate {
    readonly stage: Stage;
    readonly label: string;
    readonly skill: string;
    readonly pass: boolean;
    /** Artifact existence and schema only. */
    readonly artifactPass: boolean;
    readonly missing: string[];
    /** Plan-derived documents (survey / novelty / claims / comparisons) that must be re-declared. */
    readonly stale: StaleReport[];
    /**
     * Artifacts owned by a later stage that are already on disk.
     *
     * These are not stray files: a project that went back a stage keeps what it
     * already produced. They wait for their own stage and never block this one.
     */
    readonly later: string[];
    /**
     * Evidence and other artifacts whose `based_on_plan` names an older plan.
     *
     * Provenance, not a deadline: the experiments were run under that version and
     * stay valid as evidence of what they measured. Only claims and the framing
     * documents are re-declared against the current plan.
     */
    readonly behind: StaleReport[];
    readonly audit: AuditReport;
    readonly required: string[];
    readonly schemas: SchemaReport[];
    readonly comparisons: ComparisonCoverage[];
    readonly rulings: RulingLedger;
    readonly lessons: LessonLedger;
    readonly plan: PlanState;
    readonly warnings: string[];
    readonly structure: StructureReport;
    readonly lifecycle: string;
    /** The stage has been rolled back out of `STALL_LIMIT` times or more. */
    readonly stalled: boolean;
    /** How many times the stage was rolled back out of. */
    readonly stalls: number;
    readonly next?: Stage;
}
export declare function isPlanDerived(path: string): boolean;
/**
 * Artifacts that belong to a later stage than the project currently has.
 *
 * This used to be `pollution`, and it blocked the gate until the human deleted
 * or retired every such file. That turned a stage boundary into a reason to
 * throw away evidence: a project that went back from prove to frame had to
 * clear its experiments before it could go forward again. Now the list is
 * informational. A later-stage file waits for its own stage; the current gate
 * judges its own deliverables and nothing else.
 */
export declare function scanOutOfStage(root: string, stage: Stage): Promise<string[]>;
/** Experiment ids that currently have a prereg file. */
export declare function listExperiments(root: string): Promise<string[]>;
/** Read the stage recorded in `project.yaml`, mapping legacy names forward. */
export declare function readStage(root: string): Promise<Stage>;
/** The raw stage string, when it is a legacy name the file still carries. */
export declare function legacyStageName(root: string): Promise<string | undefined>;
/**
 * `based_on_plan` of one artifact, or `null` when it declares none.
 *
 * Markdown contract files carry it in frontmatter, YAML contract files at the
 * top level. A file that declares nothing is treated as `null` rather than as
 * current: silence is not evidence that a document was re-derived.
 */
export declare function basedOnPlan(root: string, relative: string): Promise<number | null>;
export interface GateOptions {
    readonly structure?: StructureReport;
    readonly lifecycle?: string;
    /** The project's stage, when the caller already read it; avoids re-reading project.yaml. */
    readonly currentStage?: Stage;
    /** Per-request memo for expandPattern; the UI reads all three gates at once. */
    readonly expandCache?: Map<string, Promise<string[]>>;
    /** Per-request memo for validateFile; several stages validate the same artifact. */
    readonly validateCache?: Map<string, Promise<Validation | undefined>>;
    /** Precomputed audit for the current stage; avoids re-reading the project per stage. */
    readonly audit?: AuditReport;
    /** Malformed ledger lines, already counted by the caller. */
    readonly ledgerMalformed?: number;
}
/** Check one stage: artifacts, schemas, staleness, ledgers, comparisons, audit. */
export declare function checkStage(root: string, stage: Stage, options?: GateOptions): Promise<StageGate>;
export interface StageAdvance {
    readonly from: Stage;
    readonly to: Stage;
    readonly direction: 'forward' | 'back';
    readonly warnings: string[];
    readonly gate?: StageGate;
}
export declare class StageError extends Error {
    readonly status: number;
    readonly gate?: StageGate;
    constructor(message: string, status?: number, gate?: StageGate);
}
export interface PassInput {
    readonly project: string;
    readonly to?: Stage;
    /** Only a human may advance; enforced here and at the tool/UI boundary. */
    readonly actor: 'human';
    readonly skill?: string;
}
/** Pass the current stage. The only writer of `stage` on the way forward. */
export declare function passStage(root: string, input: PassInput): Promise<StageAdvance>;
export interface BackInput {
    readonly project: string;
    readonly reason: string;
    readonly to?: Stage;
    readonly actor: 'human';
}
export interface BackResult extends StageAdvance {
    /** The ruling the rollback reason was transcribed into. */
    readonly ruling?: {
        readonly id: string;
    };
}
/**
 * Roll a stage back after it passed.
 *
 * This is the only backward action, and it moves the stage only. The plan is a
 * separate document with its own version: a revision bumps it at the moment of
 * writing (the write channel owns the number), so going back a stage is not a
 * plan change and does not invalidate anything by itself. The human's reason is
 * still transcribed verbatim into the ruling ledger, because a reason that only
 * lives in a chat log is lost.
 *
 * A rollback leaves the route's files where they are. Whether a route is dead is
 * decided when the plan is revised or when someone calls `research_retire`, not
 * by the act of moving backwards.
 */
export declare function backStage(root: string, input: BackInput): Promise<BackResult>;
export interface StageIntegrity {
    /** null when the ledger has no stage events yet (fresh or migrated project). */
    readonly tracked: boolean | null;
    readonly lastAdvance?: string;
    readonly current: Stage;
    /** The seven-stage name still sitting in project.yaml, if any. */
    readonly legacy?: string;
}
/**
 * Compare `project.yaml`'s stage against the last ledger advance. A mismatch
 * means someone edited the file directly; the UI shows it as a warning rather
 * than silently trusting the edit.
 */
export declare function stageIntegrity(root: string, ledger?: LedgerRead): Promise<StageIntegrity>;
export type NextActionKind = 'artifact' | 'advance' | 'review' | 'idle';
export interface NextAction {
    readonly kind: NextActionKind;
    readonly label: string;
    readonly detail: string;
    readonly stage: Stage;
    readonly skill: string;
    readonly missing?: string[];
}
/** One primary next action for the workbench and the router skill. */
export declare function nextAction(stage: Stage, gate: StageGate): NextAction;
export { expandPattern, schemaForPath };
