import type { ProjectEntry } from '../registry.js';
import type { LedgerRead } from './ledger.js';
import type { ComparisonSet, LessonLedger, PlanState, RulingLedger } from './records.js';
import type { NextAction, Stage, StageGate, StageIntegrity } from './stage.js';
import type { HandoffView } from './handoff.js';
export declare const SELECTION_PATH = ".research-os/current.json";
export interface Selection {
    readonly project: string;
    readonly updated: string;
}
/** The project the workbench last selected in this workspace. */
export declare function readSelection(workspacePath: string): Promise<Selection | null>;
/**
 * Drop the stored selection. Called when the selected project is removed: the
 * kernel then falls back to the remaining registrations instead of pointing at
 * an id that is no longer in the registry.
 */
export declare function clearSelection(workspacePath: string): Promise<void>;
/** Persist the current project selection; the kernel uses it as a tie-breaker. */
export declare function writeSelection(workspacePath: string, projectId: string): Promise<Selection>;
export interface ProjectContext {
    readonly workspace: {
        id: string;
        path: string;
        title: string;
    };
    readonly project: {
        id: string;
        root: string;
        title: string;
        stage: Stage;
        lifecycle: string;
    };
    readonly gate: StageGate;
    /** The one living plan. `version === null` means the plan has no frontmatter yet. */
    readonly plan: PlanState;
    readonly rulings: RulingLedger;
    readonly lessons: LessonLedger;
    readonly comparisons: ComparisonSet;
    readonly next: NextAction;
    readonly integrity: StageIntegrity;
    readonly timeline: LedgerRead;
    /** The session handoff, aged against the project; `null` when none is readable. */
    readonly handoff: HandoffView | null;
    /** Why `handoff.md` could not be read, when it exists but is broken. */
    readonly handoffError: string | null;
    /** Primary skills the stage allows right now. */
    readonly allowedSkills: string[];
    /** Contract paths this stage may write; the tool layer enforces the same list. */
    readonly capabilities: string[];
    readonly forbid: string[];
    /** The exact text a skill/tool returns to the model. */
    readonly text: string;
}
/** Build the context one project hands to a skill or to the router. */
export declare function buildContext(workspace: {
    id: string;
    path: string;
    title: string;
}, entry: ProjectEntry, skill?: string): Promise<ProjectContext>;
export declare function workspaceTitle(path: string): string;
