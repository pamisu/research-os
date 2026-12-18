/**
 * Overview widgets: command centre, KPI tiles, next action, claim-evidence
 * tree, experiment comparison, literature cards, figure gallery and the
 * human-readable activity feed.
 *
 * Each widget renders the state projection; none of them writes or infers a
 * research conclusion. The rule is: a human name first, a machine detail only
 * on hover or inside a disclosure.
 */
import { type ReactNode } from 'react'
import { Icon, type IconName } from './icons.js'
import { ActivityBars, EvidenceGraph, MetricBars, StatusBar } from './charts.js'
import { AuditList } from './AuditList.js'
import {
  artifactDescription,
  artifactLabel,
  claimStatusLabel,
  claimTone,
  comparisonVerdictLabel,
  formatMetric,
  humanEvent,
  humanizeText,
  referenceLabel,
  relativeTime,
  runStatusLabel,
  runTone,
  stageLabel,
  verdictLabel,
  verdictTone,
} from './labels.js'
import type {
  ArtifactFile,
  ClaimEntry,
  ComparisonCoverage,
  ComparisonSummary,
  ExperimentSummary,
  LedgerEvent,
  LessonsSummary,
  LiteratureSummary,
  PlanSummary,
  ProjectState,
  RulingsSummary,
  StageGate,
  StaleReport,
} from './types.js'

export type OverviewTab = 'overview' | 'evidence' | 'experiments' | 'literature' | 'process'

export interface TabItem {
  readonly id: OverviewTab
  readonly label: string
  readonly icon: IconName
  readonly count?: number
}

function countClaims(claims: readonly ClaimEntry[], statuses: readonly string[]): number {
  return claims.filter((claim) => statuses.includes(claim.status ?? '')).length
}

function experimentIdOf(ref: string): string | null {
  const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref)
  if (direct !== null) return direct[1]!
  return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null
}

export function PanelCard({ title, count, action, children, className = '' }: {
  title: string
  count?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`ros-card ${className}`.trim()}>
      <div className="ros-card-head">
        <span className="ros-card-title">{title}</span>
        {count === undefined ? null : <span className="ros-card-count">{count}</span>}
        {action === undefined ? null : <span className="ros-card-action">{action}</span>}
      </div>
      {children}
    </section>
  )
}

/**
 * The page head: one compact line of orientation, no card and no shadow.
 *
 * It answers three questions in the top 88 pixels — which stage, whether the
 * gate is open, and what the plan actually says. The primary action is not
 * here; it lives in the top bar, because a page may have only one.
 */
export function PageHead({ state, currentStage, currentReport, claims }: {
  state: ProjectState
  currentStage: string
  currentReport: StageGate | undefined
  claims: readonly ClaimEntry[]
}) {
  const passCount = state.stageReports.filter((report) => report.pass).length
  const pass = currentReport?.pass === true
  const version = state.plan.version === null ? '还没写版本' : `方案 v${String(state.plan.version)}`
  // 方案的说法优先于门禁的说法：人在这里要读的是"这版方案在说什么"，不是"缺几个文件"。
  const headline = state.digest.method.claim
    ?? state.digest.route.claim
    ?? state.digest.route.problem
    ?? (state.next.kind === 'idle' ? '当前没有阻塞项。' : state.next.label)
  return (
    <header className="ros-page-head">
      <div className="ros-page-head-main">
        {/* The project name is already in the top bar; the focal word here is the
            stage you are standing in. */}
        <h2 className="ros-page-head-title">
          {stageLabel(currentStage)}
          <span className="ros-page-head-index">第 {String(Math.max(1, state.stages.indexOf(currentStage) + 1))} / {String(state.stages.length)} 步</span>
        </h2>
        <p className="ros-page-head-question">{headline}</p>
      </div>
      <div className="ros-page-head-meta">
        <span className="ros-page-head-stat">{stageLabel(currentStage)} · 手续齐全 {passCount}/{state.stages.length}</span>
        <span className="ros-page-head-stat">{version}{state.plan.stale ? ' · 有待重签项' : ''}</span>
        <span className="ros-page-head-stat">{claims.length} 条主张</span>
        {pass ? null : <span className="ros-page-head-stat is-pending">下一步见右上命令</span>}
      </div>
    </header>
  )
}

