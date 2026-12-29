/** Wire shapes returned by the Research OS V3 host routes. */
export interface WorkspaceInfo {
    id: string;
    path: string;
    title: string;
}
export interface StructureReport {
    fixed: boolean;
    missing: string[];
}
export interface SchemaReport {
    path: string;
    ok: boolean;
    errors: string[];
}
/** One artifact whose `based_on_plan` lags the current plan version. */
export interface StaleReport {
    path: string;
    basedOn: number | null;
    current: number;
}
/** A slot a stage must argue about with a real precedent. */
export interface ComparisonCoverage {
    at: string;
    covered: boolean;
    ids: string[];
}
/** The one living plan, as the gate reports it. */
export interface PlanState {
    version: number | null;
    asOf: string | null;
    path: string | null;
}
export interface Ruling {
    id: string;
    quote: string;
    rule: string;
    checkKind: 'audit' | 'manual' | 'missing';
    checkRef: string;
    scope: string;
    accident: string;
    revives: string[];
    /** 人说「继续这一段」时写上的标记，用来解除 stalled。 */
    clearsStall: boolean;
    dropped?: {
        at: string;
        reason: string;
    };
    supersededBy?: string;
    source?: string;
}
export interface RulingLedger {
    rulings: Ruling[];
    parseErrors: number;
    present: boolean;
}
/** 一条被清退的路线：为什么死、凭什么复活、碎片去了哪；产物本身已删。 */
export interface Lesson {
    id: string;
    route: string;
    why: string;
    cite: string;
    reviveIf: string;
    /** 下一版方案里不该再出现的说法。 */
    avoid: string[];
    retiredPlan: number | null;
    salvaged: {
        to: string;
        what: string;
    }[];
    at?: string;
}
/** 教训账：`legacy` 为真时项目还留着旧的 `rejections/rejections.yaml`。 */
export interface LessonLedger {
    lessons: Lesson[];
    parseErrors: number;
    present: boolean;
    legacy: boolean;
}
export interface AuditIssue {
    code: string;
    severity: 'error' | 'warning';
    message: string;
    paths: string[];
    requirement: string;
    fix: string;
    waivedBy?: string;
}
export interface AuditReport {
    errors: AuditIssue[];
    warnings: AuditIssue[];
    checked: string[];
    counts: Record<string, number>;
}
export interface LiteratureEntry {
    key: string;
    title: string;
    year: string;
    authors?: string;
    venue?: string;
    doi?: string;
    arxiv?: string;
}
export interface NoveltyNeighbor {
    ref: string;
    type: string;
    delta: string;
}
export interface LiteratureSummary {
    searchLog: {
        present: boolean;
        queries: number;
        hits: number;
        screened: number | null;
        included: number;
        excluded: number | null;
        errors: string[];
    };
    bib: {
        present: boolean;
        entries: number;
        errors: string[];
    };
    citations: {
        cited: number;
        undefined: string[];
        unused: string[];
    };
    noveltyRefs: {
        total: number;
        unresolved: string[];
    };
    entries: LiteratureEntry[];
    neighbors: NoveltyNeighbor[];
    queries: string[];
}
export interface RunSummary {
    present: boolean;
    verified: boolean;
    checked: number;
    errors: string[];
}
export interface StageGate {
    stage: string;
    label: string;
    skill: string;
    pass: boolean;
    artifactPass: boolean;
    missing: string[];
    stale: StaleReport[];
    /** Artifacts owned by a later stage that already exist; informational. */
    later: string[];
    /** Artifacts (evidence) built under an older plan; provenance, not blocking. */
    behind: StaleReport[];
    audit: AuditReport;
    required: string[];
    schemas: SchemaReport[];
    comparisons: ComparisonCoverage[];
    rulings: RulingLedger;
    lessons: LessonLedger;
    plan: PlanState;
    warnings: string[];
    structure: StructureReport;
    lifecycle: string;
    /** 这一段被回退出去的次数达到上限：问题不在产物的那个标记。 */
    stalled: boolean;
    stalls: number;
    next?: string;
}
/** V2 name kept for the existing stage views. */
export type GateReport = StageGate;
export interface ArtifactReport {
    path: string;
    exists: boolean;
}
export interface ArtifactFile {
    path: string;
    pattern: string;
    size?: number;
    mtime?: number;
}
export interface ProjectInfo {
    id: string;
    root: string;
    title: string;
    stage: string;
    lifecycle: 'adopting' | 'active';
    demo?: boolean;
    broken?: boolean;
    legacy?: boolean;
    archived?: boolean;
}
export type OtherKind = 'markdown' | 'text' | 'table' | 'image' | 'file';
export interface OtherEntry {
    id: string;
    title: string;
    group?: string;
    kind: OtherKind;
    path?: string;
    sources: string[];
    description: string;
    order: number;
    external: boolean;
    size?: number;
    issues: string[];
    missing: boolean;
    pending: boolean;
}
export interface OtherInvalid {
    index: number;
    id?: string;
    reason: string;
}
export interface OtherState {
    manifest: 'ok' | 'missing' | 'invalid';
    entries: OtherEntry[];
    invalid: OtherInvalid[];
    counts: {
        total: number;
        pending: number;
        invalid: number;
        files: number;
    };
}
export interface AdoptionSummary {
    pass: boolean | null;
    unmapped: number | null;
    pending: number;
    invalid: number;
    errors: string[];
}
export type NextActionKind = 'artifact' | 'advance' | 'review' | 'idle';
export interface NextAction {
    kind: NextActionKind;
    label: string;
    detail: string;
    stage: string;
    skill: string;
    missing?: string[];
}
export interface ExperimentVerdict {
    verdict: string;
    attribution: string[];
    next: string;
}
export interface ExperimentSummary {
    id: string;
    prereg: boolean;
    preregStatus?: string;
    results: boolean;
    verdict?: ExperimentVerdict;
    negative: boolean;
    metrics: Record<string, number>;
    perFold: number[];
    foldSplit: string;
    denominators: Record<string, number>;
    command?: string;
    wallSeconds?: number;
    seed?: string | number;
    cost?: Record<string, number>;
    run: RunSummary;
}
export interface LedgerAgent {
    name: string;
    version?: string;
    provider?: string;
}
export interface LedgerEvent {
    ts: string;
    type: string;
    actor: string;
    project?: string;
    skill?: string;
    agent?: LedgerAgent;
    used?: string[];
    generated?: string[];
    data?: Record<string, unknown>;
}
export interface LedgerRead {
    events: LedgerEvent[];
    total: number;
    malformed: number;
    exists: boolean;
}
export interface StageIntegrity {
    tracked: boolean | null;
    lastAdvance?: string;
    current: string;
    legacy?: string;
}
export interface ClaimEntry {
    id?: string;
    text?: string;
    status?: string;
    scope?: string;
    kill_condition?: string;
    evidence?: {
        kind?: string;
        ref?: string;
    }[];
}
/** 方案版本与失效：`stale` 是"立题文档或 claims 还等着按当前方案重签"的那一位。 */
export interface PlanSummary {
    version: number | null;
    asOf: string | null;
    stale: boolean;
}
export interface RulingSummary {
    id: string;
    rule: string;
    /** 这条规则防的是哪次事故；空表示还没人补。 */
    accident: string;
}
export interface RulingsSummary {
    count: number;
    items: RulingSummary[];
}
export interface LessonSummary {
    id: string;
    route: string;
    why: string;
    reviveIf: string;
    salvaged: string[];
}
/** 教训账的投影：`legacy` 为真时旧否决账还没迁移，等 `/ros-rebuild` 处理。 */
export interface LessonsSummary {
    count: number;
    items: LessonSummary[];
    legacy: boolean;
}
export interface ComparisonSummary {
    id: string;
    at: string;
    verdict: string;
    stale: boolean;
}
export interface ProjectState {
    project: Record<string, unknown> | null;
    root: string;
    title: string;
    lifecycle: 'adopting' | 'active';
    structure: StructureReport;
    other: OtherState;
    adoption: AdoptionSummary;
    stages: string[];
    stage: string;
    gate: StageGate;
    stageReports: StageGate[];
    artifacts: ArtifactReport[];
    files: ArtifactFile[];
    routes: unknown;
    claims: unknown;
    claimsErrors: string[];
    plan: PlanSummary;
    rulings: RulingsSummary;
    lessons: LessonsSummary;
    comparisons: ComparisonSummary[];
    experiments: ExperimentSummary[];
    next: NextAction;
    timeline: LedgerRead;
    integrity: StageIntegrity;
    audit: AuditReport;
    literature: LiteratureSummary;
    digest: Digest;
}
/** Parsed content of the artefacts a human should see instead of opening. */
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
/** One component of the plan: what it does, which challenge motivates it, what breaks it. */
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
 * The one living plan (`plan.md`), read through the digest.
 *
 * The interface keeps the host's name `MethodDigest` because the digest keys are
 * restated by hand on both sides; renaming a key and replacing its source in one
 * change would drift twice at once.
 */
