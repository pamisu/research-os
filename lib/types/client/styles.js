/**
 * Research OS workbench styles. Injected once into the host document.
 *
 * Design rules this sheet encodes:
 *   1. White paper, one accent. `--ros-accent` marks the single primary action
 *      and the current stage; nothing else is saturated.
 *   2. Depth is a 1px border, never a shadow. A shadow is reserved for the two
 *      things that float over the page — the toast and the dock — and nowhere
 *      else: a card that needs a shadow needs a better border.
 *   3. Proximity groups. Inside-section 12px, between-section 48px, inside-card
 *      20px: the outer gap is at least 4x the inner one, so nesting reads.
 *   4. A content column of 1080px and prose of 72ch: text stops running wide.
 *   5. Serif is for paper prose only; the interface speaks in one sans.
 */
export const CSS = `
/**
 * The tokens live on both surfaces: the workbench is a full-screen overlay while
 * the drawer is a sibling of it, not a child. Declaring them only on the
 * workbench left the drawer transparent.
 */
.ros-workbench,
.ros-dock {
  --ros-paper: #f5f5f8;
  --ros-paper-deep: #ebebf1;
  --ros-sheet: #ffffff;
  --ros-ink: #15151a;
  --ros-muted: #4a4a55;
  --ros-faint: #7b7b88;
  --ros-line: #c6c6d2;
  --ros-line-soft: #dedee6;
  --ros-accent: #4f46e5;
  --ros-accent-strong: #4338ca;
  --ros-accent-soft: rgb(79 70 229 / 9%);
  --ros-green: #15803d;
  --ros-green-soft: rgb(21 128 61 / 10%);
  --ros-red: #b91c1c;
  --ros-red-soft: rgb(185 28 28 / 9%);
  --ros-amber: #b45309;
  --ros-amber-soft: rgb(180 83 9 / 10%);
  --ros-sans: 'Inter', 'Noto Sans SC', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --ros-serif: Georgia, 'Iowan Old Style', 'Songti SC', 'Noto Serif SC', serif;
  --ros-mono: ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace;

  --ros-chrome: #17171c;
  --ros-chrome-ink: #fafafa;
  --ros-chrome-line: #2a2a33;

  --ros-gap-section: 56px;
  --ros-gap-block: 14px;
  --ros-gap-card: 24px;
  --ros-radius: 10px;
  --ros-column: 1080px;
}
body[data-ds-dark-theme] .ros-workbench,
html[data-ds-dark-theme] .ros-workbench,
body[data-ds-dark-theme] .ros-dock,
html[data-ds-dark-theme] .ros-dock {
  color-scheme: dark;
  --ros-paper: #0b0b0f;
  --ros-paper-deep: #101014;
  --ros-sheet: #16161c;
  --ros-ink: #f4f4f5;
  --ros-muted: #a1a1aa;
  --ros-faint: #71717a;
  --ros-line: #35353f;
  --ros-line-soft: #26262e;
  --ros-accent: #7c7cf0;
  --ros-accent-strong: #9090f5;
  --ros-accent-soft: rgb(124 124 240 / 16%);
  --ros-green: #4ade80;
  --ros-green-soft: rgb(74 222 128 / 12%);
  --ros-red: #f87171;
  --ros-red-soft: rgb(248 113 113 / 12%);
  --ros-amber: #fbbf24;
  --ros-amber-soft: rgb(251 191 36 / 12%);
}

/* ── frame ──────────────────────────────────────────────────────────────── */

.ros-layer {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: var(--ros-sans, 'Inter', system-ui, sans-serif);
}
.ros-scrim {
  position: absolute;
  inset: 0;
  background: rgb(9 9 11 / 32%);
  pointer-events: none;
}
.ros-workbench {
  position: relative;
  z-index: 1;
  display: flex;
  width: 96vw;
  height: 94vh;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper);
  color: var(--ros-ink);
  font-family: var(--ros-sans);
  font-size: 14px;
  line-height: 1.6;
  color-scheme: light;
  animation: ros-in .16s ease-out;
}
@keyframes ros-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .ros-workbench { animation: none; }
}
.ros-workbench *,
.ros-workbench *::before,
.ros-workbench *::after { box-sizing: border-box; }

/* ── sidebar: 216px, stage nav ──────────────────────────────────────────── */

.ros-side {
  display: flex;
  flex: 0 0 216px;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  gap: 20px;
  padding: 0 12px 20px;
  border-right: 1px solid var(--ros-line);
  background: var(--ros-paper-deep);
}
/* Chrome: one dark band across the sidebar head and the top bar, so the
   interface has a frame instead of floating grey on grey. */
.ros-side-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 60px;
  margin: 0 -12px;
  padding: 0 12px;
  background: var(--ros-chrome);
}
.ros-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--ros-accent);
  color: #fff;
  font-size: 12px;
  font-weight: 650;
}
.ros-brand { min-width: 0; }
.ros-brand-title {
  font-size: 13px;
  font-weight: 650;
  letter-spacing: .01em;
  color: var(--ros-chrome-ink);
}
.ros-project { display: grid; gap: 6px; padding: 8px 4px 0; }
.ros-project-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.ros-project-second .ros-project-title { font-size: 12px; font-weight: 500; color: var(--ros-muted); }
.ros-project-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--ros-ink);
}
.ros-project-select {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12px;
}
.ros-project-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ros-mono);
  font-size: 10.5px;
  color: var(--ros-faint);
}
.ros-nav { display: grid; gap: 1px; }
.ros-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-nav-item:hover { background: var(--ros-line-soft); color: var(--ros-ink); }
.ros-nav-item.is-active {
  background: var(--ros-accent-soft);
  color: var(--ros-ink);
  font-weight: 600;
}
.ros-nav-item.is-active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 6px;
  bottom: 6px;
  width: 2px;
  border-radius: 0 2px 2px 0;
  background: var(--ros-accent);
}
.ros-nav-icon { display: grid; place-items: center; width: 16px; color: currentColor; }
.ros-nav-text { flex: 1; min-width: 0; font-size: 13.5px; }
.ros-nav-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--ros-line-soft);
  color: var(--ros-muted);
  font-size: 10.5px;
  text-align: center;
}
.ros-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ros-line);
}
.ros-dot.is-pass { background: var(--ros-green); }
.ros-dot.is-current { background: var(--ros-accent); }
.ros-dot.is-fail { background: var(--ros-amber); }

/* ── shell: 56px top bar over one content column ────────────────────────── */

.ros-shell {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  background: var(--ros-paper);
}
.ros-topbar {
  display: flex;
  flex: 0 0 60px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 24px;
  border-bottom: 1px solid var(--ros-chrome-line);
  background: var(--ros-chrome);
}
.ros-topbar-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ros-topbar-project {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 260px;
  font-size: 14px;
  font-weight: 650;
  color: var(--ros-chrome-ink);
}
.ros-crumb { font-size: 13.5px; color: #a1a1aa; }
.ros-crumb::before { content: '/'; margin-right: 10px; color: #52525b; }
.ros-topbar .ros-chip.is-accent {
  border-color: transparent;
  background: rgb(99 102 241 / 24%);
  color: #c9c9fb;
}
.ros-topbar .ros-badge.is-pass { background: rgb(34 197 94 / 18%); color: #86efac; }
.ros-topbar .ros-badge.is-fail { background: rgb(248 113 113 / 20%); color: #fca5a5; }
.ros-topbar .ros-btn.is-quiet { color: #d4d4d8; }
.ros-topbar .ros-btn.is-quiet:hover { background: rgb(255 255 255 / 10%); color: #fff; }
.ros-topbar .ros-btn.is-primary {
  border-color: #6366f1;
  background: #6366f1;
}
.ros-topbar .ros-btn.is-primary:hover { background: #4f46e5; border-color: #4f46e5; }
.ros-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.ros-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 28px 32px 64px;
}
.ros-content > * {
  width: 100%;
  max-width: 1080px;
  margin-inline: auto;
}
.ros-page { display: grid; gap: 48px; }
/* A control and the thing it controls stay close: 16px, not the 48px section gap. */
.ros-section { display: grid; gap: 16px; }
.ros-project-head.is-same { display: none; }

/* ── page head: no card, no shadow, under 88px ──────────────────────────── */

.ros-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-page-head-main { min-width: 0; display: grid; gap: 4px; }
.ros-page-head-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 25px;
  font-weight: 650;
  letter-spacing: -.02em;
  color: var(--ros-ink);
}
.ros-page-head-index {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--ros-faint);
}
.ros-stage-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--ros-accent-soft);
  color: var(--ros-accent);
}
.ros-page-head-question {
  margin: 0;
  max-width: 72ch;
  font-size: 14px;
  color: var(--ros-muted);
}
.ros-page-head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 0 auto;
}
.ros-page-head-stat { font-size: 11.5px; color: var(--ros-muted); }
.ros-page-head-stat.is-pending { color: var(--ros-amber); }
.ros-page-head-stat.is-fail { color: var(--ros-red); }

/* ── type ───────────────────────────────────────────────────────────────── */

.ros-eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--ros-faint);
}
.ros-subhead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
}
.ros-subhead-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-hint { margin: 0; font-size: 11.5px; color: var(--ros-faint); }
.ros-muted-line { margin: 0; font-size: 12px; color: var(--ros-muted); }
.ros-type { font-family: var(--ros-mono); font-size: 11.5px; color: var(--ros-muted); }
.ros-source { font-size: 11px; color: var(--ros-faint); }

/* ── controls ───────────────────────────────────────────────────────────── */

.ros-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--ros-line);
  border-radius: 7px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition: background .12s ease, border-color .12s ease;
}
.ros-btn:hover { background: var(--ros-line-soft); border-color: var(--ros-faint); }
.ros-btn:focus-visible { outline: 2px solid var(--ros-accent); outline-offset: 1px; }
.ros-btn:disabled { opacity: .5; cursor: default; }
.ros-btn.is-primary {
  height: 34px;
  padding: 0 15px;
  border-color: var(--ros-accent);
  background: var(--ros-accent);
  color: #fff;
  font-size: 13.5px;
  font-weight: 550;
}
.ros-btn.is-primary:hover { background: var(--ros-accent-strong); border-color: var(--ros-accent-strong); }
.ros-btn.is-quiet { border-color: transparent; background: none; color: var(--ros-muted); }
.ros-btn.is-quiet:hover { background: var(--ros-line-soft); color: var(--ros-ink); border-color: transparent; }
.ros-btn.is-ghost { border-color: transparent; background: none; color: var(--ros-faint); }
.ros-btn.is-ghost:hover { color: var(--ros-ink); background: var(--ros-line-soft); }
.ros-btn.is-danger { border-color: var(--ros-red); color: var(--ros-red); background: none; }
.ros-btn.is-danger:hover { background: var(--ros-red-soft); }
.ros-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ros-accent);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-link-btn:hover { color: var(--ros-accent-strong); text-decoration: underline; }
.ros-link-btn.is-danger { color: var(--ros-red); }
.ros-input {
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12.5px;
}
.ros-input:focus-visible { outline: 2px solid var(--ros-accent); outline-offset: 0; }
.ros-field-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-select {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12px;
}
.ros-command {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  padding: 5px 9px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11.5px;
  color: var(--ros-ink);
  white-space: nowrap;
}
.ros-command-row { display: flex; align-items: center; gap: 8px; }

/* ── marks: chips, badges, legends ──────────────────────────────────────── */

.ros-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border: 1px solid var(--ros-line);
  border-radius: 999px;
  background: var(--ros-sheet);
  color: var(--ros-muted);
  font-size: 12px;
  line-height: 1.6;
  white-space: nowrap;
}
.ros-chip.is-accent { border-color: var(--ros-accent-soft); background: var(--ros-accent-soft); color: var(--ros-accent); }
.ros-chip.is-pass { border-color: var(--ros-green-soft); background: var(--ros-green-soft); color: var(--ros-green); }
.ros-chip.is-fail { border-color: var(--ros-red-soft); background: var(--ros-red-soft); color: var(--ros-red); }
.ros-chip.is-pending { border-color: var(--ros-amber-soft); background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-chip.is-soft { background: var(--ros-paper-deep); }
.ros-chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.6;
}
.ros-badge.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-badge.is-fail { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-mini-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--ros-line-soft);
  color: var(--ros-muted);
  font-size: 10.5px;
  line-height: 1.6;
}
.ros-mini-badge.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-mini-badge.is-fail { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-mini-badge.is-pending { background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-legend { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.ros-legend-item { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--ros-muted); }
.ros-legend-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--ros-faint); }
.ros-legend-dot.is-pass { background: var(--ros-green); }
.ros-legend-dot.is-fail { background: var(--ros-red); }
.ros-legend-dot.is-pending { background: var(--ros-amber); }
.ros-legend-dot.is-accent { background: var(--ros-accent); }
.ros-type-legend { display: flex; gap: 12px; font-size: 11px; color: var(--ros-faint); }

/* ── cards and grids ────────────────────────────────────────────────────── */

.ros-card {
  padding: var(--ros-gap-card);
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-card-title { font-size: 15.5px; font-weight: 600; letter-spacing: -.01em; color: var(--ros-ink); }
.ros-card-count,
.ros-card-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-card-action { margin-left: auto; }
.ros-card-intro { margin: 0 0 12px; font-size: 12px; color: var(--ros-muted); }
.ros-overview-grid,
.ros-two-col {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
.ros-two-col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ros-movable {
  display: grid;
  gap: 10px;
  align-content: start;
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-movable.is-dragging { opacity: .5; }
.ros-movable-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 16px;
  opacity: .5;
}
.ros-movable:hover .ros-movable-bar { opacity: 1; }
.ros-movable-handle { cursor: grab; color: var(--ros-faint); font-size: 12px; letter-spacing: -1px; }
.ros-movable-note { margin-bottom: 2px; }
.ros-movable-note-text {
  margin: 0;
  padding: 4px 8px;
  border-left: 2px solid var(--ros-line);
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-card-flat { padding: 0; border: 0; background: none; }
.ros-card-flat .ros-card {
  padding: var(--ros-gap-card);
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-card-head { margin-bottom: 10px; }
.ros-span-5 { grid-column: span 5; }
.ros-span-7 { grid-column: span 7; }
.ros-stack-tight { display: grid; gap: 12px; }
.ros-prose { max-width: 72ch; }

/* ── KPI row: four tiles, one row, under 80px ───────────────────────────── */

.ros-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.ros-kpi {
  display: grid;
  gap: 2px;
  min-height: 88px;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-kpi:hover { border-color: var(--ros-faint); }
.ros-kpi-head { display: flex; align-items: center; gap: 6px; color: var(--ros-faint); }
.ros-kpi-label { font-size: 12.5px; color: var(--ros-muted); }
.ros-kpi-value {
  font-size: 28px;
  font-weight: 650;
  line-height: 1.1;
  letter-spacing: -.03em;
  font-variant-numeric: tabular-nums;
}
.ros-kpi-foot {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ros-faint);
}
.ros-kpi.is-pending .ros-kpi-value { color: var(--ros-amber); }

/* ── tabs ───────────────────────────────────────────────────────────────── */

.ros-tabs {
  display: flex;
  gap: 2px;
  padding-bottom: 1px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.ros-tab:hover { color: var(--ros-ink); }
.ros-tab.is-active { border-bottom: 2px solid var(--ros-accent); color: var(--ros-ink); font-weight: 650; }
.ros-tab b { font-weight: 500; color: var(--ros-faint); }

/* ── plan version, ledgers, comparison coverage ─────────────────────────── */

.ros-plan-panel { display: grid; gap: 10px; }
.ros-plan-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.ros-plan-version { font-size: 14px; font-weight: 600; color: var(--ros-ink); }
.ros-plan-date { font-size: 11.5px; color: var(--ros-faint); }
.ros-stale-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.ros-stale-list li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-stale-name { font-size: 12.5px; color: var(--ros-ink); }
.ros-stale-list code { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-amber); }

.ros-ledger { display: grid; gap: 6px; }
.ros-ledger-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-ledger-row:last-of-type { border-bottom: 0; }
.ros-ledger-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); flex: 0 0 auto; }
.ros-ledger-text { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-ledger-meta { display: block; font-size: 11px; color: var(--ros-muted); }

.ros-comparisons { display: grid; gap: 10px; }
.ros-compare-slots { display: flex; gap: 6px; flex-wrap: wrap; }
.ros-compare-cards { display: grid; gap: 6px; }
.ros-compare-card {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-compare-card.is-stale { opacity: 0.78; }
.ros-compare-at { font-size: 12px; color: var(--ros-muted); }
.ros-compare-verdict { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-is-warn { color: var(--ros-amber); }

/* ── claim / evidence tree ──────────────────────────────────────────────── */

.ros-tree { display: grid; gap: 10px; }
.ros-tree-node { display: grid; gap: 3px; }
.ros-tree-row { display: flex; align-items: baseline; gap: 7px; }
.ros-tree-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ros-faint); flex: 0 0 auto; }
.ros-tree-dot.is-pass { background: var(--ros-green); }
.ros-tree-dot.is-fail { background: var(--ros-red); }
.ros-tree-dot.is-pending { background: var(--ros-amber); }
.ros-tree-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-muted); }
.ros-tree-text { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-tree-kill { padding-left: 14px; font-size: 11.5px; color: var(--ros-faint); }
.ros-tree-child {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-left: 14px;
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-tree-child.is-muted { color: var(--ros-faint); }
.ros-tree-branch { color: var(--ros-line); }
.ros-tree-evidence { color: var(--ros-muted); }
.ros-tree-more { font-size: 11px; color: var(--ros-faint); }
.ros-claim { display: grid; gap: 3px; padding: 8px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-claim-head { display: flex; align-items: baseline; gap: 7px; }
.ros-claim-text { flex: 1; min-width: 0; font-size: 12.5px; }
.ros-claim-kill { font-size: 11.5px; color: var(--ros-faint); }
.ros-claim-evidence { display: flex; flex-wrap: wrap; gap: 5px; }
.ros-statusbar-wrap { display: grid; gap: 6px; }
.ros-statusbar { display: flex; height: 8px; overflow: hidden; border-radius: 4px; background: var(--ros-line-soft); }
.ros-statusbar-seg { height: 100%; }

/* ── tables, metrics, experiments ───────────────────────────────────────── */

.ros-atable { display: grid; }
.ros-athead,
.ros-atrow {
  display: grid;
  grid-template-columns: 22px minmax(0, 1.4fr) minmax(0, 1fr) 64px 40px;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  padding: 0 8px;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-athead {
  min-height: 28px;
  font-size: 10.5px;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--ros-faint);
}
.ros-atrow:hover { background: var(--ros-paper-deep); }
.ros-atrow.is-head { background: var(--ros-paper-deep); font-weight: 500; }
.ros-atrow.is-missing { color: var(--ros-faint); }
.ros-atgroup { display: grid; }
.ros-artifact-status { display: grid; place-items: center; color: var(--ros-green); }
.ros-artifact-status.is-missing { color: var(--ros-faint); }
.ros-atrow-path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--ros-ink);
}
.ros-atrow-size,
.ros-atrow-state { font-size: 11.5px; color: var(--ros-faint); }
.ros-atrow-state.is-missing { color: var(--ros-amber); }
.ros-atrow-action { font-size: 11.5px; color: var(--ros-accent); text-align: right; }
.ros-atrow-action.is-off { color: var(--ros-faint); }
.ros-file-list { display: grid; }
.ros-file {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-file-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ros-file-meta { font-size: 11px; color: var(--ros-faint); }
.ros-metrics { display: grid; gap: 8px; }
.ros-metric-table-wrap { max-width: 100%; overflow-x: auto; }
.ros-metric-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ros-metric-table th,
.ros-metric-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--ros-line-soft);
  text-align: left;
  white-space: nowrap;
}
.ros-metric-table th { font-size: 10.5px; font-weight: 500; color: var(--ros-faint); text-transform: uppercase; }
.ros-metric-group { display: grid; gap: 4px; }
.ros-metric-row { display: grid; grid-template-columns: 96px minmax(0, 1fr) 56px; align-items: center; gap: 10px; }
.ros-metric-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--ros-muted); }
.ros-metric-track { height: 6px; border-radius: 3px; background: var(--ros-line-soft); }
.ros-metric-fill { height: 100%; border-radius: 3px; background: var(--ros-accent); }
.ros-metric-value { font-family: var(--ros-mono); font-size: 11.5px; text-align: right; color: var(--ros-ink); }
.ros-metric-exp { font-size: 10.5px; color: var(--ros-faint); }
.ros-metric-foot { font-size: 11px; color: var(--ros-faint); }
.ros-experiments { display: grid; gap: 12px; }
.ros-experiments-compare { display: grid; gap: 12px; }
.ros-experiment-card {
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-experiment-card-error { border-left: 3px solid var(--ros-red); }
.ros-experiment-card-head { display: flex; align-items: baseline; gap: 8px; }
.ros-experiment-card-next { display: flex; gap: 8px; }
.ros-experiment-head { display: flex; align-items: baseline; gap: 8px; }
.ros-experiment-icon { color: var(--ros-faint); }
.ros-experiment-id { font-family: var(--ros-mono); font-size: 12px; color: var(--ros-ink); }
.ros-experiment-verdict { font-size: 11.5px; color: var(--ros-muted); }
.ros-experiment-next { font-size: 11.5px; color: var(--ros-faint); }
.ros-experiment { display: grid; gap: 10px; }
.ros-experiment-attr { display: grid; gap: 4px; }
.ros-experiment-facts { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11.5px; color: var(--ros-muted); }

/* ── charts ─────────────────────────────────────────────────────────────── */

.ros-ring { position: relative; display: grid; place-items: center; width: 64px; height: 64px; }
.ros-ring-track { stroke: var(--ros-line); }
.ros-ring-value { stroke: var(--ros-accent); }
.ros-ring-label { font-size: 12px; font-weight: 600; color: var(--ros-ink); }
.ros-graph { display: block; width: 100%; height: auto; }
.ros-graph-node { fill: var(--ros-sheet); stroke: var(--ros-line); }
.ros-graph-edge { stroke: var(--ros-line); }
.ros-graph-label { fill: var(--ros-muted); font-size: 10px; }
.ros-graph-note { font-size: 11px; color: var(--ros-faint); }
.ros-activity { display: grid; gap: 6px; }
.ros-activity-panel { display: grid; gap: 6px; }
.ros-activity-row { display: grid; grid-template-columns: 96px minmax(0, 1fr) 36px; align-items: center; gap: 10px; }
.ros-activity-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ros-muted); }
.ros-activity-track { height: 6px; border-radius: 3px; background: var(--ros-line-soft); }
.ros-activity-fill { height: 100%; border-radius: 3px; background: var(--ros-accent); }
.ros-activity-count { font-family: var(--ros-mono); font-size: 11px; text-align: right; color: var(--ros-muted); }
.ros-activity-total { font-size: 11.5px; color: var(--ros-faint); }

/* ── figures ────────────────────────────────────────────────────────────── */

.ros-figure-gallery { display: grid; gap: 12px; }
.ros-figure-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.ros-figure-card {
  display: grid;
  gap: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  cursor: pointer;
}
.ros-figure-card:hover { border-color: var(--ros-faint); }
.ros-figure-img { display: block; width: 100%; height: 96px; object-fit: cover; background: var(--ros-paper-deep); }
.ros-figure-wrap { overflow: hidden; }
.ros-figure-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; padding: 6px 8px; }
.ros-figure-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ros-ink); }
.ros-figure-meta { font-size: 10.5px; color: var(--ros-faint); }
.ros-figure { display: grid; gap: 4px; }

/* ── timeline ───────────────────────────────────────────────────────────── */

.ros-timeline { display: grid; }
.ros-timeline-item {
  display: grid;
  grid-template-columns: 88px 110px minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-timeline-time { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-timeline-type { font-size: 11.5px; color: var(--ros-muted); }
.ros-timeline-skill { color: var(--ros-ink); }
.ros-feed { display: grid; }
.ros-feed-wrap { display: grid; }
.ros-feed-item {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-feed-icon { padding-top: 2px; color: var(--ros-faint); }
.ros-feed-body { display: grid; gap: 2px; }
.ros-feed-title { font-size: 12.5px; color: var(--ros-ink); }
.ros-feed-detail { font-size: 11.5px; color: var(--ros-muted); }
.ros-feed-time { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-feed-actor { font-size: 11px; color: var(--ros-faint); }
.ros-feed-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 10px; font-size: 11.5px; color: var(--ros-faint); }

/* ── audit ──────────────────────────────────────────────────────────────── */

.ros-audit { display: grid; gap: 6px; }
.ros-audit-panel { display: grid; gap: 8px; }
.ros-audit-summary { display: flex; flex-wrap: wrap; gap: 10px; font-size: 11.5px; color: var(--ros-muted); }
.ros-audit-count { font-weight: 600; color: var(--ros-ink); }
.ros-audit-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-audit-badge { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-red); }
.ros-audit-main { display: grid; gap: 2px; min-width: 0; }
.ros-audit-code { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-audit-msg { font-size: 12px; color: var(--ros-ink); }
.ros-audit-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--ros-faint); }
.ros-audit-action { white-space: nowrap; }
.ros-audit-fix { border: 0; background: none; color: var(--ros-accent); font: inherit; font-size: 11.5px; cursor: pointer; }
.ros-audit-more { font-size: 11.5px; color: var(--ros-faint); }
.ros-audit-ok { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ros-green); }
.ros-audit-waived { font-size: 11px; color: var(--ros-muted); }
.ros-audit-foot { font-size: 11px; color: var(--ros-faint); }
.ros-issue { display: grid; gap: 2px; padding: 6px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-note {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-note.is-warn { background: var(--ros-amber-soft); color: var(--ros-amber); }

/* ── stage materials and gate reasons ───────────────────────────────────── */

.ros-checklist { display: grid; }
.ros-check {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto auto;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  padding: 10px 2px;
  border: 0;
  border-bottom: 1px solid var(--ros-line-soft);
  background: none;
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-check:hover { background: var(--ros-paper-deep); }
.ros-check.is-missing { color: var(--ros-muted); }
.ros-check-icon { color: var(--ros-green); }
.ros-check-icon.is-missing { color: var(--ros-faint); }
.ros-check-body { display: grid; gap: 2px; min-width: 0; }
.ros-check-body b { font-size: 12.5px; font-weight: 500; }
.ros-check-body small { font-size: 11.5px; color: var(--ros-faint); }
.ros-check-state { font-size: 11px; color: var(--ros-faint); }
.ros-check-action { white-space: nowrap; }
.ros-step { display: grid; gap: 2px; }
.ros-step-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ros-line); }
.ros-step-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-step-line { height: 1px; background: var(--ros-line); }
.ros-stepper { display: flex; align-items: center; gap: 8px; }
.ros-gate-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-gate-row > span { font-size: 11px; color: var(--ros-faint); }
.ros-gate-row.is-fail > span { color: var(--ros-red); }
.ros-gate-row.is-warn > span { color: var(--ros-amber); }
.ros-reasons { display: grid; gap: 10px; }
.ros-reason { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 12px; }
.ros-reason-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-reason-body { display: grid; gap: 4px; font-size: 12px; color: var(--ros-ink); }
.ros-reason-body p { margin: 4px 0 0; font-size: 11.5px; color: var(--ros-faint); }
.ros-reason-line { font-size: 12px; }
.ros-reason-meta { margin-left: 8px; font-size: 11px; color: var(--ros-faint); }
.ros-pass-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--ros-green-soft);
  color: var(--ros-green);
  font-size: 12px;
}
.ros-pass-note b { display: block; color: var(--ros-ink); }
.ros-pass-note span { color: var(--ros-muted); }
.ros-later-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
.ros-later { display: grid; gap: 2px; padding: 10px 12px; border: 1px solid var(--ros-line); border-radius: 6px; }
.ros-later b { font-size: 12px; }
.ros-later span { font-size: 11px; color: var(--ros-amber); }
.ros-later small { font-size: 10.5px; color: var(--ros-faint); }

/* ── literature ─────────────────────────────────────────────────────────── */

.ros-literature { display: grid; gap: 12px; }
.ros-lit-stats { display: flex; flex-wrap: wrap; gap: 16px; }
.ros-lit-stat { display: grid; }
.ros-lit-stat strong { font-size: 16px; font-weight: 600; }
.ros-lit-stat span { font-size: 11px; color: var(--ros-faint); }
.ros-lit { display: grid; gap: 6px; }
.ros-lit-queries { display: grid; gap: 3px; }
.ros-lit-row { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }
.ros-neighbors { display: grid; gap: 8px; }
.ros-neighbor {
  display: grid;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
}
.ros-neighbor-ref { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-neighbor-title { font-size: 12.5px; font-weight: 500; color: var(--ros-ink); }
.ros-neighbor-delta { font-size: 11.5px; color: var(--ros-muted); }
.ros-neighbor-body { display: grid; gap: 2px; }
.ros-bib { display: grid; gap: 6px; }
.ros-bib-entry { padding: 8px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-bib-title { font-size: 12.5px; color: var(--ros-ink); }
.ros-bib-meta { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }

/* ── skills ─────────────────────────────────────────────────────────────── */

.ros-skill {
  display: grid;
  gap: 1px;
  padding: 7px 9px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-skill:hover { border-color: var(--ros-line); background: var(--ros-paper-deep); }
.ros-skill-head { display: flex; align-items: baseline; gap: 6px; }
.ros-skill-now { font-size: 10.5px; color: var(--ros-accent); }
.ros-skill-stage { font-size: 10.5px; color: var(--ros-faint); }
.ros-skill-desc { font-size: 11.5px; color: var(--ros-muted); }
.ros-skill-meta { display: flex; gap: 8px; font-size: 10.5px; color: var(--ros-faint); }

/* ── "other" page ───────────────────────────────────────────────────────── */

.ros-other-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-other-hero.is-adopting { border-bottom-color: var(--ros-amber); }
.ros-other-hero-title { margin: 2px 0 4px; font-size: 19px; font-weight: 600; letter-spacing: -.01em; }
.ros-other-hero-copy { margin: 0; max-width: 72ch; font-size: 12.5px; color: var(--ros-muted); }
.ros-other-stats { display: flex; gap: 18px; }
.ros-other-stats > div { display: grid; text-align: right; }
.ros-other-stats strong { font-size: 18px; font-weight: 600; }
.ros-other-stats strong.is-warn { color: var(--ros-amber); }
.ros-other-stats span { font-size: 11px; color: var(--ros-faint); }
.ros-other-toolbar { display: flex; align-items: center; gap: 10px; }
.ros-other-toolbar-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-other-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ros-other-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.ros-other-group { display: grid; gap: 6px; }
.ros-other-group-head { display: flex; align-items: baseline; gap: 8px; }
.ros-other-card {
  display: grid;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-other-card-head { display: flex; align-items: baseline; gap: 8px; }
.ros-other-title { flex: 1; min-width: 0; font-size: 12.5px; font-weight: 500; }
.ros-other-kind { font-size: 10.5px; color: var(--ros-faint); }
.ros-other-desc { font-size: 11.5px; color: var(--ros-muted); }
.ros-other-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 10.5px; color: var(--ros-faint); }
.ros-other-source { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-other-sources { display: grid; gap: 2px; }
.ros-other-sources-label { font-size: 10.5px; color: var(--ros-faint); }
.ros-other-foot { display: flex; align-items: center; gap: 10px; }
.ros-other-flag { font-size: 10.5px; color: var(--ros-amber); }
.ros-other-empty-line { font-size: 12px; color: var(--ros-faint); }
.ros-other-body { display: grid; gap: 10px; }
.ros-other-loading { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--ros-faint); }
.ros-other-error { font-size: 11.5px; color: var(--ros-red); }
.ros-other-issues { display: grid; gap: 2px; font-size: 11px; color: var(--ros-muted); }
.ros-other-fallback { display: grid; gap: 4px; }
.ros-other-image { max-width: 100%; border: 1px solid var(--ros-line); border-radius: 6px; }
.ros-other-pre {
  max-height: 220px;
  overflow: auto;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11px;
  white-space: pre-wrap;
}
.ros-other-table-wrap { overflow-x: auto; }
.ros-other-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
.ros-other-table th,
.ros-other-table td { padding: 5px 8px; border-bottom: 1px solid var(--ros-line-soft); text-align: left; }
.ros-other-table-note { font-size: 11px; color: var(--ros-faint); }

/* ── disclosure, code, markdown, preview ────────────────────────────────── */

.ros-details {
  padding-top: 12px;
  border-top: 1px solid var(--ros-line);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-details summary { cursor: pointer; font-size: 12px; color: var(--ros-accent); }
.ros-details p { margin: 8px 0; max-width: 72ch; font-size: 11.5px; color: var(--ros-faint); }
.ros-technical-list { margin: 0; padding-left: 18px; font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-pre {
  max-height: 560px;
  overflow: auto;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  color: var(--ros-ink);
}
.ros-md { max-width: 72ch; font-size: 13px; color: var(--ros-ink); }
.ros-md-h { margin: 20px 0 8px; font-weight: 600; letter-spacing: -.01em; }
.ros-md-h:first-child { margin-top: 0; }
h3.ros-md-h { font-size: 15px; }
h4.ros-md-h { font-size: 13.5px; }
.ros-md-p { margin: 0 0 10px; line-height: 1.7; }
.ros-md-list { margin: 0 0 10px; padding-left: 20px; }
.ros-md-list li { margin: 2px 0; }
.ros-md-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--ros-line-soft);
  font-family: var(--ros-mono);
  font-size: 11.5px;
}
.ros-md-quote {
  margin: 0 0 10px;
  padding: 4px 0 4px 12px;
  border-left: 2px solid var(--ros-line);
  color: var(--ros-muted);
  font-family: var(--ros-serif);
}
.ros-preview { display: grid; gap: 12px; }
.ros-preview-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-preview-head { display: flex; align-items: center; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--ros-line); }
.ros-preview-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--ros-mono); font-size: 11.5px; }
.ros-preview-meta { font-size: 11px; color: var(--ros-faint); }
.ros-pane-head { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; }
.ros-pane-path { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }

/* ── states: empty, notice, spinner, toast ──────────────────────────────── */

.ros-empty {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 56px 16px;
  font-size: 12.5px;
  color: var(--ros-faint);
  text-align: center;
}
.ros-empty-title { font-size: 14px; font-weight: 600; color: var(--ros-ink); }
.ros-empty-line { font-size: 12px; color: var(--ros-faint); }
.ros-empty-inline { padding: 12px 0; font-size: 12px; color: var(--ros-faint); }
.ros-notice {
  display: grid;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-amber);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-notice strong { font-size: 12.5px; color: var(--ros-ink); }
.ros-notice.is-warning { border-left-color: var(--ros-amber); }
.ros-notice.is-error { border-left-color: var(--ros-red); }
.ros-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--ros-line);
  border-top-color: var(--ros-accent);
  border-radius: 50%;
  animation: ros-spin .7s linear infinite;
}
@keyframes ros-spin { to { transform: rotate(360deg); } }
.ros-toast {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 8px 14px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  font-size: 12px;
  color: var(--ros-ink);
  box-shadow: 0 4px 16px rgb(9 9 11 / 10%);
  animation: ros-toast-in .14s ease-out;
}
@keyframes ros-toast-in {
  from { opacity: 0; transform: translate(-50%, 4px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
.ros-digest {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--ros-accent-soft);
  font-size: 11.5px;
  color: var(--ros-accent);
}

/* ── dock: the narrow drawer next to the chat ───────────────────────────── */

.ros-dock {
  position: fixed;
  top: 68px;
  right: 16px;
  bottom: 16px;
  z-index: 1100;
  display: flex;
  width: 392px;
  max-width: calc(100vw - 32px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper);
  color: var(--ros-ink);
  font-family: var(--ros-sans);
  font-size: 13.5px;
  box-shadow: 0 10px 32px rgb(9 9 11 / 16%);
  animation: ros-dock-in .16s ease-out;
}
@keyframes ros-dock-in {
  from { opacity: 0; transform: translateX(8px); }
  to { opacity: 1; transform: translateX(0); }
}
.ros-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--ros-line);
  background: var(--ros-sheet);
}
.ros-dock-brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
.ros-dock-brand-text { min-width: 0; }
.ros-dock-title { font-size: 13.5px; font-weight: 650; }
.ros-dock-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-dock-head-actions { display: flex; align-items: center; gap: 2px; flex: 0 0 auto; }
.ros-icon-btn { width: 28px; height: 28px; padding: 0; justify-content: center; }
.ros-dock-expand {
  display: flex;
  align-items: center;
  gap: 8px;
  width: calc(100% - 28px);
  margin: 12px 14px 0;
  padding: 9px 12px;
  border: 1px solid var(--ros-accent);
  border-radius: 7px;
  background: var(--ros-accent);
  color: #fff;
  font: inherit;
  font-size: 13.5px;
  font-weight: 550;
  cursor: pointer;
}
.ros-dock-expand svg:last-child { margin-left: auto; }
.ros-dock-expand:hover { background: var(--ros-accent-strong); border-color: var(--ros-accent-strong); }
.ros-dock-selects { display: grid; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--ros-line); }
.ros-dock-empty-line { font-size: 11.5px; color: var(--ros-faint); }
.ros-dock-stage-strip { display: flex; gap: 4px; }
.ros-dock-tabs { display: flex; gap: 2px; padding: 0 14px; border-bottom: 1px solid var(--ros-line); }
.ros-dock-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-dock-tab.is-active { border-bottom-color: var(--ros-accent); color: var(--ros-ink); font-weight: 600; }
.ros-dock-tab-badge {
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--ros-amber-soft);
  color: var(--ros-amber);
  font-size: 10px;
  text-align: center;
}
.ros-dock-body {
  display: grid;
  gap: 24px;
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 14px;
  align-content: start;
}
.ros-dock-section { display: grid; gap: 12px; }
.ros-dock-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ros-ink);
}
.ros-dock-count { font-size: 11px; font-weight: 400; color: var(--ros-faint); }
.ros-dock-pane { display: grid; gap: 12px; }
.ros-dock-foot-row { display: flex; align-items: center; gap: 12px; }
.ros-dock-attrs { display: grid; gap: 4px; font-size: 11.5px; }
.ros-dock-attrs > div { display: flex; justify-content: space-between; gap: 10px; }
.ros-dock-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border-top: 1px solid var(--ros-line);
  font-size: 11.5px;
  color: var(--ros-faint);
}
.ros-dock-foot > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.ros-dock-foot-hint { flex: 0 0 auto; font-size: 11px; color: var(--ros-faint); }
.ros-stage-pip {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  background: var(--ros-line-soft);
  color: var(--ros-faint);
}
.ros-stage-pip.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-stage-pip.is-current { outline: 1.5px solid var(--ros-accent); outline-offset: 1px; }
.ros-next { display: grid; gap: 8px; }
.ros-next-kicker { font-size: 10.5px; letter-spacing: .05em; text-transform: uppercase; color: var(--ros-faint); }
.ros-next-label { font-size: 13.5px; font-weight: 600; }
.ros-empty-project {
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-amber);
  border-radius: 8px;
  background: var(--ros-sheet);
  font-size: 12.5px;
}
.ros-empty-project p { margin: 4px 0; color: var(--ros-muted); }
.ros-empty-project code { display: inline-block; margin: 2px 0 4px; padding: 2px 6px; border-radius: 4px; background: var(--ros-line-soft); }
.ros-next-detail { font-size: 12px; color: var(--ros-muted); }
.ros-next-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.ros-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.ros-toggle:hover { border-color: var(--ros-faint); }
.ros-toggle-label { font-size: 11.5px; }
.ros-toggle-state { font-size: 11.5px; color: var(--ros-muted); }
/* The footer sits outside the dock, where the tokens are declared, so the light
   carries its own fallbacks: an undefined variable would paint nothing. */
.ros-toggle-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; }
.ros-toggle-dot.is-enforced { background: var(--ros-green, #15803d); }
.ros-toggle-dot.is-paused { background: var(--ros-amber, #b45309); }
.ros-toggle-dot.is-unjoined { background: var(--ros-line, #c6c6d2); border: 1px solid var(--ros-faint, #7b7b88); }
.ros-mode-enforced .ros-toggle-state { color: var(--ros-green, #15803d); }
.ros-mode-paused .ros-toggle-state { color: var(--ros-amber, #b45309); }
.ros-mode-unjoined { color: var(--ros-muted, #4a4a55); }
.ros-toggle.is-compact {
  position: relative;
  width: 28px;
  height: 28px;
  padding: 0;
  justify-content: center;
  border-color: transparent;
  background: none;
}
.ros-toggle.is-compact:hover { background: var(--ros-line-soft); border-color: transparent; }
.ros-toggle.is-compact.is-open { border-color: var(--ros-accent); background: var(--ros-accent-soft); }
.ros-toggle.is-compact .ros-toggle-label { display: none; }
.ros-toggle.is-compact .ros-toggle-badge {
  position: absolute;
  top: -3px;
  right: -3px;
  margin: 0;
}
.ros-toggle-badge {
  min-width: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--ros-amber-soft);
  color: var(--ros-amber);
  font-size: 10px;
  text-align: center;
}

/* ── the story: content first, gate last ────────────────────────────────── */

/**
 * These blocks render the research substance (numbers, sentences, positions)
 * instead of the file inventory. They are the reason the workbench exists: a
 * gate checklist can be re-read in the project folder, a claim × evidence grid
 * cannot.
 */

.ros-spine {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
  overflow: hidden;
}
.ros-spine-node {
  position: relative;
  display: grid;
  gap: 6px;
  align-content: start;
  min-width: 0;
  padding: 14px 16px 16px;
  border-left: 2px solid var(--ros-line-soft);
}
.ros-spine-node:first-child { border-left: 0; }
.ros-spine-node.is-done { border-left-color: var(--ros-accent); }
.ros-spine-node.is-open { border-left-color: var(--ros-amber); }
.ros-spine-node.is-empty { border-left-color: var(--ros-line); background: var(--ros-paper); }
.ros-spine-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .06em;
  color: var(--ros-faint);
}
.ros-spine-node.is-done .ros-spine-head { color: var(--ros-accent-strong); }
.ros-spine-node.is-open .ros-spine-head { color: var(--ros-amber); }
.ros-spine-main {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  font-size: 13px;
  font-weight: 550;
  line-height: 1.5;
  color: var(--ros-ink);
}
.ros-spine-node.is-empty .ros-spine-main { color: var(--ros-faint); font-weight: 500; }
.ros-spine-detail { font-size: 11.5px; line-height: 1.45; color: var(--ros-muted); }
.ros-spine-link {
  position: absolute;
  top: 50%;
  right: -4px;
  width: 8px;
  height: 8px;
  border-top: 1.5px solid var(--ros-line);
  border-right: 1.5px solid var(--ros-line);
  background: var(--ros-sheet);
  transform: translateY(-50%) rotate(45deg);
  z-index: 1;
}

/* claim × evidence */
.ros-matrix-wrap { overflow-x: auto; }
.ros-matrix { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.ros-matrix th,
.ros-matrix td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--ros-line-soft);
  text-align: center;
  font-weight: 500;
}
.ros-matrix thead th {
  padding-bottom: 6px;
  border-bottom: 1.5px solid var(--ros-line);
  font-size: 11px;
  letter-spacing: .05em;
  color: var(--ros-faint);
  text-transform: uppercase;
}
.ros-matrix-col { display: block; margin-top: 2px; font-size: 10px; letter-spacing: 0; text-transform: none; }
.ros-matrix-col.is-pass { color: var(--ros-green); }
.ros-matrix-col.is-fail { color: var(--ros-red); }
.ros-matrix-col.is-pending { color: var(--ros-amber); }
.ros-matrix-claim {
  width: 46%;
  text-align: left !important;
  white-space: normal;
}
.ros-matrix-claim code {
  margin-right: 8px;
  font-family: var(--ros-mono);
  font-size: 11px;
  color: var(--ros-faint);
}
.ros-matrix-claim span { color: var(--ros-ink); }
.ros-cell span {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 650;
}
.ros-cell.is-none span { color: var(--ros-faint); }
.ros-cell.is-support span { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-cell.is-refute span { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-cell.is-pending span { background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-matrix-foot { margin-top: 10px; font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* ours vs baseline */
.ros-deltas { display: grid; gap: 18px; }
.ros-delta { display: grid; gap: 6px; }
.ros-delta-head { display: flex; align-items: baseline; gap: 8px; }
.ros-delta-name { font-size: 13.5px; font-weight: 600; color: var(--ros-ink); }
.ros-delta-exp { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-delta-chip {
  margin-left: auto;
  padding: 1px 8px;
  border: 1px solid var(--ros-accent);
  border-radius: 999px;
  background: var(--ros-accent-soft);
  color: var(--ros-accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.ros-delta-row { display: grid; grid-template-columns: 34px minmax(0, 1fr) 56px; align-items: center; gap: 10px; }
.ros-delta-tag { font-size: 11.5px; color: var(--ros-muted); }
.ros-delta-track { height: 10px; border-radius: 3px; background: var(--ros-paper-deep); overflow: hidden; }
.ros-delta-fill { display: block; height: 100%; border-radius: 3px; }
.ros-delta-fill.is-baseline { background: repeating-linear-gradient(135deg, var(--ros-line) 0 4px, var(--ros-line-soft) 4px 8px); }
.ros-delta-fill.is-ours { background: var(--ros-accent); }
.ros-delta-value { font-family: var(--ros-mono); font-size: 12px; text-align: right; color: var(--ros-ink); font-variant-numeric: tabular-nums; }
.ros-delta-foot { font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* per-fold spread */
.ros-folds { display: grid; gap: 16px; }
.ros-fold { display: grid; gap: 6px; }
.ros-fold-head { display: flex; gap: 12px; font-size: 11.5px; color: var(--ros-muted); }
.ros-fold-head b { font-family: var(--ros-mono); font-size: 12px; color: var(--ros-ink); }
.ros-fold-track {
  position: relative;
  height: 22px;
  border-bottom: 1.5px solid var(--ros-line);
}
.ros-fold-mean {
  position: absolute;
  top: 0;
  bottom: -4px;
  width: 0;
  border-left: 1.5px dashed var(--ros-accent);
}
.ros-fold-dot {
  position: absolute;
  top: 9px;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border: 1.5px solid var(--ros-sheet);
  border-radius: 50%;
  background: var(--ros-accent);
}
.ros-fold-range { display: flex; justify-content: space-between; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }

/* novelty quadrant */
.ros-novelty { display: grid; gap: 12px; }
.ros-quad {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  overflow: hidden;
}
.ros-quad-cell { display: grid; gap: 6px; align-content: start; min-height: 92px; padding: 12px 14px; }
.ros-quad-cell:nth-child(odd) { border-right: 1px solid var(--ros-line-soft); }
.ros-quad-cell:nth-child(-n+2) { border-bottom: 1px solid var(--ros-line-soft); }
.ros-quad-cell.is-a { background: var(--ros-red-soft); }
.ros-quad-cell.is-b { background: var(--ros-amber-soft); }
.ros-quad-cell.is-c { background: var(--ros-accent-soft); }
.ros-quad-cell.is-empty { background: var(--ros-paper); }
.ros-quad-head { display: grid; gap: 2px; }
.ros-quad-head b { font-size: 12px; font-weight: 650; color: var(--ros-ink); }
.ros-quad-head span { font-size: 11px; color: var(--ros-muted); }
.ros-quad-dots { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-quad-dot {
  padding: 2px 7px;
  border: 1px solid var(--ros-line);
  border-radius: 4px;
  background: var(--ros-sheet);
  font-family: var(--ros-mono);
  font-size: 10.5px;
  color: var(--ros-ink);
}
.ros-quad-none { font-size: 11px; color: var(--ros-faint); }
.ros-novelty-counts { display: flex; align-items: center; gap: 14px; font-size: 11.5px; color: var(--ros-muted); }
.ros-novelty-note { color: var(--ros-faint); }

.ros-neighbors-new { display: grid; gap: 12px; margin-top: 14px; }
.ros-neighbor-new { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--ros-line-soft); border-radius: 8px; }
.ros-neighbor-head { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.ros-neighbor-ref-new { font-size: 11.5px; color: var(--ros-ink); font-weight: 550; }
.ros-neighbor-head code { margin-left: auto; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-neighbor-line { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; font-size: 12.5px; line-height: 1.6; color: var(--ros-ink); }
.ros-neighbor-line > span { font-size: 11px; color: var(--ros-faint); }
.ros-neighbor-line.is-falsifier { color: var(--ros-muted); }

/* method ladder */
.ros-flow { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 10px; }
.ros-flow-step {
  position: relative;
  display: grid;
  gap: 3px;
  align-content: start;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-accent);
  border-radius: 8px;
  background: var(--ros-sheet);
}
.ros-flow-step b { font-size: 13px; font-weight: 600; line-height: 1.45; color: var(--ros-ink); }
.ros-flow-step small { font-size: 11.5px; line-height: 1.5; color: var(--ros-muted); }
.ros-flow-index { font-family: var(--ros-mono); font-size: 10px; color: var(--ros-faint); }
.ros-flow-arrow { position: absolute; right: -10px; top: 50%; transform: translateY(-50%); color: var(--ros-line); font-size: 12px; }
.ros-flow-arrow::before { content: '▸'; }
.ros-method { display: grid; gap: 16px; }
.ros-ladder { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.ros-ladder-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
  padding: 12px 14px;
  border: 1px solid var(--ros-line-soft);
  border-left: 3px solid var(--ros-line);
  border-radius: 8px;
}
.ros-ladder-row.is-chosen { border-color: var(--ros-accent); border-left-color: var(--ros-accent); background: var(--ros-accent-soft); }
.ros-ladder-rank { font-size: 11px; font-weight: 600; color: var(--ros-muted); }
.ros-ladder-row.is-chosen .ros-ladder-rank { color: var(--ros-accent-strong); }
.ros-ladder-body { display: grid; gap: 4px; min-width: 0; }
.ros-ladder-body b { font-size: 13.5px; color: var(--ros-ink); }
.ros-ladder-body p { margin: 0; font-size: 12.5px; line-height: 1.6; color: var(--ros-muted); }
.ros-ladder-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11px; color: var(--ros-faint); }
.ros-ladder-mark { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 650; white-space: nowrap; }
.ros-ladder-mark.is-chosen { color: var(--ros-accent-strong); }
.ros-ladder-mark.is-rec { color: var(--ros-faint); font-weight: 500; }
.ros-method-sections { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.ros-method-section { display: grid; gap: 4px; padding-top: 10px; border-top: 1.5px solid var(--ros-line); }
.ros-method-section b { font-size: 12px; color: var(--ros-ink); }
.ros-method-section p { margin: 0; font-size: 12px; line-height: 1.65; color: var(--ros-muted); }
.ros-method-why { font-size: 12.5px; color: var(--ros-muted); }

/* prereg sheet */
.ros-preregs { display: grid; gap: 16px; }
.ros-prereg { display: grid; gap: 8px; padding: 14px 16px; border: 1px solid var(--ros-line); border-radius: 8px; background: var(--ros-paper); }
.ros-prereg-head { display: flex; align-items: center; gap: 8px; }
.ros-prereg-head b { font-family: var(--ros-mono); font-size: 12.5px; color: var(--ros-ink); }
.ros-prereg-head code { margin-left: auto; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-prereg-q { margin: 0; font-size: 13.5px; font-weight: 550; line-height: 1.6; color: var(--ros-ink); }
.ros-prereg-line { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; font-size: 12.5px; line-height: 1.65; color: var(--ros-ink); }
.ros-prereg-line > span { font-size: 11px; color: var(--ros-faint); }
.ros-prereg-line ul { margin: 0; padding-left: 16px; display: grid; gap: 2px; }
.ros-prereg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ros-prereg-grid > div { display: grid; gap: 2px; padding: 8px 10px; border: 1px solid var(--ros-line-soft); border-radius: 6px; background: var(--ros-sheet); font-size: 12px; line-height: 1.55; color: var(--ros-ink); }
.ros-prereg-grid span { font-size: 10.5px; letter-spacing: .04em; color: var(--ros-faint); }
.ros-prereg-foot { display: flex; flex-wrap: wrap; gap: 14px; font-size: 11px; color: var(--ros-muted); }

/* search funnel */
.ros-funnel { display: grid; gap: 7px; }
.ros-funnel-row { display: grid; grid-template-columns: 46px minmax(0, 1fr) 44px; align-items: center; gap: 10px; }
.ros-funnel-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-funnel-track { height: 12px; border-radius: 3px; background: var(--ros-paper-deep); overflow: hidden; }
.ros-funnel-fill { display: block; height: 100%; background: var(--ros-accent); }
.ros-funnel-fill.is-muted { background: var(--ros-line); }
.ros-funnel-value { font-family: var(--ros-mono); font-size: 12px; text-align: right; color: var(--ros-ink); font-variant-numeric: tabular-nums; }

/* paper coverage */
.ros-coverage { display: grid; gap: 10px; }
.ros-coverage-head { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--ros-muted); }
.ros-coverage-grid { display: grid; gap: 4px; align-items: center; }
.ros-coverage-corner { height: 1px; }
.ros-coverage-col { font-size: 10.5px; text-align: center; color: var(--ros-faint); }
.ros-coverage-col.is-orphan { color: var(--ros-red); text-decoration: underline dotted; }
.ros-coverage-row { display: flex; align-items: center; gap: 6px; font-size: 11.5px; }
.ros-coverage-row code { font-family: var(--ros-mono); color: var(--ros-ink); }
.ros-coverage-cell { height: 18px; border-radius: 3px; background: var(--ros-paper-deep); }
.ros-coverage-cell.is-hit { background: var(--ros-accent); }
.ros-coverage-foot { font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* figure wall with captions */
.ros-wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.ros-wall-card {
  display: grid;
  gap: 8px;
  align-items: start;
  padding: 10px;
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  background: var(--ros-sheet);
  text-align: left;
  cursor: pointer;
}
.ros-wall-card:hover { border-color: var(--ros-accent); }
.ros-wall-img {
  display: block;
  width: 100%;
  height: 156px;
  border: 1px solid var(--ros-line-soft);
  border-radius: 5px;
  background: var(--ros-sheet);
  overflow: hidden;
}
.ros-wall-img img { width: 100%; height: 100%; object-fit: contain; padding: 6px; }
.ros-wall-body { display: grid; gap: 4px; min-width: 0; }
.ros-wall-title { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); word-break: break-all; }
.ros-wall-caption { font-size: 12.5px; line-height: 1.55; color: var(--ros-ink); }

/* review matrix */
.ros-review { display: grid; gap: 12px; }
.ros-review-head { display: flex; align-items: center; gap: 10px; font-size: 11.5px; color: var(--ros-muted); }
.ros-review-roles { display: flex; flex-wrap: wrap; gap: 8px; }
.ros-review-role {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 3px 9px;
  border: 1px solid var(--ros-line-soft);
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-review-role b { color: var(--ros-ink); }
.ros-review-objection { padding: 10px 12px; border-left: 3px solid var(--ros-amber); background: var(--ros-amber-soft); border-radius: 0 6px 6px 0; font-size: 12.5px; line-height: 1.6; color: var(--ros-ink); }
.ros-review-objection span { display: block; font-size: 10.5px; letter-spacing: .04em; color: var(--ros-amber); }
.ros-review-rows { display: grid; gap: 1px; border: 1px solid var(--ros-line-soft); border-radius: 8px; overflow: hidden; }
.ros-review-row { display: grid; grid-template-columns: 52px 44px minmax(0, 1fr) 76px; gap: 10px; align-items: start; padding: 10px 12px; background: var(--ros-sheet); }
.ros-review-row.is-open { background: var(--ros-amber-soft); }
.ros-review-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-review-sev { font-size: 10.5px; color: var(--ros-muted); }
.ros-review-sev.is-major { color: var(--ros-red); font-weight: 600; }
.ros-review-text { display: grid; gap: 3px; min-width: 0; }
.ros-review-text b { font-size: 12.5px; font-weight: 550; line-height: 1.55; color: var(--ros-ink); }
.ros-review-text p { margin: 0; font-size: 11.5px; line-height: 1.6; color: var(--ros-muted); }
.ros-review-state { font-size: 11px; text-align: right; }
.ros-review-state.is-done { color: var(--ros-green); }
.ros-review-state.is-open { color: var(--ros-amber); }

/* survey brief + route card */
.ros-brief { display: grid; gap: 12px; }
.ros-brief-row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; font-size: 13px; line-height: 1.65; color: var(--ros-ink); }
.ros-brief-row > span { font-size: 11px; letter-spacing: .04em; color: var(--ros-faint); padding-top: 2px; }
.ros-brief-list { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-brief-tag { padding: 2px 8px; border: 1px solid var(--ros-line); border-radius: 4px; font-size: 11.5px; color: var(--ros-ink); }
.ros-route-claim { font-size: 15px; font-weight: 600; line-height: 1.6; color: var(--ros-ink); }
.ros-route-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ros-route-cell { display: grid; gap: 3px; padding: 10px 12px; border: 1px solid var(--ros-line-soft); border-radius: 6px; background: var(--ros-paper); }
.ros-route-cell span { font-size: 10.5px; letter-spacing: .04em; color: var(--ros-faint); }
.ros-route-cell b { font-size: 12.5px; font-weight: 550; line-height: 1.6; color: var(--ros-ink); }
.ros-route-weeks { font-family: var(--ros-mono); }

/* the gate becomes one line at the bottom of the page */
.ros-gate-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  background: var(--ros-sheet);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-gate-strip.is-pass { border-left: 3px solid var(--ros-green); }
.ros-gate-strip.is-blocked { border-left: 3px solid var(--ros-amber); }
.ros-gate-strip b { color: var(--ros-ink); font-weight: 600; }
.ros-gate-strip .ros-gate-summary { display: flex; align-items: center; gap: 8px; }
.ros-gate-strip details { flex-basis: 100%; }
.ros-gate-strip summary { font-size: 11.5px; color: var(--ros-faint); cursor: pointer; }
.ros-gate-strip summary:hover { color: var(--ros-accent); }
.ros-gate-note { font-size: 11.5px; color: var(--ros-faint); }

@media (max-width: 1180px) {
  .ros-spine { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ros-spine-node:nth-child(4) { border-left: 0; }
  .ros-wall { grid-template-columns: minmax(0, 1fr); }
  .ros-route-grid, .ros-prereg-grid { grid-template-columns: minmax(0, 1fr); }
}

/* ── command rows in the transcript ─────────────────────────────────────── */

/**
 * One read-only command, in the same rhythm as the tool rows above it: a title,
 * a separator dot, one line of verdict, and a line count. Expanded, the report
 * hangs under a quiet rule instead of a code block, because what opens there is
 * Chinese prose, not code. The card sits inside DSH's chat column rather than
 * the workbench overlay, so it reads the host's alias tokens with literal
 * fallbacks and never the --ros-* ones: those live on .ros-workbench and
 * .ros-dock only.
 */
.ros-cmd { display: flex; flex-direction: column; }
.ros-cmd-head {
  display: flex;
  align-items: center;
  width: 100%;
  margin: 0;
  padding: 2px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-cmd-head.is-static { cursor: default; }
.ros-cmd-head:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4f46e5); outline-offset: 2px; border-radius: 6px; }
.ros-cmd-name {
  flex: none;
  font-size: 13px;
  /* Same weight as the host's own command row: this card sits in that list, so
     the name must not look like a different kind of row. */
  font-weight: 400;
  color: var(--dsw-alias-label-primary, #15151a);
}
.ros-cmd[data-state='error'] .ros-cmd-name { color: var(--dsw-alias-state-error-primary, #b91c1c); }
.ros-cmd-sep {
  flex: none;
  width: 2px;
  height: 2px;
  margin: 0 8px;
  border-radius: 1px;
  background: var(--dsw-alias-label-caption, #c6c6d2);
}
.ros-cmd-summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 24px;
  color: var(--dsw-alias-label-secondary, #4a4a55);
}
.ros-cmd[data-state='error'] .ros-cmd-summary { color: var(--dsw-alias-state-error-primary, #b91c1c); }
.ros-cmd-toggle {
  flex: none;
  margin-left: 10px;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #7b7b88);
}
.ros-cmd-head:hover .ros-cmd-toggle { color: var(--dsw-alias-label-primary, #15151a); }
.ros-cmd-body {
  max-height: 320px;
  margin: 4px 0 8px 2px;
  padding: 2px 0 2px 14px;
  overflow: auto;
  border-left: 2px solid var(--dsw-alias-border-l2, #e4e4ec);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.75;
  color: var(--dsw-alias-label-primary, #15151a);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* ── responsive ─────────────────────────────────────────────────────────── */

@media (max-width: 1180px) {
  .ros-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ros-span-5, .ros-span-7 { grid-column: span 12; }
  .ros-figure-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .ros-side { flex-basis: 64px; padding-inline: 8px; }
  .ros-brand, .ros-nav-text, .ros-nav-count, .ros-project { display: none; }
  .ros-content { padding: 20px 16px 48px; }
  .ros-page { gap: 32px; }
  .ros-two-col { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 720px) {
  .ros-kpis { grid-template-columns: minmax(0, 1fr); }
  .ros-topbar { padding-inline: 12px; }
  .ros-topbar-project { max-width: 120px; }
  .ros-figure-grid { grid-template-columns: minmax(0, 1fr); }
}
`;
let installed = false;
/** Inject the workbench stylesheet once per document. */
export function ensureStyles() {
    if (typeof document === 'undefined')
        return;
    if (installed && document.querySelector('style[data-plugin="research-os"]') !== null)
        return;
    for (const node of document.querySelectorAll('style[data-plugin="research-os"]'))
        node.remove();
    const tag = document.createElement('style');
    tag.dataset.plugin = 'research-os';
    tag.textContent = CSS;
    document.head.appendChild(tag);
    installed = true;
}