/** The single primary action: copy the one command that moves the project on. */
export function PrimaryAction({ line, label, onCopy }: {
  line: string
  label: string
  onCopy: (line: string) => void
}) {
  return (
    <button type="button" className="ros-btn is-primary" onClick={() => { onCopy(line) }} title={line}>
      <Icon name="copy" size={13} />
      {label}
    </button>
  )
}

export function ViewTabs({ tabs, active, onChange }: { tabs: readonly TabItem[]; active: OverviewTab; onChange: (tab: OverviewTab) => void }) {
  return (
    <div className="ros-tabs" role="tablist" aria-label="总览分区">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className={`ros-tab${active === tab.id ? ' is-active' : ''}`}
          onClick={() => { onChange(tab.id) }}
        >
          <Icon name={tab.icon} size={14} />
          <span>{tab.label}</span>
          {tab.count === undefined ? null : <b>{tab.count}</b>}
        </button>
      ))}
    </div>
  )
}

/**
 * 方案版本与待重签项。
 *
 * 单方案是这一版的硬约束：`plan.md` 带版本号，其它合同文件写 `based_on_plan`。
 * 待重签项放在版本旁边而不是藏进核对页，因为"方案改了、主张还是旧版"是最
 * 容易被忘掉的事；它不是错误，是主张要说一句"仍然适用"。证据的旧版本只作
 * 溯源，不在这里算过期。
 */
export function PlanPanel({ plan, stale }: { plan: PlanSummary; stale: readonly StaleReport[] }) {
  const version = plan.version === null ? '没有版本号' : `v${String(plan.version)}`
  return (
    <div className="ros-plan-panel">
      <div className="ros-plan-head">
        <span className="ros-plan-version">方案 {version}</span>
        {plan.asOf === null ? null : <span className="ros-plan-date">更新于 {plan.asOf}</span>}
        <span className={`ros-mini-badge ${plan.stale ? 'is-fail' : 'is-pass'}`}>
          {plan.stale ? `${String(stale.length)} 项待重签` : '没有待重签项'}
        </span>
      </div>
      {plan.version === null ? (
        <div className="ros-empty-line">
          <Icon name="alert" size={13} />
          plan.md 的 frontmatter 还没有 version；失效传播靠它，先补上再谈通过。
        </div>
      ) : null}
      {stale.length === 0 ? (
        <div className="ros-empty-line"><Icon name="check" size={13} />立题文档与主张都基于当前版本。</div>
      ) : (
        <ul className="ros-stale-list">
          {stale.map((item) => (
            <li key={item.path}>
              <span className="ros-stale-name">{artifactLabel(item.path)}</span>
              <code>{item.basedOn === null ? '没写基于哪版' : `基于 v${String(item.basedOn)}`} → 方案 v{String(item.current)}</code>
            </li>
          ))}
        </ul>
      )}
      <p className="ros-hint">内容没变就只改 based_on_plan；实验与冻结表保留产生它们时的版本，不用重跑或清退。</p>
    </div>
  )
}

/**
 * 裁决账，只读。
 *
 * 一条裁决 = 你那句原话 + 一句可执行规则 + 一个检查方式。它取代了决策卡：
 * 卡是"请你选一个未来"，裁决是"你说过什么，我照做"。界面不给修改入口，
 * 是因为改约束这件事只有你在会话里说了才算。
 */
export function RulingsPanel({ rulings }: { rulings: RulingsSummary }) {
  if (rulings.count === 0) {
    return <EmptyHint text="还没有裁决。你在会话里说过的约束会记进 rulings/rulings.yaml，每条带一个检查方式。" />
  }
  return (
    <div className="ros-ledger">
      {rulings.items.map((ruling) => (
        <div key={ruling.id} className="ros-ledger-row">
          <code className="ros-ledger-id">{ruling.id}</code>
          <span className="ros-ledger-text">
            {ruling.rule === '' ? '（还没写规则）' : ruling.rule}
            {ruling.accident === '' ? null : <span className="ros-hint">{`防的是：${ruling.accident}`}</span>}
          </span>
        </div>
      ))}
      {rulings.count > rulings.items.length ? (
        <div className="ros-tree-more">只显示前 {String(rulings.items.length)} 条；账上共 {String(rulings.count)} 条。</div>
      ) : null}
      <p className="ros-hint">只读列表。要改约束，在会话里说一句，模型把它转录成一条新裁决。</p>
    </div>
  )
}

