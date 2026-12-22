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
import type { Authority } from '../kernel/capability.js';
/** A permit that was never claimed into a turn is dropped after this long. */
export declare const ARM_TTL_MS: number;
export interface Permit {
    readonly rewriteOnly?: boolean;
    readonly skill: string;
    /**
     * What this turn may write: its own stage, or the whole project.
     *
     * The class is decided by the command, not by the skill's name, because two
     * commands can arm the same skill for different jobs. `/ros-project rebuild`
     * is the case that forced it: maintenance work cannot be expressed as a stage.
     */
    readonly authority: Authority;
    /**
     * Project the command resolved to when the permit opened. A permit is a
     * permission to work on *that* project for this turn: switching projects
     * mid-turn must not carry the permission across, or a command would silently
     * write one project's conclusion into another.
     */
    readonly project?: string;
    readonly armedAt: number;
    /** Turn that claimed this permit; `null` until the followup enters a turn. */
    turn: number | null;
}
/** Open a permit for one session. Called only from a command handler. */
export declare function arm(sessionId: string, skill: string, project?: string, authority?: Authority, rewriteOnly?: boolean): void;
/** The authority class of the live permit, or `undefined` without one. */
export declare function currentAuthority(sessionId: string | undefined): Authority | undefined;
/** Close the permit for one session. Idempotent: safe on every turn end. */
export declare function disarm(sessionId: string): void;
/**
 * The active skill for a session, or `undefined`. An unclaimed permit older
 * than {@link ARM_TTL_MS} is treated as dead so a followup that never ran
 * cannot leave the channel open.
 */
export declare function current(sessionId: string | undefined): string | undefined;
/** The live permit for a session, with the same TTL rule as {@link current}. */
export declare function currentPermit(sessionId: string | undefined): Permit | undefined;
/** Project the live permit belongs to, or `undefined`. */
export declare function currentProject(sessionId: string | undefined): string | undefined;
/** Record that a message entered a turn; binds a pending permit to that turn. */
export declare function claim(sessionId: string, turn: number): void;
/**
 * Clear the permit when the turn that claimed it stops. A stop for any other
 * turn leaves the permit alone.
 */
export declare function releaseTurn(sessionId: string, turn: number): void;
/** Test seam: drop every permit. */
export declare function resetPermits(): void;
/** Test seam: inspect the raw permit without TTL filtering. */
export declare function peek(sessionId: string): Permit | undefined;
