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
    /** Files whose `based_on_plan` lags the plan. */
    readonly stale: StaleReport[];
    /** Legacy seven-stage projects: artifacts of a stage the project has not reached. */
    readonly pollution: string[];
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
/**
 * Artifacts that belong to a later stage than the project currently has.
 *
 * This is not the old `scanPollution`. A deliberate rollback leaves the previous
 * route's files in place on purpose, and asking the human to delete them (or to
 * waive them) was the wrong response: it threw away negative results and forced
 * a filing decision into a research decision. Files are now filtered by `stale`,
 * and this list only reports files a stage could not have produced at all.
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
    readonly planVersion: number | null;
    /** The ruling the rollback reason was transcribed into. */
    readonly ruling?: {
        readonly id: string;
    };
}
/**
 * Roll a stage back after it passed.
 *
 * This is the only backward action. It does three things and nothing else: the
 * plan version goes up, so every artifact that claims an older version is stale
 * by construction; the human's reason is transcribed verbatim into the ruling
 * ledger, because a reason that only lives in a chat log is lost; and the stage
 * moves. It does not archive the abandoned route, tag its files, or keep them
 * "for the record". Debris that stays readable is read as current by the next
 * session, and a project that keeps every route it ever tried stops having a
 * plan at all.
 *
 * What survives a rollback is a lesson: the model writes one entry (route, why,
 * cite, revive_if, salvaged) and then calls `research_retire`, which deletes the
 * route's files. Until that happens the stale files block the next gate, so the
 * choice is "rewrite it against the new plan" or "distil it and delete it".
 * There is no third option where it quietly stays.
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
