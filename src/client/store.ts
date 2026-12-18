type Listener = () => void

/** Three workbench presentations: closed, docked (non-modal), expanded. */
export type WorkbenchView = 'closed' | 'dock' | 'expanded'

let view: WorkbenchView = 'closed'
const listeners = new Set<Listener>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** Tiny external store shared by the sidebar toggle, the dock and the overlay. */
export const panelStore = {
  view: (): WorkbenchView => view,
  isOpen: (): boolean => view !== 'closed',
  isExpanded: (): boolean => view === 'expanded',
  isDocked: (): boolean => view === 'dock',
  setView(next: WorkbenchView): void {
    if (next === view) return
    view = next
    emit()
  },
  openDock(): void {
    panelStore.setView('dock')
  },
  openExpanded(): void {
    panelStore.setView('expanded')
  },
  close(): void {
    panelStore.setView('closed')
  },
  /** V2 compatibility: true opens the dock, false closes the workbench. */
  setOpen(next: boolean): void {
    panelStore.setView(next ? (view === 'expanded' ? 'expanded' : 'dock') : 'closed')
  },
  /**
   * The sidebar button opens the full workbench, not the narrow drawer: the
   * drawer sits on the same side of the screen as the button, so making it the
   * default only added a second click and a trip across the window. The drawer
   * stays reachable from the workbench's top bar.
   */
  toggle(): void {
    panelStore.setView(view === 'closed' ? 'expanded' : 'closed')
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export interface KernelStatus {
  /** 待重签项数（方案改了、立题文档或 claims 还是旧版）；驱动侧栏角标。 */
  readonly pending: number
  readonly stage: string
  readonly project: string
  readonly projectTitle: string
  readonly gatePass: boolean
  readonly error: string | null
  /** How many live projects this workspace has; 0 with `enforced` cannot happen. */
  readonly projects: number
  /** `unjoined` greys the light, `paused` ambers it, `enforced` makes it green. */
  readonly mode: 'unjoined' | 'paused' | 'enforced'
  /** Whether the project list finished loading at least once. */
  readonly ready: boolean
}

let status: KernelStatus = { pending: 0, stage: '', project: '', projectTitle: '', gatePass: false, error: null, projects: 0, mode: 'unjoined', ready: false }
const statusListeners = new Set<Listener>()

/** Shared status published by the dock so the sidebar badge stays accurate. */
export const kernelStatus = {
  getSnapshot: (): KernelStatus => status,
  set(patch: Partial<KernelStatus>): void {
    const next = { ...status, ...patch }
    if (next.pending === status.pending && next.stage === status.stage && next.project === status.project
      && next.projectTitle === status.projectTitle && next.gatePass === status.gatePass && next.error === status.error
      && next.projects === status.projects && next.mode === status.mode && next.ready === status.ready) return
    status = next
    for (const listener of statusListeners) listener()
  },
  subscribe(listener: Listener): () => void {
    statusListeners.add(listener)
    return () => {
      statusListeners.delete(listener)
    }
  },
}
