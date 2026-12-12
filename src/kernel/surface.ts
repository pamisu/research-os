/**
 * The controlled surface: conclusions and state.
 *
 * One list, defined once. A contract file is a conclusion the project stands
 * behind, so it may only change through the framework channel
 * (`research_write_artifact`, gated on an active skill) — never through a raw
 * file tool or a shell command. Materials and process live on the free surface
 * and are not constrained.
 *
 * `src/kernel/write.ts` and `src/kernel/stage.ts` import from here so the two
 * views cannot drift apart.
 */
import { isAbsolute, relative, resolve, sep } from 'node:path'

/** The controlled surface, as project-relative globs. This is the only copy. */
export const CONTROLLED_PATTERNS: readonly string[] = [
  'project.yaml',
  'plan.md',
  'handoff.md',
  'route-card.md',
  'claims/**',
  'literature/**',
  'comparisons/**',
  'rulings/**',
  'lessons/**',
  'evidence/**',
  'experiments/**',
  'reviews/**',
  'paper/**',
  'decisions/**',
  'ledger/**',
]

/** Human labels used in denial messages and in the docs. */
export const CONTROLLED_LABELS: Readonly<Record<string, string>> = {
  'project.yaml': '项目状态（阶段只能由 /ros-pass 与 /ros-back 改）',
  'plan.md': '方案（唯一活动文档）',
  'handoff.md': '会话交接（下个会话开工时读它）',
  'route-card.md': '旧路线卡（迁移期只读）',
  'claims/**': '主张账本',
  'literature/**': '调研与查新',
  'comparisons/**': '对照卡',
  'rulings/**': '裁决账',
  'lessons/**': '教训账',
  'evidence/**': '冻结表与证据',
  'experiments/**': '实验契约',
  'reviews/**': '审稿材料',
  'paper/**': '论文',
  'decisions/**': '旧决策卡（已不作数）',
  'ledger/**': '账本',
}

function globToRegExp(glob: string): RegExp {
  const body = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    // A trailing `/**` also covers the directory itself: `rm -rf literature`
    // writes the surface exactly as `literature/survey.md` does. The sentinels
    // keep the later `*` rewrite from rewriting this replacement too.
    .replace(/\/\*\*$/, '\u0001')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '.*')
    .replace(/\u0001/g, '(?:/.*)?')
  // Case-folded on purpose: the workspace may live on a case-insensitive
  // volume (Windows drive through WSL, macOS), where `Claims/claims.yaml` and
  // `claims/claims.yaml` are the same file. A false refusal costs one message;
  // a missed one costs the guarantee.
  return new RegExp(`^${body}$`, 'i')
}

const MATCHERS: readonly { readonly pattern: string; readonly re: RegExp }[] =
  CONTROLLED_PATTERNS.map((pattern) => ({ pattern, re: globToRegExp(pattern) }))

/**
 * Normalize a path to the project-relative POSIX form the patterns match.
 * Returns `null` for anything that escapes (absolute, `..`, NUL) so callers
 * cannot accidentally treat a rejected path as a relative one.
 */
export function normalizeRel(path: string): string | null {
  if (typeof path !== 'string') return null
  const raw = path.trim()
  if (raw === '' || raw.includes('\0') || isAbsolute(raw)) return null
  const parts: string[] = []
  for (const segment of raw.replace(/\\/g, '/').split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') return null
    parts.push(segment)
  }
  return parts.length === 0 ? null : parts.join('/')
}

/** The matching controlled glob, or `undefined` when the path is free. */
export function controlledPattern(relPath: string): string | undefined {
  const rel = normalizeRel(relPath)
  if (rel === null) return undefined
  return MATCHERS.find((item) => item.re.test(rel))?.pattern
}

/** Whether a project-relative path is on the controlled surface. */
export function isControlled(relPath: string): boolean {
  return controlledPattern(relPath) !== undefined
}

