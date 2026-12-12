/**
 * Small, dependency-free visualizations for the workbench.
 *
 * Everything is rendered from the state projection (claims, experiments,
 * metrics, ledger), so a chart is never a second source of truth: it is another
 * view of the same files the gate reads.
 */
import type { ClaimEntry, ExperimentSummary, LedgerEvent } from './types.js'

export type Tone = 'pass' | 'fail' | 'pending' | 'neutral'

export interface StatusSegment {
  readonly label: string
  readonly count: number
  readonly tone: Tone
}

/** Stacked status bar (claims, gate checks, review issues). */
export function StatusBar({ segments, empty = '还没有数据' }: { segments: readonly StatusSegment[]; empty?: string }) {
  const total = segments.reduce((sum, item) => sum + item.count, 0)
  if (total === 0) return <div className="ros-empty-line">{empty}</div>
  return (
    <div className="ros-statusbar-wrap">
      <div className="ros-statusbar" role="img" aria-label={segments.map((item) => `${item.label} ${String(item.count)}`).join('，')}>
        {segments.filter((item) => item.count > 0).map((item) => (
          <span
            key={item.label}
            className={`ros-statusbar-seg is-${item.tone}`}
            style={{ flexGrow: item.count }}
            title={`${item.label}：${String(item.count)}`}
          />
        ))}
      </div>
      <div className="ros-legend">
        {segments.map((item) => (
          <span key={item.label} className="ros-legend-item">
            <span className={`ros-legend-dot is-${item.tone}`} />
            {item.label} {item.count}
          </span>
        ))}
      </div>
    </div>
  )
}

function formatMetric(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 100) return value.toFixed(0)
  if (Math.abs(value) >= 10) return value.toFixed(1)
  if (Math.abs(value) >= 1) return value.toFixed(2)
  return value.toFixed(3)
}

