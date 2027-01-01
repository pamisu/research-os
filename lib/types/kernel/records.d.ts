export declare const PLAN_PATH = "plan.md";
export declare const RULINGS_PATH = "rulings/rulings.yaml";
export declare const LESSONS_PATH = "lessons/lessons.yaml";
/** The ledger this one replaced. Read only so a pre-migration project still parses. */
export declare const LEGACY_REJECTIONS_PATH = "rejections/rejections.yaml";
export declare const COMPARISONS_DIR = "comparisons";
export declare const TARGETS_PATH = "comparisons/_targets.yaml";
export interface PlanState {
    /** `null` when plan.md is absent or carries no version: not the same as v1. */
    readonly version: number | null;
    readonly asOf: string | null;
    readonly path: string | null;
}
export interface Ruling {
    readonly id: string;
    /** The human's words, verbatim. Never paraphrased: a paraphrase is a new rule. */
    readonly quote: string;
    readonly rule: string;
    readonly checkKind: 'audit' | 'manual' | 'missing';
    readonly checkRef: string;
    readonly scope: string;
    /** The accident or observation the rule answers; empty for a rule nobody has traced yet. */
    readonly accident: string;
    /** Lessons whose `revive_if` this ruling satisfies: the route may be tried again. */
    readonly revives: readonly string[];
    /** The human says "keep going" after a stage has bounced out of it too often. */
    readonly clearsStall: boolean;
    /** Set when the human retires the rule itself: the accident it answered is gone. */
    readonly dropped?: {
        readonly at: string;
        readonly reason: string;
    };
    readonly supersededBy?: string;
    readonly source?: string;
}
export declare function isActiveRuling(ruling: Ruling): boolean;
export declare function permitsSeeds(ledger: RulingLedger, permit: unknown, experiment: string, count: number): boolean;
export interface RulingLedger {
    readonly rulings: readonly Ruling[];
    readonly parseErrors: number;
    readonly present: boolean;
}
/** Where a still-useful fragment of a retired route went. */
export interface Salvage {
    /** An ordinary document. Never a contract file: the plan stays pure. */
    readonly to: string;
    readonly what: string;
}
/**
 * One retired route, distilled.
 *
 * The old ledger kept the rejected candidate and its files forever, on the
 * theory that the loss should stay visible. In practice a project accumulated
 * six of them, none readable, and the plan stopped being a plan. A lesson is
 * what survives: the route in one line, the reason in one line, the evidence
 * it cites, the condition that would revive it, and where its reusable parts
 * went. The files themselves are gone.
 */
export interface Lesson {
    readonly id: string;
    /** The route that was abandoned, in one line. */
    readonly route: string;
    /** Why it died. One line, with the number or the observation that killed it. */
    readonly why: string;
    /** The ruling, comparison card or experiment the reason rests on. */
    readonly cite: string;
    /** The condition under which it becomes worth trying again. */
    readonly reviveIf: string;
    /** The plan version this route retired; `null` when no rollback produced it. */
    readonly retiredPlan: number | null;
    /** Keyword phrases a new plan must not contain unless the route is revived. */
    readonly avoid: readonly string[];
    readonly salvaged: readonly Salvage[];
    readonly at?: string;
}
export interface LessonLedger {
    readonly lessons: readonly Lesson[];
    readonly parseErrors: number;
    readonly present: boolean;
    /** Read from `rejections/rejections.yaml`: run `/ros-project rebuild` to migrate. */
    readonly legacy: boolean;
}
export interface ComparisonCard {
    readonly id: string;
    readonly at: string;
    readonly supports: string;
    readonly basedOnPlan: number | null;
    readonly job: string;
    readonly commonCite: string;
    readonly commonQuote: string;
    readonly betterCite: string;
    readonly betterQuote: string;
    readonly ours: string;
    readonly diff: string;
    readonly check: string;
    readonly verdict: string;
}
export interface ComparisonSet {
    readonly cards: readonly ComparisonCard[];
    /** The 2–3 papers the project fixed for itself at the start. */
    readonly targets: readonly string[];
    readonly parseErrors: number;
}
/** Version, date and presence of the single living plan. */
export declare function readPlanState(root: string): Promise<PlanState>;
export declare function parseRulings(data: unknown): Ruling[];
/** Rulings are the human's words; a file that will not parse is loud, not silent. */
export declare function readRulings(root: string): Promise<RulingLedger>;
/**
 * The lesson ledger, or the old rejection ledger read as lessons.
 *
 * A pre-migration project must not crash the kernel, and it must not silently
 * report zero lessons either: the fallback marks itself so the UI can say
 * "旧否决账，跑 /ros-project rebuild 迁移".
 */
