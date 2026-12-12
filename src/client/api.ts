/** Thin HTTP client for the Research OS host routes. */
import type {
  FilePreview,
  ProjectInfo,
  ProjectState,
  SkillCatalogWire,
  WorkspaceInfo,
} from './types.js'

const JSON_HEADERS = { 'content-type': 'application/json', accept: 'application/json' }

/** The DSH session id in this browser, when the shell has written one. */
export function currentSessionId(): string {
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

async function read<T>(response: Response): Promise<T> {
  const body = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`)
  return body
}

export async function apiGet<T>(path: string): Promise<T> {
  return read<T>(await fetch(path, { headers: { accept: 'application/json' } }))
}

export async function apiPost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  return read<T>(await fetch(path, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }))
}

/**
 * The workbench reads; it does not write. Every function below is a GET except
 * `select`, which records which project the human is looking at (view state the
 * kernel needs to resolve "this session's project"). Stage moves are session
 * commands — `/ros-pass`, `/ros-back` — not HTTP calls.
 */
/** Mirrors `src/kernel/workspace-mode.ts`: one switch, three answers. */
export type WorkspaceMode = 'unjoined' | 'paused' | 'enforced'

export interface ProjectList {
  workspace: { id: string; path: string; title: string }
  mode: WorkspaceMode
  projects: ProjectInfo[]
  selected: string | null
  registry: { source: string; path: string; warnings: string[] }
}

export const api = {
  async workspaces(): Promise<{ workspaces: WorkspaceInfo[]; current: string | null; mode: WorkspaceMode }> {
    const session = currentSessionId()
    return apiGet(`/research-os/workspaces${session === '' ? '' : `?session=${encodeURIComponent(session)}`}`)
  },
  async projects(workspace: string): Promise<ProjectList> {
    return apiGet(`/research-os/projects?workspace=${encodeURIComponent(workspace)}`)
  },
  async state(workspace: string, project: string): Promise<ProjectState> {
    return apiGet(`/research-os/state?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}`)
  },
  async skills(): Promise<SkillCatalogWire> {
    return apiGet('/research-os/skills')
  },
  async preview(workspace: string, project: string, path: string): Promise<FilePreview> {
    return apiGet(`/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`)
  },
  async select(workspace: string, project: string): Promise<{ project: string }> {
    return apiPost('/research-os/select', { workspace, project })
  },
}

/** The slash command that opens the write channel for one skill. */
export function sessionCommand(skill: string): string {
  return `/${skill} `
}

/** Copy text, falling back to a hidden textarea when the clipboard is denied. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // fall through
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

/** Focus the chat composer so a copied short command is one paste away. */
export function focusComposer(): void {
  const node = document.querySelector<HTMLTextAreaElement>('textarea[data-dsh-composer], textarea')
  node?.focus()
}
