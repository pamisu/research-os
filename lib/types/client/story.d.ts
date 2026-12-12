/**
 * The content layer of the workbench: the research substance, drawn.
 *
 * The rule this file follows — and the reason it exists — is that the interface
 * must show *what the project found*, not *which files it has*. Every component
 * below renders numbers and sentences that already live in the contract files;
 * the host parses them into `state.digest`, so nothing here re-reads a file or
 * invents a value. A missing field renders as an explicit gap, never as a zero.
 */
import type { ReactNode } from 'react';
import type { Digest, ArtifactFile, BaselinePairDigest, FrameworkStepDigest, RouteDigest, SurveyDigest, ExperimentSummary, LiteratureSummary, MethodDigest, NoveltyDigest, PaperDigest, PreregDigest, ProjectState, ReviewDigest } from './types.js';
/** A complete digest with nothing in it, so a stale host cannot crash the page. */
export declare const EMPTY_DIGEST: Digest;
/**
 * The host sends `digest`; an older host (or a cached bundle during a deploy)
 * does not. Rendering the empty shape keeps the interface readable either way.
 */
export declare function digestOf(state: ProjectState): Digest;
/**
 * Problem → claim → method → experiment → verdict → paper.
 *
 * One line of reading that answers "where is this project, and what is it
 * actually saying" without opening a single file. Numbers come from the same
 * projection the gate reads.
 */
export declare function Spine({ state }: {
    state: ProjectState;
}): import("react").JSX.Element;
/**
 * Claim × evidence matrix.
 *
 * Columns are the artefacts that can carry evidence (each experiment, the
 * literature, the paper); a cell is filled only when the claim actually cites
 * that artefact. The last column is the claim's own status, so a mismatch — a
 * supported claim with no filled cell — is visible instead of hidden.
 */
export declare function ClaimMatrix({ state, limit }: {
    state: ProjectState;
    limit?: number;
}): import("react").JSX.Element;
/** Ours versus the baseline recorded in the same results.json, with the delta. */
export declare function BaselineBars({ pairs, experiments }: {
    pairs: readonly BaselinePairDigest[];
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
/** Per-fold values: a strip of dots, so "五个折方向一致" is checkable by eye. */
export declare function FoldStrips({ experiments }: {
    experiments: readonly ExperimentSummary[];
}): import("react").JSX.Element;
/** The A/B/C enum is already a 2×2 position, so draw it as one. */
export declare function NoveltyMap({ novelty }: {
    novelty: NoveltyDigest;
}): import("react").JSX.Element;
/** Neighbour rows: what each one forces us to say, and what would kill our delta. */
export declare function NeighborList({ novelty, literature }: {
    novelty: NoveltyDigest;
    literature: LiteratureSummary;
}): import("react").JSX.Element | null;
/**
 * The mechanism, left to right.
 *
 * Rendered only when method.md declares a ```framework block; otherwise the
 * caller shows the section outline. A diagram the file does not contain would
 * be a drawing of my assumptions, not of the project.
 */
export declare function FrameworkDiagram({ steps }: {
    steps: readonly FrameworkStepDigest[];
}): import("react").JSX.Element | null;
/**
 * 方案正文：洞察、挑战/组件、各节摘要。
 *
 * 每个组件必须写"去掉它就失败"的输入；没有反例的组件就是个愿望，所以反例
 * 与组件并排显示。旧版这里是"方法候选阶梯 + 你选的哪个"，那个"选"是决策卡
 * 的一部分，已经不存在了。
 */
export declare function PlanSheet({ method }: {
    method: MethodDigest;
}): import("react").JSX.Element;
/** Everything a prereg promises, in the order a reader checks it. */
export declare function PreregSheet({ prereg }: {
    prereg: readonly PreregDigest[];
}): import("react").JSX.Element;
/** Query → hits → screened → included: the shape of the search, not its file. */
export declare function SearchFunnel({ literature }: {
    literature: LiteratureSummary;
}): import("react").JSX.Element;
/**
 * Which claim is declared to live in which section.
 *
 * The columns are the labels `paper/claims-map.yaml` itself declares, not the
 * `\section{}` titles: the map is a conceptual index, and a project may label a
 * claim with "experiments" while the heading reads "实验". Labels that match no
 * heading (and no abstract) are reported, because a mapping into a section that
 * does not exist is a defect worth seeing.
 */
export declare function PaperCoverage({ paper, state }: {
    paper: PaperDigest;
    state: ProjectState;
}): import("react").JSX.Element;
/** Figures with the caption the paper gives them, falling back to the file name. */
export declare function FigureWall({ files, paper, imageSrc, onFile }: {
    files: readonly ArtifactFile[];
    paper: PaperDigest;
    imageSrc: (file: ArtifactFile) => string;
    onFile: (file: ArtifactFile) => void;
}): import("react").JSX.Element;
/** Every reviewer issue against the response that claims to answer it. */
export declare function ReviewMatrix({ review }: {
    review: ReviewDigest;
}): import("react").JSX.Element;
export declare function StorySection({ title, count, note, children }: {
    title: string;
    count?: string;
    note?: string;
    children: ReactNode;
}): import("react").JSX.Element;
/** What the survey actually established: problem, baselines, metrics, open anomaly. */
export declare function SurveyBrief({ survey, literature }: {
    survey: SurveyDigest;
    literature: LiteratureSummary;
}): import("react").JSX.Element;
/**
 * 方案梗概：我们主张什么、什么会让我们停。
 *
 * 数据来自 plan.md（旧项目还有 route-card.md，读的时候优先旧文件）。它曾经是
 * "决策面"，现在只是方案的第一屏。
 */
export declare function RouteCard({ route }: {
    route: RouteDigest;
}): import("react").JSX.Element;
