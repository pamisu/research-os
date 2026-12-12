import type { Stage } from './stage.js';
import type { ComparisonSet, LessonLedger, PlanState, RulingLedger } from './records.js';
export interface AuditIssue {
    readonly code: string;
    readonly severity: 'error' | 'warning';
    readonly message: string;
    readonly paths: string[];
    /** 规则键，如 `prereg:e1`、`citation:smith2020`；同一规则的同一条账。 */
    readonly requirement: string;
    readonly fix: string;
    /** 只留兼容：豁免随决策卡一起删了，新报告不再写这个字段。 */
    readonly waivedBy?: string;
}
export interface AuditReport {
    readonly errors: AuditIssue[];
    readonly warnings: AuditIssue[];
    readonly checked: string[];
    readonly counts: Readonly<Record<string, number>>;
}
export declare const EMPTY_AUDIT: AuditReport;
export interface LiteratureEntry {
    readonly key: string;
    readonly title: string;
    readonly year: string;
    readonly authors?: string;
    readonly venue?: string;
    readonly doi?: string;
    readonly arxiv?: string;
}
export interface NoveltyNeighbor {
    readonly ref: string;
    readonly type: string;
    readonly delta: string;
    /** The experiment that would refute a B/C delta; '' for an A row. */
    readonly falsifier: string;
    /** What the A-class paper claims versus what its experiments cover; '' when absent. */
    readonly claimScopeCheck: string;
    /** The A-class evidence sentence, verbatim when the entry is honest; '' when absent. */
    readonly blockingEvidence: string;
}
export interface LiteratureSummary {
    readonly searchLog: {
        readonly present: boolean;
        /** Included refs with their recorded reading depth, for the veto check. */
        readonly entries: readonly {
            readonly ref: string;
            readonly depth: string;
            /** Local copy of the full text, when the reader downloaded it. */
            readonly file?: string;
            /** Link that was actually read, when no local copy exists. */
            readonly url?: string;
        }[];
        readonly queries: number;
        readonly hits: number;
        readonly screened: number | null;
        readonly included: number;
        readonly excluded: number | null;
        readonly errors: string[];
    };
    readonly bib: {
        readonly present: boolean;
        readonly entries: number;
        readonly errors: string[];
    };
    readonly citations: {
        readonly cited: number;
        readonly undefined: string[];
        readonly unused: string[];
    };
    readonly noveltyRefs: {
        readonly total: number;
        readonly unresolved: string[];
    };
    readonly entries: LiteratureEntry[];
    readonly neighbors: NoveltyNeighbor[];
    readonly queries: string[];
}
declare const EMPTY_LITERATURE: LiteratureSummary;
/** Everything the workbench can show about literature without re-reading files. */
export declare function collectLiterature(root: string): Promise<LiteratureSummary>;
interface AuditInput {
    readonly stage: Stage;
    /** 唯一活动方案：别的文件靠它的版本判断是否失效。 */
    readonly plan: PlanState;
    /** 人的原话与一句可执行规则，永久保留。 */
    readonly rulings: RulingLedger;
    /** 被放弃的路线：只留结论与可复用碎片的位置，产物已删。 */
    readonly lessons: LessonLedger;
    readonly comparisons: ComparisonSet;
    readonly ledgerMalformed?: number;
}
/**
 * Audit one project. The current stage decides which checks are mature enough
 * to be hard errors; earlier stages only see warnings from later checks.
 */
export declare function auditProject(root: string, input: AuditInput): Promise<AuditReport>;
export { EMPTY_LITERATURE };