/**
 * Workspace-level framework metadata, relative to the workspace. Not a project
 * root, so it is classified separately — but a raw tool rewriting the registry
 * would register a project the read-only UI cannot offer, which is the same
 * bypass the project surface guards.
 */
export const WORKSPACE_CONTROLLED_PATTERNS: readonly string[] = ['.research-os/**']

const WORKSPACE_MATCHERS = WORKSPACE_CONTROLLED_PATTERNS.map((pattern) => ({
  pattern,
  re: globToRegExp(pattern),
}))

/** Whether a workspace-relative path is framework metadata. */
export function isWorkspaceControlled(relPath: string): boolean {
  const rel = normalizeRel(relPath)
  if (rel === null) return false
  return WORKSPACE_MATCHERS.some((item) => item.re.test(rel))
}

/**
 * The controlled surface the kernel itself owns: members a skill may never
 * write, only the kernel (a decision resolution, a stage advance) or a ledger
 * append can. Declared here so `write.ts` does not keep a second copy.
 */
export const KERNEL_OWNED_PATTERNS: readonly string[] = [
  'project.yaml',
  'decisions/**',
  'ledger/**',
  // 编译产物：只有 research_compile 写得出来，模型与 bash 都不该碰。没有这一行时，
  // 它既不在归属表里也不在写通道里，是「谁都管不着」的第三种文件。
  'paper/main.pdf',
]

const KERNEL_OWNED_MATCHERS = KERNEL_OWNED_PATTERNS.map((pattern) => ({
  pattern,
  re: globToRegExp(pattern),
}))

/** The kernel-owned glob a project-relative path matches, when it does. */
export function kernelOwnedPattern(relPath: string): string | undefined {
  const rel = normalizeRel(relPath)
  if (rel === null) return undefined
  return KERNEL_OWNED_MATCHERS.find((item) => item.re.test(rel))?.pattern
}

/** One registered project root: `root` is absolute. */
export interface ProjectRoot {
  readonly id: string
  readonly root: string
}

export type Classification =
  | { readonly kind: 'outside' }
  | { readonly kind: 'free'; readonly rel: string; readonly root: string; readonly project: string }
  | { readonly kind: 'controlled'; readonly rel: string; readonly root: string; readonly project: string; readonly pattern: string }

/**
 * Classify one absolute path against a single project root. A path outside the
 * root is `outside` — the gate never guesses which project a loose file belongs
 * to.
 */
export function classify(root: string, absPath: string): Classification {
  const absolute = resolve(absPath)
  const rel = relative(resolve(root), absolute)
  if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return { kind: 'outside' }
  const pushed = rel.split(sep).join('/')
  const normalized = normalizeRel(pushed)
  if (normalized === null) return { kind: 'outside' }
  const pattern = controlledPattern(normalized)
  const project = normalized.split('/')[0] ?? ''
  return pattern === undefined
    ? { kind: 'free', rel: normalized, root: resolve(root), project }
    : { kind: 'controlled', rel: normalized, root: resolve(root), project, pattern }
}

/**
 * Classify against every registered root, preferring the deepest match so a
 * project nested inside another project's folder is classified by its own
 * rules.
 */
export function classifyAgainst(roots: readonly ProjectRoot[], absPath: string): Classification {
  const absolute = resolve(absPath)
  let best: Classification = { kind: 'outside' }
  let bestLength = -1
  for (const entry of roots) {
    const verdict = classify(entry.root, absolute)
    if (verdict.kind === 'outside') continue
    const root = resolve(entry.root)
    if (root.length > bestLength) {
      best = { ...verdict, project: entry.id }
      bestLength = root.length
    }
  }
  return best
}

/** The fixed denial text; tests assert on it, so it lives here. */
export function denialText(rel: string): string {
  return [
    `受控面只能经框架写入：${rel}`,
    '请用 /<skill> 自然语言 发起，由 research_write_artifact 落盘。',
  ].join('\n')
}
