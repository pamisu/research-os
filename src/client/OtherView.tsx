import { useEffect, useState } from 'react'
import { Icon } from './icons.js'
import { MarkdownView } from './Markdown.js'
import type { OtherEntry, OtherKind, ProjectState } from './types.js'

const KIND_LABEL: Record<OtherKind, string> = {
  markdown: 'Markdown',
  text: '文本',
  table: '表格',
  image: '图片',
  file: '文件',
}

const KIND_ICON: Record<OtherKind, 'file' | 'overview' | 'plan' | 'experiment'> = {
  markdown: 'file',
  text: 'file',
  table: 'plan',
  image: 'overview',
  file: 'file',
}

function formatBytes(value: number | undefined): string {
  if (typeof value !== 'number') return ''
  if (value < 1024) return `${String(value)} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

function fileUrl(workspace: string, project: string, path: string): string {
  return `/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`
}

function assetUrl(workspace: string, project: string, path: string): string {
  return `/research-os/asset?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`
}

function rawUrl(workspace: string, project: string, path: string): string {
  return `/research-os/raw?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`
}

function parseDelimited(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        field += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
    } else if (char === ',' || char === '\t') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function TextBody({ workspace, project, entry }: { workspace: string; project: string; entry: OtherEntry }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (entry.path === undefined) return
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch(fileUrl(workspace, project, entry.path), { headers: { accept: 'application/json' } })
      .then(async (response) => {
        const body = (await response.json()) as { text?: string; error?: string }
        if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`)
        return body
      })
      .then((body) => { if (!cancelled) setText(body.text ?? '') })
      .catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [entry.path, project, workspace])

  if (loading) return <div className="ros-other-loading">读取中…</div>
  if (error !== null) return <div className="ros-other-error">{error}</div>
  return entry.kind === 'markdown'
    ? <MarkdownView text={text} />
    : <pre className="ros-pre ros-other-pre">{text}</pre>
}

