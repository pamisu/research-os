import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AuditList } from './AuditList.js'
import { artifactLabel, humanizeText, nextActionKindLabel, passCommand } from './labels.js'
import { api, copyText, currentSessionId, focusComposer, sessionCommand } from './api.js'
import type { AuditIssue } from './types.js'
import { Icon, type IconName } from './icons.js'
import { OtherView } from './OtherView.js'
import { ProjectTab } from './ProjectTab.js'
import { SkillPalette } from './SkillPalette.js'
import { kernelStatus, panelStore } from './store.js'
import type { ProjectInfo, ProjectState, SkillCatalogWire, WorkspaceInfo } from './types.js'
import { ComparisonCoveragePanel, LessonsPanel, PlanPanel, RulingsPanel } from './Dashboard.js'

// 三阶段：立题 / 实证 / 成稿。
const STAGE_ORDER = ['frame', 'prove', 'present']

const STAGE_LABELS: Record<string, string> = {
  frame: '立题',
  prove: '实证',
  present: '成稿',
}

const STAGE_ICONS: Record<string, IconName> = {
  frame: 'plan',
  prove: 'experiment',
  present: 'writing',
}

function stageLabel(stage: string | undefined): string {
  return stage === undefined ? '' : STAGE_LABELS[stage] ?? stage
}

function reportFor(state: ProjectState | null, stage: string): ProjectState['gate'] | undefined {
  if (state === null) return undefined
  return state.stageReports.find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : undefined)
}

interface DockDigest {
  writes: number
  ledgers: number
  advances: number
  total: number
  latest: string
}

/** 上次离开后发生了什么：写入、账本变更、阶段移动。决策计数随之取消。 */
function digestFor(state: ProjectState, workspaceId: string, projectId: string): DockDigest | null {
  if (workspaceId === '' || projectId === '') return null
  const key = `research-os.seen.${workspaceId}.${projectId}`
  const seen = window.localStorage.getItem(key)
  const events = state.timeline.events
  const latest = events.at(-1)?.ts ?? new Date().toISOString()
  if (seen === null) {
    window.localStorage.setItem(key, latest)
    return null
  }
  const fresh = events.filter((event) => event.ts > seen)
  if (fresh.length === 0) return null
  const ledgerTypes = ['plan.write', 'ruling.write', 'lesson.retire', 'comparison.write']
  return {
    writes: fresh.filter((event) => event.type === 'artifact.write').length,
    ledgers: fresh.filter((event) => ledgerTypes.includes(event.type)).length,
    advances: fresh.filter((event) => event.type === 'stage.advance' || event.type === 'stage.back').length,
    total: fresh.length,
    latest,
  }
}

/**
 * Non-modal right drawer.
 *
 * It is the observation/decision plane: it never covers the chat, it never asks
 * the human to write research instructions, and every commitment button calls
 * the same kernel route the chat tool uses.
 */
