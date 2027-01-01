import type { LedgerEvent } from './ledger.js';
import type { Stage } from './stage.js';
export declare const HANDOFF_PATH = "handoff.md";
export interface Handoff {
    /** ISO-8601 timestamp written by the model; the ledger is read after it. */
    readonly at: string;
    readonly stage: Stage | null;
    readonly planVersion: number | null;
    /** First line of the 下一步 section: the one action the next session starts with. */
    readonly next: string;
    /** Items of 悬而未决与坑, in order; the briefing shows the first two. */
    readonly open: readonly string[];
    readonly text: string;
    readonly bytes: number;
}
export interface HandoffRead {
    readonly handoff: Handoff | null;
    /** Why the file could not be used; `null` when absent or fine. */
    readonly errors: readonly string[];
}
export interface HandoffView extends Handoff {
    /** Ledger events recorded after `at`; capped by the read window. */
    readonly eventsSince: number;
    readonly stale: boolean;
    readonly reasons: readonly string[];
}
/** Use the same heading rules for the human-readable progress and validation. */
export declare function handoffProgress(text: string): string | undefined;
/** Read and parse `handoff.md`. Absent is not an error; malformed is. */
export declare function readHandoff(root: string): Promise<HandoffRead>;
export declare function parseHandoff(text: string): HandoffRead;
/**
 * How far the handoff has fallen behind the project.
 *
 * Two things make it stale. The ledger moved on without it (a write, a run, a
 * stage action happened after `at`), or the two facts it pins down changed
 * under it: the stage and the plan version. A handoff from three sessions ago
 * that still says "下一步：跑 e1" is the most expensive kind of wrong, because
 * the next session trusts it.
 */
export declare function handoffAge(handoff: Handoff, current: {
    readonly stage: Stage;
    readonly planVersion: number | null;
    readonly events: readonly LedgerEvent[];
    readonly total: number;
}): {
    eventsSince: number;
    stale: boolean;
    reasons: string[];
    view: HandoffView;
};
/**
 * The lines a skill start gets. Four at most: the briefing is re-read on every
 * long generation and a handoff that turns into a document stops being read.
 */
export declare function renderHandoffBrief(view: HandoffView): string[];
/** The one line a project without a handoff gets, instead of four. */
export declare function noHandoffLine(): string;
