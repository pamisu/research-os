import type { Context as ClientContext } from '@deepseek-ai/cordis';
/**
 * Read-only commands whose report is long enough to need a transcript card.
 * A skill command is not here: it opens a turn, and the turn is its display.
 */
export declare const COMMAND_CARDS: readonly string[];
/**
 * Services this browser half needs before it may run. `slots` is the key one:
 * without declaring it cordis activates the plugin immediately, `ctx.slots` is
 * still undefined, and the whole web boot aborts with "entry did not activate".
 */
export declare const inject: string[];
/**
 * Client plugin body: a sidebar-footer toggle, two frame-level overlays (the
 * non-modal dock and the expanded workbench), and the transcript rows of the
 * read-only commands. All of it is read-only: the overlays render project state
 * and copy the `/ros-*` command a human then types, and a command card only
 * shows text the session already recorded. Every slot named here is declared by
 * the layout, sidebar, or chat package; `slots.inject` waits for the
 * declaration, so a shell without one simply never runs its factory.
 */
export declare function apply(ctx: ClientContext): void;
