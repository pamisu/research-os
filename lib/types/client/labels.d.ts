/**
 * Human labels for the workbench.
 *
 * The kernel speaks in contract paths (`literature/survey.md`) because that is
 * the machine API. The human should see "调研结论", "预注册（e1）", "评审意见（r1）".
 * Raw paths stay available in a technical-details disclosure for debugging.
 */
import type { IconName } from './icons.js';
import type { ArtifactFile, LedgerEvent, LiteratureEntry, NextAction, RunSummary } from './types.js';
/** Human name for a contract path or a gate pattern. */
export declare function artifactLabel(path: string): string;
/** One-line human explanation of why a contract file matters. */
export declare function artifactDescription(path: string): string;
/**
 * Replace raw contract paths inside a kernel message with human labels.
 * Used for gate details, audit messages and next-action copy.
 */
export declare function humanizeText(text: string): string;
export interface PollutionGroup {
    readonly key: string;
    readonly label: string;
    readonly count: number;
    readonly examples: string[];
}
/** Group out-of-stage files so the gate can say "实验缓存 2 项" instead of 20 paths. */
export declare function pollutionGroups(paths: readonly string[]): PollutionGroup[];
/** Human title for an audit code; the machine code stays available as a tooltip. */
export declare function auditCodeLabel(code: string): string;
export declare function imageFiles(files: readonly ArtifactFile[]): ArtifactFile[];
export declare function stageLabel(stage: string | undefined): string;
/** 对照卡选择了哪边；未知值是数据问题，原样显示比猜一个更诚实。 */
export declare function comparisonVerdictLabel(verdict: string | undefined): string;
export declare function rulingCheckLabel(kind: string | undefined): string;
/** 教训的来源是教训账。人的否决与模型自己的取舍不是一回事。 */
export declare function lessonByLabel(by: string | undefined): string;
/**
 * 人类通过/回退阶段只有两个动作，都是会话命令。
 *
 * 工作台保留按钮只是为了少打字：按钮复制这一行，不代表界面能替人做决定。
 */
export declare function passCommand(): string;
export declare function backCommand(): string;
export declare function skillLabel(skill: string | undefined): string;
export declare function claimStatusLabel(status: string | undefined): string;
export declare function claimTone(status: string | undefined): 'pass' | 'fail' | 'pending';
export declare function verdictLabel(verdict: string | undefined): string;
export declare function verdictTone(verdict: string | undefined): 'pass' | 'fail' | 'pending' | 'neutral';
export declare function runStatusLabel(run: RunSummary): string;
export declare function runTone(run: RunSummary): 'pass' | 'fail' | 'pending';
/** Human label for a bibliography key or an arXiv/DOI reference. */
export declare function referenceLabel(ref: string, entries?: readonly LiteratureEntry[]): string;
/** "刚刚 / 12 分钟前 / 3 小时前 / 10 月 31 日". */
export declare function relativeTime(iso: string, now?: number): string;
export interface HumanEvent {
    readonly icon: IconName;
    readonly title: string;
    readonly detail: string;
    readonly actor: '你' | 'AI' | '系统';
    readonly tone: 'pass' | 'fail' | 'pending' | 'neutral';
}
/**
 * Turn a ledger line into a sentence a human can scan.
 *
 * decisions 时代的 `decision.open` / `decision.resolve` 两类事件已删除：旧项目
 * 的 ledger 里可能还留着，它们落到 default 分支原样显示类型名，不会被这段代码
 * 编成一句假的"你批准了"。
 */
export declare function humanEvent(event: LedgerEvent): HumanEvent;
export declare function nextActionKindLabel(kind: NextAction['kind']): string;
export declare function formatMetric(value: number): string;
