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
export const NOTICE_COMMANDS: readonly string[] = [
  'ros-pass',
  'ros-back',
  'ros-rule',
  'ros','ros-add-rule','ros-edit-rule','ros-drop-rule','ros-new','ros-adopt','ros-rebuild','ros-rename','ros-move','ros-remove',
  'ros-use',
  'ros-project',
  'ros-doctor',
  'ros-enable',
  'ros-disable',
]

export interface CommandNotice {
  readonly level: 'info' | 'error'
  readonly text: string
}

/** Longest notice body worth painting; the full text stays in the transcript. */
export const MAX_NOTICE_CHARS = 900

/**
 * What to show for one executed command, or `null` when the transcript will show
 * it anyway (a skill command starts a turn) or there is nothing to show.
 */
export function commandNotice(name: string, result: unknown): CommandNotice | null {
  if (!NOTICE_COMMANDS.includes(name)) return null
  if (result === null || typeof result !== 'object') return null
  const record = result as { kind?: unknown; text?: unknown }
  if (typeof record.text !== 'string') return null
  const text = record.text.trim()
  if (text === '') return null
  return {
    level: record.kind === 'error' ? 'error' : 'info',
    text: text.length > MAX_NOTICE_CHARS ? `${text.slice(0, MAX_NOTICE_CHARS)}…` : text,
  }
}

/** The little of a cordis client context this needs, kept structural. */
export interface NoticeHost {
  on?(name: string, listener: (...args: unknown[]) => void): unknown
  get?(name: string): unknown
}

/** One painted chat row, narrowed to the field this probe reads. */
interface ChatRow {
  readonly kind?: string
}

/** The little of the chat snapshot this needs, kept structural. */
interface ChatSnapshotLike {
  readonly order?: readonly string[]
  readonly nodes?: { get?: (key: string) => ChatRow | undefined }
}

/** The little of an ObservableSnapshot this needs, kept structural. */
interface SnapshotReader<T> {
  getSnapshot?: () => T
  subscribe?: (listener: () => void) => (() => void) | void
}

/** The little of a Conversation binding this needs, kept structural. */
interface TranscriptReader {
  binding?: (source: unknown) => {
    snapshot?: SnapshotReader<{
      views?: { get?: (target: string) => ChatSnapshotLike | undefined }
    }>
  } | undefined
}

/**
 * The composer's notice store, as the input facade really holds it.
 *
 * `notify()` is on the frozen `SessionInput` face and returns nothing; the store
 * behind it is not. Clearing a notice is therefore the one thing this plugin
 * reaches for outside the contract, and it does so with every lookup optional:
 * if a future DSH renames the field, the notice simply keeps its old life (it
 * sits there) instead of breaking the command.
 */
interface NoticeSink {
  notify?: (level: string, text: string) => void
  notices?: {
    getSnapshot?: () => { seq?: number } | null
    set?: (value: null) => void
  }
}

/** How long a clear-watcher may live when the transcript never paints. */
const CLEAR_WATCH_MS = 30 * 60_000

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
export function transcriptPaints(ctx: NoticeHost, sessionId: unknown): boolean {
  try {
    const conversation = ctx.get?.('uiConversation') as TranscriptReader | undefined
    const view = conversation?.binding?.(sessionId)?.snapshot?.getSnapshot?.()?.views?.get?.('chat')
    const nodes = view?.nodes
    if (nodes === undefined || typeof nodes.get !== 'function') return false
    // Commands alone do not activate the chat view, so a Command row is not yet
    // a painted row: the same rule, read from the snapshot instead of guessed.
    return (view?.order ?? []).some(key => {
      const kind = nodes.get?.(key)?.kind
      return kind !== undefined && kind !== 'command'
    })
  } catch {
    return false
  }
}

/**
 * Subscribe to `command/executed` and paint the result on the composer of the
 * session that ran it. Every lookup is optional: a shell without the sessions or
 * conversation services keeps working, it just keeps the old delay.
 */
export function installCommandNotices(ctx: NoticeHost): void {
  if (typeof ctx.on !== 'function') return
  ctx.on('command/executed', (sessionId, name, result) => {
    const notice = commandNotice(typeof name === 'string' ? name : '', result)
    if (notice === null) return
    // The row is already on screen: printing the same text again above the
    // composer only repeats it, and that copy never goes away.
    if (transcriptPaints(ctx, sessionId)) return
    try {
      const sessions = ctx.get?.('sessions') as { scope?: (id: unknown) => unknown } | undefined
      const actx = sessions?.scope?.(sessionId) as { get?: (service: string) => unknown } | undefined
      const conversation = actx?.get?.('conversation') as {
        input?: { for?: (scope: unknown) => NoticeSink | undefined }
      } | undefined
      const sink = conversation?.input?.for?.(actx)
      sink?.notify?.(notice.level, notice.text)
      // The chat view paints nothing until the first turn, so this is the one
      // case the notice is needed. It must not outlive that state: when the
      // turn arrives and the command row is drawn, the copy above the composer
      // is a duplicate with no dismiss button.
      scheduleClear(ctx, sessionId, sink)
    } catch {
      // A missing notice must never turn a successful command into an error: the
      // durable node still arrives when the session opens.
    }
  })
}

/**
 * Clear the composer notice once the transcript paints the command row.
 *
 * DSH never clears an info notice on its own (only the next notice replaces
 * it), and a blank session stays blank until the first turn, so waiting is the
 * only option that keeps both behaviors: immediate feedback at the composer,
 * and no permanent duplicate once the row exists.
 * @param ctx - the client context that owns the conversation service.
 * @param sessionId - session the command ran in.
 * @param sink - the facade whose notice should be cleared, when it exposes one.
 */
function scheduleClear(ctx: NoticeHost, sessionId: unknown, sink: NoticeSink | undefined): void {
  const store = sink?.notices
  if (store === undefined || typeof store.getSnapshot !== 'function' || typeof store.set !== 'function') return
  const seq = store.getSnapshot()?.seq
  if (seq === undefined) return
  let unsubscribe: (() => void) | void
  let done = false
  const stop = (): void => {
    done = true
    try {
      if (typeof unsubscribe === 'function') unsubscribe()
    } catch {
      // Already torn down by its owner.
    }
  }
  try {
    const subscribe = (ctx.get?.('uiConversation') as TranscriptReader | undefined)
      ?.binding?.(sessionId)?.snapshot?.subscribe
    if (typeof subscribe !== 'function') return
    unsubscribe = subscribe(() => {
      if (done) return
      if (!transcriptPaints(ctx, sessionId)) return
      stop()
      // A newer notice belongs to a later command: leave it alone.
      try {
        if (store.getSnapshot?.()?.seq !== seq) return
        store.set?.(null)
      } catch {
        // A store we cannot write keeps the notice; the row is on screen anyway.
      }
    })
    const timer = globalThis.setTimeout(() => {
      if (!done) stop()
    }, CLEAR_WATCH_MS)
    // A Node test process must not be held open by the watcher's deadline.
    ;(timer as unknown as { unref?: () => void }).unref?.()
  } catch {
    // No binding to watch: the notice keeps its old life.
  }
}
