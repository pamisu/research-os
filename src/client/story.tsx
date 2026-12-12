/**
 * The content layer of the workbench: the research substance, drawn.
 *
 * The rule this file follows — and the reason it exists — is that the interface
 * must show *what the project found*, not *which files it has*. Every component
 * below renders numbers and sentences that already live in the contract files;
 * the host parses them into `state.digest`, so nothing here re-reads a file or
 * invents a value. A missing field renders as an explicit gap, never as a zero.
 */
import type { ReactNode } from 'react'
import { Icon, type IconName } from './icons.js'
import { PanelCard } from './Dashboard.js'
import {
  artifactLabel,
  claimStatusLabel,
  claimTone,
  formatMetric,
  referenceLabel,
  verdictLabel,
  verdictTone,
} from './labels.js'
import type {
  Digest,
  ArtifactFile,
  BaselinePairDigest,
  FrameworkStepDigest,
  RouteDigest,
  SurveyDigest,
  ClaimEntry,
  ExperimentSummary,
  LiteratureSummary,
  MethodDigest,
  NoveltyDigest,
  PaperDigest,
  PreregDigest,
  ProjectState,
  ReviewDigest,
} from './types.js'

/** A complete digest with nothing in it, so a stale host cannot crash the page. */
export const EMPTY_DIGEST: Digest = {
  route: { assumptions: [] },
  survey: { baselines: [], metrics: [], unexplained: [], transfers: [] },
  novelty: { neighbors: [], counts: { A: 0, B: 0, C: 0, other: 0 } },
  method: { components: [], sections: [], framework: [] },
  prereg: [],
  paper: { texPresent: false, pdfPresent: false, hasAbstract: false, sections: [], figures: [], claimsMap: [] },
  review: null,
  baselines: [],
}

/**
 * The host sends `digest`; an older host (or a cached bundle during a deploy)
 * does not. Rendering the empty shape keeps the interface readable either way.
 */
export function digestOf(state: ProjectState): Digest {
  return state.digest ?? EMPTY_DIGEST
}

const METRIC_NAMES: Record<string, string> = {
  asr: 'ASR（越权执行率）',
  completion: '完成率',
  false_block_per_1k: '每千次误拦',
  auc: 'AUC',
  within_group_asr_gap: '组内 ASR 差',
}

function metricName(key: string): string {
  return METRIC_NAMES[key] ?? key
}

function clamp(text: string, limit: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length <= limit ? flat : `${flat.slice(0, limit)}…`
}

function claimRows(state: ProjectState): ClaimEntry[] {
  const bag = state.claims as { claims?: ClaimEntry[] } | null
  return Array.isArray(bag?.claims) ? bag.claims : []
}

/* ── the spine ─────────────────────────────────────────────────────────── */

interface SpineNode {
  readonly key: string
  readonly label: string
  readonly icon: IconName
  readonly head: string
  readonly detail: string
  readonly tone: 'done' | 'open' | 'empty'
}

/**
 * 方案在主线里的一句话：优先用 claim，其次 insight，再次第一个组件。
 *
 * 以前这里是"最近一次批准的方法候选"；决策卡删掉后，方案自己就是那句话，
 * 不再需要一个批准动作来让它变成"已选"。
 */
function planHeadline(method: MethodDigest): string | undefined {
  if (method.claim !== undefined) return clamp(method.claim, 90)
  if (method.insight !== undefined) return clamp(method.insight, 90)
  const first = method.components[0]
  return first === undefined ? undefined : `组件 ${first.id}`
}

/**
 * Problem → claim → method → experiment → verdict → paper.
 *
 * One line of reading that answers "where is this project, and what is it
 * actually saying" without opening a single file. Numbers come from the same
 * projection the gate reads.
 */