export declare function readLessons(root: string): Promise<LessonLedger>;
/** Every comparison card plus the fixed set of papers they may cite. */
export declare function readComparisons(root: string): Promise<ComparisonSet>;
/** Copy-paste skeletons so an empty ledger is a shape, not a blank page. */
export declare const RULINGS_TEMPLATE = "version: 1\nproject: {{project}}\nas_of: {{date}}\n# \u6BCF\u6761\u88C1\u51B3\uFF1A\u7528\u6237\u539F\u8BDD\u3001\u4E00\u53E5\u53EF\u6267\u884C\u7684\u89C4\u5219\u3001\u68C0\u67E5\u65B9\u5F0F\u3002\u53EA\u589E\u4E0D\u5220\uFF1B\u88AB\u53D6\u4EE3\u7684\u5199 superseded_by\u3002\nrulings: []\n";
export declare const LESSONS_TEMPLATE = "version: 1\nproject: {{project}}\n# \u6BCF\u6761\u6559\u8BAD = \u4E00\u6761\u88AB\u653E\u5F03\u7684\u8DEF\u7EBF\uFF0C\u53EA\u7559\u4E94\u884C\uFF1Aroute / why / cite / revive_if / salvaged\u3002\n# \u4EA7\u7269\u672C\u8EAB\u7528 research_retire \u5220\u6389\uFF1B\u8FD8\u6709\u7528\u7684\u788E\u7247\u843D\u8FDB other/ \u7684\u666E\u901A\u6587\u6863\uFF0C\u8DEF\u5F84\u5199\u8FDB salvaged\u3002\n# \u4E0D\u662F\u5783\u573E\u573A\uFF1A\u8D85\u8FC7 25 \u6761\u8981\u5408\u5E76\u540C\u7C7B\uFF0C\u88AB\u66F4\u665A\u7684\u6559\u8BAD\u8986\u76D6\u7684\u76F4\u63A5\u5220\u3002\nlessons: []\n";
/** The human's words go in verbatim; nothing here paraphrases. */
export interface NewRuling {
    /** The accident this rule answers, when the caller already knows it. */
    readonly accident?: string;
    readonly quote: string;
    readonly rule: string;
    readonly checkKind: 'audit' | 'manual';
    readonly checkRef: string;
    readonly scope?: string;
    /** Why the kernel wrote it rather than the model (`back`). */
    readonly source?: string;
}
export interface NewLesson {
    readonly route: string;
    readonly why: string;
    readonly cite: string;
    readonly reviveIf: string;
    readonly retiredPlan: number | null;
    readonly avoid: readonly string[];
    readonly salvaged: readonly Salvage[];
}
/**
 * Append one ruling to the human authority ledger.
 *
 * `/ros-back` uses this: the reason a route was dropped is the human's words,
 * and the one thing the framework must not do with them is paraphrase them.
 * Returns the ruling so the caller can cite it in the ledger event.
 */
export declare function appendRuling(root: string, project: string, entry: NewRuling): Promise<Ruling>;
/**
 * Append one distilled lesson. Only `research_retire` calls this, and only
 * after the caller has passed the same checks the audit runs, so the ledger
 * never contains an entry the gate would immediately reject.
 */
export declare function appendLesson(root: string, project: string, entry: NewLesson): Promise<Lesson>;
