import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Icon, type IconName } from './icons.js'
import { MarkdownView } from './Markdown.js'
import { backCommand, passCommand } from './labels.js'
import { AuditList } from './AuditList.js'
import {
  ActivityPanel,
  AuditPanel,
  ComparisonCoveragePanel,
  EvidenceGraphPanel,
  EvidenceTree,
  ExperimentsPanel,
  LessonsPanel,
  LiteraturePanel,
  MetricTable,
  PanelCard,
  PlanPanel,
  PrimaryAction,
  RulingsPanel,
  StageChecklist,
  stageMaterials,
  TimelineFeed,
  ViewTabs,
  type OverviewTab,
  type TabItem,
} from './Dashboard.js'
import {
  BaselineBars,
  ClaimMatrix,
  FigureWall,
  FoldStrips,
  FrameworkDiagram,
  NeighborList,
  NoveltyMap,
  PaperCoverage,
  PlanSheet,
  PreregSheet,
  ReviewMatrix,
  RouteCard,
  SearchFunnel,
  Spine,
  SurveyBrief,
  digestOf,
} from './story.js'
import { artifactDescription, artifactLabel, humanizeText, imageFiles, laterGroups } from './labels.js'
import { OtherView } from './OtherView.js'
import { panelStore } from './store.js'
import { NOOP_VIEW, useViewState, type ViewStateApi } from './viewState.js'
import type { ArtifactFile, ClaimEntry, FilePreview, GateReport, ProjectInfo, ProjectState, WorkspaceInfo } from './types.js'

// 三阶段：段内没有审批，段间只有通过（/ros-pass）与回退（/ros-back）。
const STAGE_ORDER: readonly string[] = ['frame', 'prove', 'present']

const STAGE_LABELS: Record<string, string> = {
  frame: '立题',
  prove: '实证',
  present: '成稿',
}

const STAGE_HINTS: Record<string, string> = {
  frame: '把问题、主张、洞察、挑战与组件写进一版方案；对照卡要引到原文，账本里每条都要能查。',
  prove: '按预注册执行，保留全部原始结果、失败和成本；每个数字进冻结表，判决写归因。',
  present: '先补齐主张与章节的映射，再写正文；评审意见逐条回应，图与引用先核对。',
}

const STAGE_SKILL: Record<string, string> = {
  frame: 'ros-frame',
  prove: 'ros-prove',
  present: 'ros-present',
}

const STAGE_ICONS: Record<string, IconName> = {
  frame: 'plan',
  prove: 'experiment',
  present: 'writing',
}

function asText(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

function asArray(value: unknown): Record<string, unknown>[] {
  const keep = (item: unknown): item is Record<string, unknown> => typeof item === 'object' && item !== null
  if (Array.isArray(value)) return value.filter(keep)
  if (value !== null && typeof value === 'object') {
    for (const key of ['routes', 'claims', 'items', 'entries']) {
      const inner = (value as Record<string, unknown>)[key]
      if (Array.isArray(inner)) return inner.filter(keep)
    }
  }
  return []
}

function stageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage
}

function reportFor(state: ProjectState | null, stage: string): GateReport | undefined {
  if (state === null) return undefined
  const reports = state.stageReports ?? []
  return reports.find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : undefined)
}

function dotClass(report: GateReport | undefined, current: boolean): string {
  if (report?.pass === true) return 'is-pass'
  if (current) return 'is-fail'
  return ''
}

