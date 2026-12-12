/** Small line-icon set for the workbench, drawn on a 24x24 grid. */
export type IconName =
  | 'overview'
  | 'survey'
  | 'idea'
  | 'novelty'
  | 'plan'
  | 'experiment'
  | 'writing'
  | 'rebuttal'
  | 'refresh'
  | 'close'
  | 'copy'
  | 'back'
  | 'file'
  | 'check'
  | 'alert'
  | 'info'
  | 'chevron'
  | 'spark'
  | 'plus'
  | 'other'
  | 'image'

const PATHS: Record<IconName, string> = {
  overview: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  survey: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.4 5.6-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.4 10.9c.6.5 1 1.2 1 2.1h4.8c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  novelty: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm6 12 4 4',
  plan: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  experiment: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9',
  writing: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z',
  rebuttal: 'M21 12a8 8 0 0 1-8 8H5l-2 2V12a9 9 0 0 1 18 0Z',
  refresh: 'M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7',
  close: 'M6 6l12 12M18 6 6 18',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  back: 'M19 12H5m6-6-6 6 6 6',
  file: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6',
  check: 'm5 12 4 4L19 6',
  alert: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v5M12 16h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5M12 8h.01',
  chevron: 'm9 18 6-6-6-6',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8',
  plus: 'M12 5v14M5 12h14',
  other: 'M4 7h16v13H4zM4 7l3-4h10l3 4M9 12h6',
  image: 'M4 5h16v14H4zM4 15l4-4 3 3 2-2 3 3M9 9h.01',
}

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
}

/** One inline SVG icon; color and size follow the surrounding text. */
export function Icon({ name, size = 16, strokeWidth = 1.7 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: 'block', flex: '0 0 auto' }}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
