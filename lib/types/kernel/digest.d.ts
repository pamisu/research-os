export interface RouteDigest {
    problem?: string;
    claim?: string;
    delta?: string;
    falsifier?: string;
    support?: string;
    failure?: string;
    stop?: string;
    budget?: string;
    framing?: string;
    objection?: string;
    cheapestTest?: string;
    weeks?: number;
    midGate?: string;
    assumptions: string[];
}
export interface SurveyDigest {
    problem?: string;
    baselines: string[];
    metrics: string[];
    unexplained: string[];
    transfers: string[];
    dataStrategy?: string;
    separation?: string;
}
export interface NoveltyNeighborDigest {
    ref: string;
    type: string;
    delta: string;
    falsifier: string;
    blocking?: string;
    solvedBy?: string;
}
export interface NoveltyDigest {
    neighbors: NoveltyNeighborDigest[];
    counts: {
        A: number;
        B: number;
        C: number;
        other: number;
    };
}
/**
 * One component of the plan: what carries the work, which challenge motivates
 * it, and the input that breaks it. A component without a counterexample is a
 * promise, not a design, so the workbench shows the counterexample inline.
 */
export interface PlanComponentDigest {
    id: string;
    motivatedBy?: string;
    counterexample?: string;
}
export interface MethodSectionDigest {
    title: string;
    text: string;
}
export interface FrameworkStepDigest {
    label: string;
    note?: string;
}
/**
 * The single living plan, projected for reading.
 *
 * The name stays `MethodDigest` on purpose: the digest keys are restated by hand
 * in `client/types.ts`, so renaming the key in the same change that replaces its
 * source would give two surfaces a chance to drift instead of one. The content
 * is `plan.md`, which replaced both `route-card.md` and `method/method.md`.
 */
export interface MethodDigest {
    /** `plan.md` frontmatter version; absent when the file or the field is missing. */
    version?: number;
    claim?: string;
    insight?: string;
    components: PlanComponentDigest[];
    sections: MethodSectionDigest[];
    /** Optional pipeline the plan declares in a ```framework block. */
    framework: FrameworkStepDigest[];
}
export interface PreregDigest {
    id: string;
    question?: string;
    hypothesis?: string;
    predictions: string[];
    baselines: string[];
    metrics: string[];
    support?: string;
    failure?: string;
    stop?: string;
    budget?: string;
    dataName?: string;
    dataSize?: string;
    splitSeed?: string;
    status?: string;
    frozen?: string;
}
export interface PaperFigureDigest {
    path: string;
    caption: string;
    section?: string;
}
export interface ClaimsMapDigest {
    claim: string;
    sections: string[];
}
export interface PaperDigest {
    texPresent: boolean;
    pdfPresent: boolean;
    hasAbstract: boolean;
    sections: string[];
    figures: PaperFigureDigest[];
    claimsMap: ClaimsMapDigest[];
    words?: number;
}
export interface ReviewItemDigest {
    id: string;
    severity: string;
    text: string;
    response?: string;
    action?: string;
}
export interface ReviewRoleDigest {
    role: string;
    verdict: string;
    score?: number;
    issues: {
        id: string;
        severity: string;
        text: string;
    }[];
}
export interface ReviewDigest {
    round: string;
    verdict?: string;
    roles: ReviewRoleDigest[];
    objection?: string;
    items: ReviewItemDigest[];
    answered: number;
}
/** One metric compared against the baseline twin recorded in the same results.json. */
export interface BaselinePairDigest {
    experiment: string;
    metric: string;
    ours: number;
    baseline: number;
    delta: number;
    /** Percentage points for a ratio metric (0–1), absolute otherwise. */
    unit: 'pp' | 'abs';
}
export interface Digest {
    route: RouteDigest;
    survey: SurveyDigest;
    novelty: NoveltyDigest;
    method: MethodDigest;
    prereg: PreregDigest[];
    paper: PaperDigest;
    review: ReviewDigest | null;
    baselines: BaselinePairDigest[];
}
/** Markdown `## heading` sections with their first paragraph, flattened for the UI. */
export declare function markdownSections(body: string, limit?: number): MethodSectionDigest[];
/**
 * A method's mechanism as a pipeline, read from an optional fenced block:
 *
 * ```framework
 * steps:
 *   - {label: 动作 + 参数, note: 不看模型自述的理由}
 * ```
 *
 * The block is a convention of the method artefact, not a new file: a project
 * without it gets the section outline instead, and the UI says which one it is
 * showing.
 */
export declare function frameworkSteps(body: string): FrameworkStepDigest[];
/** `baseline_asr` next to `asr` in the same results.json is a paired comparison. */
export declare function baselinePairs(experiments: readonly {
    id: string;
    metrics: Record<string, number>;
}[]): BaselinePairDigest[];
export declare function readDigest(dir: string, context: {
    experiments: readonly {
        id: string;
        prereg: boolean;
        metrics: Record<string, number>;
    }[];
}): Promise<Digest>;