function formatBytes(value: number | undefined): string {
  if (typeof value !== 'number') return ''
  if (value < 1024) return `${String(value)} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function basename(path: string): string {
  const at = path.lastIndexOf('/')
  return at < 0 ? path : path.slice(at + 1)
}

function nextStageOf(stage: string): string | undefined {
  const index = STAGE_ORDER.indexOf(stage)
  return index >= 0 && index < STAGE_ORDER.length - 1 ? STAGE_ORDER[index + 1] : undefined
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fall through to the textarea path; some webviews deny the Clipboard API.
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

function claimRows(state: ProjectState): ClaimEntry[] {
  const raw = state.claims
  if (raw === null || typeof raw !== 'object') return []
  const list = (raw as { claims?: unknown }).claims
  return Array.isArray(list) ? list.filter((item): item is ClaimEntry => typeof item === 'object' && item !== null) : []
}

/**
 * V3 removed the long "copy the advance prompt" flow: the kernel injects the
 * project, stage and gate through `research_skill_start`, so the human only
 * needs a short command. This returns exactly that.
 */
function buildPrompt(_root: string, _projectId: string, stage: string, _report: GateReport | undefined): string {
  return `用 ${STAGE_SKILL[stage] ?? 'ros'} 继续`
}

function buildOtherPrompt(_root: string, _projectId: string, _state: ProjectState): string {
  return '用 ros 整理“其他”页'
}

function currentSessionId(): string {
  try {
    const raw = window.localStorage.getItem('dsh.sessions.current')
    if (raw === null) return ''
    const value: unknown = JSON.parse(raw)
    if (value !== null && typeof value === 'object' && typeof (value as { sessionId?: unknown }).sessionId === 'string') {
      return (value as { sessionId: string }).sessionId
    }
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}

interface PatternGroupProps {
  pattern: string
  exists: boolean
  files: ArtifactFile[]
  onFile: (file: ArtifactFile) => void
}

function ArtifactRow({ file, onFile }: { file: ArtifactFile; onFile: (file: ArtifactFile) => void }) {
  return (
    <div className="ros-atrow" title={file.path}>
      <span className="ros-artifact-status"><Icon name="file" size={13} /></span>
      <span className="ros-atrow-path">{artifactLabel(file.path)}</span>
      <span className="ros-atrow-size">{artifactDescription(file.path)}</span>
      <span className="ros-atrow-state">就绪</span>
      <button type="button" className="ros-atrow-action" onClick={() => { onFile(file) }}>
        预览
      </button>
    </div>
  )
}

function PatternGroup({ pattern, exists, files, onFile }: PatternGroupProps) {
  // A non-wildcard pattern and its only file are the same path; showing both
  // the pattern header and the file row only duplicates the line.
  if (!pattern.includes('*')) {
    const file = files[0]
    if (file === undefined) {
      return (
        <div className="ros-atrow is-missing" title={pattern}>
          <span className="ros-artifact-status is-missing"><Icon name="alert" size={13} /></span>
          <span className="ros-atrow-path">{artifactLabel(pattern)}</span>
          <span className="ros-atrow-size">{artifactDescription(pattern)}</span>
          <span className="ros-atrow-state is-missing">缺失</span>
          <span className="ros-atrow-action is-off">—</span>
        </div>
      )
    }
    return <ArtifactRow file={file} onFile={onFile} />
  }
  return (
    <div className="ros-atgroup">
      <div className={`ros-atrow is-head${exists ? '' : ' is-missing'}`} title={pattern}>
        <span className={`ros-artifact-status${exists ? '' : ' is-missing'}`}>
          <Icon name={exists ? 'check' : 'alert'} size={13} />
        </span>
        <span className="ros-atrow-path">{artifactLabel(pattern)}</span>
        <span className="ros-atrow-size">{files.length > 0 ? `${String(files.length)} 个文件` : '还没有'}</span>
        <span className={`ros-atrow-state${exists ? '' : ' is-missing'}`}>{files.length > 0 ? '就绪' : '缺失'}</span>
        <span className="ros-atrow-action is-off">—</span>
      </div>
      {files.map((file) => <ArtifactRow key={file.path} file={file} onFile={onFile} />)}
    </div>
  )
}


/** The four overview cards, in their natural order. */
interface CardSpec {
  readonly id: string
  readonly span: string
  readonly title: (claims: number, events: number, figures: number) => string
  readonly count: (claims: number, events: number, figures: number) => string
  readonly action?: (setTab: (tab: OverviewTab) => void) => ReactNode
}

const CARDS: readonly CardSpec[] = [
  {
    id: 'question',
    span: 'ros-span-5',
    title: () => '研究问题',
    count: () => '当前选择',
  },
  {
    id: 'claims',
    span: 'ros-span-7',
    title: () => '主张与证据',
    count: (claims) => `${String(claims)} 条`,
    action: (setTab) => (
      <button type="button" className="ros-link-btn" onClick={() => { setTab('evidence') }}>
        全部证据<Icon name="chevron" size={11} />
      </button>
    ),
  },
  {
    id: 'timeline',
    span: 'ros-span-7',
    title: () => '最近发生',
    count: (_claims, events) => `${String(events)} 条`,
    action: (setTab) => (
      <button type="button" className="ros-link-btn" onClick={() => { setTab('process') }}>
        查看全部<Icon name="chevron" size={11} />
      </button>
    ),
  },
  {
    id: 'figures',
    span: 'ros-span-5',
    title: () => '图',
    count: (_claims, _events, figures) => `${String(figures)} 张`,
  },
]

/**
 * A card the human may move and annotate. Both are view state: they live in
 * localStorage and never reach the project directory.
 */
function MovableCard({ id, span, view, children }: {
  id: string
  span: string
  view: ViewStateApi
  children: ReactNode
}) {
  const [dragging, setDragging] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(() => view.note(id))
  const note = view.note(id)
  return (
    <section
      className={`ros-movable ${span}${dragging ? ' is-dragging' : ''}`}
      draggable
      onDragStart={(event) => {
        setDragging(true)
        event.dataTransfer.setData('text/ros-card', id)
        event.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={() => { setDragging(false) }}
      onDragOver={(event) => { event.preventDefault() }}
      onDrop={(event) => {
        const source = event.dataTransfer.getData('text/ros-card')
        if (source !== '' ) view.move(source, id)
      }}
    >
      <div className="ros-movable-bar">
        <span className="ros-movable-handle" title="拖动排序">⠿</span>
        <button type="button" className="ros-link-btn" onClick={() => { setEditing((value) => !value); setDraft(note) }}>
          {note === '' ? '加备注' : '改备注'}
        </button>
      </div>
      {editing ? (
        <input
          className="ros-input ros-movable-note"
          autoFocus
          value={draft}
          placeholder="这条只存在本机浏览器，不写入项目"
          onChange={(event) => { setDraft(event.target.value) }}
          onBlur={() => { view.setNote(id, draft); setEditing(false) }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') { view.setNote(id, draft); setEditing(false) }
            if (event.key === 'Escape') { setEditing(false) }
          }}
        />
      ) : null}
      {note !== '' && !editing ? <p className="ros-movable-note-text">{note}</p> : null}
      {children}
    </section>
  )
}

interface OverviewProps {
  state: ProjectState
  currentStage: string
  currentReport: GateReport | undefined
  workspaceId: string
  projectId: string
  onFile: (file: ArtifactFile) => void
  onCopyPrompt: () => void
  view?: ViewStateApi
  initialTab?: OverviewTab
  imageSrc?: (file: ArtifactFile) => string
}

export function Overview({
  state,
  currentStage,
  currentReport,
  workspaceId,
  projectId,
  onFile,
  onCopyPrompt,
  view = NOOP_VIEW,
  initialTab = 'overview',
  imageSrc,
}: OverviewProps) {
  const [tab, setTab] = useState<OverviewTab>(initialTab)
  const files = state.files ?? []
  const claims = claimRows(state)
  const digest = digestOf(state)
  const images = imageFiles(files)
  const srcOf = imageSrc ?? assetSrc(workspaceId, projectId)
  const rows = (currentReport?.required ?? []).length > 0
    ? (currentReport?.required ?? [])
    : state.artifacts.map((artifact) => artifact.path)
  const tabs: TabItem[] = [
    { id: 'overview', label: '主线', icon: 'overview' },
    { id: 'evidence', label: '证据', icon: 'idea', count: claims.length },
    { id: 'experiments', label: '实验', icon: 'experiment', count: state.experiments.length },
    { id: 'literature', label: '文献', icon: 'novelty', count: state.literature.entries.length + state.literature.neighbors.length },
    { id: 'process', label: '过程', icon: 'survey', count: state.timeline.total },
  ]
  return (
    <div className="ros-page">
      <Spine state={state} />

      <section className="ros-section">
        <ViewTabs tabs={tabs} active={tab} onChange={setTab} />

        {tab === 'overview' ? (
          <div className="ros-overview-grid">
            <MovableCard id="claims" span="ros-span-7" view={view}>
              <PanelCard
                title="主张 × 证据"
                count={`${String(claims.length)} 条主张`}
                className="ros-card-flat"
                action={<button type="button" className="ros-link-btn" onClick={() => { setTab('evidence') }}>全部证据<Icon name="chevron" size={11} /></button>}
              >
                <ClaimMatrix state={state} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="metrics" span="ros-span-5" view={view}>
              <PanelCard title="我们 vs 基线" count={`${String(digest.baselines.length)} 组`} className="ros-card-flat">
                <BaselineBars pairs={digest.baselines} experiments={state.experiments} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="figures" span="ros-span-7" view={view}>
              <PanelCard title="图与图注" count={`${String(images.length)} 张`} className="ros-card-flat">
                <FigureWall files={files} paper={digest.paper} imageSrc={srcOf} onFile={onFile} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="plan" span="ros-span-5" view={view}>
              <PanelCard title="方案版本与待重签项" count={state.plan.version === null ? '没有版本号' : `p v${String(state.plan.version)}`} className="ros-card-flat">
                <PlanPanel plan={state.plan} stale={state.gate.stale} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="comparisons" span="ros-span-7" view={view}>
              <PanelCard title="对照覆盖" count={`${String(state.comparisons.length)} 张卡`} className="ros-card-flat">
                <ComparisonCoveragePanel comparisons={state.comparisons} coverage={state.gate.comparisons} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="rulings" span="ros-span-6" view={view}>
              <PanelCard title="裁决账（只读）" count={`${String(state.rulings.count)} 条`} className="ros-card-flat">
                <RulingsPanel rulings={state.rulings} />
              </PanelCard>
            </MovableCard>

            <MovableCard id="lessons" span="ros-span-6" view={view}>
              <PanelCard title="教训账（只读）" count={`${String(state.lessons.count)} 条`} className="ros-card-flat">
                <LessonsPanel lessons={state.lessons} />
              </PanelCard>
            </MovableCard>
          </div>
        ) : null}

        {tab === 'evidence' ? (
          <div className="ros-stack-tight">
            <PanelCard title="主张 × 证据" count={`${String(claims.length)} 条`}>
              <ClaimMatrix state={state} limit={24} />
            </PanelCard>
            <PanelCard title="每条主张的判决条件" count="推翻它需要什么">
              <EvidenceTree claims={claims} experiments={state.experiments} />
            </PanelCard>
            <PanelCard title="证据关系" count="主张 → 实验 / 文献">
              <EvidenceGraphPanel claims={claims} experiments={state.experiments} />
            </PanelCard>
          </div>
        ) : null}

        {tab === 'experiments' ? (
          <div className="ros-stack-tight">
            <PanelCard title="我们 vs 基线" count={`${String(digest.baselines.length)} 组成对比较`}>
              <BaselineBars pairs={digest.baselines} experiments={state.experiments} />
            </PanelCard>
            <PanelCard title="逐折离散度" count={`${String(state.experiments.length)} 个实验`}>
              <FoldStrips experiments={state.experiments} />
            </PanelCard>
            <PanelCard title="实验与判决" count={`${String(state.experiments.length)} 个`}>
              <ExperimentsPanel experiments={state.experiments} />
            </PanelCard>
            <PanelCard title="全部指标" count="来自 results.json">
              <MetricTable experiments={state.experiments} />
            </PanelCard>
          </div>
        ) : null}

        {tab === 'literature' ? (
          <div className="ros-stack-tight">
            <PanelCard title="检索漏斗" count={`${String(state.literature.searchLog.queries)} 条检索式`}>
              <SearchFunnel literature={state.literature} />
            </PanelCard>
            <PanelCard title="增量定位" count={`${String(digest.novelty.neighbors.length)} 个最近邻`}>
              <NoveltyMap novelty={digest.novelty} />
              <NeighborList novelty={digest.novelty} literature={state.literature} />
            </PanelCard>
            <PanelCard title="文献与引用" count={`${String(state.literature.bib.entries)} 条参考文献`}>
              <LiteraturePanel literature={state.literature} />
            </PanelCard>
          </div>
        ) : null}

        {tab === 'process' ? (
          <div className="ros-stack-tight">
            <PanelCard title="最近发生" count={`${String(state.timeline.total)} 条`}>
              <TimelineFeed
                events={state.timeline.events}
                limit={40}
                total={state.timeline.total}
              />
            </PanelCard>
            <div className="ros-two-col">
              <PanelCard title="核对" count={`${String(state.audit.errors.length)} 错误 · ${String(state.audit.warnings.length)} 提醒`}>
                <AuditPanel state={state} onFile={onFile} />
              </PanelCard>
              <PanelCard title="活动分布" count="按事件类型">
                <ActivityPanel state={state} />
              </PanelCard>
            </div>
          </div>
        ) : null}

      </section>

      <details className="ros-details">
        <summary>本阶段材料与技术路径</summary>
        <p>主界面只显示人类名称；下面是内核使用的契约路径，排错时再看。</p>
        <div className="ros-atable">
          <div className="ros-athead">
            <span>材料</span><span>说明</span><span>状态</span><span>操作</span>
          </div>
          {rows.map((pattern) => {
            const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true
            return (
              <PatternGroup
                key={pattern}
                pattern={pattern}
                exists={exists}
                files={files.filter((file) => file.pattern === pattern)}
                onFile={onFile}
              />
            )
          })}
        </div>
      </details>
    </div>
  )
}

/** Default asset URL for a project file, shared by the grid and the stage pages. */
function assetSrc(workspaceId: string, projectId: string): (file: ArtifactFile) => string {
  return (file) => `/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`
}

interface StageViewProps {
  state: ProjectState
  stage: string
  report: GateReport | undefined
  workspaceId: string
  projectId: string
  onFile: (file: ArtifactFile) => void
  onCopyPrompt: () => void
  /** Copies a session command; the workbench never moves the stage itself. */
  onCopyLine?: (line: string) => void
  imageSrc?: (file: ArtifactFile) => string
}

export function StageView({ state, stage, report, workspaceId, projectId, onFile, onCopyPrompt, onCopyLine = () => undefined, imageSrc }: StageViewProps) {
  const files = state.files ?? []
  const digest = digestOf(state)
  const srcOf = imageSrc ?? assetSrc(workspaceId, projectId)
  const stageIndex = STAGE_ORDER.indexOf(stage)
  const hint = STAGE_HINTS[stage] ?? ''
  const materialRequired = stageMaterials(report?.required ?? [])
  const present = materialRequired.filter((pattern) => state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true).length

  return (
    <div className="ros-page">
      <header className="ros-page-head">
        <div className="ros-page-head-main">
          <h2 className="ros-page-head-title">
            <span className="ros-stage-mark"><Icon name={STAGE_ICONS[stage] ?? 'file'} size={15} /></span>
            {stageLabel(stage)}
            <span className="ros-page-head-index">第 {String(Math.max(1, stageIndex + 1))} / {String(STAGE_ORDER.length)} 步</span>
          </h2>
          <p className="ros-page-head-question">{hint}</p>
        </div>
      </header>

      {stage === 'frame' ? (
        <>
          <PanelCard
            title="方案：主张、洞察、挑战与组件"
            count={digest.method.version === undefined ? '来自 plan.md' : `plan.md v${String(digest.method.version)}`}
          >
            <PlanSheet method={digest.method} />
          </PanelCard>
          <PanelCard title="判据、预算、什么时候停" count="来自 plan.md 的 frontmatter">
            <RouteCard route={digest.route} />
          </PanelCard>
          {digest.method.framework.length === 0 ? null : (
            <PanelCard title="方案里的流程" count={`${String(digest.method.framework.length)} 步`}>
              <FrameworkDiagram steps={digest.method.framework} />
            </PanelCard>
          )}
          <PanelCard title="主张账本" count={`${String(claimRows(state).length)} 条主张`}>
            <ClaimMatrix state={state} limit={24} />
          </PanelCard>
          <PanelCard title="对照覆盖" count={`${String(state.comparisons.length)} 张卡`}>
            <ComparisonCoveragePanel comparisons={state.comparisons} coverage={report?.comparisons ?? []} />
          </PanelCard>
          <div className="ros-two-col">
            <PanelCard title="裁决账（只读）" count={`${String(state.rulings.count)} 条`}>
              <RulingsPanel rulings={state.rulings} />
            </PanelCard>
            <PanelCard title="教训账（只读）" count={`${String(state.lessons.count)} 条`}>
              <LessonsPanel lessons={state.lessons} />
            </PanelCard>
          </div>
          <PanelCard title="方案版本与待重签项" count={state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}`}>
            <PlanPanel plan={state.plan} stale={report?.stale ?? []} />
          </PanelCard>
          <PanelCard title="调研结论：基线、指标、还没解释的现象" count="来自 literature/survey.md">
            <SurveyBrief survey={digest.survey} literature={state.literature} />
          </PanelCard>
          <PanelCard title="增量定位" count={`${String(digest.novelty.neighbors.length)} 个最近邻`}>
            <NoveltyMap novelty={digest.novelty} />
          </PanelCard>
          <PanelCard title="检索漏斗" count={`${String(state.literature.searchLog.hits)} 条命中`}>
            <SearchFunnel literature={state.literature} />
          </PanelCard>
        </>
      ) : null}

      {stage === 'prove' ? (
        <>
          <PanelCard title="跑之前先冻结：预注册" count={`${String(digest.prereg.length)} 个实验`}>
            <PreregSheet prereg={digest.prereg} />
          </PanelCard>
          <PanelCard title="我们 vs 基线" count={`${String(digest.baselines.length)} 组成对比较`}>
            <BaselineBars pairs={digest.baselines} experiments={state.experiments} />
          </PanelCard>
          {digest.baselines.length === 0 ? null : (
            <PanelCard title="逐折离散度" count="每一折都是一个点">
              <FoldStrips experiments={state.experiments} />
            </PanelCard>
          )}
          <PanelCard title="每个实验的判决" count={`${String(state.experiments.length)} 个`}>
            <ExperimentsPanel experiments={state.experiments} />
          </PanelCard>
        </>
      ) : null}

      {stage === 'present' ? (
        <>
          <PanelCard title="论文结构：每条主张落在哪一节" count={`${String(digest.paper.sections.length)} 节`}>
            <PaperCoverage paper={digest.paper} state={state} />
          </PanelCard>
          <PanelCard title="审稿与逐条回应" count={digest.review === null ? '还没有评审' : `${String(digest.review.items.length)} 条问题`}>
            {digest.review === null
              ? <div className="ros-empty-line"><Icon name="rebuttal" size={13} />还没有 reviews/。评审结果进来后会在这里逐条对照回应。</div>
              : <ReviewMatrix review={digest.review} />}
          </PanelCard>
          <PanelCard title="图与图注" count={`${String(digest.paper.figures.length)} 张有图注`}>
            <FigureWall files={files} paper={digest.paper} imageSrc={srcOf} onFile={onFile} />
          </PanelCard>
          <PanelCard title="写进论文的数字" count="来自 results.json">
            <BaselineBars pairs={digest.baselines} experiments={state.experiments} />
          </PanelCard>
        </>
      ) : null}

      <GateStrip
        state={state}
        stage={stage}
        report={report}
        present={present}
        total={materialRequired.length}
        onFile={onFile}
        onCopyPrompt={onCopyPrompt}
        onCopyLine={onCopyLine}
      />

      <details className="ros-details">
        <summary>本阶段规则与产出说明</summary>
        <p>{hint}</p>
        <p>门禁只检查材料齐不齐、文件之间对不对得上。它判不了研究成立与否：看到「手续齐全」只说明这一段的纸面工作做完了。后续阶段的材料会列出来，但不挡本段。</p>
        <p>阶段只有人类能移动：通过敲 <code>{passCommand()}</code>，回退敲 <code>{backCommand()}&lt;理由&gt;</code>。回退只移动阶段，不改方案版本；改方案就在当前阶段写 <code>plan.md</code>，版本由写入通道加一。</p>
      </details>
    </div>
  )
}