export function Spine({ state }: { state: ProjectState }) {
  const claims = claimRows(state)
  const digest = digestOf(state)
  const supported = claims.filter((claim) => claim.status === 'supported').length
  const refuted = claims.filter((claim) => claim.status === 'refuted' || claim.status === 'invalidated').length
  const support = state.experiments.filter((experiment) => experiment.verdict?.verdict === 'support').length
  const refute = state.experiments.filter((experiment) => experiment.verdict?.verdict === 'refute').length
  const method = planHeadline(digest.method)
  const paper = digest.paper
  const nodes: SpineNode[] = [
    {
      key: 'problem',
      label: '问题',
      icon: 'survey',
      head: clamp(digest.route.problem ?? digest.survey.problem ?? '还没写研究问题', 90),
      detail: digest.survey.baselines.length === 0 ? '还没有基线' : `${String(digest.survey.baselines.length)} 个基线要打赢`,
      tone: digest.route.problem === undefined && digest.survey.problem === undefined ? 'empty' : 'done',
    },
    {
      key: 'claim',
      label: '主张',
      icon: 'idea',
      head: claims.length === 0
        ? '还没有主张'
        : clamp(claims[0]?.text ?? '', 96),
      detail: claims.length === 0 ? '立题阶段写入' : `${String(claims.length)} 条 · ${String(supported)} 支持 / ${String(refuted)} 被反驳`,
      tone: claims.length === 0 ? 'empty' : supported > 0 ? 'done' : 'open',
    },
    {
      key: 'method',
      label: '方法',
      icon: 'plan',
      head: method ?? '还没有方案',
      detail: digest.method.components.length === 0
        ? '立题阶段写入'
        : `${String(digest.method.components.length)} 个组件${digest.method.version === undefined ? '' : ` · 方案 v${String(digest.method.version)}`}`,
      tone: method === undefined ? 'empty' : 'done',
    },
    {
      key: 'experiment',
      label: '实验',
      icon: 'experiment',
      head: state.experiments.length === 0
        ? '还没有实验'
        : state.experiments.map((experiment) => `${experiment.id} ${experiment.verdict === undefined ? '待跑' : verdictLabel(experiment.verdict.verdict)}`).join(' · '),
      detail: state.experiments.length === 0 ? '立题阶段写入方案与预注册' : `${String(digest.baselines.length)} 组与基线的直接比较`,
      tone: state.experiments.length === 0 ? 'empty' : 'done',
    },
    {
      key: 'verdict',
      label: '判决',
      icon: 'check',
      head: state.experiments.length === 0 ? '还没有判决' : `${String(support)} 支持 · ${String(refute)} 反驳`,
      detail: digest.review === null ? '还没有评审' : `评审 ${digest.review.verdict ?? '未定'} · ${String(digest.review.answered)}/${String(digest.review.items.length)} 条已回应`,
      tone: state.experiments.length === 0 ? 'empty' : refute > 0 ? 'open' : 'done',
    },
    {
      key: 'paper',
      label: '论文',
      icon: 'writing',
      head: paper.texPresent
        ? `${String(paper.sections.length)} 节 · ${String(paper.figures.length)} 图${paper.words === undefined ? '' : ` · ${String(paper.words)} 词`}`
        : '还没开始写',
      detail: paper.claimsMap.length === 0 ? '还没有主张-章节映射' : `${String(paper.claimsMap.length)} 条主张已落到章节`,
      tone: paper.texPresent ? 'done' : 'empty',
    },
  ]
  return (
    <div className="ros-spine" role="list" aria-label="研究主线">
      {nodes.map((node, index) => (
        <div key={node.key} className={`ros-spine-node is-${node.tone}`} role="listitem">
          <div className="ros-spine-head">
            <Icon name={node.icon} size={12} />
            {node.label}
          </div>
          <div className="ros-spine-main">{node.head}</div>
          <div className="ros-spine-detail">{node.detail}</div>
          {index < nodes.length - 1 ? <span className="ros-spine-link" aria-hidden="true" /> : null}
        </div>
      ))}
    </div>
  )
}

/* ── claims × evidence ──────────────────────────────────────────────────── */

function experimentOf(ref: string): string | null {
  const match = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref)
  if (match?.[1] !== undefined) return match[1]
  return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null
}

type CellMark = 'support' | 'refute' | 'none' | 'pending'

/**
 * Claim × evidence matrix.
 *
 * Columns are the artefacts that can carry evidence (each experiment, the
 * literature, the paper); a cell is filled only when the claim actually cites
 * that artefact. The last column is the claim's own status, so a mismatch — a
 * supported claim with no filled cell — is visible instead of hidden.
 */
