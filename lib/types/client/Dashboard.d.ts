/**
 * Overview widgets: command centre, KPI tiles, next action, claim-evidence
 * tree, experiment comparison, literature cards, figure gallery and the
 * human-readable activity feed.
 *
 * Each widget renders the state projection; none of them writes or infers a
 * research conclusion. The rule is: a human name first, a machine detail only
 * on hover or inside a disclosure.
 */
import { type ReactNode } from 'react';
import { type IconName } from './icons.js';
import type { ArtifactFile, ClaimEntry, ComparisonCoverage, ComparisonSummary, ExperimentSummary, LedgerEvent, LessonsSummary, LiteratureSummary, PlanSummary, ProjectState, RulingsSummary, StageGate, StaleReport } from './types.js';
export type OverviewTab = 'overview' | 'evidence' | 'experiments' | 'literature' | 'process';
export interface TabItem {
    readonly id: OverviewTab;
    readonly label: string;
    readonly icon: IconName;
    readonly count?: number;
}
export declare function PanelCard({ title, count, action, children, className }: {
    title: string;
    count?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}): import("react").JSX.Element;
/**
 * The page head: one compact line of orientation, no card and no shadow.
 *
 * It answers three questions in the top 88 pixels — which stage, whether the
 * gate is open, and what the plan actually says. The primary action is not
 * here; it lives in the top bar, because a page may have only one.
 */
export declare function PageHead({ state, currentStage, currentReport, claims }: {
    state: ProjectState;
    currentStage: string;
    currentReport: StageGate | undefined;
    claims: readonly ClaimEntry[];
}): import("react").JSX.Element;
/** The single primary action: copy the one command that moves the project on. */
export declare function PrimaryAction({ line, label, onCopy }: {
    line: string;
    label: string;
    onCopy: (line: string) => void;
}): import("react").JSX.Element;
export declare function ViewTabs({ tabs, active, onChange }: {
    tabs: readonly TabItem[];
    active: OverviewTab;
    onChange: (tab: OverviewTab) => void;
}): import("react").JSX.Element;
/**
 * 方案版本与待重签项。
 *
 * 单方案是这一版的硬约束：`plan.md` 带版本号，其它合同文件写 `based_on_plan`。
 * 待重签项放在版本旁边而不是藏进核对页，因为"方案改了、主张还是旧版"是最
 * 容易被忘掉的事；它不是错误，是主张要说一句"仍然适用"。证据的旧版本只作
 * 溯源，不在这里算过期。
 */
export declare function PlanPanel({ plan, stale }: {
    plan: PlanSummary;
    stale: readonly StaleReport[];
}): import("react").JSX.Element;
/**
 * 裁决账，只读。
 *
 * 一条裁决 = 你那句原话 + 一句可执行规则 + 一个检查方式。它取代了决策卡：
 * 卡是"请你选一个未来"，裁决是"你说过什么，我照做"。界面不给修改入口，
 * 是因为改约束这件事只有你在会话里说了才算。
 */
export declare function RulingsPanel({ rulings }: {
    rulings: RulingsSummary;
}): import("react").JSX.Element;
/**
 * 教训账，只读。
 *
 * 一条教训只留五个字段：被放弃的路线、死因、引文、复活条件、碎片去处。产物
 * 已经删掉，所以这里没有文件列表；`legacy` 为真说明旧否决账还没迁移。
 */
export declare function LessonsPanel({ lessons }: {
    lessons: LessonsSummary;
}): import("react").JSX.Element;
/**
 * 对照覆盖。
 *
 * 一张对照卡是这个框架里唯一强制"主张必须挂在真实先例上"的东西。上半段说
 * 每个环节这一格有没有卡，下半段列出每张卡选了我们选哪边。
 */
export declare function ComparisonCoveragePanel({ comparisons, coverage }: {
    comparisons: readonly ComparisonSummary[];
    coverage: readonly ComparisonCoverage[];
}): import("react").JSX.Element;
/** Nested claim → evidence tree; the readable counterpart of the graph. */
export declare function EvidenceTree({ claims, experiments, limit }: {
    claims: readonly ClaimEntry[];
    experiments: readonly ExperimentSummary[];
    limit?: number;
}): import("react").JSX.Element;
export declare function ClaimStatusPanel({ claims }: {
    claims: readonly ClaimEntry[];
}): import("react").JSX.Element;
export declare function TimelineFeed({ events, limit, total, onMore }: {
    events: readonly LedgerEvent[];
    limit?: number;
    total?: number;
    onMore?: () => void;
}): import("react").JSX.Element;
export declare function LiteraturePanel({ literature }: {
    literature: LiteratureSummary;
}): import("react").JSX.Element;
export declare function ActivityPanel({ state }: {
    state: ProjectState;
}): import("react").JSX.Element;
export declare function MetricTable({ experiments }: {
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
export declare function ExperimentsPanel({ experiments }: {
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
export declare function EvidenceGraphPanel({ claims, experiments }: {
    claims: readonly ClaimEntry[];
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
/** Drop non-file requirements such as a prereg decision quoted after the pattern. */
export declare function stageMaterials(required: readonly string[]): string[];
/** Checklist of the contract files a stage requires, with human names. */
export declare function StageChecklist({ state, required, onFile, onCopyPrompt }: {
    state: ProjectState;
    required: readonly string[];
    onFile: (file: ArtifactFile) => void;
    onCopyPrompt: () => void;
}): import("react").JSX.Element;
export declare function AuditPanel({ state, onFile }: {
    state: ProjectState;
    onFile: (file: ArtifactFile) => void;
}): import("react").JSX.Element;
export declare function EmptyHint({ icon, text }: {
    icon?: IconName;
    text: string;
}): import("react").JSX.Element;
