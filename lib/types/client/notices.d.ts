/**
 * Immediate feedback for commands whose result has no turn to render into.
 *
 * DSH paints a command's output as a flow node inside the session transcript,
 * and a session that has not started its first turn (a brand-new chat, or a
 * restored blank one) does not paint it: the node shows up when the next message
 * opens the conversation. That delay is why `/ros-next` looks dead in a fresh
 * chat even though it already ran and its output is in the session log.
 *
 * The client command service emits `command/executed` for exactly this case and
 * the conversation facade documents `notify()` for "detached command results", so
 * a read-only command can answer at the composer immediately - without starting a
 * model turn, which is what the human asked us not to do.
 *
 * The composer notice has no dismiss and no timeout (DSH 0.2.2: `InputBar`
 * renders an info notice until the next one replaces it), so it is only worth
 * spending on the one case that has nowhere else to print: a transcript that
 * paints nothing yet. Once the chat view is active the command row carries the
 * report (see CommandCard.tsx), and the notice is a duplicate. `transcriptPaints`
 * is that question, asked of the conversation binding rather than guessed, and
 * `scheduleClear` asks it again on every paint: the notice leaves the moment its
 * row arrives, so a session that starts blank does not keep the strip forever.
 */
/** Commands that never start a turn, so their result needs the notice channel. */
export declare const NOTICE_COMMANDS: readonly string[];
export interface CommandNotice {
    readonly level: 'info' | 'error';
    readonly text: string;
}
/** Longest notice body worth painting; the full text stays in the transcript. */
export declare const MAX_NOTICE_CHARS = 900;
/**
 * What to show for one executed command, or `null` when the transcript will show
 * it anyway (a skill command starts a turn) or there is nothing to show.
 */
export declare function commandNotice(name: string, result: unknown): CommandNotice | null;
/** The little of a cordis client context this needs, kept structural. */
export interface NoticeHost {
    on?(name: string, listener: (...args: unknown[]) => void): unknown;
    get?(name: string): unknown;
}
/**
 * Whether the transcript already paints a row for this session.
 *
 * The chat view's own activation rule is "some painted node is not a command"
 * (`chatViewDefinition.isActive`), and this asks the same question of the same
 * snapshot: a session holding only command rows still shows the empty-hero, so
 * its command output has nowhere else to go. Reading `views.get` does not
 * activate the target, which keeps this probe free of side effects on the view
 * ring.
 *
 * Every lookup is optional and the answer defaults to "does not paint": a shell
 * without the conversation service keeps the old behavior, notice included.
 * @param ctx - the client context that owns the command listener.
 * @param sessionId - session the command ran in.
 * @returns whether a painted row already exists.
 */
export declare function transcriptPaints(ctx: NoticeHost, sessionId: unknown): boolean;
/**
 * Subscribe to `command/executed` and paint the result on the composer of the
 * session that ran it. Every lookup is optional: a shell without the sessions or
 * conversation services keeps working, it just keeps the old delay.
 */
export declare function installCommandNotices(ctx: NoticeHost): void;
