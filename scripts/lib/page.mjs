/**
 * Static page shell for documentation screenshots.
 *
 * It mirrors the markup of `client/Panel.tsx` (sidebar, top bar, content area)
 * so a rendered page looks like the workbench a human actually sees, without
 * booting a host or authenticating. Keep the class names and the order of the
 * top-bar buttons in sync with Panel.tsx: the manual annotates them.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CSS } from '../../lib/types/client/styles.js'
import { Icon } from '../../lib/types/client/icons.js'
import { STAGES, STAGE_LABELS, STAGE_SKILL as STAGE_SKILL_FROM_KERNEL } from '../../lib/types/kernel/stage.js'

// Three stages, read from the kernel: the shell must not keep its own copy of a
// stage table the product has already replaced.
const STAGE_ORDER = [...STAGES]
const STAGE_LABEL = STAGE_LABELS
const STAGE_ICON = { frame: 'plan', prove: 'experiment', present: 'writing' }
const STAGE_SKILL = STAGE_SKILL_FROM_KERNEL

const icon = (name, size = 13) => renderToStaticMarkup(createElement(Icon, { name, size }))

function dotClass(report, current) {
  if (report?.pass === true) return 'is-pass'
  if (current) return 'is-current'
  return ''
}

/** The one primary action a page has: copy the command that moves it on. */
export function primaryLabelFor(state) {
  // The only human action that moves a stage forward is /ros-pass; the rest of
  // the primary button is "arm the current stage's skill".
  if (state.next.kind === 'advance') return '复制 /ros-pass'
  return `复制 /${STAGE_SKILL[state.stage] ?? 'ros'}`
}

export function pageShell({ state, entry, title, body, activeStage = null, other = false, overview = false }) {
  const pass = state.gate.pass === true
  const counts = state.stageReports ?? []
  const navStages = STAGE_ORDER.map((stage) => {
    const report = counts.find((item) => item.stage === stage)
    const current = stage === state.stage
    return `<button class="ros-nav-item${activeStage === stage ? ' is-active' : ''}">
      <span class="ros-nav-icon">${icon(STAGE_ICON[stage], 15)}</span>
      <span class="ros-nav-text">${STAGE_LABEL[stage]}</span>
      <span class="ros-dot ${dotClass(report, current)}"></span>
    </button>`
  }).join('')
  const otherCount = state.other?.counts?.total ?? 0
  return `
  <div class="ros-layer"><div class="ros-scrim"></div>
  <div class="ros-workbench" role="dialog" aria-modal="true" aria-label="Research OS">
    <aside class="ros-side">
      <div class="ros-side-head">
        <div class="ros-mark">R</div>
        <div class="ros-brand"><div class="ros-brand-title">Research OS</div></div>
      </div>

      <div class="ros-project">
        <div class="ros-project-head">
          <select class="ros-project-select" aria-label="选择工作区"><option>research-os</option></select>
        </div>
        <div class="ros-project-head ros-project-second">
          <select class="ros-project-select" aria-label="选择项目"><option>${state.title}</option></select>
        </div>
        <div class="ros-project-meta">${entry.root}</div>
      </div>

      <nav class="ros-nav" aria-label="Research workbench">
        <button class="ros-nav-item${overview ? ' is-active' : ''}">
          <span class="ros-nav-icon">${icon('overview', 15)}</span>
          <span class="ros-nav-text">总览</span>
        </button>
        ${navStages}
        <button class="ros-nav-item${other ? ' is-active' : ''}">
          <span class="ros-nav-icon">${icon('other', 15)}</span>
          <span class="ros-nav-text">其他</span>
          ${otherCount === 0 ? '' : `<span class="ros-nav-count">${otherCount}</span>`}
        </button>
      </nav>
    </aside>

    <div class="ros-shell">
      <header class="ros-topbar">
        <div class="ros-topbar-main">
          <span class="ros-topbar-project">${state.title}</span>
          <span class="ros-crumb">${title}</span>
          <span class="ros-chip is-accent">${STAGE_LABEL[state.stage] ?? state.stage}</span>
          <span class="ros-badge ${pass ? 'is-pass' : 'is-fail'}">
            ${icon(pass ? 'check' : 'alert', 11)}
            ${pass ? '手续齐全' : '手续不全'}
          </span>
        </div>
        <div class="ros-topbar-actions">
          <button class="ros-btn is-primary">${icon('copy', 13)}${primaryLabelFor(state)}</button>
          <button class="ros-btn is-quiet">${icon('refresh', 13)}刷新</button>
          <button class="ros-btn is-quiet">${icon('chevron', 13)}抽屉</button>
          <button class="ros-btn is-quiet">${icon('close', 13)}关闭</button>
        </div>
      </header>
      <div class="ros-content">${body}</div>
    </div>
  </div></div>`
}

/** A whole document: the workbench shell plus the stylesheet, at page size. */
export function pageDocument(options, { width = 1500, background = '#e8e8ea' } = {}) {
  return `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<title>Research OS manual figure</title><style>
html,body{margin:0;background:${background};font-family:Inter,'Noto Sans SC',system-ui,sans-serif}
${CSS}
.ros-layer{position:static;display:block}
.ros-workbench{width:${String(width)}px;height:auto;min-height:100vh;border-radius:0;border:0;animation:none}
.ros-scrim{display:none}
.ros-content{overflow:visible}
.ros-page{animation:none}
</style></head><body>
${pageShell(options)}
</body></html>`
}
