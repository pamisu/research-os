import { useState } from 'react'

/**
 * The transcript face of a read-only `/ros-*` command.
 *
 * A read-only command answers in the session log, and DSH paints that log as a
 * row under `conversation.chat.commandview`, keyed by command name. This card
 * occupies that key for the eight commands in `COMMAND_CARDS`: the generic card
 * would print the whole report as its collapsed summary, which in a doctor or
 * use report is eight to twelve lines.
 *
 * The collapsed face is therefore a title (the command name), one line of
 * verdict, and a line count, in the same rhythm as the tool rows above it. The
 * report itself lives behind the toggle, where it stays part of the transcript:
 * scrollable, copyable, and out of the composer.
 */

/** The command lifecycle fields this card reads; structural on purpose. */
export interface CommandRowNode {
  readonly name: string | null
  readonly outcome: { readonly kind: string; readonly text?: string } | null
}

export interface RosCommandCardProps {
  readonly node: CommandRowNode
}

/** Characters of the first line worth showing before the summary clips. */
const SUMMARY_MAX = 96

/** First non-blank line, clipped to the summary width. */
function summaryLine(text: string): string {
  const line = text.split('\n').find(candidate => candidate.trim() !== '') ?? ''
  return line.length > SUMMARY_MAX ? `${line.slice(0, SUMMARY_MAX)}…` : line
}

/** Non-blank line count, which is the size of what the toggle would open. */
function lineCount(text: string): number {
  return text.split('\n').filter(line => line.trim() !== '').length
}

/**
 * Render one `/ros-*` command as a collapsed row with its report behind a toggle.
 * @param props - the folded command lifecycle from the chat slot.
 * @returns the command row.
 */
export function RosCommandCard({ node }: RosCommandCardProps) {
  const [open, setOpen] = useState(false)
  const text = node.outcome?.text ?? ''
  const state = node.outcome === null ? 'running' : node.outcome.kind === 'error' ? 'error' : 'ok'
  const body = text.includes('\n') ? text : null
  // A single-line answer is already fully visible as the summary; only a report
  // with line structure has anything left to open.
  const summary = state === 'running'
    ? '运行中…'
    : summaryLine(text) === '' ? (state === 'error' ? '失败' : '已完成') : summaryLine(text)
  const toggle = state === 'running' || body === null ? undefined : (
    <span className="ros-cmd-toggle" aria-hidden="true">
      {open ? '收起' : `${String(lineCount(body))} 行`}
    </span>
  )
  const face = (
    <>
      <span className="ros-cmd-name">{node.name ?? 'ros'}</span>
      <span className="ros-cmd-sep" aria-hidden="true" />
      <span className="ros-cmd-summary">{summary}</span>
      {toggle}
    </>
  )
  if (body === null) {
    return (
      <div className="ros-cmd" data-state={state}>
        <div className="ros-cmd-head is-static">{face}</div>
      </div>
    )
  }
  return (
    <div className="ros-cmd" data-state={state}>
      <button
        type="button"
        className="ros-cmd-head"
        aria-expanded={open}
        aria-label={`${node.name ?? 'ros'}：${open ? '收起报告' : `展开 ${String(lineCount(body))} 行报告`}`}
        onClick={() => { setOpen(value => !value) }}
      >
        {face}
      </button>
      {open && <pre className="ros-cmd-body">{body}</pre>}
    </div>
  )
}
