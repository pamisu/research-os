/**
 * Whether a workspace is switched on, paused, or never joined.
 *
 * The switch is a file, not a registry field and not a restart: the pause has to
 * be reversible from either side in one act, and prompt assembly reads it
 * synchronously. Three answers, one source:
 *
 *   no `.research-os/registry.yaml` → the workspace never joined: no gate, no
 *     prompt section, no sidebar entry.
 *   `.research-os/paused` present    → joined but paused: the project list, the
 *     workbench and the contracts stay on disk, but nothing is enforced and the
 *     model is not told the rules. This is the "let me edit these files by hand
 *     for a while" state.
 *   otherwise                        → enforced.
 */
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { REGISTRY_DIR, REGISTRY_FILE } from '../registry.js'

/** Marker that pauses enforcement without deleting anything. */
export const PAUSE_FILE = `${REGISTRY_DIR}/paused`

export type WorkspaceMode = 'unjoined' | 'paused' | 'enforced'

/** Whether the workspace ever registered a project. */
export function hasRegistry(workspacePath: string): boolean {
  return existsSync(join(workspacePath, REGISTRY_DIR, REGISTRY_FILE))
}

/** Whether the human paused this workspace. */
export function isPaused(workspacePath: string): boolean {
  return existsSync(join(workspacePath, PAUSE_FILE))
}

export function workspaceMode(workspacePath: string): WorkspaceMode {
  if (!hasRegistry(workspacePath)) return 'unjoined'
  return isPaused(workspacePath) ? 'paused' : 'enforced'
}

/** Write or remove the pause marker. Returns the resulting mode. */
export async function setPaused(workspacePath: string, paused: boolean): Promise<WorkspaceMode> {
  const marker = join(workspacePath, PAUSE_FILE)
  if (!paused) {
    await rm(marker, { force: true })
    return workspaceMode(workspacePath)
  }
  await mkdir(join(workspacePath, REGISTRY_DIR), { recursive: true })
  await writeFile(marker, `paused_at: ${new Date().toISOString()}\n`, 'utf8')
  return workspaceMode(workspacePath)
}
