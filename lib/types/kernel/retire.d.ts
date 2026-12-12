import type { Lesson, Salvage } from './records.js';
export interface RetireLessonInput {
    /** The route that is being abandoned, in one line. */
    readonly route: string;
    /** Why it died: the number or the observation that killed it. */
    readonly why: string;
    /** The ruling, comparison card, experiment id or file the reason rests on. */
    readonly cite: string;
    /** What would make it worth trying again. */
    readonly reviveIf: string;
    /**
     * 2 to 4 phrases a later plan must not contain, because they are the route
     * being retired. Generated from `route` when the caller does not pass them:
     * the point is that the next plan is checked against the words of this one.
     */
    readonly avoid?: readonly string[];
    /** Still-useful fragments, already written into ordinary documents. */
    readonly salvaged: readonly Salvage[];
}
export interface RetireInput {
    readonly project: string;
    readonly lesson: RetireLessonInput;
    /** Contract artifacts of the retired route. Directories retire recursively. */
    readonly files: readonly string[];
    readonly skill?: string;
}
export interface RetireResult {
    readonly lesson: Lesson;
    readonly deleted: string[];
    readonly failed: {
        readonly path: string;
        readonly reason: string;
    }[];
    /** Frozen numbers whose provenance was kept because their run was deleted. */
    readonly frozenKept: string[];
    readonly warnings: string[];
}
export declare class RetireError extends Error {
    readonly status: number;
    constructor(message: string, status?: number);
}
/**
 * Split a route line into 2 to 4 short phrases a plan can be searched for.
 *
 * Exported because the migration of an old rejection ledger writes the same
 * field: a lesson that arrives without `avoid` would make the audit report
 * `lesson.avoid.missing` for a project the human never touched.
 */
export declare function avoidFromRoute(route: string, given?: readonly string[]): string[];
/**
 * Retire one route: record the lesson, then remove its artifacts.
 *
 * Every refusal here is a case where deleting would lose something the project
 * cannot reconstruct: an unrecorded reason, an unwritten salvage note, a file
 * that still belongs to the current plan.
 */
export declare function retireRoute(root: string, input: RetireInput): Promise<RetireResult>;
