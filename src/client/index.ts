import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { RosCommandCard } from './CommandCard.js'
import { Dock } from './Dock.js'
import { Panel } from './Panel.js'
import { Toggle } from './Toggle.js'
import { ensureStyles } from './styles.js'
import { installCommandNotices } from './notices.js'

interface Slots {
  inject(name: string, factory: () => unknown): void
  register(options: Record<string, unknown>, component: unknown): unknown
}

/**
 * Read-only commands whose report is long enough to need a transcript card.
 * A skill command is not here: it opens a turn, and the turn is its display.
 */
export const COMMAND_CARDS: readonly string[] = [
  'ros-doctor',
  'ros-use',
  'ros-project',
  'ros-pass',
  'ros-back',
  'ros-rule',
  'ros','ros-add-rule','ros-edit-rule','ros-drop-rule','ros-new','ros-adopt','ros-rebuild','ros-rename','ros-move','ros-remove',
  'ros-enable',
  'ros-disable',
]

/**
 * Services this browser half needs before it may run. `slots` is the key one:
 * without declaring it cordis activates the plugin immediately, `ctx.slots` is
 * still undefined, and the whole web boot aborts with "entry did not activate".
 */
export const inject = ['slots']

/**
 * Client plugin body: a sidebar-footer toggle, two frame-level overlays (the
 * non-modal dock and the expanded workbench), and the transcript rows of the
 * read-only commands. All of it is read-only: the overlays render project state
 * and copy the `/ros-*` command a human then types, and a command card only
 * shows text the session already recorded. Every slot named here is declared by
 * the layout, sidebar, or chat package; `slots.inject` waits for the
 * declaration, so a shell without one simply never runs its factory.
 */
export function apply(ctx: ClientContext): void {
  ensureStyles()
  // Read-only commands have no turn to render into; this puts their answer on
  // the composer immediately. See notices.ts for why the transcript waits.
  installCommandNotices(ctx as unknown as Parameters<typeof installCommandNotices>[0])
  const slots = (ctx as unknown as { slots: Slots }).slots
  // One entry. `sidebar.panellist.actions` resolves to the same footer row in
  // this shell, so a second trigger there rendered a stray "R" next to the
  // labelled button. The label stays; the duplicate is gone.
  slots.inject('sidebar.footer.action', () => slots.register({
    name: 'sidebar.footer.action',
    id: 'research-os',
    order: 20,
  }, Toggle))
  slots.inject('shell.overlay', () => slots.register({
    name: 'shell.overlay',
    id: 'research-os-dock',
    order: 19,
  }, Dock))
  slots.inject('shell.overlay', () => slots.register({
    name: 'shell.overlay',
    id: 'research-os',
    order: 20,
  }, Panel))
  // One keyed entry per read-only command: DSH resolves the transcript row for
  // `/ros-doctor` and friends by command name, and an unoccupied key falls back
  // to the generic card that prints the whole report as its summary line.
  for (const name of COMMAND_CARDS) {
    slots.inject('conversation.chat.commandview', () => slots.register({
      name: 'conversation.chat.commandview',
      id: `research-os-command-${name}`,
      order: 80,
      key: name,
    }, RosCommandCard))
  }
}
