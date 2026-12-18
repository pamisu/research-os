import type { ProjectEntry } from './registry.js';
import type { OtherState, StructureReport } from './adoption.js';
import type { NextAction, Stage, StageGate, StageIntegrity } from './kernel/stage.js';
import { STAGES, STAGE_LABELS, expandPattern, isStage } from './kernel/stage.js';
import type { AuditReport } from './kernel/audit.js';
import type { LiteratureSummary } from './kernel/audit.js';
import type { RunSummary } from './kernel/run.js';
import type { LedgerRead } from './kernel/ledger.js';
import type { Digest } from './kernel/digest.js';
export { STAGES, STAGE_LABELS, isStage, expandPattern };
export type { Stage, StageGate };
/** Backwards-compatible names: V2 called the gate report `GateReport`. */
export type GateReport = StageGate;
export type StageReport = StageGate;
export interface ArtifactReport {
    readonly path: string;
    readonly exists: boolean;
}
export interface ArtifactFile {
    readonly path: string;
    readonly pattern: string;
    readonly size?: number;
    readonly mtime?: number;
}
export interface AdoptionSummary {
    readonly pass: boolean | null;
    readonly unmapped: number | null;
    readonly pending: number;
    readonly invalid: number;
    readonly errors: string[];
}
export interface ExperimentVerdict {
    readonly verdict: string;
    readonly attribution: string[];
    readonly next: string;
}
export interface ExperimentSummary {
    readonly id: string;
    readonly prereg: boolean;
    readonly preregStatus?: string;
    readonly results: boolean;
    readonly verdict?: ExperimentVerdict;
    readonly negative: boolean;
    readonly metrics: Record<string, number>;
    /** Per-fold values from results.json, when the run recorded them. */
    readonly perFold: number[];
    /** 一折是什么，来自 results.json 的 fold_split；空表示还没写。 */
    readonly foldSplit: string;
    /** Every denominator the run counted, including refusals. */
    readonly denominators: Record<string, number>;
    readonly command?: string;
    readonly wallSeconds?: number;
    readonly seed?: string | number;
    readonly cost?: Record<string, number>;
    readonly run: RunSummary;
}
/** 方案版本与失效：`stale` 是"立题文档或主张还等着按当前方案重签"的那一位。 */
export interface PlanSummary {
    readonly version: number | null;
    readonly asOf: string | null;
    readonly stale: boolean;
}
/** One row of the rulings ledger, as the workbench lists it. */
export interface RulingSummary {
    readonly id: string;
    readonly rule: string;
    /** 这条规则防的是哪次事故；空表示还没人补（`ruling.accident.missing` 会提醒）。 */
    readonly accident: string;
}
export interface RulingsSummary {
    readonly count: number;
    /** First five: the sidebar is a reminder, not the ledger. */
    readonly items: RulingSummary[];
}
/**
 * One retired route, as the workbench lists it.
 *
 * `salvaged` carries the paths so the sidebar can answer the only question a
 * lesson raises: "where did the useful part go". The files themselves are gone;
 * there is deliberately no `files` field for them.
 */
export interface LessonSummary {
    readonly id: string;
    readonly route: string;
    readonly why: string;
    readonly reviveIf: string;
    readonly salvaged: readonly string[];
}
export interface LessonsSummary {
    readonly count: number;
    readonly items: LessonSummary[];
    readonly legacy: boolean;
}
/** One comparison card, flattened for the coverage strip. */
export interface ComparisonSummary {
    readonly id: string;
    readonly at: string;
    readonly verdict: string;
    /** `based_on_plan` lags the current plan version. */
    readonly stale: boolean;
}
export interface ProjectState {
    readonly project: Record<string, unknown> | null;
    readonly root: string;
    readonly title: string;
    readonly lifecycle: 'adopting' | 'active';
    readonly structure: StructureReport;
    readonly other: OtherState;
    readonly adoption: AdoptionSummary;
    readonly stages: readonly Stage[];
    readonly stage: Stage;
    readonly gate: StageGate;
    readonly stageReports: StageGate[];
    readonly artifacts: ArtifactReport[];
    readonly files: ArtifactFile[];
    readonly routes: unknown;
    readonly claims: unknown;
    readonly claimsErrors: string[];
    readonly plan: PlanSummary;
    readonly rulings: RulingsSummary;
    readonly lessons: LessonsSummary;
    readonly comparisons: ComparisonSummary[];
    readonly experiments: ExperimentSummary[];
    readonly next: NextAction;
    readonly timeline: LedgerRead;
    readonly integrity: StageIntegrity;
    readonly audit: AuditReport;
    readonly literature: LiteratureSummary;
    /** Parsed content of the artefacts a human should see, not open. */
    readonly digest: Digest;
}
/** Contract files shown in the workbench (gate patterns are a subset). */
export declare const ARTIFACTS: readonly ["plan.md", "claims/claims.yaml", "literature/survey.md", "literature/novelty.md", "literature/search-log.yaml", "comparisons/*.yaml", "rulings/rulings.yaml", "lessons/lessons.yaml", "experiments/*/prereg.yaml", "experiments/*/results.json", "experiments/*/verdict.md", "experiments/*/config.yaml", "experiments/*/run.py", "evidence/frozen.yaml", "paper/main.tex", "paper/main.pdf", "paper/claims-map.yaml", "paper/references.bib", "reviews/*/comments.md", "reviews/*/review.md", "reviews/*/responses.yaml", "ledger/events.jsonl"];
/** Read one stage gate (human-approved lifecycle is the caller's). */
export declare function checkGate(dir: string, stage: Stage, options?: {
    structure?: StructureReport;
    lifecycle?: string;
}): Promise<StageGate>;
/** Assemble the whole project state for the workbench. */
export declare function collectState(workspacePath: string, entry: ProjectEntry): Promise<ProjectState>;
