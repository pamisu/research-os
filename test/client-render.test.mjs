import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Dock } from '../lib/types/client/Dock.js'
import { Toggle } from '../lib/types/client/Toggle.js'
import { kernelStatus, panelStore } from '../lib/types/client/store.js'

test('dock and toggle render without a browser', () => {
  panelStore.openDock()
  const dock = renderToStaticMarkup(createElement(Dock))
  assert.ok(dock.includes('ros-dock'))
  assert.ok(dock.includes('Research OS'))
  assert.ok(dock.includes('>Now<') && dock.includes('>Project<') && dock.includes('>Other<'))
  assert.ok(dock.includes('读取工作区') || dock.includes('读取项目状态'))

  // The footer entry is always there, and its light says which of the three
  // states this workspace is in: never joined, paused, enforcing.
  try {
    kernelStatus.set({ projects: 0, ready: true, mode: 'unjoined' })
    const unjoined = renderToStaticMarkup(createElement(Toggle))
    assert.ok(unjoined.includes('is-unjoined'))
    assert.ok(unjoined.includes('未启用'))

    kernelStatus.set({ projects: 1, ready: true, mode: 'paused' })
    const paused = renderToStaticMarkup(createElement(Toggle))
    assert.ok(paused.includes('is-paused'))
    assert.ok(paused.includes('已暂停'))
    assert.match(paused, /\/ros-enable/)

    kernelStatus.set({ projects: 1, ready: true, mode: 'enforced', pending: 2 })
    const enforced = renderToStaticMarkup(createElement(Toggle))
    assert.ok(enforced.includes('is-enforced'))
    assert.ok(enforced.includes('ros-toggle-badge'))
    assert.match(enforced, /\/ros-disable/)
  } finally {
    kernelStatus.set({ projects: 0, ready: false, mode: 'unjoined', pending: 0 })
  }
  panelStore.close()
  assert.equal(renderToStaticMarkup(createElement(Dock)), '')
})

test('the expanded workbench is not rendered while the dock is docked', async () => {
  const { Panel } = await import('../lib/types/client/Panel.js')
  panelStore.openDock()
  assert.equal(renderToStaticMarkup(createElement(Panel)), '')
  panelStore.openExpanded()
  const expanded = renderToStaticMarkup(createElement(Panel))
  assert.ok(expanded.includes('ros-workbench'))
  panelStore.close()
})
