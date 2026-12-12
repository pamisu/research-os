/**
 * Cross-artifact audit list: errors first, warnings collapsed behind the count.
 * The component is deliberately dumb — it renders the kernel's AuditReport and
 * delegates opening a path / copying a fix instruction to the parent.
 */
import { Icon } from './icons.js'
import { artifactLabel, auditCodeLabel, humanizeText } from './labels.js'
import type { AuditIssue, AuditReport } from './types.js'

interface Props {
  report: AuditReport | undefined
  onOpen?: (path: string) => void
  onFix?: (issue: AuditIssue) => void
  /** Dock mode: errors only, at most `limit` rows. */
  compact?: boolean
  limit?: number
}

function IssueRow({ issue, onOpen, onFix }: { issue: AuditIssue; onOpen?: (path: string) => void; onFix?: (issue: AuditIssue) => void }) {
  return (
    <div className={`ros-audit-row is-${issue.severity}`}>
      <span className="ros-audit-badge">
        <Icon name={issue.severity === 'error' ? 'alert' : 'info'} size={11} />
        {issue.severity === 'error' ? '错误' : '注意'}
      </span>
      <span className="ros-audit-code" title={issue.code}>{auditCodeLabel(issue.code)}</span>
      <div className="ros-audit-main">
        <div className="ros-audit-msg">{humanizeText(issue.message)}</div>
        <div className="ros-audit-meta">
          {issue.waivedBy === undefined ? null : <span className="ros-audit-waived">豁免 {issue.waivedBy}</span>}
          {issue.paths.map((path) => (
            onOpen === undefined
              ? <code key={path}>{path}</code>
              : (
                <button key={path} type="button" className="ros-link-btn" title={`技术路径：${path}`} onClick={() => { onOpen(path) }}>
                  {artifactLabel(path)}
                </button>
              )
          ))}
        </div>
        {issue.fix === '' ? null : <div className="ros-audit-fix">修法：{humanizeText(issue.fix)}</div>}
      </div>
      {onFix === undefined ? null : (
        <button type="button" className="ros-btn is-quiet ros-audit-action" onClick={() => { onFix(issue) }}>
          修复指令
        </button>
      )}
    </div>
  )
}

/** Render an audit report; `compact` hides warnings and truncates rows. */
export function AuditList({ report, onOpen, onFix, compact = false, limit = 3 }: Props) {
  if (report === undefined) {
    return <div className="ros-empty-inline">还没有核对结果</div>
  }
  const errors = report.errors
  const warnings = report.warnings
  const rows = compact ? errors.slice(0, limit) : [...errors, ...warnings]
  if (rows.length === 0) {
    return (
      <div className="ros-audit-ok">
        <Icon name="check" size={12} />
        核对通过：没有矛盾，{warnings.length === 0 ? '也没有待办提醒' : `另有 ${String(warnings.length)} 条提醒`}
      </div>
    )
  }
  return (
    <div className="ros-audit">
      <div className="ros-audit-summary">
        <span className={`ros-audit-count${errors.length > 0 ? ' is-error' : ''}`}>{errors.length} 错误</span>
        <span className="ros-audit-count">{warnings.length} 提醒</span>
        {compact && errors.length > rows.length ? <span className="ros-audit-more">还有 {errors.length - rows.length} 条</span> : null}
      </div>
      {rows.map((issue, index) => (
        <IssueRow key={`${issue.code}-${issue.requirement}-${String(index)}`} issue={issue} onOpen={onOpen} onFix={onFix} />
      ))}
      {compact && warnings.length > 0 ? (
        <div className="ros-audit-more">另有 {warnings.length} 条提醒（在 Project → 核对 查看）</div>
      ) : null}
    </div>
  )
}
