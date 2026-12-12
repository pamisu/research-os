/**
 * Small, dependency-free visualizations for the workbench.
 *
 * Everything is rendered from the state projection (claims, experiments,
 * metrics, ledger), so a chart is never a second source of truth: it is another
 * view of the same files the gate reads.
 */
import type { ClaimEntry, ExperimentSummary, LedgerEvent } from './types.js';
export type Tone = 'pass' | 'fail' | 'pending' | 'neutral';
export interface StatusSegment {
    readonly label: string;
    readonly count: number;
    readonly tone: Tone;
}
/** Stacked status bar (claims, gate checks, review issues). */
export declare function StatusBar({ segments, empty }: {
    segments: readonly StatusSegment[];
    empty?: string;
}): import("react").JSX.Element;
/** Per-metric horizontal bars; each metric is scaled across the experiments that recorded it. */
export declare function MetricBars({ experiments }: {
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
/** Last N ledger events grouped into a compact activity chart. */
export declare function ActivityBars({ events, limit }: {
    events: readonly LedgerEvent[];
    limit?: number;
}): import("react").JSX.Element;
/**
 * Bipartite claim → evidence graph: claims on the left, experiments and papers
 * on the right, one edge per evidence item. Capped so a project with 30 claims
 * still reads as a diagram rather than a hairball.
 */
export declare function EvidenceGraph({ claims, experiments }: {
    claims: readonly ClaimEntry[];
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
