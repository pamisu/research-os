/**
 * Active-skill permits.
 *
 * The framework write channel is open only while a skill is active. A skill
 * becomes active when a human types a `/ros-*` command: command handlers run in
 * the host on the user's keystroke, so a model cannot invoke one. That fact —
 * not any text the model produces — is the trust root.
 *
 * A permit is bound to one turn:
 *   arm on the command → the handler's followup is claimed into a turn →
 *   `agent/inbox/claimed` records which turn → that turn's `turn-stopping`
 *   clears the permit.
 *
 * Binding to the claimed turn (rather than counting turns) is what makes a
 * command typed *during* a running turn still work: the running turn's stop
 * arrives while the permit has no turn yet, so it is ignored, and the followup
 * claims it afterwards.
 */

import type { Authority } from '../kernel/capability.js'

/** A permit that was never claimed into a turn is dropped after this long. */
export const ARM_TTL_MS = 10 * 60 * 1000

export interface Permit {
  readonly rewriteOnly?: boolean
  readonly skill: string
  /**
   * What this turn may write: its own stage, or the whole project.
   *
   * The class is decided by the command, not by the skill's name, because two
   * commands can arm the same skill for different jobs. `/ros-project rebuild`
   * is the case that forced it: maintenance work cannot be expressed as a stage.
   */
  readonly authority: Authority
  /**
   * Project the command resolved to when the permit opened. A permit is a
   * permission to work on *that* project for this turn: switching projects
   * mid-turn must not carry the permission across, or a command would silently
   * write one project's conclusion into another.
   */
  readonly project?: string
  readonly armedAt: number
  /** Turn that claimed this permit; `null` until the followup enters a turn. */
  turn: number | null
}

const permits = new Map<string, Permit>()

/** Open a permit for one session. Called only from a command handler. */
export function arm(sessionId: string, skill: string, project?: string, authority: Authority = 'stage', rewriteOnly = false): void {
  if (sessionId === '') return
  permits.set(sessionId, {
    ...(rewriteOnly ? {rewriteOnly:true} : {}),
    skill,
    authority,
    ...(project === undefined ? {} : { project }),
    armedAt: Date.now(),
    turn: null,
  })
}

/** The authority class of the live permit, or `undefined` without one. */
export function currentAuthority(sessionId: string | undefined): Authority | undefined {
  return currentPermit(sessionId)?.authority
}

/** Close the permit for one session. Idempotent: safe on every turn end. */
export function disarm(sessionId: string): void {
  permits.delete(sessionId)
}

/**
 * The active skill for a session, or `undefined`. An unclaimed permit older
 * than {@link ARM_TTL_MS} is treated as dead so a followup that never ran
 * cannot leave the channel open.
 */
export function current(sessionId: string | undefined): string | undefined {
  if (sessionId === undefined || sessionId === '') return undefined
  const permit = permits.get(sessionId)
  if (permit === undefined) return undefined
  if (permit.turn === null && Date.now() - permit.armedAt > ARM_TTL_MS) {
    permits.delete(sessionId)
    return undefined
  }
  return permit.skill
}

/** The live permit for a session, with the same TTL rule as {@link current}. */
export function currentPermit(sessionId: string | undefined): Permit | undefined {
  if (sessionId === undefined || sessionId === '') return undefined
  const permit = permits.get(sessionId)
  if (permit === undefined) return undefined
  if (permit.turn === null && Date.now() - permit.armedAt > ARM_TTL_MS) {
    permits.delete(sessionId)
    return undefined
  }
  return permit
}

/** Project the live permit belongs to, or `undefined`. */
export function currentProject(sessionId: string | undefined): string | undefined {
  return currentPermit(sessionId)?.project
}

/** Record that a message entered a turn; binds a pending permit to that turn. */
export function claim(sessionId: string, turn: number): void {
  const permit = permits.get(sessionId)
  if (permit === undefined || permit.turn !== null) return
  permits.set(sessionId, { ...permit, turn })
}

/**
 * Clear the permit when the turn that claimed it stops. A stop for any other
 * turn leaves the permit alone.
 */
export function releaseTurn(sessionId: string, turn: number): void {
  const permit = permits.get(sessionId)
  if (permit === undefined || permit.turn === null || permit.turn !== turn) return
  permits.delete(sessionId)
}

/** Test seam: drop every permit. */
export function resetPermits(): void {
  permits.clear()
}

/** Test seam: inspect the raw permit without TTL filtering. */
export function peek(sessionId: string): Permit | undefined {
  return permits.get(sessionId)
}