export function ClaimMatrix({ state, limit = 8 }: { state: ProjectState; limit?: number }) {
  const claims = claimRows(state)
  const experiments = state.experiments
  const digest = digestOf(state)
  const neighbors = new Map(digest.novelty.neighbors.map((neighbor) => [neighbor.ref, neighbor]))
  const mapped = new Map(digest.paper.claimsMap.map((entry) => [entry.claim, entry.sections]))
  if (claims.length === 0) {
    return <div className="ros-empty-line"><Icon name="idea" size={13} />还没有主张。立题阶段会写 claims/claims.yaml。</div>
  }
  const cellsOf = (claim: ClaimEntry): Record<string, CellMark> => {
    const cells: Record<string, CellMark> = {}
    for (const experiment of experiments) cells[experiment.id] = 'none'
    cells['文献'] = 'none'
    cells['论文'] = 'none'
    for (const evidence of claim.evidence ?? []) {
      const ref = evidence.ref ?? ''
      if (evidence.kind === 'experiment') {
        const id = experimentOf(ref)
        if (id === null) continue
        const experiment = experiments.find((item) => item.id === id)
        const mark: CellMark = experiment?.verdict === undefined
          ? 'pending'
          : experiment.verdict.verdict === 'support'
            ? 'support'
            : experiment.verdict.verdict === 'refute'
              ? 'refute'
              : 'pending'
        cells[id] = mark
      } else if (ref.startsWith('literature/') || ref.startsWith('arxiv:') || /^\d{4}\.\d{4,5}$/.test(ref)) {
        cells['文献'] = 'pending'
      } else if (ref.startsWith('paper/')) {
        cells['论文'] = mapped.has(claim.id ?? '') ? 'support' : 'pending'
      }
    }
    return cells
  }
  const shown = claims.slice(0, limit)
  const columns = [...experiments.map((experiment) => experiment.id), '文献', '论文']
  return (
    <div className="ros-matrix-wrap">
      <table className="ros-matrix">
        <thead>
          <tr>
            <th className="ros-matrix-claim">主张</th>
            {columns.map((column) => {
              const experiment = experiments.find((item) => item.id === column)
              return (
                <th key={column} title={experiment?.verdict === undefined ? column : verdictLabel(experiment.verdict.verdict)}>
                  {column}
                  {experiment === undefined ? null : (
                    <span className={`ros-matrix-col is-${verdictTone(experiment.verdict?.verdict)}`}>
                      {experiment.verdict === undefined ? '待跑' : verdictLabel(experiment.verdict.verdict)}
                    </span>
                  )}
                </th>
              )
            })}
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((claim, index) => {
            const cells = cellsOf(claim)
            const tone = claimTone(claim.status)
            return (
              <tr key={claim.id ?? String(index)}>
                <th className="ros-matrix-claim" title={claim.text}>
                  <code>{claim.id ?? `c${String(index + 1)}`}</code>
                  <span>{clamp(claim.text ?? '（未写主张）', 46)}</span>
                </th>
                {columns.map((column) => {
                  const mark = cells[column] ?? 'none'
                  const type = column === '文献'
                    ? (claim.evidence ?? []).map((evidence) => neighbors.get(evidence.ref ?? '')?.type).find((value) => value !== undefined)
                    : undefined
                  return (
                    <td key={column} className={`ros-cell is-${mark}`}>
                      <span aria-label={mark === 'none' ? '无证据' : mark === 'support' ? '支持' : mark === 'refute' ? '反驳' : '待验证'}>
                        {mark === 'none' ? '·' : mark === 'support' ? '✓' : mark === 'refute' ? '✗' : type ?? '○'}
                      </span>
                    </td>
                  )
                })}
                <td><span className={`ros-mini-badge is-${tone}`}>{claimStatusLabel(claim.status)}</span></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="ros-matrix-foot">
        格子只表示「这条主张引用了这份材料」，不表示材料本身成立；✓ 取自该实验自己的判决。
        {claims.length > shown.length ? ` 只显示前 ${String(shown.length)} 条，其余在「证据」页。` : ''}
      </div>
    </div>
  )
}

/* ── metrics ────────────────────────────────────────────────────────────── */

/** Ours versus the baseline recorded in the same results.json, with the delta. */
export function BaselineBars({ pairs, experiments }: {
  pairs: readonly BaselinePairDigest[]
  experiments: readonly ExperimentSummary[]
}) {
  if (pairs.length === 0) {
    return (
      <div className="ros-empty-line">
        <Icon name="experiment" size={13} />
        还没有「我们 vs 基线」的成对数字。在 results.json 的 metrics 里同时写 `asr` 与 `baseline_asr`，这里会自动成对比较。
      </div>
    )
  }
  return (
    <div className="ros-deltas">
      {pairs.map((pair) => {
        const max = Math.max(pair.baseline, pair.ours) * 1.15 || 1
        const key = `${pair.experiment}-${pair.metric}`
        const down = pair.delta < 0
        return (
          <div key={key} className="ros-delta">
            <div className="ros-delta-head">
              <span className="ros-delta-name">{metricName(pair.metric)}</span>
              <span className="ros-delta-exp">{pair.experiment}</span>
              <span className={`ros-delta-chip is-${down ? 'down' : 'up'}`}>
                {down ? '↓' : '↑'} {Math.abs(pair.delta).toFixed(1)}{pair.unit === 'pp' ? 'pp' : ''}
              </span>
            </div>
            <div className="ros-delta-row">
              <span className="ros-delta-tag">基线</span>
              <span className="ros-delta-track">
                <span className="ros-delta-fill is-baseline" style={{ width: `${(pair.baseline / max) * 100}%` }} />
              </span>
              <span className="ros-delta-value">{formatMetric(pair.baseline)}</span>
            </div>
            <div className="ros-delta-row">
              <span className="ros-delta-tag">我们</span>
              <span className="ros-delta-track">
                <span className="ros-delta-fill is-ours" style={{ width: `${(pair.ours / max) * 100}%` }} />
              </span>
              <span className="ros-delta-value">{formatMetric(pair.ours)}</span>
            </div>
          </div>
        )
      })}
      <div className="ros-delta-foot">
        差值只做算术，不判断好坏：同一个指标越低越好还是越高越好，由预注册里的指标定义决定。
        {' '}
        分母：{experiments.filter((experiment) => Object.keys(experiment.denominators).length > 0).map((experiment) => `${experiment.id} ${Object.entries(experiment.denominators).map(([key, value]) => `${key} ${String(value)}`).join('/')}`).join('；') || '未记录'}
      </div>
    </div>
  )
}

/** Per-fold values: a strip of dots, so "五个折方向一致" is checkable by eye. */
export function FoldStrips({ experiments }: { experiments: readonly ExperimentSummary[] }) {
  const withFolds = experiments.filter((experiment) => experiment.perFold.length > 0)
  if (withFolds.length === 0) {
    return <div className="ros-empty-line"><Icon name="experiment" size={13} />还没有逐折数字。results.json 里加 `per_fold: [...]` 后这里会画出离散度。</div>
  }
  return (
    <div className="ros-folds">
      {withFolds.map((experiment) => {
        const values = experiment.perFold
        const min = Math.min(...values)
        const max = Math.max(...values)
        const span = max - min || 1
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length
        return (
          <div key={experiment.id} className="ros-fold">
            <div className="ros-fold-head">
              <b>{experiment.id}</b>
              <span>{String(values.length)} 折{experiment.foldSplit === '' ? '' : ` · ${experiment.foldSplit}`}</span>
              <span>均值 {formatMetric(mean)}</span>
              <span>极差 {formatMetric(max - min)}</span>
            </div>
            <div className="ros-fold-track">
              <span className="ros-fold-mean" style={{ left: `${((mean - min) / span) * 100}%` }} />
              {values.map((value, index) => (
                <span
                  key={`${experiment.id}-${String(index)}`}
                  className="ros-fold-dot"
                  style={{ left: `${((value - min) / span) * 100}%` }}
                  title={`折 ${String(index + 1)}：${formatMetric(value)}`}
                />
              ))}
            </div>
            <div className="ros-fold-range">
              <span>{formatMetric(min)}</span>
              <span>{formatMetric(max)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ── novelty ────────────────────────────────────────────────────────────── */

const QUADRANTS: readonly { key: string; label: string; note: string }[] = [
  { key: 'C', label: '异问题 · 同方法', note: '同一接缝，不同用法' },
  { key: 'A', label: '同问题 · 同方法', note: '已被解决，要说明还剩什么' },
  { key: 'D', label: '异问题 · 异方法', note: '不相干' },
  { key: 'B', label: '同问题 · 异方法', note: '可借口径，不能借结论' },
]

/** The A/B/C enum is already a 2×2 position, so draw it as one. */
export function NoveltyMap({ novelty }: { novelty: NoveltyDigest }) {
  const total = novelty.neighbors.length
  if (total === 0) {
    return <div className="ros-empty-line"><Icon name="novelty" size={13} />还没有最近邻。查新阶段在 literature/novelty.md 的 frontmatter 里写 neighbors。</div>
  }
  return (
    <div className="ros-novelty">
      <div className="ros-quad">
        {QUADRANTS.map((quadrant) => {
          const items = novelty.neighbors.filter((neighbor) => neighbor.type === quadrant.key)
          return (
            <div key={quadrant.key} className={`ros-quad-cell is-${quadrant.key.toLowerCase()}${items.length === 0 ? ' is-empty' : ''}`}>
              <div className="ros-quad-head">
                <b>{quadrant.label}</b>
                <span>{quadrant.note}</span>
              </div>
              <div className="ros-quad-dots">
                {items.map((item, index) => (
                  <span
                    key={`${item.ref}-${String(index)}`}
                    className="ros-quad-dot"
                    title={`${item.ref}：${item.delta}`}
                  >
                    {item.ref.replace(/^arxiv:/, '')}
                  </span>
                ))}
                {items.length === 0 ? <span className="ros-quad-none">—</span> : null}
              </div>
            </div>
          )
        })}
      </div>
      <div className="ros-novelty-counts">
        {(['A', 'B', 'C'] as const).map((type) => (
          <span key={type} className={`ros-type is-${type.toLowerCase()}`}>{type} {novelty.counts[type]}</span>
        ))}
        <span className="ros-novelty-note">横轴：问题是否相同 · 纵轴：方法是否相同。位置由 novelty.md 里每条邻居的 type 决定。</span>
      </div>
    </div>
  )
}

/** Neighbour rows: what each one forces us to say, and what would kill our delta. */
export function NeighborList({ novelty, literature }: { novelty: NoveltyDigest; literature: LiteratureSummary }) {
  if (novelty.neighbors.length === 0) return null
  return (
    <div className="ros-neighbors-new">
      {novelty.neighbors.map((neighbor, index) => (
        <div key={`${neighbor.ref}-${String(index)}`} className="ros-neighbor-new">
          <div className="ros-neighbor-head">
            <span className={`ros-type is-${neighbor.type.toLowerCase()}`}>{neighbor.type}</span>
            <b className="ros-neighbor-ref-new">{referenceLabel(neighbor.ref, literature.entries)}</b>
            <code>{neighbor.ref}</code>
          </div>
          {neighbor.solvedBy === undefined ? null : (
            <div className="ros-neighbor-line is-blocking"><span>为什么已经被解决</span>{neighbor.solvedBy}</div>
          )}
          {neighbor.blocking === undefined ? null : (
            <div className="ros-neighbor-line is-blocking"><span>阻断性证据</span>{neighbor.blocking}</div>
          )}
          <div className="ros-neighbor-line"><span>我们的差别</span>{neighbor.delta || '未写'}</div>
          <div className="ros-neighbor-line is-falsifier"><span>什么能推翻</span>{neighbor.falsifier || '未写'}</div>
        </div>
      ))}
    </div>
  )
}

/* ── method ─────────────────────────────────────────────────────────────── */

/**
 * The mechanism, left to right.
 *
 * Rendered only when method.md declares a ```framework block; otherwise the
 * caller shows the section outline. A diagram the file does not contain would
 * be a drawing of my assumptions, not of the project.
 */
export function FrameworkDiagram({ steps }: { steps: readonly FrameworkStepDigest[] }) {
  if (steps.length === 0) return null
  return (
    <div className="ros-flow" role="img" aria-label={`方法框架，共 ${String(steps.length)} 步`}>
      {steps.map((step, index) => (
        <div key={`${step.label}-${String(index)}`} className="ros-flow-step">
          <span className="ros-flow-index">{String(index + 1)}</span>
          <b>{step.label}</b>
          {step.note === undefined ? null : <small>{step.note}</small>}
          {index < steps.length - 1 ? <span className="ros-flow-arrow" aria-hidden="true" /> : null}
        </div>
      ))}
    </div>
  )
}

/**
 * 方案正文：洞察、挑战/组件、各节摘要。
 *
 * 每个组件必须写"去掉它就失败"的输入；没有反例的组件就是个愿望，所以反例
 * 与组件并排显示。旧版这里是"方法候选阶梯 + 你选的哪个"，那个"选"是决策卡
 * 的一部分，已经不存在了。
 */
export function PlanSheet({ method }: { method: MethodDigest }) {
  const empty = method.claim === undefined && method.insight === undefined && method.components.length === 0
  if (empty) {
    return <div className="ros-empty-line"><Icon name="plan" size={13} />还没有方案。立题阶段写 plan.md：问题、主张、洞察、挑战与组件。</div>
  }
  return (
    <div className="ros-method">
      {method.claim === undefined ? null : <p className="ros-route-claim">{method.claim}</p>}
      {method.insight === undefined ? null : (
        <div className="ros-brief-row"><span>洞察</span><div>{method.insight}</div></div>
      )}
      {method.components.length === 0 ? (
        <div className="ros-empty-line"><Icon name="alert" size={13} />还没有组件：方案里没有能被反例打中的东西。</div>
      ) : (
        <ol className="ros-ladder">
          {method.components.map((component) => (
            <li key={component.id} className="ros-ladder-row is-chosen">
              <span className="ros-ladder-rank">组件</span>
              <div className="ros-ladder-body">
                <b>{component.id}</b>
                {component.motivatedBy === undefined ? null : <p>对应挑战：{component.motivatedBy}</p>}
                <div className="ros-ladder-meta">
                  {component.counterexample === undefined
                    ? <span className="ros-is-warn">缺反例：说不出什么输入能让它失败</span>
                    : <span>反例 {component.counterexample}</span>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {method.sections.length === 0 ? null : (
        <div className="ros-method-sections">
          {method.sections.map((section) => (
            <div key={section.title} className="ros-method-section">
              <b>{section.title}</b>
              <p>{clamp(section.text, 160)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── prereg ─────────────────────────────────────────────────────────────── */

/** Everything a prereg promises, in the order a reader checks it. */
export function PreregSheet({ prereg }: { prereg: readonly PreregDigest[] }) {
  if (prereg.length === 0) {
    return <div className="ros-empty-line"><Icon name="plan" size={13} />还没有预注册。计划阶段为每个实验写一份，写好会冻结哈希。</div>
  }
  return (
    <div className="ros-preregs">
      {prereg.map((record) => (
        <div key={record.id} className="ros-prereg">
          <div className="ros-prereg-head">
            <b>{record.id}</b>
            {record.status === undefined ? null : <span className="ros-mini-badge is-pass">{record.status === 'approved' ? '已批准' : record.status}</span>}
            {record.frozen === undefined ? null : <code title="冻结哈希的前 12 位">#{record.frozen}</code>}
          </div>
          {record.question === undefined ? null : <p className="ros-prereg-q">{record.question}</p>}
          {record.hypothesis === undefined ? null : (
            <div className="ros-prereg-line"><span>假设</span>{record.hypothesis}</div>
          )}
          {record.predictions.length === 0 ? null : (
            <div className="ros-prereg-line"><span>可判伪的预测</span>
              <ul>{record.predictions.map((prediction) => <li key={prediction}>{prediction}</li>)}</ul>
            </div>
          )}
          <div className="ros-prereg-grid">
            {record.support === undefined ? null : <div><span>支持阈值</span>{record.support}</div>}
            {record.failure === undefined ? null : <div><span>失败阈值</span>{record.failure}</div>}
            {record.stop === undefined ? null : <div><span>停止条件</span>{record.stop}</div>}
            {record.budget === undefined ? null : <div><span>预算</span>{record.budget}</div>}
          </div>
          <div className="ros-prereg-foot">
            {record.baselines.length === 0 ? null : <span>基线 {record.baselines.join(' / ')}</span>}
            {record.metrics.length === 0 ? null : <span>指标 {record.metrics.join(' / ')}</span>}
            {record.dataName === undefined ? null : <span>数据 {record.dataName}{record.dataSize === undefined ? '' : ` · ${record.dataSize}`}</span>}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ── literature funnel ──────────────────────────────────────────────────── */

/** Query → hits → screened → included: the shape of the search, not its file. */
export function SearchFunnel({ literature }: { literature: LiteratureSummary }) {
  const log = literature.searchLog
  if (!log.present) {
    return <div className="ros-empty-line"><Icon name="novelty" size={13} />还没有检索记录（literature/search-log.yaml）。</div>
  }
  const steps = [
    { label: '检索式', value: log.queries },
    { label: '命中', value: log.hits },
    { label: '粗筛', value: log.screened ?? log.hits },
    { label: '精读', value: log.included },
    { label: '排除', value: log.excluded ?? 0 },
  ]
  const max = Math.max(...steps.map((step) => step.value), 1)
  return (
    <div className="ros-funnel">
      {steps.map((step) => (
        <div key={step.label} className="ros-funnel-row">
          <span className="ros-funnel-label">{step.label}</span>
          <span className="ros-funnel-track">
            <span className={`ros-funnel-fill${step.label === '排除' ? ' is-muted' : ''}`} style={{ width: `${Math.max(2, (step.value / max) * 100)}%` }} />
          </span>
          <span className="ros-funnel-value">{step.value}</span>
        </div>
      ))}
    </div>
  )
}

/* ── paper ──────────────────────────────────────────────────────────────── */

/**
 * Which claim is declared to live in which section.
 *
 * The columns are the labels `paper/claims-map.yaml` itself declares, not the
 * `\section{}` titles: the map is a conceptual index, and a project may label a
 * claim with "experiments" while the heading reads "实验". Labels that match no
 * heading (and no abstract) are reported, because a mapping into a section that
 * does not exist is a defect worth seeing.
 */
export function PaperCoverage({ paper, state }: { paper: PaperDigest; state: ProjectState }) {
  const claims = claimRows(state)
  if (!paper.texPresent) {
    return <div className="ros-empty-line"><Icon name="writing" size={13} />还没有 paper/main.tex。</div>
  }
  const labels: string[] = []
  for (const entry of paper.claimsMap) {
    for (const section of entry.sections) {
      if (!labels.includes(section)) labels.push(section)
    }
  }
  const headingOf = (label: string): boolean => {
    const token = label.toLowerCase()
    if (token === 'abstract' || token === '摘要') return paper.hasAbstract
    return paper.sections.some((section) => section.toLowerCase() === token)
  }
  const orphans = labels.filter((label) => !headingOf(label))
  const rows = claims.filter((claim) => (claim.id ?? '') !== '')
  if (labels.length === 0) {
    return <div className="ros-empty-line"><Icon name="writing" size={13} />claims-map.yaml 还没有把主张映射到章节。</div>
  }
  return (
    <div className="ros-coverage">
      <div className="ros-coverage-head">
        <span>{String(paper.sections.length)} 节 · {String(paper.claimsMap.length)} 条主张已映射 · {String(labels.length)} 个标签</span>
        <span>{paper.pdfPresent ? 'PDF 已编译' : 'PDF 未生成'}</span>
      </div>
      <div className="ros-coverage-grid" style={{ gridTemplateColumns: `minmax(120px, 1fr) repeat(${String(labels.length)}, minmax(0, 1fr))` }}>
        <span className="ros-coverage-corner" />
        {labels.map((label) => (
          <span key={label} className={`ros-coverage-col${headingOf(label) ? '' : ' is-orphan'}`} title={headingOf(label) ? '' : '正文里没有对应的 section'}>
            {label}
          </span>
        ))}
        {rows.map((claim) => {
          const mapped = new Set(paper.claimsMap.find((entry) => entry.claim === claim.id)?.sections ?? [])
          return [
            <span key={`${claim.id ?? ''}-label`} className="ros-coverage-row">
              <code>{claim.id}</code>
              <span className={`ros-mini-badge is-${claimTone(claim.status)}`}>{claimStatusLabel(claim.status)}</span>
            </span>,
            ...labels.map((label) => (
              <span
                key={`${claim.id ?? ''}-${label}`}
                className={`ros-coverage-cell${mapped.has(label) ? ' is-hit' : ''}`}
                title={mapped.has(label) ? `${claim.id} 声明出现在「${label}」` : ''}
              />
            )),
          ]
        })}
      </div>
      <div className="ros-coverage-foot">
        行是主张，列是 claims-map 声明的章节标签。标签只说明「写在那一节」，不说明它被支持。
        {' '}
        正文标题：{paper.sections.length === 0 ? '（没有 \section）' : paper.sections.join(' · ')}
        {orphans.length === 0 ? '' : ` —— ${orphans.join('、')} 在正文里找不到对应章节。`}
      </div>
    </div>
  )
}

/** Figures with the caption the paper gives them, falling back to the file name. */
export function FigureWall({ files, paper, imageSrc, onFile }: {
  files: readonly ArtifactFile[]
  paper: PaperDigest
  imageSrc: (file: ArtifactFile) => string
  onFile: (file: ArtifactFile) => void
}) {
  const images = files.filter((file) => /\.(png|jpe?g|webp|gif|svg)$/i.test(file.path))
  if (images.length === 0) {
    return <div className="ros-empty-line"><Icon name="image" size={13} />还没有图。实验出图或论文插图后会出现在这里，并带上图注。</div>
  }
  // LaTeX writes \includegraphics without the extension, so compare stems.
  const stem = (value: string): string => (value.split('/').filter(Boolean).at(-1) ?? value).replace(/\.[a-z0-9]+$/i, '')
  const captionOf = (path: string): string | undefined => {
    const found = paper.figures.find((figure) => stem(figure.path) === stem(path) || figure.path === path)
    return found?.caption === '' ? undefined : found?.caption
  }
  return (
    <div className="ros-wall">
      {images.map((file) => {
        const caption = captionOf(file.path)
        return (
          <button key={file.path} type="button" className="ros-wall-card" onClick={() => { onFile(file) }} title={file.path}>
            <span className="ros-wall-img"><img src={imageSrc(file)} alt={artifactLabel(file.path)} loading="lazy" /></span>
            <span className="ros-wall-body">
              <span className="ros-wall-title">{file.path.split('/').filter(Boolean).at(-1) ?? file.path}</span>
              <span className="ros-wall-caption">{caption ?? '还没有图注'}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ── review ─────────────────────────────────────────────────────────────── */

/** Every reviewer issue against the response that claims to answer it. */
export function ReviewMatrix({ review }: { review: ReviewDigest }) {
  if (review.items.length === 0) {
    return <div className="ros-empty-line"><Icon name="rebuttal" size={13} />这一轮还没有逐条问题。</div>
  }
  const tone = review.verdict === 'PASS' ? 'pass' : review.verdict === 'FAIL' ? 'fail' : 'pending'
  return (
    <div className="ros-review">
      <div className="ros-review-head">
        <span className={`ros-mini-badge is-${tone}`}>评审 {review.verdict ?? '未定'}</span>
        <span>{review.round} · {String(review.roles.length)} 位评审 · {String(review.answered)}/{String(review.items.length)} 条已回应</span>
      </div>
      {review.roles.length === 0 ? null : (
        <div className="ros-review-roles">
          {review.roles.map((role) => (
            <span key={role.role} className="ros-review-role">
              {role.role}
              <b>{role.score === undefined ? role.verdict : `${role.verdict} · ${String(role.score)}/10`}</b>
            </span>
          ))}
        </div>
      )}
      {review.objection === undefined ? null : (
        <div className="ros-review-objection"><span>最强反对意见</span>{review.objection}</div>
      )}
      <div className="ros-review-rows">
        {review.items.map((item) => (
          <div key={item.id} className={`ros-review-row${item.response === undefined ? ' is-open' : ''}`}>
            <span className="ros-review-id">{item.id}</span>
            <span className={`ros-review-sev is-${item.severity}`}>{item.severity === 'major' ? '主要' : '次要'}</span>
            <div className="ros-review-text">
              <b>{item.text}</b>
              <p>{item.response ?? '还没有回应'}</p>
            </div>
            <span className={`ros-review-state is-${item.response === undefined ? 'open' : 'done'}`}>
              {item.response === undefined ? '未回应' : item.action ?? '已回应'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── small containers ───────────────────────────────────────────────────── */

export function StorySection({ title, count, note, children }: {
  title: string
  count?: string
  note?: string
  children: ReactNode
}) {
  return (
    <PanelCard title={title} {...(count === undefined ? {} : { count })} {...(note === undefined ? {} : { action: <span className="ros-card-note">{note}</span> })}>
      {children}
    </PanelCard>
  )
}

/* ── survey & route card ────────────────────────────────────────────────── */

/** What the survey actually established: problem, baselines, metrics, open anomaly. */
export function SurveyBrief({ survey, literature }: { survey: SurveyDigest; literature: LiteratureSummary }) {
  const empty = survey.problem === undefined && survey.baselines.length === 0 && survey.unexplained.length === 0
  if (empty) {
    return <div className="ros-empty-line"><Icon name="survey" size={13} />还没有调研记录（literature/survey.md 的 frontmatter）。</div>
  }
  return (
    <div className="ros-brief">
      {survey.problem === undefined ? null : (
        <div className="ros-brief-row"><span>要解决的问题</span><div>{survey.problem}</div></div>
      )}
      {survey.baselines.length === 0 ? null : (
        <div className="ros-brief-row"><span>必须打赢的基线</span>
          <div className="ros-brief-list">{survey.baselines.map((item) => <span key={item} className="ros-brief-tag">{item}</span>)}</div>
        </div>
      )}
      {survey.metrics.length === 0 ? null : (
        <div className="ros-brief-row"><span>报哪些指标</span>
          <div className="ros-brief-list">{survey.metrics.map((item) => <span key={item} className="ros-brief-tag">{item}</span>)}</div>
        </div>
      )}
      {survey.unexplained.length === 0 ? null : (
        <div className="ros-brief-row"><span>还没解释的现象</span>
          <div>{survey.unexplained.map((item) => <p key={item} className="ros-brief-para">{item}</p>)}</div>
        </div>
      )}
      {survey.transfers.length === 0 ? null : (
        <div className="ros-brief-row"><span>可移植到哪里</span>
          <div className="ros-brief-list">{survey.transfers.map((item) => <span key={item} className="ros-brief-tag">{item}</span>)}</div>
        </div>
      )}
      {literature.queries.length === 0 ? null : (
        <div className="ros-brief-row"><span>检索过的词</span>
          <div className="ros-brief-list">{literature.queries.map((query) => <code key={query} className="ros-quad-dot">{query}</code>)}</div>
        </div>
      )}
    </div>
  )
}

/**
 * 方案梗概：我们主张什么、什么会让我们停。
 *
 * 数据来自 plan.md（旧项目还有 route-card.md，读的时候优先旧文件）。它曾经是
 * "决策面"，现在只是方案的第一屏。
 */
export function RouteCard({ route }: { route: RouteDigest }) {
  if (route.claim === undefined && route.problem === undefined) {
    return <div className="ros-empty-line"><Icon name="idea" size={13} />还没有方案。立题阶段写 plan.md：问题、主张、判据与预算。</div>
  }
  return (
    <div className="ros-brief">
      {route.claim === undefined ? null : <p className="ros-route-claim">{route.claim}</p>}
      <div className="ros-route-grid">
        {route.support === undefined ? null : <div className="ros-route-cell"><span>成立的门槛</span><b>{route.support}</b></div>}
        {route.failure === undefined ? null : <div className="ros-route-cell"><span>失败的门槛</span><b>{route.failure}</b></div>}
        {route.stop === undefined ? null : <div className="ros-route-cell"><span>什么时候停</span><b>{route.stop}</b></div>}
        {route.budget === undefined ? null : <div className="ros-route-cell"><span>预算</span><b>{route.budget}</b></div>}
        {route.weeks === undefined ? null : <div className="ros-route-cell"><span>时间盒</span><b><span className="ros-route-weeks">{route.weeks} 周</span>{route.midGate === undefined ? '' : ` · ${route.midGate}`}</b></div>}
        {route.falsifier === undefined ? null : <div className="ros-route-cell"><span>什么能推翻它</span><b>{route.falsifier}</b></div>}
        {route.delta === undefined ? null : <div className="ros-route-cell"><span>相对已有的增量</span><b>{route.delta}</b></div>}
        {route.objection === undefined ? null : <div className="ros-route-cell"><span>最强反对意见</span><b>{route.objection}</b></div>}
        {route.cheapestTest === undefined ? null : <div className="ros-route-cell"><span>最便宜的检验</span><b>{route.cheapestTest}</b></div>}
      </div>
      {route.assumptions.length === 0 ? null : (
        <div className="ros-brief-row"><span>依赖的用户假设</span>
          <div className="ros-brief-list">{route.assumptions.map((item) => <span key={item} className="ros-brief-tag">{item}</span>)}</div>
        </div>
      )}
    </div>
  )
}
