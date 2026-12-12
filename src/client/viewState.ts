/**
 * View state: the only thing the browser may keep that the framework does not.
 *
 * Card order and a short note per card are display preferences, not research
 * conclusions, so they live in `localStorage` and never touch the project
 * directory. Anything that changes a conclusion goes through the session.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

export interface ViewState {
  /** Card ids in display order; ids absent here keep their natural order. */
  order: string[]
  /** Free-text note per card id. */
  notes: Record<string, string>
}

export const EMPTY_VIEW: ViewState = { order: [], notes: {} }

export function storageKey(workspaceId: string): string {
  return `ros.view.${workspaceId}`
}

function sanitize(value: unknown): ViewState {
  if (typeof value !== 'object' || value === null) return EMPTY_VIEW
  const record = value as { order?: unknown; notes?: unknown }
  const order = Array.isArray(record.order)
    ? record.order.filter((item): item is string => typeof item === 'string' && item !== '')
    : []
  const notes: Record<string, string> = {}
  if (typeof record.notes === 'object' && record.notes !== null && !Array.isArray(record.notes)) {
    for (const [key, text] of Object.entries(record.notes as Record<string, unknown>)) {
      if (typeof text === 'string' && text !== '') notes[key] = text
    }
  }
  return { order, notes }
}

export function loadViewState(workspaceId: string): ViewState {
  if (typeof window === 'undefined' || workspaceId === '') return EMPTY_VIEW
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId))
    return raw === null ? EMPTY_VIEW : sanitize(JSON.parse(raw))
  } catch {
    return EMPTY_VIEW
  }
}

export function saveViewState(workspaceId: string, state: ViewState): void {
  if (typeof window === 'undefined' || workspaceId === '') return
  try {
    window.localStorage.setItem(storageKey(workspaceId), JSON.stringify(state))
  } catch {
    // A full or blocked storage is not an error the human can act on here.
  }
}

/**
 * Apply a saved order to the ids actually present. Unknown ids are dropped and
 * missing ids are appended, so a renamed card never disappears from the page.
 */
export function applyOrder(order: readonly string[], ids: readonly string[]): string[] {
  const known = new Set(ids)
  const head = order.filter((id) => known.has(id))
  const seen = new Set(head)
  return [...head, ...ids.filter((id) => !seen.has(id))]
}

/** Move one id to the position of another, keeping the rest in place. */
export function moveBefore(order: readonly string[], id: string, target: string): string[] {
  if (id === target) return [...order]
  const next = order.filter((item) => item !== id)
  const at = next.indexOf(target)
  if (at < 0) return [...order.filter((item) => item !== id), id]
  next.splice(at, 0, id)
  return next
}

/**
 * A do-nothing api for callers that render without a workspace (tests, a
 * server-rendered shell). Reads return empty, writes are dropped.
 */
export const NOOP_VIEW: ViewStateApi = {
  order: (ids) => [...ids],
  note: () => '',
  setNote: () => undefined,
  move: () => undefined,
  reset: () => undefined,
}

export interface ViewStateApi {
  order(ids: readonly string[]): string[]
  note(id: string): string
  setNote(id: string, text: string): void
  move(id: string, target: string): void
  reset(): void
}

/** One workspace's view state, persisted on every change. */
export function useViewState(workspaceId: string): ViewStateApi {
  const [state, setState] = useState<ViewState>(() => loadViewState(workspaceId))

  useEffect(() => {
    setState(loadViewState(workspaceId))
  }, [workspaceId])

  const commit = useCallback((next: ViewState) => {
    setState(next)
    saveViewState(workspaceId, next)
  }, [workspaceId])

  return useMemo(() => ({
    order: (ids) => applyOrder(state.order, ids),
    note: (id) => state.notes[id] ?? '',
    setNote: (id, text) => {
      const notes = { ...state.notes }
      if (text.trim() === '') delete notes[id]
      else notes[id] = text
      commit({ order: state.order, notes })
    },
    move: (id, target) => {
      const current = applyOrder(state.order, [id, target])
      commit({ order: moveBefore(current, id, target), notes: state.notes })
    },
    reset: () => {
      commit(EMPTY_VIEW)
    },
  }), [commit, state])
}