/**
 * The gate, demoted to one line.
 *
 * A checklist of finished files is the least valuable thing on the page: it
 * says "we have files", not "we found something". It stays one click away for
 * the moment a stage will not advance.
 */
function GateStrip({ state, stage, report, present, total, onFile, onCopyPrompt, onCopyLine }: {
  state: ProjectState
  stage: string
  report: GateReport | undefined
  present: number
  total: number
  onFile: (file: ArtifactFile) => void
  onCopyPrompt: () => void
  onCopyLine: (line: string) => void
}) {
  const pass = report?.pass === true
  const missing = report?.missing ?? []
  const auditErrors = report?.audit.errors ?? []
  const later = report?.later ?? []
  const behind = report?.behind ?? []
  const failedSchemas = (report?.schemas ?? []).filter((schema) => !schema.ok)
  // 阻塞项里没有"待批决策"这一格了：段内没有审批，剩下的是待重签、缺对照与核对错误。
  const stale = report?.stale ?? []
  const uncovered = (report?.comparisons ?? []).filter((slot) => !slot.covered)
  const blockers = missing.length + auditErrors.length + failedSchemas.length + stale.length + uncovered.length
  const next = nextStageOf(stage)
  return (
    <section className={`ros-gate-strip is-${pass ? 'pass' : 'blocked'}`}>
      <div className="ros-gate-summary">
        <Icon name={pass ? 'check' : 'alert'} size={13} />
        <b>{pass ? '手续齐全（不判研究）' : '手续不全'}</b>
        <span>{present}/{total} 项材料</span>
        <span>{blockers === 0 ? '没有阻塞项' : `${String(blockers)} 个阻塞项`}</span>
        <span>{pass ? (next === undefined ? '这是最后一个阶段' : `下一步由人类敲 ${passCommand()}，进入「${stageLabel(next)}」`) : '补齐后由人类按 /ros-pass 进入下一段'}</span>
        {pass && next !== undefined ? (
          <button type="button" className="ros-btn is-primary" onClick={() => onCopyLine(passCommand())}>
            <Icon name="copy" size={13} />
            复制 {passCommand()}
          </button>
        ) : null}
      </div>
      <details>
        <summary>看本阶段要交的材料与阻塞原因</summary>
        <div className="ros-gate-body">
          <StageChecklist state={state} required={report?.required ?? []} onFile={onFile} onCopyPrompt={onCopyPrompt} />
          {missing.length === 0 ? null : (
            <div className="ros-gate-missing">缺：{missing.map((item) => artifactLabel(item)).join('、')}</div>
          )}
          {failedSchemas.length === 0 ? null : (
            <div className="ros-gate-missing">
              {failedSchemas.map((schema) => <div key={schema.path}>{artifactLabel(schema.path)}：{humanizeText(schema.errors.join('；'))}</div>)}
            </div>
          )}
          {auditErrors.length === 0 ? null : (
            <AuditList
              report={report?.audit}
              onOpen={(path) => {
                const file = state.files.find((item) => item.path === path)
                if (file !== undefined) onFile(file)
              }}
            />
          )}
          {stale.length === 0 ? null : (
            <div className="ros-gate-missing">
              待重签：{stale.map((item) => `${artifactLabel(item.path)}（基于 v${String(item.basedOn ?? '?')}，方案已到 v${String(item.current)}）`).join('、')}
            </div>
          )}
          {uncovered.length === 0 ? null : (
            <div className="ros-gate-missing">
              对照缺：{uncovered.map((slot) => slot.at).join('、')}——这一格只有模型自己的判断
            </div>
          )}
          {later.length === 0 ? null : (
            <div className="ros-gate-note">
              后续阶段的材料 {later.length} 项（提前写好，不挡本段）：{laterGroups(later).map((group) => `${group.label}（${String(group.count)}）`).join('、')}
            </div>
          )}
          {behind.length === 0 ? null : (
            <div className="ros-gate-note">
              基于旧版方案的证据 {behind.length} 项（只作溯源，不挡门禁）：{behind.map((item) => `${artifactLabel(item.path)}（v${String(item.basedOn ?? '?')}）`).join('、')}
            </div>
          )}
        </div>
      </details>
    </section>
  )
}