export interface MethodDigest {
    version?: number;
    claim?: string;
    insight?: string;
    components: PlanComponentDigest[];
    sections: MethodSectionDigest[];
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
export interface BaselinePairDigest {
    experiment: string;
    metric: string;
    ours: number;
    baseline: number;
    delta: number;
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
export interface ScanReport {
    root: string;
    exists: boolean;
    empty: boolean;
    id?: string;
    title?: string;
    structure: StructureReport;
    known: unknown[];
    unclassified: unknown[];
    excluded: {
        path: string;
        reason: string;
    }[];
    groups: unknown[];
    errors: string[];
    truncated: boolean;
    counts: {
        files: number;
        known: number;
        unclassified: number;
        excluded: number;
        copyFiles: number;
        externalFiles: number;
        bytes: number;
        copyBytes: number;
    };
    idConflict?: boolean;
    alreadyRegistered?: boolean;
}
export interface CheckResult {
    pass: boolean;
    unmapped: string[];
    errors: string[];
    pending: number;
    structure: StructureReport;
    other: OtherState;
}
/** Wire shape returned by `GET /research-os/file`. */
export interface FilePreview {
    path: string;
    binary: boolean;
    text?: string;
    truncated?: boolean;
    bytes?: number;
    error?: string;
}
export interface SkillInfo {
    name: string;
    version: string;
    kind: 'router' | 'primary' | 'sub';
    stage: string;
    description: string;
    whenToUse: string | null;
    invocation: {
        user: boolean;
        model: boolean;
    };
    delegates: string[];
    outputs: {
        path: string;
        schema?: string;
    }[];
    next: string | null;
}
export interface SubSkillInfo {
    name: string;
    stage: string;
    parent: string[];
    description: string;
}
export interface SkillCatalogWire {
    human: SkillInfo[];
    sub: SubSkillInfo[];
    errors: {
        skill: string;
        reason: string;
    }[];
}