function TableBody({ workspace, project, entry }: { workspace: string; project: string; entry: OtherEntry }) {
  const [rows, setRows] = useState<string[][] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (entry.path === undefined) return
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch(fileUrl(workspace, project, entry.path), { headers: { accept: 'application/json' } })
      .then(async (response) => {
        const body = (await response.json()) as { text?: string; error?: string }
        if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`)
        return body
      })
      .then((body) => { if (!cancelled) setRows(parseDelimited(body.text ?? '')) })
      .catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [entry.path, project, workspace])

  if (loading) return <div className="ros-other-loading">读取表格…</div>
  if (error !== null) return <div className="ros-other-error">{error}</div>
  if (rows === null || rows.length === 0) return <div className="ros-other-empty-line">表格为空</div>
  const head = rows[0] ?? []
  const body = rows.slice(1, 101)
  return (
    <div className="ros-other-table-wrap">
      <table className="ros-other-table">
        <thead>
          <tr>{head.slice(0, 12).map((cell, index) => <th key={String(index)}>{cell}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={String(rowIndex)}>
              {row.slice(0, 12).map((cell, cellIndex) => <td key={String(cellIndex)}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ros-other-table-note">
        显示前 {String(Math.min(body.length, 100))} 行 / 前 12 列；完整文件保留在 original path。
      </div>
    </div>
  )
}

function ImageBody({ workspace, project, entry }: { workspace: string; project: string; entry: OtherEntry }) {
  const [failed, setFailed] = useState(false)
  if (entry.path === undefined || failed) {
    return (
      <div className="ros-other-fallback">
        <Icon name="alert" size={14} />
        <div>
          <div>图片无法内联展示；文件仍保留。</div>
          {entry.path !== undefined ? <code>{entry.path}</code> : null}
        </div>
      </div>
    )
  }
  return (
    <img
      className="ros-other-image"
      src={assetUrl(workspace, project, entry.path)}
      alt={entry.title}
      loading="lazy"
      onError={() => { setFailed(true) }}
    />
  )
}

function EntryCard({
  workspace,
  project,
  entry,
}: {
  workspace: string
  project: string
  entry: OtherEntry
}) {
  const [openText, setOpenText] = useState(false)
  const [openTable, setOpenTable] = useState(false)
  const hasPath = entry.path !== undefined
  const rawSources = entry.sources.length > 0 ? entry.sources : entry.path === undefined ? [] : [entry.path]

  return (
    <section className={`ros-other-card${entry.issues.length > 0 ? ' is-invalid' : ''}`}>
      <div className="ros-other-card-head">
        <span className="ros-other-kind">
          <Icon name={KIND_ICON[entry.kind] ?? 'file'} size={13} />
          {KIND_LABEL[entry.kind] ?? entry.kind}
        </span>
        <h3 className="ros-other-title">{entry.title}</h3>
        {entry.pending ? <span className="ros-other-flag is-pending">待说明</span> : null}
        {entry.missing ? <span className="ros-other-flag is-missing">文件缺失</span> : null}
        {entry.external ? <span className="ros-other-flag">仅登记</span> : null}
      </div>
      <p className="ros-other-desc">{entry.description.trim() === '' ? '（暂未填写描述）' : entry.description}</p>
      {entry.issues.length > 0 ? (
        <div className="ros-other-issues">
          <Icon name="alert" size={13} />
          <span>{entry.issues.join('；')}</span>
        </div>
      ) : null}

      {entry.kind === 'image' ? <ImageBody workspace={workspace} project={project} entry={entry} /> : null}

      {entry.kind === 'markdown' || entry.kind === 'text' ? (
        <div className="ros-other-actions">
          {hasPath ? (
            <button type="button" className="ros-btn" onClick={() => { setOpenText((value) => !value) }}>
              <Icon name="file" size={12} />
              {openText ? '收起内容' : '读取内容'}
            </button>
          ) : <span className="ros-other-empty-line">没有可读取的 path</span>}
        </div>
      ) : null}
      {openText && hasPath ? <div className="ros-other-body"><TextBody workspace={workspace} project={project} entry={entry} /></div> : null}

      {entry.kind === 'table' ? (
        <div className="ros-other-actions">
          {hasPath ? (
            <button type="button" className="ros-btn" onClick={() => { setOpenTable((value) => !value) }}>
              <Icon name="plan" size={12} />
              {openTable ? '收起表格' : '展开表格'}
            </button>
          ) : <span className="ros-other-empty-line">没有可读取的 path</span>}
        </div>
      ) : null}
      {openTable && hasPath ? <div className="ros-other-body"><TableBody workspace={workspace} project={project} entry={entry} /></div> : null}

      <div className="ros-other-foot">
        <div className="ros-other-meta">
          {[formatBytes(entry.size), entry.external ? '未复制' : 'other/ 副本'].filter(Boolean).join(' · ')}
        </div>
        {rawSources.length > 0 ? (
          <div className="ros-other-sources">
            <span className="ros-other-sources-label">来源</span>
            {rawSources.map((source) => (
              <a
                key={source}
                className="ros-other-source"
                href={rawUrl(workspace, project, source)}
                target="_blank"
                rel="noreferrer"
                title={source}
              >
                {source}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export interface OtherViewProps {
  workspaceId: string
  projectId: string
  state: ProjectState
  /** Copy the `/ros ...` line that asks the session to organise `other/`. */
  onCopyPrompt: () => void
}

/** Fixed "其他" page. The manifest is the only content contract. */
export function OtherView({
  workspaceId,
  projectId,
  state,
  onCopyPrompt,
}: OtherViewProps) {
  const { other, structure, lifecycle, adoption } = state
  const entries = other.entries
  const groups = new Map<string, OtherEntry[]>()
  for (const entry of entries) {
    const key = entry.group ?? '未分组'
    const list = groups.get(key) ?? []
    list.push(entry)
    groups.set(key, list)
  }
  const structureMissing = !structure.fixed
  const pending = other.counts.pending
  const invalid = other.counts.invalid
  const unmapped = adoption.unmapped

  return (
    <div>
      <section className={`ros-other-hero${lifecycle === 'adopting' ? ' is-adopting' : ''}`}>
        <div>
          <div className="ros-eyebrow">Other / non-contract data</div>
          <h2 className="ros-other-hero-title">其他</h2>
          <p className="ros-other-hero-copy">
            框架无法归类的数据固定放在 <code>other/</code>；这里只展示 manifest 中登记的内容。
            AI 可以补描述、分组或生成图表，但不能新增目录、侧栏或第二套 schema。
          </p>
        </div>
        <div className="ros-other-stats">
          <div><strong>{String(other.counts.total)}</strong><span>条目</span></div>
          <div><strong>{String(other.counts.files)}</strong><span>来源</span></div>
          <div><strong className={pending > 0 ? 'is-warn' : ''}>{String(pending)}</strong><span>待说明</span></div>
        </div>
      </section>

      {structureMissing ? (
        <div className="ros-notice">
          <strong>固定结构未补齐</strong>
          <div>缺少：{structure.missing.join('、')}。在会话输入 <code>/ros-rebuild</code>。</div>
        </div>
      ) : null}

      {lifecycle === 'adopting' ? (
        <div className="ros-notice is-warning">
          <strong>接管中</strong>
          <div>
            {unmapped === null ? '尚未运行完整性检查' : `未登记 ${String(unmapped)} 项`}
            {' · '}
            待说明 {String(pending)} 项
            {invalid > 0 ? ` · 非法条目 ${String(invalid)} 项` : ''}
          </div>
          {adoption.errors.length > 0 ? <div>{adoption.errors.slice(0, 3).join('；')}</div> : null}
          <div className="ros-other-actions">
            <button type="button" className="ros-btn" onClick={onCopyPrompt}>
              <Icon name="copy" size={13} />
              复制整理指令
            </button>
            <span className="ros-hint">接管与检查在会话里做：<code>/ros-adopt</code></span>
          </div>
        </div>
      ) : null}

      {other.manifest === 'invalid' || invalid > 0 ? (
        <div className="ros-notice is-error">
          <strong>other/index.yaml 有非法条目</strong>
          <div>{other.invalid.slice(0, 4).map((item) => `#${String(item.index + 1)} ${item.reason}`).join('；')}</div>
          <div>修正 manifest 后重新检查；非法条目仍会以回退卡片保留。</div>
        </div>
      ) : null}

      <div className="ros-other-toolbar">
        <button type="button" className="ros-btn" onClick={onCopyPrompt}>
          <Icon name="copy" size={13} />
          复制整理指令
        </button>
        <span className="ros-other-toolbar-note">
          材料随便写；`other/` 与项目外路径不受框架约束
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="ros-empty">
          <Icon name="other" size={22} />
          <div className="ros-empty-title">暂无未分类信息</div>
          <div>框架没有在 other/ 中找到需要展示的条目；原始文件仍在项目根中。</div>
        </div>
      ) : (
        Array.from(groups.entries()).map(([group, items]) => (
          <section key={group} className="ros-other-group">
            <div className="ros-other-group-head">
              <span>{group}</span>
              <span>{String(items.length)} 条</span>
            </div>
            <div className="ros-other-grid">
              {items.map((entry) => (
                <EntryCard key={entry.id} workspace={workspaceId} project={projectId} entry={entry} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
