import { useState } from 'react'
import { AuditList } from './AuditList.js'
import { MetricBars } from './charts.js'
import { Icon } from './icons.js'
import { artifactLabel, claimStatusLabel, humanEvent, humanizeText, relativeTime, runStatusLabel, verdictLabel, verdictTone } from './labels.js'
import { MarkdownView } from './Markdown.js'
import { api, copyText } from './api.js'
import type { ArtifactFile, ClaimEntry, FilePreview, ProjectState } from './types.js'

const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg)$/i

function formatBytes(value: number | undefined): string {
  if (typeof value !== 'number') return ''
  if (value < 1024) return `${String(value)} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function claimRows(state: ProjectState): ClaimEntry[] {
  const raw = state.claims
  if (raw === null || typeof raw !== 'object') return []
  const list = (raw as { claims?: unknown }).claims
  return Array.isArray(list) ? list.filter((item): item is ClaimEntry => typeof item === 'object' && item !== null) : []
}

function statusClass(status: string | undefined): string {
  if (status === 'supported') return 'is-pass'
  if (status === 'refuted' || status === 'invalidated') return 'is-fail'
  return 'is-pending'
}

interface Props {
  state: ProjectState
  workspaceId: string
  projectId: string
  onToast: (text: string) => void
}

/** Project tab: artifacts, claims, experiments, figures, timeline, issues. */
export function ProjectTab({ state, workspaceId, projectId, onToast }: Props) {
  const [selected, setSelected] = useState<ArtifactFile | null>(null)
  const [preview, setPreview] = useState<FilePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const openFile = async (file: ArtifactFile): Promise<void> => {
    setSelected(file)
    setPreview(null)
    setPreviewError(null)
    setLoading(true)
    try {
      setPreview(await api.preview(workspaceId, projectId, file.path))
    } catch (cause) {
      setPreviewError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setLoading(false)
    }
  }

  const copyPath = async (path: string): Promise<void> => {
    const ok = await copyText(path)
    onToast(ok ? `已复制 ${path}` : '复制失败')
  }

  if (selected !== null) {
    return (
      <div className="ros-dock-pane">
        <div className="ros-pane-head">
          <button type="button" className="ros-btn is-quiet" aria-label="返回" onClick={() => { setSelected(null) }}>
            <Icon name="back" size={13} />
            返回
          </button>
          <code className="ros-pane-path">{selected.path}</code>
          <button type="button" className="ros-btn is-quiet" aria-label="复制路径" onClick={() => { void copyPath(selected.path) }}>
            <Icon name="copy" size={13} />
            复制路径
          </button>
        </div>
        {loading ? <div className="ros-empty-inline"><span className="ros-spinner" />读取中…</div> : null}
        {previewError === null ? null : <div className="ros-notice">{previewError}</div>}
        {preview !== null && preview.binary ? (
          <div className="ros-empty-inline">二进制文件（{formatBytes(preview.bytes)}），用 Inbox 打开原文件。</div>
        ) : null}
        {preview !== null && !preview.binary && preview.text !== undefined ? (
          preview.path.endsWith('.md')
            ? <div className="ros-preview"><MarkdownView text={preview.text} /></div>
            : <pre className="ros-preview is-mono">{preview.text}</pre>
        ) : null}
      </div>
    )
  }

  const claims = claimRows(state)
  const images = state.files.filter((file) => IMAGE_RE.test(file.path))
  const events = [...state.timeline.events].reverse()
  const reviewFiles = state.files.filter((file) => file.path.startsWith('reviews/'))
  const issues: string[] = [
    ...state.claimsErrors,
    ...state.gate.schemas.filter((item) => !item.ok).flatMap((item) => item.errors.map((error) => `${artifactLabel(item.path)}：${error}`)),
    ...(state.integrity.tracked === false ? [`project.yaml 的 stage 与 ledger 不一致（最后推进到 ${state.integrity.lastAdvance ?? '未知'}）`] : []),
  ]

  return (
    <div className="ros-dock-pane">
      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>核对</span>
          <span className="ros-dock-count">{state.audit.errors.length} 错误 · {state.audit.warnings.length} 提醒</span>
        </div>
        <AuditList
          report={state.audit}
          onOpen={(path) => {
            const file = state.files.find((item) => item.path === path)
            if (file !== undefined) void openFile(file)
          }}
        />
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>文献</span>
          <span className="ros-dock-count">{state.literature.bib.entries} 条参考文献</span>
        </div>
        <div className="ros-lit">
          <div className="ros-lit-row">
            <span>检索记录</span>
            <span>
              {state.literature.searchLog.present
                ? `${String(state.literature.searchLog.queries)} 查询 / ${String(state.literature.searchLog.hits)} 命中 / ${String(state.literature.searchLog.included)} 纳入`
                : '未记录'}
            </span>
          </div>
          <div className="ros-lit-row">
            <span>未定义引用</span>
            <span>{state.literature.citations.undefined.length === 0 ? '无' : state.literature.citations.undefined.join('、')}</span>
          </div>
          <div className="ros-lit-row">
            <span>未引用条目</span>
            <span>{state.literature.citations.unused.length === 0 ? '无' : `${String(state.literature.citations.unused.length)} 条`}</span>
          </div>
          <div className="ros-lit-row">
            <span>最近邻核验</span>
            <span>{state.literature.noveltyRefs.unresolved.length === 0 ? '全部可追溯' : state.literature.noveltyRefs.unresolved.join('、')}</span>
          </div>
        </div>
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>材料</span>
          <span className="ros-dock-count">{state.files.length}</span>
        </div>
        {state.files.length === 0 ? <div className="ros-empty-inline">还没有合同文件</div> : null}
        <div className="ros-file-list">
          {state.files.map((file) => (
            <button key={file.path} type="button" className="ros-file" onClick={() => { void openFile(file) }} title={file.path}>
              <Icon name="file" size={12} />
              <span className="ros-file-path">{artifactLabel(file.path)}</span>
              <span className="ros-file-meta">{formatBytes(file.size)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>主张</span>
          <span className="ros-dock-count">{claims.length}</span>
        </div>
        {claims.length === 0 ? <div className="ros-empty-inline">还没有主张账本</div> : null}
        {claims.map((claim, index) => (
          <div key={claim.id ?? String(index)} className="ros-claim">
            <div className="ros-claim-head">
              <code>{claim.id ?? `#${String(index + 1)}`}</code>
              <span className={`ros-mini-badge ${statusClass(claim.status)}`}>{claimStatusLabel(claim.status)}</span>
            </div>
            <div className="ros-claim-text">{claim.text ?? '（缺 text）'}</div>
            {claim.kill_condition === undefined ? null : <div className="ros-claim-kill">推翻条件：{claim.kill_condition}</div>}
            {claim.evidence === undefined || claim.evidence.length === 0 ? null : (
              <div className="ros-claim-evidence">
                {claim.evidence.map((item, evIndex) => <code key={evIndex}>{item.kind}:{item.ref}</code>)}
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>实验</span>
          <span className="ros-dock-count">{state.experiments.length}</span>
        </div>
        {state.experiments.length === 0 ? <div className="ros-empty-inline">还没有实验</div> : null}
        {state.experiments.map((experiment) => (
          <div key={experiment.id} className="ros-experiment">
            <div className="ros-experiment-head">
              <code>{experiment.id}</code>
              <span className={`ros-mini-badge ${experiment.prereg === false ? 'is-pending' : 'is-pass'}`}>
                预注册 {experiment.preregStatus ?? (experiment.prereg ? '已写' : '缺失')}
              </span>
              <span className={`ros-mini-badge ${experiment.results ? 'is-pass' : 'is-pending'}`}>结果{experiment.results ? '已写' : '缺失'}</span>
              <span className={`ros-mini-badge is-${verdictTone(experiment.verdict?.verdict)}`}>{verdictLabel(experiment.verdict?.verdict)}</span>
              <span className={`ros-mini-badge is-${experiment.run.present ? experiment.run.verified ? 'pass' : 'fail' : 'pending'}`}>
                {runStatusLabel(experiment.run)}
              </span>
              {experiment.negative ? <span className="ros-mini-badge is-fail">负结果</span> : null}
            </div>
            {experiment.run.errors.length === 0 ? null : (
              <div className="ros-experiment-next">run：{experiment.run.errors.join('；')}</div>
            )}
            {Object.keys(experiment.metrics).length === 0 ? null : <MetricBars experiments={[experiment]} />}
            {experiment.verdict === undefined ? null : (
              <div className="ros-experiment-verdict">
                <span className={`ros-mini-badge is-${verdictTone(experiment.verdict.verdict)}`}>
                  {verdictLabel(experiment.verdict.verdict)}
                </span>
                <span>归因：{experiment.verdict.attribution.join('、') || '未写'}</span>
                <div className="ros-experiment-next">下一步：{experiment.verdict.next || '未写'}</div>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>图</span>
          <span className="ros-dock-count">{images.length}</span>
        </div>
        {images.length === 0 ? <div className="ros-empty-inline">还没有图片</div> : null}
        <div className="ros-figure-grid">
          {images.map((file) => (
            <button key={file.path} type="button" className="ros-figure" onClick={() => { void openFile(file) }} title={file.path}>
              <img
                src={`/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`}
                alt={file.path}
                loading="lazy"
              />
              <span>{file.path.split('/').slice(-1)[0]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>评审</span>
          <span className="ros-dock-count">{reviewFiles.length} 个文件</span>
        </div>
        {reviewFiles.length === 0 ? <div className="ros-empty-inline">还没有评审意见</div> : null}
        {reviewFiles.map((file) => (
          <button key={file.path} type="button" className="ros-file" onClick={() => { void openFile(file) }}>
            <Icon name="file" size={12} />
            <span className="ros-file-path">{artifactLabel(file.path)}</span>
          </button>
        ))}
        <div className="ros-lit-row">
          <span>审稿问题</span>
          <span>{state.audit.counts.reviewIssues ?? 0} 条（最新一轮需全部回应）</span>
        </div>
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>时间线</span>
          <span className="ros-dock-count">{state.timeline.total}</span>
        </div>
        {events.length === 0 ? <div className="ros-empty-inline">还没有过程记录</div> : null}
        <ol className="ros-timeline">
          {events.map((event, index) => {
            const item = humanEvent(event)
            return (
              <li key={`${event.ts}-${String(index)}`} className={`ros-timeline-item is-${event.actor}`}>
                <span className="ros-timeline-time">{relativeTime(event.ts)}</span>
                <span className="ros-timeline-type">{item.title}</span>
                <span className="ros-timeline-skill">{item.actor}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="ros-dock-section">
        <div className="ros-dock-section-head">
          <span>问题</span>
          <span className="ros-dock-count">{issues.length}</span>
        </div>
        {issues.length === 0 ? <div className="ros-empty-inline">没有发现结构/schema 问题</div> : null}
        {issues.map((issue, index) => (
          <div key={index} className="ros-issue">{humanizeText(issue)}</div>
        ))}
      </section>
    </div>
  )
}