interface PreviewViewProps {
  file: ArtifactFile
  preview: FilePreview | null
  loading: boolean
  error: string | null
  onBack: () => void
  onCopyPath: () => void
}

function PreviewView({ file, preview, loading, error, onBack, onCopyPath }: PreviewViewProps) {
  return (
    <div>
      <button type="button" className="ros-preview-back" onClick={onBack}>
        <Icon name="back" size={13} />
        返回
      </button>
      <div className="ros-preview-head">
        <Icon name="file" size={15} />
        <span className="ros-preview-path">{file.path}</span>
        <span className="ros-preview-meta">{formatBytes(preview?.bytes)}</span>
        <button type="button" className="ros-btn is-quiet" aria-label="复制路径" onClick={onCopyPath}>
          <Icon name="copy" size={13} />
          复制路径
        </button>
      </div>

      {loading ? (
        <div className="ros-notice"><span className="ros-spinner" /> 读取中…</div>
      ) : error !== null ? (
        <div className="ros-notice"><strong>读取失败</strong><div>{error}</div></div>
      ) : preview?.binary === true ? (
        <div className="ros-notice">
          <strong>此文件不在面板内预览。</strong>
          <div>PDF / 二进制文件仍可在文件系统或论文视图中打开。</div>
        </div>
      ) : (
        <>
          {/\.(md|markdown)$/i.test(file.path)
            ? <MarkdownView text={preview?.text ?? ''} />
            : <pre className="ros-pre">{preview?.text ?? ''}</pre>}
          {preview?.truncated === true ? (
            <div className="ros-notice">文件超过 256KB，这里只显示前 256KB。</div>
          ) : null}
        </>
      )}
    </div>
  )
}