export function Dock() {
  const view = useSyncExternalStore(panelStore.subscribe, panelStore.view, panelStore.view)
  const open = view === 'dock'

  const [workspaces, setWorkspaces] = useState<WorkspaceInfo[]>([])
  const [workspaceId, setWorkspaceId] = useState('')
  const [projects, setProjects] = useState<ProjectInfo[]>([])
  const [projectId, setProjectId] = useState('')
  const [state, setState] = useState<ProjectState | null>(null)
  const [skills, setSkills] = useState<SkillCatalogWire | null>(null)
  const [tab, setTab] = useState<'now' | 'project' | 'other'>('now')
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [workspacesLoaded, setWorkspacesLoaded] = useState(false)
  const [projectsLoaded, setProjectsLoaded] = useState(false)
  const [mode, setMode] = useState<'unjoined' | 'paused' | 'enforced'>('unjoined')
  const [digest, setDigest] = useState<DockDigest | null>(null)
  const toastTimer = useRef<number | null>(null)

  const notify = useCallback((text: string) => {
    setToast(text)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => { setToast(null) }, 3200)
  }, [])

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
  }, [])

  // Reserve the frame's right edge so the chat stays fully visible; without
  // :has() support the drawer simply overlays the right side instead.
  useEffect(() => {
    const root = document.documentElement
    if (view === 'dock') root.setAttribute('data-ros-dock-open', '')
    else root.removeAttribute('data-ros-dock-open')
    return () => { root.removeAttribute('data-ros-dock-open') }
  }, [view])

  // ── data loading ──────────────────────────────────────────────────────────

  const loadState = useCallback(async (silent: boolean) => {
    if (workspaceId === '' || projectId === '') return
    try {
      setState(await api.state(workspaceId, projectId))
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      if (!silent) setState(null)
    }
  }, [projectId, workspaceId])

  /**
   * Follow the session's workspace, not the dropdown's.
   *
   * Switching workspaces is a local event: the shell writes the active session to
   * localStorage. Watching that key once a second costs nothing and reacts in
   * about that long, while the network refresh stays on a slow timer for the
   * things only the server knows (a pause or resume from another tab). Adopting
   * `current` only when it changes keeps an explicit dropdown pick intact.
   */
  const followedCurrent = useRef<string | null>(null)
  const initialised = useRef(false)
  useEffect(() => {
    let cancelled = false
    const load = (): void => {
      api.workspaces()
        .then((body) => {
          if (cancelled) return
          setWorkspaces(body.workspaces)
          setMode(body.mode)
          const current = body.current
          if (current !== null && current !== followedCurrent.current) {
            followedCurrent.current = current
            setWorkspaceId(current)
          } else if (!initialised.current) {
            const saved = window.localStorage.getItem('research-os.workspace')
            const next = current ?? body.workspaces.find((item) => item.id === saved)?.id ?? body.workspaces[0]?.id ?? ''
            if (current !== null) followedCurrent.current = current
            setWorkspaceId(next)
          }
          initialised.current = true
        })
        .catch((cause: unknown) => {
          if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause))
        })
        .finally(() => { if (!cancelled) setWorkspacesLoaded(true) })
    }
    load()
    // A switch of workspaces changes this key; polling the string locally is a
    // few microseconds and needs no request.
    let lastSession = currentSessionId()
    const watch = window.setInterval(() => {
      if (document.hidden) return
      const session = currentSessionId()
      if (session === lastSession) return
      lastSession = session
      load()
    }, 1_000)
    // The host announces every command it runs, so a pause or a new project
    // arrives without asking. The timer below is only the safety net for changes
    // nothing here can hear: a registry edited on disk, or this tab reconnecting.
    let source: EventSource | null = null
    try {
      source = new EventSource('/research-os/watch')
      source.onmessage = () => { load() }
    } catch {
      source = null
    }
    const timer = window.setInterval(() => { if (!document.hidden) load() }, 30_000)
    const onVisible = (): void => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', onVisible)
    api.skills().then((body) => { if (!cancelled) setSkills(body) }).catch(() => undefined)
    return () => {
      cancelled = true
      window.clearInterval(watch)
      window.clearInterval(timer)
      source?.close()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    if (workspaceId === '') return
    let cancelled = false
    api.projects(workspaceId)
      .then((body) => {
        if (cancelled) return
        // The light is driven by the session's workspace (`api.workspaces`), not
        // by this dropdown: two sources for one light is how it went stale.
        setProjects(body.projects)
        const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`)
        const active = body.projects.filter((project) => project.archived !== true)
        const next = body.selected
          ?? active.find((project) => project.id === saved)?.id
          ?? active[0]?.id
          ?? ''
        setProjectId(next)
        // Persist the default. The dropdown can show a project the host has not
        // been told about, and then a slash command in the same workspace answers
        // "multiple projects, pick one" while the panel says it is already
        // showing one. One source of truth, written once, on first load.
        if (body.selected === null || body.selected === undefined) {
          if (next !== '') window.localStorage.setItem(`research-os.project.${workspaceId}`, next)
          if (next !== '') void api.select(workspaceId, next).catch(() => undefined)
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setProjects([])
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      })
      .finally(() => { if (!cancelled) setProjectsLoaded(true) })
    return () => { cancelled = true }
  }, [workspaceId])

  useEffect(() => {
    setState(null)
  }, [projectId, workspaceId])

  useEffect(() => {
    if (workspaceId === '' || projectId === '') return
    void loadState(true)
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadState(true)
    }, open ? 10000 : 30000)
    return () => { window.clearInterval(timer) }
  }, [loadState, open, projectId, workspaceId])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') panelStore.close()
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey) }
  }, [open])

  // Publish the badge status for the sidebar footer.
  useEffect(() => {
    if (state === null) {
      kernelStatus.set({
        pending: 0, stage: '', project: '', projectTitle: '', gatePass: false, error,
        projects: projects.filter((item) => item.archived !== true).length,
        mode,
        ready: projectsLoaded,
      })
      return
    }
    kernelStatus.set({
      // 侧栏角标改成待重签项数：段内没有待批决策了，但"方案改了、主张还是旧版"仍需一眼可见。
      pending: state.gate.stale.length,
      stage: state.stage,
      project: projectId,
      projectTitle: state.title,
      gatePass: state.gate.pass,
      error,
      projects: projects.filter((item) => item.archived !== true).length,
      mode,
      ready: projectsLoaded,
    })
  }, [error, mode, projectId, projects, projectsLoaded, state])

  // ── actions ───────────────────────────────────────────────────────────────

  const selectProject = useCallback((id: string) => {
    setProjectId(id)
    window.localStorage.setItem(`research-os.project.${workspaceId}`, id)
    if (workspaceId !== '') void api.select(workspaceId, id).catch(() => undefined)
  }, [workspaceId])

  const selectWorkspace = useCallback((id: string) => {
    window.localStorage.setItem('research-os.workspace', id)
    setWorkspaceId(id)
    setProjectId('')
    setState(null)
  }, [])

  /**
   * Copy the line the human must type. Sending it as a message would not work:
   * only a keystroke opens the write channel, and a message is not keystrokes.
   */
  const deliver = useCallback(async (command: string): Promise<void> => {
    const ok = await copyText(command)
    focusComposer()
    notify(ok ? `已复制「${command.trim()}」` : `在会话里输入：${command.trim()}`)
  }, [notify])

  const startSkill = useCallback(async (skill: string) => {
    await deliver(sessionCommand(skill))
  }, [deliver])

  const startPrompt = useCallback(async (text: string) => {
    await deliver(`/ros ${text}`)
  }, [deliver])

  const markDigestSeen = useCallback(() => {
    if (digest === null || workspaceId === '' || projectId === '') return
    window.localStorage.setItem(`research-os.seen.${workspaceId}.${projectId}`, digest.latest)
    setDigest(null)
  }, [digest, projectId, workspaceId])

  /** 工作台不能替人移动阶段；它只复制那一行，人自己敲。 */
  const copyLine = useCallback(async (line: string) => {
    const ok = await copyText(line)
    focusComposer()
    notify(ok ? `已复制「${line}」` : `在会话里输入：${line}`)
  }, [notify])

  const copyPass = useCallback(async () => {
    await copyLine(passCommand())
  }, [copyLine])

  // ── derived ───────────────────────────────────────────────────────────────

  const selectedProject = projects.find((project) => project.id === projectId)
  const title = state?.title ?? selectedProject?.title ?? 'Research OS'
  const stage = state?.stage ?? selectedProject?.stage ?? 'frame'
  const staleCount = state?.gate.stale.length ?? 0

  if (view !== 'dock') return null

  const gate = state?.gate
  const nextKind = state?.next.kind ?? 'idle'
  const nextSkill = state?.next.skill ?? 'ros'
  const nextDetail = state?.next.missing !== undefined && state.next.missing.length > 0
    ? `缺：${state.next.missing.map((item) => artifactLabel(item)).join('、')}`
    : humanizeText(state?.next.detail ?? '')

  return (
    <aside className="ros-dock" aria-label="Research OS 工作台" data-ros-dock="open">
      <header className="ros-dock-head">
        <div className="ros-dock-brand">
          <span className="ros-mark">R</span>
          <div className="ros-dock-brand-text">
            <div className="ros-dock-title">Research OS</div>
            <div className="ros-dock-sub">
              {state === null ? '未连接项目' : `${stageLabel(stage)} · ${gate?.pass === true ? '手续齐全' : '手续不全'}`}
            </div>
          </div>
        </div>
        <div className="ros-dock-head-actions">
          <button
            type="button"
            className="ros-btn is-quiet ros-icon-btn"
            aria-label="刷新"
            title="刷新"
            onClick={() => { void loadState(false) }}
          >
            <Icon name="refresh" size={14} />
          </button>
          <button
            type="button"
            className="ros-btn is-quiet ros-icon-btn"
            aria-label="收起为侧边按钮"
            title="收起"
            onClick={() => { panelStore.close() }}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      </header>

      <button
        type="button"
        className="ros-dock-expand"
        onClick={() => { panelStore.openExpanded() }}
      >
        <Icon name="overview" size={14} />
        展开全屏工作台
        <Icon name="chevron" size={12} />
      </button>

      {digest === null ? null : (
        <div className="ros-digest" role="status">
          <span>
            上次离开后：+{digest.writes} 写入 · +{digest.ledgers} 账本 · +{digest.advances} 阶段移动
            {digest.total > digest.writes + digest.ledgers + digest.advances ? `（共 ${digest.total} 条事件）` : ''}
          </span>
          <button type="button" className="ros-link-btn" onClick={markDigestSeen}>标记已读</button>
        </div>
      )}

      <div className="ros-dock-selects">
        {workspaces.length > 1 ? (
          <select className="ros-select" value={workspaceId} aria-label="工作区" onChange={(event) => { selectWorkspace(event.target.value) }}>
            {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.title}</option>)}
          </select>
        ) : null}
        {projects.length > 0 ? (
          <select className="ros-select" value={projectId} aria-label="项目" onChange={(event) => { selectProject(event.target.value) }}>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}{project.archived === true ? '（已归档）' : ''}
              </option>
            ))}
          </select>
        ) : (
          <div className="ros-dock-empty-line">
            {workspacesLoaded ? '该工作区还没有登记项目（见 .research-os/registry.yaml）' : '读取工作区…'}
          </div>
        )}
        <div className="ros-dock-stage-strip" aria-label="三阶段">
          {STAGE_ORDER.map((item) => {
            const report = reportFor(state, item)
            const current = item === stage
            return (
              <span
                key={item}
                className={`ros-stage-pip${report?.pass === true ? ' is-pass' : ''}${current ? ' is-current' : ''}`}
                title={`${stageLabel(item)}：${report?.pass === true ? '通过' : '未通过'}`}
              >
                <Icon name={STAGE_ICONS[item] ?? 'file'} size={12} />
              </span>
            )
          })}
        </div>
      </div>

      <nav className="ros-dock-tabs" aria-label="工作台分页">
        {(['now', 'project', 'other'] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={`ros-dock-tab${tab === item ? ' is-active' : ''}`}
            onClick={() => { setTab(item) }}
          >
            {item === 'now' ? 'Now' : item === 'project' ? 'Project' : 'Other'}
            {item === 'now' && staleCount > 0 ? <span className="ros-dock-tab-badge">{staleCount}</span> : null}
          </button>
        ))}
      </nav>

      <div className="ros-dock-body">
        {error === null ? null : <div className="ros-notice">{error}</div>}
        {workspacesLoaded && workspaces.length === 0 ? (
          <div className="ros-empty"><Icon name="alert" size={20} /><div>没有可用工作区</div></div>
        ) : null}

        {tab === 'now' ? (
          <>
            {state === null ? (
              <div className="ros-empty"><span className="ros-spinner" /><div>读取项目状态…</div></div>
            ) : (
              <>
                <section className="ros-next">
                  <div className="ros-next-kicker">下一步 · {nextActionKindLabel(nextKind)}</div>
                  <div className="ros-next-label">{state.next.label}</div>
                  {nextDetail === '' ? null : <div className="ros-next-detail">{nextDetail}</div>}
                  <div className="ros-next-actions">
                    {nextKind === 'artifact' ? (
                      <>
                        <button type="button" className="ros-btn is-primary" onClick={() => { void startSkill(nextSkill) }}>
                          <Icon name="copy" size={13} />
                          在会话中开始
                        </button>
                      </>
                    ) : null}
                    {nextKind === 'advance' ? (
                      <button type="button" className="ros-btn is-primary" onClick={() => { void copyPass() }}>
                        <Icon name="copy" size={13} />
                        {passCommand()}（通过{stageLabel(stage)}，进入{stageLabel(gate?.next ?? '')}）
                      </button>
                    ) : null}
                    <button type="button" className="ros-btn" onClick={() => { void startSkill('ros') }}>
                      <Icon name="spark" size={13} />
                      用 ros 说明
                    </button>
                  </div>
                </section>

                <section className="ros-dock-section" id="ros-plan">
                  <div className="ros-dock-section-head">
                    <span>方案版本与待重签项</span>
                    <span className="ros-dock-count">{state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}`}</span>
                  </div>
                  <PlanPanel plan={state.plan} stale={gate?.stale ?? []} />
                </section>

                <section className="ros-dock-section" id="ros-rulings">
                  <div className="ros-dock-section-head">
                    <span>裁决账（只读）</span>
                    <span className="ros-dock-count">{state.rulings.count}</span>
                  </div>
                  <RulingsPanel rulings={state.rulings} />
                </section>

                <section className="ros-dock-section" id="ros-lessons">
                  <div className="ros-dock-section-head">
                    <span>教训账（只读）</span>
                    <span className="ros-dock-count">{state.lessons.count}</span>
                  </div>
                  <LessonsPanel lessons={state.lessons} />
                </section>

                <section className="ros-dock-section" id="ros-comparisons">
                  <div className="ros-dock-section-head">
                    <span>对照覆盖</span>
                    <span className="ros-dock-count">{state.comparisons.length}</span>
                  </div>
                  <ComparisonCoveragePanel comparisons={state.comparisons} coverage={gate?.comparisons ?? []} />
                </section>

                <section className="ros-dock-section" id="ros-gate">
                  <div className="ros-dock-section-head">
                    <span>门禁（{stageLabel(stage)}）</span>
                    <span className={`ros-mini-badge ${gate?.pass === true ? 'is-pass' : 'is-fail'}`}>
                      {gate?.pass === true ? '齐全' : '不全'}
                    </span>
                  </div>
                  {gate === undefined ? null : (
                    <>
                      {gate.missing.length > 0 ? (
                        <div className="ros-gate-row is-fail">
                          <span>缺少</span>
                          <div>{gate.missing.map((item) => <code key={item} title={item}>{artifactLabel(item)}</code>)}</div>
                        </div>
                      ) : null}
                      {gate.stale.length > 0 ? (
                        <div className="ros-gate-row is-fail">
                          <span>待重签</span>
                          <div>{gate.stale.map((item) => <code key={item.path} title={item.path}>{artifactLabel(item.path)}</code>)}</div>
                        </div>
                      ) : null}
                      {gate.comparisons.filter((slot) => !slot.covered).length > 0 ? (
                        <div className="ros-gate-row is-fail">
                          <span>缺对照</span>
                          <div>{gate.comparisons.filter((slot) => !slot.covered).map((slot) => <code key={slot.at}>{slot.at}</code>)}</div>
                        </div>
                      ) : null}
                      {gate.schemas.filter((item) => !item.ok).length > 0 ? (
                        <div className="ros-gate-row is-fail">
                          <span>schema</span>
                          <div>
                            {gate.schemas.filter((item) => !item.ok).map((item) => (
                              <div key={item.path}><code title={item.path}>{artifactLabel(item.path)}</code> {humanizeText(item.errors.join('；'))}</div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                      {gate.warnings.map((warning) => <div key={warning} className="ros-gate-row is-warn"><span>注意</span><div>{humanizeText(warning)}</div></div>)}
                      {state.integrity.tracked === false ? (
                        <div className="ros-gate-row is-warn">
                          <span>注意</span>
                          <div>project.yaml 的 stage 与 ledger 不一致；阶段可能被手改过。</div>
                        </div>
                      ) : null}
                      {state.structure.fixed ? null : (
                        <div className="ros-gate-row is-warn">
                          <span>结构</span>
                          <div>固定目录不完整；在会话里输入 <code>/ros-rebuild</code>。</div>
                        </div>
                      )}
                    </>
                  )}
                </section>

                <SkillPalette
                  skills={skills}
                  stage={stage}
                  onStart={(skill) => { void startSkill(skill) }}
                  onExpand={() => { panelStore.openExpanded() }}
                />

                <section className="ros-dock-section">
                  <div className="ros-dock-section-head">
                    <span>核对</span>
                    <span className="ros-dock-count">{state.audit.errors.length} 错误 · {state.audit.warnings.length} 提醒</span>
                  </div>
                  <AuditList
                    report={state.audit}
                    compact
                    limit={3}
                    onFix={(issue: AuditIssue) => { void startPrompt(`修复核对错误：${issue.code}（${issue.message}）`) }}
                  />
                </section>

                <section className="ros-dock-section">
                  <div className="ros-dock-section-head"><span>项目</span></div>
                  <div className="ros-dock-attrs">
                    <div><span>根目录</span><code>{state.root}</code></div>
                    <div><span>阶段</span><span>{stageLabel(stage)}</span></div>
                    <div><span>接管</span><span>{state.lifecycle === 'active' ? '已激活' : '进行中'}</span></div>
                    <div><span>方案</span><span>{state.plan.version === null ? '没有版本号' : `v${String(state.plan.version)}`}{state.plan.stale ? ' · 有待重签项' : ''}</span></div>
                    <div><span>账本</span><span>裁决 {state.rulings.count} 条 · 教训 {state.lessons.count} 条 · 对照 {state.comparisons.length} 张</span></div>
                    <div><span>ledger</span><span>{state.timeline.total} 条</span></div>
                  </div>
                  <p className="ros-hint">登记由 `.research-os/registry.yaml` 决定；界面只读。</p>
                </section>
              </>
            )}
          </>
        ) : null}

        {tab === 'project' && state !== null ? (
          <ProjectTab
            state={state}
            workspaceId={workspaceId}
            projectId={projectId}
            onToast={notify}
          />
        ) : null}

        {tab === 'other' && state !== null ? (
          <OtherView
            workspaceId={workspaceId}
            projectId={projectId}
            state={state}
            onCopyPrompt={() => { void startSkill('ros') }}
          />
        ) : null}
      </div>

      <footer className="ros-dock-foot">
        <span>{title}</span>
        <span className="ros-dock-foot-hint">阶段只在会话：/ros-pass 通过 · /ros-back &lt;理由&gt; 回退</span>
      </footer>

      {toast === null ? null : <div className="ros-toast is-dock">{toast}</div>}
    </aside>
  )
}
