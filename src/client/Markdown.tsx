import type { ReactNode } from 'react'

function inlineMd(text: string, key: string): ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  const out: ReactNode[] = []
  let last = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('**')) out.push(<strong key={`${key}-b-${String(match.index)}`}>{token.slice(2, -2)}</strong>)
    else out.push(<code key={`${key}-c-${String(match.index)}`}>{token.slice(1, -1)}</code>)
    last = match.index + token.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out.length > 0 ? out : [text]
}

function isMdBlockStart(line: string): boolean {
  return /^(#{1,6})\s/.test(line) || /^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line) || line.startsWith('>') || line.startsWith('```')
}

/** Small, dependency-free markdown renderer; raw HTML is never interpreted. */
export function MarkdownView({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0
  let key = 0

  while (index < lines.length) {
    const line = lines[index]
    if (line.trim() === '') {
      index += 1
      continue
    }

    if (line.startsWith('```')) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !lines[index]!.startsWith('```')) {
        code.push(lines[index]!)
        index += 1
      }
      index += 1
      blocks.push(<pre key={`md-${String(key++)}`} className="ros-md-code">{code.join('\n')}</pre>)
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading !== null) {
      const level = Math.min(3, heading[1]!.length)
      blocks.push(
        <div key={`md-${String(key++)}`} className={`ros-md-h ros-md-h${String(level)}`}>
          {inlineMd(heading[2]!, `md-${String(key)}`)}
        </div>,
      )
      index += 1
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index]!)) {
        items.push(lines[index]!.replace(/^\s*[-*]\s+/, ''))
        index += 1
      }
      blocks.push(
        <ul key={`md-${String(key++)}`} className="ros-md-list">
          {items.map((item, itemIndex) => <li key={String(itemIndex)}>{inlineMd(item, `md-${String(key)}-${String(itemIndex)}`)}</li>)}
        </ul>,
      )
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index]!)) {
        items.push(lines[index]!.replace(/^\s*\d+\.\s+/, ''))
        index += 1
      }
      blocks.push(
        <ol key={`md-${String(key++)}`} className="ros-md-list">
          {items.map((item, itemIndex) => <li key={String(itemIndex)}>{inlineMd(item, `md-${String(key)}-${String(itemIndex)}`)}</li>)}
        </ol>,
      )
      continue
    }

    if (line.startsWith('>')) {
      blocks.push(
        <blockquote key={`md-${String(key++)}`} className="ros-md-quote">
          {inlineMd(line.replace(/^>\s?/, ''), `md-${String(key)}`)}
        </blockquote>,
      )
      index += 1
      continue
    }

    const paragraph: string[] = [line]
    index += 1
    while (index < lines.length && lines[index]!.trim() !== '' && !isMdBlockStart(lines[index]!)) {
      paragraph.push(lines[index]!)
      index += 1
    }
    blocks.push(
      <p key={`md-${String(key++)}`} className="ros-md-p">
        {inlineMd(paragraph.join(' '), `md-${String(key)}`)}
      </p>,
    )
  }

  return <div className="ros-md ros-prose">{blocks}</div>
}