/** Per-metric horizontal bars; each metric is scaled across the experiments that recorded it. */
export function MetricBars({ experiments }: { experiments: readonly ExperimentSummary[] }) {
  const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0)
  if (withMetrics.length === 0) {
    return <div className="ros-empty-line">还没有数值指标。运行实验后在 results.json 的 metrics 里写数字。</div>
  }
  const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))]
  return (
    <div className="ros-metrics">
      {keys.map((key) => {
        const max = Math.max(...withMetrics.map((experiment) => experiment.metrics[key] ?? 0), Number.EPSILON)
        const denominator = max <= 1 ? 1 : max
        return (
          <div key={key} className="ros-metric-group">
            <div className="ros-metric-name">{key}</div>
            {withMetrics.map((experiment) => {
              const value = experiment.metrics[key]
              if (value === undefined) return null
              return (
                <div key={`${key}-${experiment.id}`} className="ros-metric-row">
                  <span className="ros-metric-exp">{experiment.id}</span>
                  <span className="ros-metric-track">
                    <span className="ros-metric-fill" style={{ width: `${Math.max(2, (value / denominator) * 100)}%` }} />
                  </span>
                  <span className="ros-metric-value">{formatMetric(value)}</span>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function eventGroup(type: string): { key: string; label: string; tone: Tone } {
  if (type === 'artifact.write') return { key: 'write', label: '写产物', tone: 'pass' }
  if (type.startsWith('plan.') || type.startsWith('ruling.') || type.startsWith('lesson.')) return { key: 'ledger', label: '账本', tone: 'pending' }
  if (type === 'stage.advance' || type === 'stage.back') return { key: 'stage', label: '阶段', tone: 'pass' }
  if (type === 'skill.start') return { key: 'skill', label: 'skill', tone: 'neutral' }
  if (type === 'guard.deny') return { key: 'deny', label: '拦截', tone: 'fail' }
  return { key: 'other', label: '其他', tone: 'neutral' }
}

/** Last N ledger events grouped into a compact activity chart. */
export function ActivityBars({ events, limit = 24 }: { events: readonly LedgerEvent[]; limit?: number }) {
  const recent = events.slice(-limit)
  if (recent.length === 0) return <div className="ros-empty-line">还没有过程记录</div>
  const groups = new Map<string, { label: string; tone: Tone; count: number }>()
  for (const event of recent) {
    const group = eventGroup(event.type)
    const current = groups.get(group.key) ?? { label: group.label, tone: group.tone, count: 0 }
    current.count += 1
    groups.set(group.key, current)
  }
  const max = Math.max(...[...groups.values()].map((group) => group.count), 1)
  return (
    <div className="ros-activity">
      {[...groups.entries()].map(([key, group]) => (
        <div key={key} className="ros-activity-row">
          <span className="ros-activity-label">{group.label}</span>
          <span className="ros-activity-track">
            <span className={`ros-activity-fill is-${group.tone}`} style={{ width: `${Math.max(4, (group.count / max) * 100)}%` }} />
          </span>
          <span className="ros-activity-count">{group.count}</span>
        </div>
      ))}
    </div>
  )
}

interface GraphNode {
  readonly id: string
  readonly label: string
  readonly detail: string
  readonly tone: Tone
  readonly column: 0 | 1 | 2
  readonly y: number
}

interface GraphEdge {
  readonly from: string
  readonly to: string
  readonly dashed: boolean
}

function experimentIdOf(ref: string): string | null {
  const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref)
  if (direct !== null) return direct[1]!
  return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null
}

function claimTone(status: string | undefined): Tone {
  if (status === 'supported') return 'pass'
  if (status === 'refuted' || status === 'invalidated') return 'fail'
  return 'pending'
}

function verdictTone(experiment: ExperimentSummary): Tone {
  if (experiment.verdict === undefined) return 'neutral'
  if (experiment.verdict.verdict === 'support') return 'pass'
  if (experiment.verdict.verdict === 'refute') return 'fail'
  return 'pending'
}

/**
 * Bipartite claim → evidence graph: claims on the left, experiments and papers
 * on the right, one edge per evidence item. Capped so a project with 30 claims
 * still reads as a diagram rather than a hairball.
 */
export function EvidenceGraph({ claims, experiments }: { claims: readonly ClaimEntry[]; experiments: readonly ExperimentSummary[] }) {
  const shownClaims = claims.slice(0, 8)
  const shownExperiments = experiments.slice(0, 8)
  const papers = new Map<string, string>()
  for (const claim of shownClaims) {
    for (const evidence of claim.evidence ?? []) {
      if (evidence.kind === 'paper' && typeof evidence.ref === 'string' && evidence.ref !== '') {
        papers.set(evidence.ref, evidence.ref)
      }
    }
  }
  const shownPapers = [...papers.keys()].slice(0, 6)
  if (shownClaims.length === 0 && shownExperiments.length === 0) {
    return <div className="ros-empty-line">还没有主张或实验，关系图会在有证据后出现。</div>
  }
  const rowGap = 44
  const height = Math.max(shownClaims.length * rowGap, (shownExperiments.length + shownPapers.length) * rowGap, 120) + 40
  const nodes: GraphNode[] = []
  shownClaims.forEach((claim, index) => {
    nodes.push({
      id: `claim:${claim.id ?? String(index)}`,
      label: claim.id ?? `c${String(index + 1)}`,
      detail: claim.text ?? '',
      tone: claimTone(claim.status),
      column: 0,
      y: 30 + index * rowGap,
    })
  })
  shownExperiments.forEach((experiment, index) => {
    nodes.push({
      id: `exp:${experiment.id}`,
      label: experiment.id,
      detail: experiment.verdict === undefined ? '还没有判决' : `判决 ${experiment.verdict.verdict}`,
      tone: verdictTone(experiment),
      column: 1,
      y: 30 + index * rowGap,
    })
  })
  shownPapers.forEach((ref, index) => {
    nodes.push({
      id: `paper:${ref}`,
      label: ref.replace(/^@/, ''),
      detail: '文献证据',
      tone: 'neutral',
      column: 2,
      y: 30 + (shownExperiments.length + index) * rowGap,
    })
  })
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const edges: GraphEdge[] = []
  for (const claim of shownClaims) {
    const claimId = `claim:${claim.id ?? ''}`
    if (byId.get(claimId) === undefined) continue
    for (const evidence of claim.evidence ?? []) {
      const ref = evidence.ref ?? ''
      if (evidence.kind === 'experiment') {
        const id = experimentIdOf(ref)
        const target = id === null ? undefined : byId.get(`exp:${id}`)
        if (target !== undefined) edges.push({ from: claimId, to: target.id, dashed: false })
      } else if (evidence.kind === 'paper') {
        const target = byId.get(`paper:${ref}`)
        if (target !== undefined) edges.push({ from: claimId, to: target.id, dashed: true })
      }
    }
  }
  const columns = [70, 330, 590]
  const width = 720
  return (
    <div className="ros-graph">
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} role="img" aria-label="主张与证据关系图">
        {edges.map((edge, index) => {
          const from = byId.get(edge.from)
          const to = byId.get(edge.to)
          if (from === undefined || to === undefined) return null
          const x1 = columns[from.column]! + 16
          const x2 = columns[to.column]! - 16
          return (
            <path
              key={`${edge.from}-${edge.to}-${String(index)}`}
              d={`M ${String(x1)} ${String(from.y)} C ${String(x1 + 70)} ${String(from.y)}, ${String(x2 - 70)} ${String(to.y)}, ${String(x2)} ${String(to.y)}`}
              className={`ros-graph-edge${edge.dashed ? ' is-dashed' : ''}`}
            />
          )
        })}
        {nodes.map((node) => (
          <g key={node.id} transform={`translate(${String(columns[node.column])}, ${String(node.y)})`}>
            <title>{node.detail === '' ? node.label : `${node.label}：${node.detail}`}</title>
            <rect className={`ros-graph-node is-${node.tone}`} x={-16} y={-12} width={32} height={24} rx={7} />
            <text className="ros-graph-label" x={0} y={4} textAnchor="middle">{node.label.length > 8 ? `${node.label.slice(0, 7)}…` : node.label}</text>
          </g>
        ))}
      </svg>
      {claims.length > shownClaims.length || experiments.length > shownExperiments.length ? (
        <div className="ros-graph-note">只显示前 8 条主张 / 8 个实验；完整数据在 Project → 主张 / 实验。</div>
      ) : null}
    </div>
  )
}