/**
 * 教训账，只读。
 *
 * 一条教训只留五个字段：被放弃的路线、死因、引文、复活条件、碎片去处。产物
 * 已经删掉，所以这里没有文件列表；`legacy` 为真说明旧否决账还没迁移。
 */
export function LessonsPanel({ lessons }: { lessons: LessonsSummary }) {
  const legacyHint = (
    <p className="ros-hint">旧否决账还没迁移：跑 /ros-project rebuild 转成教训账</p>
  )
  if (lessons.count === 0) {
    return lessons.legacy
      ? legacyHint
      : <EmptyHint text="还没有清退过路线。走不通的路线先写教训（route / why / cite / revive_if），再用 research_retire 连产物一起删。" />
  }
  return (
    <div className="ros-ledger">
      {lessons.items.map((lesson) => (
        <div key={lesson.id} className="ros-ledger-row">
          <code className="ros-ledger-id">{lesson.id}</code>
          <span className="ros-ledger-text">
            {lesson.route === '' ? '（还没写被放弃的路线）' : lesson.route}
            <span className="ros-ledger-meta">{lesson.why}</span>
            <span className="ros-ledger-meta">
              {lesson.reviveIf === '' ? '缺复活条件' : `复活条件：${lesson.reviveIf}`}
            </span>
            {lesson.salvaged.length === 0
              ? null
              : <span className="ros-ledger-meta">碎片在：{lesson.salvaged.join('、')}</span>}
          </span>
        </div>
      ))}
      {lessons.count > lessons.items.length ? (
        <div className="ros-tree-more">只显示前 {String(lessons.items.length)} 条；账上共 {String(lessons.count)} 条。</div>
      ) : null}
      {lessons.legacy ? legacyHint : <p className="ros-hint">只读列表。产物已经删除，这里只留教训。</p>}
    </div>
  )
}

/**
 * 对照覆盖。
 *
 * 一张对照卡是这个框架里唯一强制"主张必须挂在真实先例上"的东西。上半段说
 * 每个环节这一格有没有卡，下半段列出每张卡选了我们选哪边。
 */
