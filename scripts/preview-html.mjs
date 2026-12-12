#!/usr/bin/env node
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { collectState } from '../lib/types/state.js'
import { STAGES, STAGE_LABELS, STAGE_SKILL } from '../lib/types/kernel/stage.js'
import { readRegistry } from '../lib/types/registry.js'
import { Overview, StageView } from '../lib/types/client/Panel.js'
import { CSS } from '../lib/types/client/styles.js'

const ws = process.argv[2] ?? process.cwd()
if (process.argv[2] === undefined) {
  console.error('usage: node scripts/preview-html.mjs <workspace-path> [out-dir] [project-id]')
  process.exit(1)
}
const outDir = process.argv[3] ?? 'docs'
const projectArg = process.argv[4] ?? ''
const registry = await readRegistry(ws)
const entry = projectArg === ''
  ? registry.entries[0]
  : registry.entries.find((item) => item.id === projectArg)
if (entry === undefined) {
  console.error(`no such project: ${projectArg} (have: ${registry.entries.map((item) => item.id).join(', ')})`)
  process.exit(1)
}
const state = await collectState(ws, entry)
const report = state.stageReports.find((r) => r.stage === state.stage)

// Embed the real figures so a static preview proves the gallery works without
// a running host (the browser build asks /research-os/asset instead).
const images = new Map()
for (const file of state.files) {
  if (!/\.(svg|png|jpe?g|webp|gif)$/i.test(file.path)) continue
  try {
    const bytes = await readFile(join(ws, entry.root, file.path))
    const mime = file.path.endsWith('.svg') ? 'image/svg+xml' : 'image/png'
    images.set(file.path, `data:${mime};base64,${bytes.toString('base64')}`)
  } catch {
    // a missing asset is a real defect; the gallery will show it as broken
  }
}
const imageSrc = (file) => images.get(file.path) ?? ''

const noop = () => undefined
const overview = renderToStaticMarkup(createElement(Overview, {
  state,
  currentStage: state.stage,
  currentReport: report,
  workspaceId: ws,
  projectId: entry.id,
  onFile: noop,
  onCopyPrompt: noop,
  imageSrc,
}))

const STAGES_ALL = [...STAGES]
const stageArg = process.argv[5] ?? ''
const stage = STAGES_ALL.includes(stageArg) ? stageArg : state.stage
const stageReport = state.stageReports.find((r) => r.stage === stage)
const stageHtml = renderToStaticMarkup(createElement(StageView, {
  state,
  stage,
  report: stageReport,
  workspaceId: ws,
  projectId: entry.id,
  onFile: noop,
  onCopyPrompt: noop,
  imageSrc,
}))

// Three stages, three labels, three skills: the preview reads all three from the
// kernel so a rename cannot leave a screenshot pointing at a command that is gone.
const STAGE_LABEL = STAGE_LABELS
const stageChip = STAGE_LABEL[stage] ?? stage
const gatePass = state.gate.pass === true
const primaryLabel = state.next.kind === 'advance'
  ? '复制 /ros-pass'
  : `复制 /${STAGE_SKILL[state.stage] ?? 'ros'}`

const activeStageIndex = STAGES_ALL.indexOf(stage)
const shell = (title, body, activeIndex) => `
  <div class="ros-layer"><div class="ros-scrim"></div>
  <div class="ros-workbench">
    <aside class="ros-side">
      <div class="ros-side-head"><div class="ros-mark">R</div><div class="ros-brand"><div class="ros-brand-title">Research OS</div></div></div>
      <div class="ros-project">
        <div class="ros-project-head"><div class="ros-project-title">${state.title}</div></div>
        <div class="ros-project-head ros-project-second"><div class="ros-project-title">${entry.id}</div></div>
        <div class="ros-project-meta">${entry.root}</div>
      </div>
      <nav class="ros-nav">
        <button class="ros-nav-item${activeIndex < 0 ? ' is-active' : ''}"><span class="ros-nav-icon"></span><span class="ros-nav-text">总览</span></button>
        ${STAGES_ALL.map((id) => STAGE_LABEL[id]).map((label, i) =>
          `<button class="ros-nav-item${activeIndex === i ? ' is-active' : ''}"><span class="ros-nav-icon"></span><span class="ros-nav-text">${label}</span><span class="ros-dot ${i === activeStageIndex ? 'is-current' : ''}"></span></button>`).join('')}
        <button class="ros-nav-item"><span class="ros-nav-icon"></span><span class="ros-nav-text">其他</span></button>
      </nav>
    </aside>
    <div class="ros-shell">
      <header class="ros-topbar">
        <div class="ros-topbar-main">
          <span class="ros-topbar-project">${state.title}</span>
          <span class="ros-crumb">${title}</span>
          <span class="ros-chip is-accent">${stageChip}</span>
          <span class="ros-badge ${gatePass ? 'is-pass' : 'is-fail'}">${gatePass ? '手续齐全' : '手续不全'}</span>
        </div>
        <div class="ros-topbar-actions">
          <button class="ros-btn is-primary">${primaryLabel}</button>
          <button class="ros-btn is-quiet">刷新</button>
          <button class="ros-btn is-quiet">抽屉</button>
          <button class="ros-btn is-quiet">关闭</button>
        </div>
      </header>
      <div class="ros-content">${body}</div>
    </div>
  </div></div>`

const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<title>Research OS V5 preview</title><style>
html,body{margin:0;background:#e8e8ea;font-family:Inter,'Noto Sans SC',system-ui,sans-serif}
${CSS}
.ros-layer{position:static;display:block}
.ros-workbench{width:100%;height:100vh;border-radius:0;border:0;animation:none}
.ros-scrim{display:none}
</style></head><body>
${shell('总览', overview, -1)}
</body></html>`

const suffix = (projectArg === '' ? '' : `-${projectArg}`) + (stageArg === '' ? '' : `-${stageArg}`)
await writeFile(join(outDir, `preview-v5-overview${suffix}.html`), html, 'utf8')

const html2 = html.replace(shell('总览', overview, -1), shell(stageChip, stageHtml, activeStageIndex))
await writeFile(join(outDir, `preview-v5-stage${suffix}.html`), html2, 'utf8')
console.log(`written: ${outDir}/preview-v5-*${suffix}.html`)

// ── the drawer, over fake chat text, to prove it is opaque ─────────────────
const { Dock } = await import('../lib/types/client/Dock.js')
const { panelStore } = await import('../lib/types/client/store.js')
panelStore.openDock()
const dockHtml = renderToStaticMarkup(createElement(Dock))

const chat = Array.from({ length: 30 }, (_, i) =>
  `<p>第 ${i + 1} 行会话文本，用来验证抽屉不是透明的；如果这行字透过抽屉显示，说明 token 没有落到抽屉上。</p>`).join('')

const dockPage = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<title>Research OS V5 dock</title><style>
html,body{margin:0;background:#ffffff;font-family:Inter,'Noto Sans SC',system-ui,sans-serif;color:#222}
.chat{max-width:760px;margin:0 auto;padding:72px 32px;font-size:14px;line-height:2;color:#333}
${CSS}
.ros-dock { animation: none; }
</style></head><body>
<div class="chat">${chat}</div>
${dockHtml}
</body></html>`
await writeFile(join(outDir, `preview-v5-dock${suffix}.html`), dockPage, 'utf8')

