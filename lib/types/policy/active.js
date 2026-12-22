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
/** A permit that was never claimed into a turn is dropped after this long. */
export const ARM_TTL_MS = 10 * 60 * 1000;
const permits = new Map();
/** Open a permit for one session. Called only from a command handler. */
export function arm(sessionId, skill, project, authority = 'stage', rewriteOnly = false) {
    if (sessionId === '')
        return;
    permits.set(sessionId, {
        ...(rewriteOnly ? { rewriteOnly: true } : {}),
        skill,
        authority,
        ...(project === undefined ? {} : { project }),
        armedAt: Date.now(),
        turn: null,
    });
}
/** The authority class of the live permit, or `undefined` without one. */
export function currentAuthority(sessionId) {
    return currentPermit(sessionId)?.authority;
}
/** Close the permit for one session. Idempotent: safe on every turn end. */
export function disarm(sessionId) {
    permits.delete(sessionId);
}
/**
 * The active skill for a session, or `undefined`. An unclaimed permit older
 * than {@link ARM_TTL_MS} is treated as dead so a followup that never ran
 * cannot leave the channel open.
 */
export function current(sessionId) {
    if (sessionId === undefined || sessionId === '')
        return undefined;
    const permit = permits.get(sessionId);
    if (permit === undefined)
        return undefined;
    if (permit.turn === null && Date.now() - permit.armedAt > ARM_TTL_MS) {
        permits.delete(sessionId);
        return undefined;
    }
    return permit.skill;
}
/** The live permit for a session, with the same TTL rule as {@link current}. */
export function currentPermit(sessionId) {
    if (sessionId === undefined || sessionId === '')
        return undefined;
    const permit = permits.get(sessionId);
    if (permit === undefined)
        return undefined;
    if (permit.turn === null && Date.now() - permit.armedAt > ARM_TTL_MS) {
        permits.delete(sessionId);
        return undefined;
    }
    return permit;
}
/** Project the live permit belongs to, or `undefined`. */
export function currentProject(sessionId) {
    return currentPermit(sessionId)?.project;
}
/** Record that a message entered a turn; binds a pending permit to that turn. */
export function claim(sessionId, turn) {
    const permit = permits.get(sessionId);
    if (permit === undefined || permit.turn !== null)
        return;
    permits.set(sessionId, { ...permit, turn });
}
/**
 * Clear the permit when the turn that claimed it stops. A stop for any other
 * turn leaves the permit alone.
 */
export function releaseTurn(sessionId, turn) {
    const permit = permits.get(sessionId);
    if (permit === undefined || permit.turn === null || permit.turn !== turn)
        return;
    permits.delete(sessionId);
}
/** Test seam: drop every permit. */
export function resetPermits() {
    permits.clear();
}
/** Test seam: inspect the raw permit without TTL filtering. */
export function peek(sessionId) {
    return permits.get(sessionId);
}