export function ComparisonCoveragePanel({ comparisons, coverage }: {
  comparisons: readonly ComparisonSummary[]
  coverage: readonly ComparisonCoverage[]
}) {
  return (
    <div className="ros-comparisons">
      <div className="ros-compare-slots">
        {coverage.map((slot) => (
          <span key={slot.at} className={`ros-mini-badge ${slot.covered ? 'is-pass' : 'is-pending'}`}>
            {slot.at} {slot.covered ? `已有 ${String(slot.ids.length)} 张` : '缺'}
          </span>
        ))}
      </div>
      {comparisons.length === 0 ? (
        <EmptyHint text="还没有对照卡。立题时写 comparisons/*.yaml：常见做法 vs 优秀做法，各带一句原文引文。" />
      ) : (
        <div className="ros-compare-cards">
          {comparisons.map((card) => (
            <div key={card.id} className={`ros-compare-card${card.stale ? ' is-stale' : ''}`}>
              <code className="ros-ledger-id">{card.id}</code>
              <span className="ros-compare-at">{card.at === '' ? '未写环节' : card.at}</span>
              <span className="ros-compare-verdict">{comparisonVerdictLabel(card.verdict)}</span>
              {card.stale ? <span className="ros-mini-badge is-fail">基于旧版方案</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Nested claim → evidence tree; the readable counterpart of the graph. */
export function EvidenceTree({ claims, experiments, limit = 8 }: {
  claims: readonly ClaimEntry[]
  experiments: readonly ExperimentSummary[]
  limit?: number
}) {
  if (claims.length === 0) {
    return <EmptyHint text="还没有主张。立题阶段会写 claims/claims.yaml，之后每条实验证据都会挂在这里。" />
  }
  const byExperiment = new Map(experiments.map((experiment) => [experiment.id, experiment]))
  const shown = claims.slice(0, limit)
  return (
    <div className="ros-tree">
      {shown.map((claim, index) => {
        const tone = claimTone(claim.status)
        return (
          <div key={claim.id ?? String(index)} className="ros-tree-node">
            <div className="ros-tree-row">
              <span className={`ros-tree-dot is-${tone}`} />
              <code className="ros-tree-id">{claim.id ?? `c${String(index + 1)}`}</code>
              <span className={`ros-mini-badge is-${tone}`}>{claimStatusLabel(claim.status)}</span>
              <span className="ros-tree-text">{claim.text ?? '（未写主张）'}</span>
            </div>
            {claim.kill_condition === undefined || claim.kill_condition === '' ? null : (
              <div className="ros-tree-kill">推翻条件：{claim.kill_condition}</div>
            )}
            {(claim.evidence ?? []).length === 0 ? (
              <div className="ros-tree-child is-muted">还没有证据；先跑实验或补文献。</div>
            ) : (
              (claim.evidence ?? []).map((evidence, evidenceIndex) => {
                const ref = evidence.ref ?? ''
                const experiment = evidence.kind === 'experiment' ? byExperiment.get(experimentIdOf(ref) ?? '') : undefined
                return (
                  <div key={`${claim.id ?? String(index)}-${String(evidenceIndex)}`} className="ros-tree-child">
                    <span className="ros-tree-branch">└</span>
                    <span className="ros-tree-evidence">{artifactLabel(ref)}</span>
                    {experiment?.verdict === undefined ? null : (
                      <span className={`ros-mini-badge is-${verdictTone(experiment.verdict.verdict)}`}>
                        {verdictLabel(experiment.verdict.verdict)}
                      </span>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )
      })}
      {claims.length > shown.length ? <div className="ros-tree-more">只显示前 {shown.length} 条；完整账本在「证据」页。</div> : null}
    </div>
  )
}

export function ClaimStatusPanel({ claims }: { claims: readonly ClaimEntry[] }) {
  const supported = countClaims(claims, ['supported'])
  const refuted = countClaims(claims, ['refuted', 'invalidated'])
  const segments = [
    { label: '已支持', count: supported, tone: 'pass' as const },
    { label: '待验证', count: Math.max(0, claims.length - supported - refuted), tone: 'pending' as const },
    { label: '被反驳', count: refuted, tone: 'fail' as const },
  ]
  return <StatusBar segments={segments} empty="还没有主张状态" />
}

export function TimelineFeed({ events, limit = 8, total, onMore }: {
  events: readonly LedgerEvent[]
  limit?: number
  total?: number
  onMore?: () => void
}) {
  if (events.length === 0) {
    return <EmptyHint text="还没有过程记录。开始一个 skill 后，这里会按时间列出谁做了什么。" />
  }
  const shown = [...events].reverse().slice(0, limit)
  const count = total ?? events.length
  return (
    <div className="ros-feed-wrap">
      <ol className="ros-feed">
        {shown.map((event, index) => {
          const item = humanEvent(event)
          return (
            <li key={`${event.ts}-${event.type}-${String(index)}`} className={`ros-feed-item is-${item.tone}`}>
              <span className="ros-feed-icon"><Icon name={item.icon} size={13} /></span>
              <div className="ros-feed-body">
                <div className="ros-feed-title">
                  {item.title}
                  <span className={`ros-feed-actor is-${event.actor}`}>{item.actor}</span>
                </div>
                {item.detail === '' ? null : <div className="ros-feed-detail">{item.detail}</div>}
                <time className="ros-feed-time" dateTime={event.ts} title={event.ts}>{relativeTime(event.ts)}</time>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="ros-feed-foot">
        共 {count} 条{shown.length < count ? ` · 显示最近 ${shown.length} 条` : ''}
        {shown.length < count && onMore !== undefined ? (
          <button type="button" className="ros-link-btn" onClick={onMore}>查看全部</button>
        ) : null}
      </div>
    </div>
  )
}

export function LiteraturePanel({ literature }: { literature: LiteratureSummary }) {
  const hasAny = literature.entries.length > 0 || literature.neighbors.length > 0 || literature.searchLog.present
  if (!hasAny) {
    return <EmptyHint text="还没有文献记录。立题阶段会写检索记录与最近邻；成稿阶段会补参考文献。" />
  }
  const stats = [
    { label: '检索式', value: literature.searchLog.present ? literature.searchLog.queries : 0 },
    { label: '命中', value: literature.searchLog.present ? literature.searchLog.hits : 0 },
    { label: '纳入', value: literature.searchLog.present ? literature.searchLog.included : 0 },
    { label: '参考文献', value: literature.bib.entries },
  ]
  return (
    <div className="ros-literature">
      <div className="ros-lit-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="ros-lit-stat">
            <b>{stat.value}</b>
            <span>{stat.label}</span>
          </div>
        ))}
      </div>
      {literature.searchLog.present ? null : (
        <div className="ros-note is-warn">
          <Icon name="alert" size={12} />
          还没有检索记录：立题阶段写 literature/search-log.yaml 后，这里会显示检索式、命中与筛选计数。
        </div>
      )}
      {literature.queries.length === 0 ? null : (
        <div className="ros-lit-queries">
          {literature.queries.slice(0, 8).map((query) => <code key={query}>{query}</code>)}
        </div>
      )}
      {literature.neighbors.length === 0 ? null : (
        <div className="ros-neighbors">
          <div className="ros-subhead">
            最近邻
            <span className="ros-type-legend"><b className="ros-type is-a">A</b> 同问题同方法 <b className="ros-type is-b">B</b> 同问题异方法 <b className="ros-type is-c">C</b> 异问题同方法</span>
          </div>
          {literature.neighbors.slice(0, 8).map((neighbor) => (
            <div key={neighbor.ref} className="ros-neighbor">
              <span className={`ros-type is-${neighbor.type.toLowerCase() || 'c'}`}>{neighbor.type || '?'}</span>
              <div className="ros-neighbor-body">
                <div className="ros-neighbor-title">{referenceLabel(neighbor.ref, literature.entries)}</div>
                <div className="ros-neighbor-ref">{neighbor.ref}</div>
                <div className="ros-neighbor-delta">{neighbor.delta || '还没有写 delta：说明我们和它到底哪里不同。'}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {literature.entries.length === 0 ? null : (
        <div className="ros-bib">
          <div className="ros-subhead">参考文献 <span className="ros-subhead-note">{literature.citations.cited} 处引用 · {literature.bib.entries} 条</span></div>
          {literature.entries.slice(0, 8).map((entry) => (
            <div key={entry.key} className="ros-bib-entry">
              <div className="ros-bib-title">{entry.title || entry.key}</div>
              <div className="ros-bib-meta">
                {entry.authors === undefined || entry.authors === '' ? null : <span>{entry.authors}</span>}
                <span>{[entry.venue, entry.year].filter((part) => part !== undefined && part !== '').join(' · ') || '未写年份'}</span>
                <code>{entry.key}</code>
              </div>
            </div>
          ))}
          {literature.entries.length > 8 ? <div className="ros-tree-more">还有 {literature.entries.length - 8} 条，在下方技术路径里查看 references.bib。</div> : null}
        </div>
      )}
      {literature.citations.undefined.length === 0 ? null : (
        <div className="ros-note is-warn">
          <Icon name="alert" size={12} />
          有 {literature.citations.undefined.length} 个引用不在参考文献里：{literature.citations.undefined.slice(0, 4).join('、')}
        </div>
      )}
    </div>
  )
}

export function ActivityPanel({ state }: { state: ProjectState }) {
  return (
    <div className="ros-activity-panel">
      <ActivityBars events={state.timeline.events} />
      <div className="ros-activity-total">共 {state.timeline.total} 条过程记录</div>
    </div>
  )
}

export function MetricTable({ experiments }: { experiments: readonly ExperimentSummary[] }) {
  const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0)
  if (withMetrics.length === 0) {
    return <EmptyHint icon="experiment" text="还没有数值指标。实证阶段在 results.json 的 metrics 里写数字后，这里会自动对比。" />
  }
  const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))]
  return (
    <div className="ros-metric-table-wrap">
      <table className="ros-metric-table">
        <thead>
          <tr>
            <th>指标</th>
            {withMetrics.map((experiment) => <th key={experiment.id}>{experiment.id}</th>)}
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => (
            <tr key={key}>
              <th>{key}</th>
              {withMetrics.map((experiment) => {
                const value = experiment.metrics[key]
                return (
                  <td key={`${key}-${experiment.id}`} className={value === undefined ? 'is-empty' : ''}>
                    {value === undefined ? '—' : formatMetric(value)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ros-metric-foot">数值来自每个实验的 results.json；不同实验的指标口径可能不同，先读预注册再比较。</div>
    </div>
  )
}

export function ExperimentsPanel({ experiments }: { experiments: readonly ExperimentSummary[] }) {
  if (experiments.length === 0) {
    return <EmptyHint icon="experiment" text="还没有实验。立题阶段先写方案与预注册，实证阶段再跑并写判决。" />
  }
  return (
    <div className="ros-experiments">
      {experiments.map((experiment) => (
        <div key={experiment.id} className="ros-experiment-card">
          <div className="ros-experiment-card-head">
            <span className="ros-experiment-icon"><Icon name="experiment" size={15} /></span>
            <b className="ros-experiment-id">{experiment.id}</b>
            <span className={`ros-mini-badge is-${verdictTone(experiment.verdict?.verdict)}`}>
              {verdictLabel(experiment.verdict?.verdict)}
            </span>
            <span className="ros-mini-badge is-soft">预注册 {experiment.preregStatus ?? '缺失'}</span>
            <span className={`ros-mini-badge is-${runTone(experiment.run)}`}>{runStatusLabel(experiment.run)}</span>
            {experiment.negative ? <span className="ros-mini-badge is-fail">负结果</span> : null}
          </div>
          <div className="ros-experiment-facts">
            <span>seed {experiment.seed === undefined ? '未记录' : String(experiment.seed)}</span>
            <span>{Object.keys(experiment.metrics).length} 个指标</span>
            {experiment.cost === undefined ? null : <span>成本 {Object.entries(experiment.cost).map(([key, value]) => `${key} ${String(value)}`).join(' · ')}</span>}
          </div>
          {experiment.verdict?.attribution === undefined || experiment.verdict.attribution.length === 0 ? null : (
            <div className="ros-experiment-attr">归因：{experiment.verdict.attribution.join('、')}</div>
          )}
          {experiment.verdict?.next === undefined || experiment.verdict.next === '' ? null : (
            <div className="ros-experiment-card-next">下一步：{experiment.verdict.next}</div>
          )}
          {experiment.run.errors.length === 0 ? null : (
            <div className="ros-experiment-card-error">{humanizeText(experiment.run.errors.join('；'))}</div>
          )}
        </div>
      ))}
      {experiments.some((experiment) => Object.keys(experiment.metrics).length > 0) ? (
        <div className="ros-experiments-compare">
          <div className="ros-subhead">指标条形</div>
          <MetricBars experiments={experiments} />
        </div>
      ) : null}
    </div>
  )
}

export function EvidenceGraphPanel({ claims, experiments }: { claims: readonly ClaimEntry[]; experiments: readonly ExperimentSummary[] }) {
  return <EvidenceGraph claims={claims} experiments={experiments} />
}

/** Drop non-file requirements such as a prereg decision quoted after the pattern. */
export function stageMaterials(required: readonly string[]): string[] {
  return required.filter((pattern) => !pattern.includes(' ('))
}

/** Checklist of the contract files a stage requires, with human names. */
export function StageChecklist({ state, required, onFile, onCopyPrompt }: {
  state: ProjectState
  required: readonly string[]
  onFile: (file: ArtifactFile) => void
  onCopyPrompt: () => void
}) {
  return (
    <div className="ros-checklist">
      {stageMaterials(required).map((pattern) => {
        const files = state.files.filter((file) => file.pattern === pattern)
        const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true
        return (
          <button
            key={pattern}
            type="button"
            className={`ros-check${exists ? ' is-done' : ' is-missing'}`}
            title={pattern}
            onClick={() => {
              if (exists && files[0] !== undefined) onFile(files[0])
              else onCopyPrompt()
            }}
          >
            <span className="ros-check-icon"><Icon name={exists ? 'check' : 'alert'} size={15} /></span>
            <span className="ros-check-body">
              <b>{artifactLabel(pattern)}</b>
              <small>{artifactDescription(pattern)}</small>
            </span>
            <span className="ros-check-state">{exists ? `${String(files.length)} 个文件` : '缺失'}</span>
            <span className="ros-check-action">{exists ? '打开' : '让 AI 补'}</span>
          </button>
        )
      })}
    </div>
  )
}

export function AuditPanel({ state, onFile }: { state: ProjectState; onFile: (file: ArtifactFile) => void }) {
  return (
    <div className="ros-audit-panel">
      <AuditList
        report={state.audit}
        onOpen={(path) => {
          const file = state.files.find((item) => item.path === path)
          if (file !== undefined) onFile(file)
        }}
      />
      <div className="ros-audit-foot">核对只查文件之间的矛盾，不判断统计设计是否成立。</div>
    </div>
  )
}

export function EmptyHint({ icon = 'file', text }: { icon?: IconName; text: string }) {
  return (
    <div className="ros-empty-line">
      <Icon name={icon} size={13} />
      {text}
    </div>
  )
}