/** Frame-level workbench: workspace, overview, seven stages, other, preview. */
export function Panel() {
  const open = useSyncExternalStore(panelStore.subscribe, panelStore.isExpanded, panelStore.isExpanded)
  const [workspaces, setWorkspaces] = useState<WorkspaceInfo[]>([])
  const [workspaceId, setWorkspaceId] = useState('')
  const [workspaceTitle, setWorkspaceTitle] = useState('')
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false)
  const [projects, setProjects] = useState<ProjectInfo[]>([])
  const [projectsLoaded, setProjectsLoaded] = useState(false)
  const [registryNote, setRegistryNote] = useState<string | null>(null)
  const [projectId, setProjectId] = useState('')
  const [state, setState] = useState<ProjectState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selectedStage, setSelectedStage] = useState<string | null>(null)
  const [selectedOther, setSelectedOther] = useState(false)
  const [selectedFile, setSelectedFile] = useState<ArtifactFile | null>(null)
  const [preview, setPreview] = useState<FilePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const loadInFlight = useRef(false)
  const toastTimer = useRef<number | null>(null)
  // Card order and notes are browser-only: see client/viewState.ts.
  const view = useViewState(workspaceId)

  const notify = useCallback((text: string) => {
    setToast(text)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => { setToast(null) }, 2600)
  }, [])

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
  }, [])

  const load = useCallback(async (silent = false) => {
    if (workspaceId === '' || projectId === '') {
      setState(null)
      setError(null)
      return
    }
    // A silent poll must not queue behind (or duplicate) an in-flight request.
    if (silent && loadInFlight.current) return
    loadInFlight.current = true
    if (!silent) setLoading(true)
    try {
      // A poll takes the cached projection; an explicit refresh asks for a
      // fresh one, which is what the button promises.
      const response = await fetch(
        `/research-os/state?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}${silent ? '' : '&fresh=1'}`,
        { headers: { accept: 'application/json' } },
      )
      const body = await response.json() as ProjectState & { error?: string }
      if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`)
      setState(body)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      loadInFlight.current = false
      if (!silent) setLoading(false)
    }
  }, [projectId, workspaceId])

  // Resolve the DSH workspace from the current session, then fall back to the
  // user's last choice or the first registered workspace.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setWorkspaceLoaded(false)
    const session = currentSessionId()
    fetch(`/research-os/workspaces${session === '' ? '' : `?session=${encodeURIComponent(session)}`}`, {
      headers: { accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        return (await response.json()) as { workspaces?: WorkspaceInfo[]; current?: string | null }
      })
      .then((body) => {
        if (cancelled) return
        const list = Array.isArray(body.workspaces) ? body.workspaces : []
        setWorkspaces(list)
        const saved = window.localStorage.getItem('research-os.workspace')
        const next = body.current
          ?? list.find((item) => item.id === saved)?.id
          ?? list[0]?.id
          ?? ''
        setWorkspaceId(next)
        setWorkspaceTitle(list.find((item) => item.id === next)?.title ?? '')
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setWorkspaces([])
          setWorkspaceId('')
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      })
      .finally(() => { if (!cancelled) setWorkspaceLoaded(true) })
    return () => { cancelled = true }
  }, [open])

  useEffect(() => {
    if (!open || workspaceId === '') {
      setProjects([])
      setProjectsLoaded(false)
      return
    }
    let cancelled = false
    setProjectsLoaded(false)
    fetch(`/research-os/projects?workspace=${encodeURIComponent(workspaceId)}`, {
      headers: { accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        return (await response.json()) as { projects?: ProjectInfo[]; registry?: { source?: string; warnings?: string[] } }
      })
      .then((body) => {
        if (cancelled) return
        const list = Array.isArray(body.projects) ? body.projects : []
        setProjects(list)
        setRegistryNote(body.registry?.source === 'legacy'
          ? '旧注册表 research/projects.yaml；新增项目后写入 .research-os/registry.yaml'
          : body.registry?.warnings?.[0] ?? null)
        const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`)
          ?? window.localStorage.getItem('research-os.project')
        setProjectId((previous) =>
          list.find((project) => project.id === saved)?.id
          ?? list.find((project) => project.id === previous)?.id
          ?? list[0]?.id
          ?? '')
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setProjects([])
          setRegistryNote(null)
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      })
      .finally(() => { if (!cancelled) setProjectsLoaded(true) })
    return () => { cancelled = true }
  }, [open, workspaceId])

  useEffect(() => {
    setState(null)
    setSelectedStage(null)
    setSelectedOther(false)
    setSelectedFile(null)
  }, [projectId, workspaceId])

  useEffect(() => {
    if (!open) return
    void load()
    const timer = window.setInterval(() => {
      // Hidden tabs do not need to poll a 9p-backed workspace. One state read
      // costs ~1.4 s on /mnt/c (audit + seven stage checks), so the interval is
      // deliberately slow: the panel is a reading surface, not a live feed.
      if (!document.hidden) void load(true)
    }, 20000)
    return () => { window.clearInterval(timer) }
  }, [open, load])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (selectedFile !== null) {
        setSelectedFile(null)
        return
      }
      if (selectedOther) {
        setSelectedOther(false)
        return
      }
      panelStore.close()
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey) }
  }, [open, selectedFile, selectedOther])

  useEffect(() => {
    if (selectedFile === null || workspaceId === '' || projectId === '') {
      setPreview(null)
      setPreviewError(null)
      setPreviewLoading(false)
      return
    }
    let cancelled = false
    setPreview(null)
    setPreviewError(null)
    setPreviewLoading(true)
    fetch(
      `/research-os/file?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(selectedFile.path)}`,
      { headers: { accept: 'application/json' } },
    )
      .then(async (response) => {
        const body = (await response.json()) as FilePreview & { error?: string }
        if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`)
        return body
      })
      .then((body) => { if (!cancelled) setPreview(body) })
      .catch((cause: unknown) => {
        if (!cancelled) setPreviewError(cause instanceof Error ? cause.message : String(cause))
      })
      .finally(() => { if (!cancelled) setPreviewLoading(false) })
    return () => { cancelled = true }
  }, [projectId, selectedFile, workspaceId])

  const selectedProject = projects.find((project) => project.id === projectId)
  const projectTitle = asText(state?.project?.title, selectedProject?.title ?? 'Research OS')
  const currentStage = asText(state?.project?.stage, selectedProject?.stage ?? 'frame')
  const currentReport = reportFor(state, currentStage)
  const activeStage = selectedStage ?? currentStage
  const activeReport = reportFor(state, activeStage)
  const projectRoot = state?.root ?? selectedProject?.root ?? projectId

  const selectWorkspace = useCallback((id: string) => {
    if (id === workspaceId) return
    window.localStorage.setItem('research-os.workspace', id)
    setWorkspaceId(id)
    setWorkspaceTitle(workspaces.find((item) => item.id === id)?.title ?? '')
    setProjectId('')
    setState(null)
  }, [workspaceId, workspaces])

  const selectProject = useCallback((id: string) => {
    if (id === projectId) return
    window.localStorage.setItem(`research-os.project.${workspaceId}`, id)
    setProjectId(id)
  }, [projectId, workspaceId])

  const selectStage = useCallback((stage: string) => {
    setSelectedStage(stage)
    setSelectedOther(false)
    setSelectedFile(null)
  }, [])

  const selectOverview = useCallback(() => {
    setSelectedStage(null)
    setSelectedOther(false)
    setSelectedFile(null)
  }, [])

  const selectOther = useCallback(() => {
    setSelectedStage(null)
    setSelectedOther(true)
    setSelectedFile(null)
  }, [])

  const copyPrompt = useCallback(async () => {
    const command = buildPrompt(projectRoot, projectId, activeStage, activeReport)
    const ok = await copyText(command)
    notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`)
  }, [activeReport, activeStage, notify, projectId, projectRoot])

  const copyOtherPrompt = useCallback(async () => {
    if (state === null) return
    const command = buildOtherPrompt(projectRoot, projectId, state)
    const ok = await copyText(command)
    notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`)
  }, [notify, projectId, projectRoot, state])

  const copyPath = useCallback(async () => {
    if (selectedFile === null) return
    const ok = await copyText(selectedFile.path)
    notify(ok ? '路径已复制' : '复制失败')
  }, [notify, selectedFile])

  /**
   * The one primary action: copy the command that moves the project one step.
   *
   * When the gate is open the command is `/ros-pass` — a human keystroke, not a
   * click. The workbench has no approve button any more; it only prints the line,
   * because the authority to leave a stage belongs to the person typing it.
   */
  const primary = useMemo((): { line: string; label: string } => {
    if (state !== null && state.next.kind === 'advance') return { line: passCommand(), label: `复制 ${passCommand()}` }
    const skill = selectedStage !== null ? STAGE_SKILL[selectedStage] ?? 'ros' : STAGE_SKILL[currentStage] ?? 'ros'
    return { line: `/${skill} `, label: `复制 /${skill}` }
  }, [currentStage, selectedStage, state])

  const copyLine = useCallback(async (line: string) => {
    const ok = await copyText(line)
    notify(ok ? `已复制「${line.trim()}」` : `在会话里输入：${line.trim()}`)
  }, [notify])

  const title = selectedFile !== null
    ? basename(selectedFile.path)
    : selectedOther
      ? '其他'
      : selectedStage !== null
        ? stageLabel(selectedStage)
        : '总览'

  if (!open) return null

  return (
    <div
      className="ros-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) panelStore.close()
      }}
    >
      <div className="ros-scrim" />
      <div className="ros-workbench" role="dialog" aria-modal="true" aria-label="Research OS">
        <aside className="ros-side">
          <div className="ros-side-head">
            <div className="ros-mark">R</div>
            <div className="ros-brand">
              <div className="ros-brand-title">Research OS</div>
            </div>
          </div>

          <div className="ros-project">
            <div className="ros-project-head">
              {workspaces.length > 1 ? (
                <select
                  className="ros-project-select"
                  value={workspaceId}
                  aria-label="选择工作区"
                  onChange={(event) => { selectWorkspace(event.target.value) }}
                >
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>{workspace.title}</option>
                  ))}
                </select>
              ) : (
                <div className="ros-project-title">{workspaceTitle || '未识别工作区'}</div>
              )}
            </div>
            <div className={`ros-project-head ros-project-second${projectTitle === workspaceTitle ? ' is-same' : ''}`}>
              {projects.length > 1 ? (
                <select
                  className="ros-project-select"
                  value={projectId}
                  aria-label="选择项目"
                  onChange={(event) => { selectProject(event.target.value) }}
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>{project.title}</option>
                  ))}
                </select>
              ) : (
                <div className="ros-project-title">{projectTitle}</div>
              )}
            </div>
            <div className="ros-project-meta">
              {projectId === ''
                ? '尚未选择项目'
                : `${projectRoot}${state?.structure.fixed === false ? ' · 结构待补齐' : state?.lifecycle === 'adopting' ? ' · 接管中' : ''}`}
            </div>
            {projectsLoaded && projects.length === 0 ? (
              // The button is always visible now, so it must not open a dead end:
              // a workspace with no project says how to start one.
              <div className="ros-empty-project">
                <b>这个工作区还没有科研项目</b>
                <p>框架在这里不拦任何东西。要开始，在会话里敲：</p>
                <code>/ros-project new my-proj projects/my-proj 我的课题</code>
                <p className="muted">三个词是：项目 id（小写英文）、相对目录、显示标题。</p>
              </div>
            ) : null}
          </div>

          <nav className="ros-nav" aria-label="Research workbench">
            <button
              type="button"
              className={`ros-nav-item${selectedStage === null && selectedFile === null && !selectedOther ? ' is-active' : ''}`}
              onClick={selectOverview}
            >
              <span className="ros-nav-icon"><Icon name="overview" size={15} /></span>
              <span className="ros-nav-text">总览</span>
            </button>
            {STAGE_ORDER.map((stage) => {
              const report = reportFor(state, stage)
              const current = stage === currentStage
              return (
                <button
                  key={stage}
                  type="button"
                  className={`ros-nav-item${selectedStage === stage ? ' is-active' : ''}`}
                  onClick={() => { selectStage(stage) }}
                >
                  <span className="ros-nav-icon"><Icon name={STAGE_ICONS[stage] ?? 'file'} size={15} /></span>
                  <span className="ros-nav-text">{stageLabel(stage)}</span>
                  <span className={`ros-dot ${dotClass(report, current)}`} />
                </button>
              )
            })}
            <button
              type="button"
              className={`ros-nav-item${selectedOther ? ' is-active' : ''}`}
              onClick={selectOther}
            >
              <span className="ros-nav-icon"><Icon name="other" size={15} /></span>
              <span className="ros-nav-text">其他</span>
              {state !== null && state.other.counts.total > 0 ? (
                <span className="ros-nav-count">{state.other.counts.total}</span>
              ) : null}
            </button>
          </nav>
        </aside>

        <div className="ros-shell">
          <header className="ros-topbar">
            <div className="ros-topbar-main">
              <span className="ros-topbar-project">{projectTitle}</span>
              <span className="ros-crumb">{title}</span>
              {state === null ? null : (
                <>
                  <span className="ros-chip is-accent">{stageLabel(currentStage)}</span>
                  <span className={`ros-badge ${currentReport?.pass === true ? 'is-pass' : 'is-fail'}`}>
                    <Icon name={currentReport?.pass === true ? 'check' : 'alert'} size={11} />
                    {currentReport?.pass === true ? '手续齐全' : '手续不全'}
                  </span>
                </>
              )}
            </div>
            <div className="ros-topbar-actions">
              <PrimaryAction line={primary.line} label={primary.label} onCopy={(line) => { void copyLine(line) }} />
              <button type="button" className="ros-btn is-quiet" onClick={() => { void load() }} disabled={loading}>
                <Icon name="refresh" size={13} />
                {loading ? '读取中' : '刷新'}
              </button>
              <button
                type="button"
                className="ros-btn is-quiet"
                title="收起到右侧抽屉，聊天保持可见"
                onClick={() => { panelStore.openDock() }}
              >
                <Icon name="chevron" size={13} />
                抽屉
              </button>
              <button type="button" className="ros-btn is-quiet" onClick={() => { panelStore.close() }}>
                <Icon name="close" size={13} />
                关闭
              </button>
            </div>
          </header>

          <div className="ros-content">
            {error !== null ? (
              <div className="ros-notice">
                <strong>读取失败</strong>
                <div>{error}</div>
              </div>
            ) : null}

            {!workspaceLoaded ? (
              <div className="ros-empty">
                <span className="ros-spinner" />
                <div>读取工作区…</div>
              </div>
            ) : null}

            {workspaceLoaded && workspaces.length === 0 ? (
              <div className="ros-empty">
                <Icon name="alert" size={22} />
                <div className="ros-empty-title">没有可用工作区</div>
                <div>先在 DSH 中打开一个工作区，并在其中登记科研项目。</div>
              </div>
            ) : null}

            {workspaceLoaded && workspaces.length > 0 && !projectsLoaded && state === null && error === null ? (
              <div className="ros-empty">
                <span className="ros-spinner" />
                <div>读取项目列表…</div>
              </div>
            ) : null}

            {projectsLoaded && workspaceId !== '' && projects.length === 0 ? (
              <div className="ros-empty">
                <Icon name="file" size={22} />
                <div className="ros-empty-title">还没有科研项目</div>
                <div>
                  登记在 <code>.research-os/registry.yaml</code>；这里只读，登记由文件决定。
                </div>
              </div>
            ) : null}

            {projectsLoaded && projectId !== '' && state === null && error === null ? (
              <div className="ros-empty">
                <span className="ros-spinner" />
                <div>读取项目状态…</div>
              </div>
            ) : null}

            {state !== null && state.project === null ? (
              <div className="ros-empty">
                <Icon name="file" size={22} />
                <div className="ros-empty-title">项目文件缺失</div>
                <div>
                  已登记，但 {projectRoot}/project.yaml 不存在或不可读。在会话输入 <code>/ros 补齐固定结构</code>。
                </div>
              </div>
            ) : null}

            {state !== null && state.project !== null && selectedFile !== null ? (
              <PreviewView
                file={selectedFile}
                preview={preview}
                loading={previewLoading}
                error={previewError}
                onBack={() => { setSelectedFile(null) }}
                onCopyPath={() => { void copyPath() }}
              />
            ) : null}

            {state !== null && state.project !== null && selectedFile === null && selectedOther ? (
              <OtherView
                workspaceId={workspaceId}
                projectId={projectId}
                state={state}
                onCopyPrompt={() => { void copyOtherPrompt() }}
              />
            ) : null}

            {state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage !== null ? (
              <StageView
                state={state}
                stage={selectedStage}
                report={activeReport}
                workspaceId={workspaceId}
                projectId={projectId}
                onFile={setSelectedFile}
                onCopyPrompt={() => { void copyPrompt() }}
                onCopyLine={(line) => { void copyLine(line) }}
              />
            ) : null}

            {state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage === null ? (
              <Overview
                state={state}
                currentStage={currentStage}
                currentReport={currentReport}
                workspaceId={workspaceId}
                projectId={projectId}
                onFile={setSelectedFile}
                onCopyPrompt={() => { void copyPrompt() }}
                view={view}
              />
            ) : null}
          </div>
        </div>

        {toast !== null ? <div className="ros-toast">{toast}</div> : null}
      </div>
    </div>
  )
}
