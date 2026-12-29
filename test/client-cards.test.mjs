/**
 * The browser half is a module-loader bundle, not an importable ES module, so
 * this harness plays the loader: it hands the factory a `require` backed by the
 * real React, then inspects what `apply` registered. Nothing here renders; the
 * point is that the shipped bundle boots and claims the eight transcript keys,
 * because a client plugin that throws in `apply` takes the page with it.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

/** Load lib/client.js the way the web shell does, and return its exports. */
async function loadBundle() {
  const html = await import('node:fs/promises')
  const source = await html.readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
  let exported
  const window = {
    __ModuleLoader__: {
      load(definition) {
        exported = definition.factory(specifier => require(specifier))
      },
    },
  }
  // The bundle is an expression over the shell's global loader; run it there.
  new Function('window', source)(window)
  assert.ok(exported !== undefined, 'client bundle registered no module')
  return exported
}

/** A client context that records slots instead of rendering them. */
function recordingContext() {
  const registered = []
  const listened = []
  const injected = []
  const ctx = {
    on: (name) => { listened.push(name) },
    get: () => undefined,
    slots: {
      inject: (name, factory) => {
        injected.push(name)
        factory()
      },
      register: (options, component) => { registered.push({ options, component }) },
    },
  }
  return { ctx, registered, listened, injected }
}

test('the shipped client bundle boots and claims one transcript row per read-only command', async () => {
  const bundle = await loadBundle()
  assert.deepEqual([...bundle.COMMAND_CARDS].sort(), [
    'ros-back', 'ros-disable', 'ros-doctor', 'ros-enable',
    'ros-pass', 'ros-project', 'ros-rule', 'ros-use',
    'ros','ros-add-rule','ros-edit-rule','ros-drop-rule','ros-new','ros-adopt','ros-rebuild','ros-rename','ros-move','ros-remove',
  ].sort())
  const { ctx, registered, listened, injected } = recordingContext()
  bundle.apply(ctx)

  // The composer notice listener is still installed: it is now the empty-chat
  // fallback, not the main display.
  assert.deepEqual(listened, ['command/executed'])

  const cards = registered.filter(entry => entry.options.name === 'conversation.chat.commandview')
  assert.equal(cards.length, bundle.COMMAND_CARDS.length)
  assert.deepEqual(cards.map(entry => entry.options.key).sort(), [...bundle.COMMAND_CARDS].sort())
  assert.equal(new Set(cards.map(entry => entry.options.id)).size, cards.length)
  assert.ok(cards.every(entry => typeof entry.component === 'function'))
  // Every claim waits for the slot declaration instead of registering into the void.
  assert.equal(injected.filter(name => name === 'conversation.chat.commandview').length, cards.length)

  // The three surfaces that were already there keep their slots.
  const names = registered.map(entry => entry.options.name)
  assert.ok(names.includes('sidebar.footer.action'))
  assert.equal(names.filter(name => name === 'shell.overlay').length, 2)
})

test('a report row shows one verdict line collapsed, and the whole report behind the toggle', async () => {
  const { RosCommandCard } = await import('../lib/types/client/CommandCard.js')
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const report = [
    'project: usenix（USENIX）· 阶段: frame (立题) · gate=pass',
    '核对: 0 个错误，8 条提醒',
    '下一步：/ros-frame <你的要求>',
  ].join('\n')
  const collapsed = renderToStaticMarkup(createElement(RosCommandCard, {
    node: { name: 'ros-doctor', outcome: { kind: 'success', text: report } },
  }))
  // The name matches the host's own command row: bare, no leading slash.
  assert.match(collapsed, />ros-doctor</)
  assert.match(collapsed, /project: usenix/)
  // The rest of the report is not in the collapsed DOM: that is the whole point
  // of the card, and the line count is what tells the human it is there.
  assert.doesNotMatch(collapsed, /下一步：/)
  assert.match(collapsed, /3 行/)
  assert.match(collapsed, /aria-expanded="false"/)

  // A one-line answer has nothing to open, so it renders without a toggle.
  const flat = renderToStaticMarkup(createElement(RosCommandCard, {
    node: { name: 'ros-back', outcome: { kind: 'success', text: '已回到立题' } },
  }))
  assert.match(flat, /已回到立题/)
  assert.doesNotMatch(flat, /aria-expanded/)
  assert.doesNotMatch(flat, /<button/)

  // A command still running, and one that failed, each say so in one line.
  const running = renderToStaticMarkup(createElement(RosCommandCard, {
    node: { name: 'ros-use', outcome: null },
  }))
  assert.match(running, /运行中/)
  const failed = renderToStaticMarkup(createElement(RosCommandCard, {
    node: { name: 'ros-pass', outcome: { kind: 'error', text: '立题 手续不全' } },
  }))
  assert.match(failed, /手续不全/)
  assert.match(failed, /data-state="error"/)
})
