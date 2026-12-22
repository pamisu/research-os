/**
 * Fixed project scaffold, read-only inventory, and the `other/` bucket.
 *
 * The framework owns the directory names and the manifest schema. Adoption is
 * additive: it creates the fixed directories, copies small unclassified data
 * into `other/files/`, records large data by reference, and never moves,
 * deletes, or rewrites an original file.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { dump, load } from 'js-yaml'
import type { ProjectEntry } from './registry.js'
import { normalizeProjectRoot } from './registry.js'
import { loadLexicon, PROJECT_LEXICON, serializeLexicon } from './kernel/lexicon.js'

export interface StructureReport {
  readonly fixed: boolean
  readonly missing: string[]
}

export interface ScanItem {
  readonly path: string
  readonly type: 'file' | 'symlink'
  readonly size: number
  readonly hash?: string
}

export interface ScanGroup {
  readonly id: string
  readonly path: string
  readonly files: ScanItem[]
  readonly size: number
  readonly copy: boolean
  readonly kind: OtherKind
  readonly sources: readonly string[]
}

export interface ScanReport {
  readonly root: string
  readonly exists: boolean
  readonly empty: boolean
  readonly id?: string
  readonly title?: string
  readonly structure: StructureReport
  readonly known: ScanItem[]
  readonly unclassified: ScanItem[]
  readonly excluded: { path: string; reason: string }[]
  readonly groups: ScanGroup[]
  readonly entries: OtherEntry[]
  readonly errors: string[]
  readonly truncated: boolean
  readonly counts: {
    files: number
    known: number
    unclassified: number
    excluded: number
    copyFiles: number
    externalFiles: number
    bytes: number
    copyBytes: number
  }
}

export type OtherKind = 'markdown' | 'text' | 'table' | 'image' | 'file'
const OTHER_KINDS: readonly OtherKind[] = ['markdown', 'text', 'table', 'image', 'file']

export interface OtherEntry {
  readonly id: string
  readonly title: string
  readonly group?: string
  readonly kind: OtherKind
  readonly path?: string
  readonly sources: readonly string[]
  readonly description: string
  readonly order: number
  readonly external: boolean
  readonly size?: number
  readonly issues: readonly string[]
  readonly missing: boolean
  readonly pending: boolean
}

export interface OtherInvalid {
  readonly index: number
  readonly id?: string
  readonly reason: string
}

export interface OtherState {
  readonly manifest: 'ok' | 'missing' | 'invalid'
  readonly entries: OtherEntry[]
  readonly invalid: OtherInvalid[]
  readonly counts: {
    total: number
    pending: number
    invalid: number
    files: number
  }
}

export interface AdoptionReport {
  readonly version: 1
  readonly project: string
  readonly root: string
  readonly scannedAt: string
  readonly scan: Omit<ScanReport, 'entries'>
  readonly added: number
  readonly errors: string[]
}

export interface AdoptionCheck {
  readonly scan: ScanReport
  readonly other: OtherState
  readonly structure: StructureReport
  readonly unmapped: string[]
  readonly errors: string[]
  readonly pending: number
  readonly pass: boolean
}

/** Fixed directories; no gated file is created as a placeholder. */
export const SCAFFOLD_DIRS = [
  'claims',
  'literature',
  'comparisons',
  'rulings',
  'lessons',
  'experiments',
  'evidence',
  'paper',
  'paper/figures',
  'reviews',
  'ledger',
  'other',
  'other/files',
  'other/assets',
] as const

export const OTHER_INDEX = 'other/index.yaml'
export const OTHER_README = 'other/README.md'
export const MAX_SCAN_FILES = 20_000
export const MAX_COPY_FILE = 16 * 1024 * 1024
export const MAX_HASH_FILE = 4 * 1024 * 1024
export const MAX_COPY_TOTAL = 256 * 1024 * 1024
export const MAX_OTHER_ENTRIES = 500

const EXCLUDED_SEGMENTS = new Set([
  '.git', '.hg', '.svn', 'node_modules', '.venv', 'venv', '__pycache__',
  '.pytest_cache', 'dist', 'build', 'target', '.research-os',
])

const KNOWN_EXACT = new Set([
  'project.yaml',
  'routes.yaml',
  'plan.md',
  'route-card.md',
  // Both README files are written by the framework, not by the researcher: the
  // folder explanation and the session handoff. Classifying them as user data
  // would copy them into `other/files/` and, because the scaffold writes the
  // folder README *after* the first scan, leave every adopted project with one
  // permanently unmapped file — an adoption that can never finish.
  'README.md',
  'handoff.md',
  'claims/claims.yaml',
  'literature/survey.md',
  'literature/novelty.md',
  'literature/search-log.yaml',
  'method/method.md',
  'paper/main.tex',
  'paper/main.pdf',
  'paper/claims-map.yaml',
  'paper/references.bib',
  'paper/venue.yaml',
  'ledger/events.jsonl',
  'rulings/rulings.yaml',
  'lessons/lessons.yaml',
  'evidence/frozen.yaml',
])

const KNOWN_PATTERNS = [
  /^experiments\/[^/]+\/prereg\.yaml$/,
  /^experiments\/[^/]+\/results\.json$/,
  /^experiments\/[^/]+\/verdict\.md$/,
  /^experiments\/[^/]+\/(config\.yaml|run\.py|run\.yaml)$/,
  // Full texts the audit asks the model to keep locally: a paper's text is a
  // contract artefact (quotes are checked against it), not user data to copy.
  /^literature\/text\/.+$/,
  // Old projects may still have these: 图 now lands only in paper/figures/,
  // but a file an older session wrote is still a framework file, not user data.
  /^experiments\/[^/]+\/figures\/.+$/,
  /^reviews\/[^/]+\/(responses\.yaml|comments\.md|review\.md)$/,
  /^decisions\/[^/]+\.yaml$/,
  /^comparisons\/[^/]+\.yaml$/,
  /^paper\/figures\/.+$/,
]

const OTHER_README_TEXT = `# other

这是 Research OS 的固定保留区，用于保存框架无法归类的数据。

- \`index.yaml\` 是唯一清单；AI 只能在这个 schema 内补标题、描述、分组和展示方式。
- \`files/\` 是接管时复制的小文件；\`assets/\` 是 AI 生成的展示资产（png/svg/csv/md）。
- 不要在这里新增顶层目录、HTML/JS、侧栏或第二套 schema。
- 大文件可以只登记 \`sources\`，用 \`external: true\` 标明未复制；原始文件不会被移动或删除。
- 无法展示的条目用 \`kind: file\`，至少保留标题、描述和来源。
`

export const PROJECT_README = 'README.md'

/**
 * What each directory is for, written into the project so it survives a pause.
 *
 * The prompt section is empty when the workspace is paused, and a model that
 * meets `project.yaml` with `stage:` and a `decisions/` directory will edit them
 * like configuration. This file answers "what is this folder" without costing a
 * token per turn, and it stays readable to the human. `README.md` is already in
 * the audit's allowed root documents, so it is not noise.
 */
export const PROJECT_README_TEXT = `# 这个目录是一个科研项目（Research OS）

框架管的是**顺序**：三段各交什么材料、哪一步必须由人点头。文件本身是唯一的真相，界面上的每个数字都是从这里读出来的，所以想改界面上的内容就去改文件。下面这张表说明每个目录是干什么的。

三个阶段：**立题**（交一份方案）、**实证**（交证据）、**成稿**（交论文与汇报）。段内不需要人审批，人可以随时打断改；段与段之间只有两个动作，\`/ros-pass\` 通过、\`/ros-back <理由>\` 回退。

| 目录 / 文件 | 放什么 | 谁能改 |
|---|---|---|
| \`project.yaml\` | 项目身份与当前阶段（\`stage\`） | **只能由人**：\`/ros-pass\`、\`/ros-back\` |
| \`plan.md\` | 唯一的活动方案，带 \`version\`：缺口、洞察、挑战与组件、反例、对照、判据与预算、风险。只写当前这条路线，没有历史节 | 启用时由技能写（\`/ros-frame\`），每改一版 \`version\` 加一 |
| \`handoff.md\` | 会话交接：现在在哪、下一步做什么、哪里还没定。给下一个会话（或下一个模型）接着干；每个阶段门禁都要求它存在且不落后 | 技能写（\`/ros-session\`），任何阶段都写同一份 |
| \`rulings/\` | \`rulings.yaml\`：人说过的话，逐字，每条带一个检查方式；只增不删 | 技能按人原话转录，人可改 |
| \`lessons/\` | \`lessons.yaml\`：每条被放弃的路线一行（route / why / cite / revive_if / salvaged）；产物已删，不是归档区 | 由 \`research_retire\` 写 |
| \`comparisons/\` | 对照卡：常见做法 vs 优秀做法，各带原文一句；\`_targets.yaml\` 固定三篇对照工作 | 启用时由技能写 |
| \`literature/\` | \`survey.md\` 调研结论、\`novelty.md\` 与最近邻的差别、\`search-log.yaml\` 检索记录、\`text/\` 全文抽取 | 启用时由技能写 |
| \`claims/\` | \`claims.yaml\`：一条条可被推翻的主张（状态、证据引用） | 启用时由技能写 |
| \`experiments/\` | 每个实验一个目录：\`prereg.yaml\`、\`results.json\`、\`verdict.md\`、\`run.yaml\` | 由技能写（\`/ros-prove\`）；跑实验用的脚本放 \`other/assets/\` |
| \`evidence/\` | \`frozen.yaml\`：每个可引用数字一行，写明来源、run、种子 | 由技能写（\`/ros-prove\`） |
| \`paper/\` | \`main.tex\`、\`claims-map.yaml\`、\`figures/\` | 启用时由技能写（\`/ros-present\`） |
| \`reviews/\` | 审稿意见 \`review.md\` 与逐条回应 \`responses.yaml\` | 同上 |
| \`ledger/\` | 操作记录（追加写，不改历史） | 框架写 |
| \`other/\` | 放不进上面任何一格的草稿、数据说明、临时脚本 | 随便写；\`other/README.md\` 有规则 |

三条规矩，任何时候都成立：

1. \`stage\`、\`ledger/\` 属于人类，不要自己改——想让项目前进，请人类敲 \`/ros-pass\`。
2. 结论要落在上面这些文件里；聊天记录不算数。
3. 产物里写着 \`based_on_plan\`。方案在任何阶段都能改：写入通道比较内容，内容变了就加版本；立题文档与 claims 按新版重签，实验与冻结表保留原版本，只作溯源。路线确实死了，才写一条教训再用 \`research_retire\` 清退，不打归档标签。

## 和研究者的交流合同

1. 结论先行；区分事实（路径/表号）、推断（依据）、猜测（标明）。
2. 不用"这不代表 X 也不代表 Y"收尾：要么给判决，要么给一个能定案的诊断。
3. 研究者的话分三层：目标/约束必须遵守；领域判断可质疑但需证据；方法猜测可替换，不得当规格执行。
4. 不同意某个判断时，用一行写出来（不同意的点 + 证据），不要沉默照做。
5. 讨论方向时比较可行的做法和代价，说明推荐理由，由研究者决定。操作问题直接答。

> 如果侧栏的 Research OS 是**灰点或黄点**，说明这个工作区没启用、或被人暂停了：此刻没有任何拦截，
> 你可以直接读写任何文件。恢复拦截由人类敲 \`/ros-enable\`（未启用的目录敲 \`/ros-project new …\`）。
（未启用的目录敲 \`/ros-project new …\`）。
`

/**
 * A path the caller asked for that cannot be served.
 *
 * Not every failure is the server's: a traversal attempt or a missing folder is
 * the request's fault. Carrying the status keeps the route honest instead of
 * reporting 500 for "you asked for the wrong path".
 */
export class PathError extends Error {
  constructor(readonly status: 400 | 404, message: string) {
    super(message)
    this.name = 'PathError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toPosix(value: string): string {
  return value.replace(/\\/g, '/')
}

function isInside(parent: string, child: string): boolean {
  return child === parent || child.startsWith(parent.endsWith(sep) ? parent : parent + sep)
}

function slug(value: string, fallback = 'entry'): string {
  const out = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)
  return out === '' ? fallback : out
}

function shortHash(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 8)
}

function isKnown(rel: string): boolean {
  return KNOWN_EXACT.has(rel) || KNOWN_PATTERNS.some((pattern) => pattern.test(rel))
}

function excludedReason(rel: string, skipOther: boolean): string | null {
  const top = rel.split('/')[0]
  if (skipOther && top === 'other') return 'framework other/ bucket'
  const segment = rel.split('/').find((part) => EXCLUDED_SEGMENTS.has(part))
  return segment === undefined ? null : `excluded ${segment}/`
}

async function hashFile(path: string): Promise<string> {
  const hash = createHash('sha256')
  await new Promise<void>((yes, no) => {
    const stream = createReadStream(path)
    stream.on('data', (chunk: string | Buffer) => { hash.update(chunk) })
    stream.on('end', () => { yes() })
    stream.on('error', no)
  })
  return `sha256:${hash.digest('hex')}`
}

function emptyStructure(): StructureReport {
  return { fixed: false, missing: [...SCAFFOLD_DIRS, 'project.yaml', OTHER_INDEX] }
}

/** Check the fixed structure without creating anything. */
export async function structureReport(root: string): Promise<StructureReport> {
  const missing: string[] = []
  for (const dir of SCAFFOLD_DIRS) {
    try {
      if (!(await stat(resolve(root, dir))).isDirectory()) missing.push(dir)
    } catch {
      missing.push(dir)
    }
  }
  try {
    if (!(await stat(resolve(root, 'project.yaml'))).isFile()) missing.push('project.yaml')
  } catch {
    missing.push('project.yaml')
  }
  try {
    if (!(await stat(resolve(root, OTHER_INDEX))).isFile()) missing.push(OTHER_INDEX)
  } catch {
    missing.push(OTHER_INDEX)
  }
  return { fixed: missing.length === 0, missing }
}

/** Write the folder explanation into a project that predates it. Never overwrites. */
export async function ensureProjectReadme(root: string): Promise<boolean> {
  const path = resolve(root, PROJECT_README)
  try {
    await lstat(path)
    return false
  } catch {
    await writeFile(path, PROJECT_README_TEXT, 'utf8')
    return true
  }
}

/** Create the fixed scaffold. Existing files are never overwritten. */
export async function ensureScaffold(
  root: string,
  meta: { id: string; title: string },
): Promise<StructureReport> {
  await mkdir(root, { recursive: true })
  for (const dir of SCAFFOLD_DIRS) await mkdir(resolve(root, dir), { recursive: true })

  const manifest = resolve(root, OTHER_INDEX)
  try {
    await lstat(manifest)
  } catch {
    await writeFile(manifest, 'version: 1\nentries: []\n', 'utf8')
  }

  const otherReadme = resolve(root, OTHER_README)
  try {
    await lstat(otherReadme)
  } catch {
    await writeFile(otherReadme, OTHER_README_TEXT, 'utf8')
  }


  // The field lexicon is a seed, not a rule: the project owns its copy and may
  // replace or delete it. It is fed to the survey stage, where the 15-25 words
  // this project will actually use get chosen.
  const lexicon = resolve(root, PROJECT_LEXICON)
  try {
    await lstat(lexicon)
  } catch {
    const seed = loadLexicon()
    if (seed !== undefined) await writeFile(lexicon, serializeLexicon(seed), 'utf8')
  }

  const project = resolve(root, 'project.yaml')
  try {
    await lstat(project)
  } catch {
    const today = new Date().toISOString().slice(0, 10)
    await writeFile(project, dump({
      schema: 'research-os/v1',
      id: meta.id,
      title: meta.title,
      stage: 'frame',
      created: today,
      updated: today,
    }), 'utf8')
  }

  return structureReport(root)
}

interface WalkState {
  root: string
  skipOther: boolean
  known: ScanItem[]
  unclassified: ScanItem[]
  excluded: { path: string; reason: string }[]
  errors: string[]
  files: number
  bytes: number
  truncated: boolean
}

async function walk(root: string, relDir: string, state: WalkState): Promise<void> {
  if (state.truncated) return
  const dir = relDir === '' ? root : resolve(root, relDir)
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    state.errors.push(`${relDir || '.'}: ${error instanceof Error ? error.message : String(error)}`)
    return
  }
  entries.sort((left, right) => left.name.localeCompare(right.name))
  for (const dirent of entries) {
    if (state.truncated) return
    const rel = relDir === '' ? dirent.name : `${relDir}/${dirent.name}`
    const reason = excludedReason(rel, state.skipOther)
    if (reason !== null) {
      state.excluded.push({ path: rel, reason })
      continue
    }
    if (dirent.isDirectory()) {
      await walk(root, rel, state)
      continue
    }
    if (state.files >= MAX_SCAN_FILES) {
      state.truncated = true
      state.errors.push(`扫描超过 ${String(MAX_SCAN_FILES)} 个文件，已停止`)
      return
    }
    state.files += 1
    const absolute = resolve(root, rel)
    try {
      if (dirent.isSymbolicLink()) {
        // Never follow a symlink during inventory or copy.
        state.unclassified.push({ path: rel, type: 'symlink', size: 0 })
        continue
      }
      if (!dirent.isFile()) continue
      const info = await stat(absolute)
      const item: ScanItem = {
        path: rel,
        type: 'file',
        size: info.size,
        ...(info.size <= MAX_HASH_FILE ? { hash: await hashFile(absolute) } : {}),
      }
      state.bytes += info.size
      if (isKnown(rel)) state.known.push(item)
      else state.unclassified.push(item)
    } catch (error) {
      state.errors.push(`${rel}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

function groupUnclassified(unclassified: readonly ScanItem[]): Map<string, ScanItem[]> {
  const groups = new Map<string, ScanItem[]>()
  for (const item of unclassified) {
    const key = item.path.split('/')[0] ?? item.path
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  return groups
}

function groupKind(files: readonly ScanItem[], path: string): OtherKind {
  if (files.length !== 1 || files[0]?.path !== path) return 'file'
  const extension = extname(path).toLowerCase()
  if (['.md', '.markdown'].includes(extension)) return 'markdown'
  if (['.csv', '.tsv'].includes(extension)) return 'table'
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(extension)) return 'image'
  if (['.txt', '.log'].includes(extension)) return 'text'
  return 'file'
}

function buildGroups(unclassified: readonly ScanItem[]): { groups: ScanGroup[]; entries: OtherEntry[] } {
  const raw = [...groupUnclassified(unclassified).entries()]
    .sort(([left], [right]) => left.localeCompare(right))
  const groups: ScanGroup[] = []
  const entries: OtherEntry[] = []
  let copyBytes = 0
  let order = 10
  for (const [groupPath, files] of raw) {
    const size = files.reduce((sum, file) => sum + file.size, 0)
    const fits = files.every((file) => file.type === 'file' && file.size <= MAX_COPY_FILE)
      && size <= MAX_COPY_TOTAL - copyBytes
    if (fits) copyBytes += size
    const sources = files.map((file) => file.path)
    const id = `${slug(groupPath)}-${shortHash(sources.join('\n'))}`
    const kind = groupKind(files, groupPath)
    const group: ScanGroup = {
      id,
      path: groupPath,
      files,
      size,
      copy: fits,
      kind,
      sources,
    }
    groups.push(group)
    entries.push({
      id,
      title: groupPath,
      group: '接管数据',
      kind,
      ...(fits ? { path: `other/files/${groupPath}` } : {}),
      sources,
      description: `待说明：接管时自动登记 ${String(files.length)} 个未归类文件，原始路径未改动。`,
      order,
      external: !fits,
      size,
      issues: [],
      missing: false,
      pending: true,
    })
    order += 10
  }
  return { groups, entries }
}

/** Read the project metadata used for a scan preview. */
async function projectMeta(root: string | null, fallbackRoot: string): Promise<{ id?: string; title?: string }> {
  if (root === null) return {}
  try {
    const value = load(await readFile(resolve(root, 'project.yaml'), 'utf8'))
    if (!isRecord(value)) return {}
    return {
      ...(typeof value.id === 'string' ? { id: value.id } : {}),
      ...(typeof value.title === 'string' ? { title: value.title } : {}),
    }
  } catch {
    return { id: slug(basename(fallbackRoot), '') || undefined }
  }
}

/** Read-only inventory and preview; this function never writes. */
export async function scanProject(workspacePath: string, rawRoot: string): Promise<ScanReport> {
  const rootInfo = await normalizeProjectRoot(workspacePath, rawRoot)
  const meta = await projectMeta(rootInfo.exists ? rootInfo.absolute : null, rootInfo.absolute)
  const suggested = meta.id ?? (rootInfo.root === '.' ? undefined : basename(rootInfo.root))
  if (!rootInfo.exists) {
    return {
      root: rootInfo.root,
      exists: false,
      empty: true,
      ...(suggested === undefined ? {} : { id: suggested }),
      structure: emptyStructure(),
      known: [],
      unclassified: [],
      excluded: [],
      groups: [],
      entries: [],
      errors: [],
      truncated: false,
      counts: {
        files: 0, known: 0, unclassified: 0, excluded: 0,
        copyFiles: 0, externalFiles: 0, bytes: 0, copyBytes: 0,
      },
    }
  }

  const skipOther = await stat(resolve(rootInfo.absolute, OTHER_INDEX)).then((info) => info.isFile()).catch(() => false)
  const state: WalkState = {
    root: rootInfo.absolute,
    skipOther,
    known: [],
    unclassified: [],
    excluded: [],
    errors: [],
    files: 0,
    bytes: 0,
    truncated: false,
  }
  await walk(rootInfo.absolute, '', state)
  const { groups, entries } = buildGroups(state.unclassified)
  const copyFiles = groups.filter((group) => group.copy).reduce((sum, group) => sum + group.files.length, 0)
  const externalFiles = groups.filter((group) => !group.copy).reduce((sum, group) => sum + group.files.length, 0)
  return {
    root: rootInfo.root,
    exists: true,
    empty: rootInfo.empty,
    ...(suggested === undefined ? {} : { id: suggested }),
    ...(meta.title === undefined ? {} : { title: meta.title }),
    structure: await structureReport(rootInfo.absolute),
    known: state.known,
    unclassified: state.unclassified,
    excluded: state.excluded,
    groups,
    entries,
    errors: state.errors,
    truncated: state.truncated,
    counts: {
      files: state.files,
      known: state.known.length,
      unclassified: state.unclassified.length,
      excluded: state.excluded.length,
      copyFiles,
      externalFiles,
      bytes: state.bytes,
      copyBytes: groups.filter((group) => group.copy).reduce((sum, group) => sum + group.size, 0),
    },
  }
}

function normalizeRelative(root: string, value: string, label: string, requireOther = false): string {
  const clean = toPosix(value.trim())
  if (clean === '' || clean.includes('\0') || isAbsolute(clean)) {
    throw new PathError(400, `${label} must be a relative path`)
  }
  const absolute = resolve(root, clean)
  if (!isInside(root, absolute)) throw new PathError(400, `${label} escapes the project root`)
  const rel = relative(root, absolute).replace(/\\/g, '/')
  if (requireOther && rel !== 'other' && !rel.startsWith('other/')) {
    throw new PathError(400, `${label} must be inside other/`)
  }
  return rel
}

function normalizeOtherEntry(raw: unknown, index: number, root: string): OtherEntry {
  const issues: string[] = []
  const record = isRecord(raw) ? raw : {}
  const rawId = typeof record.id === 'string' ? record.id : ''
  const id = /^[a-z0-9][a-z0-9-]{0,63}$/.test(rawId) ? rawId : `entry-${String(index + 1)}`
  if (id !== rawId) issues.push('id 缺失或非法，已使用回退 id')
  const rawKind = typeof record.kind === 'string' ? record.kind : 'file'
  const kind = (OTHER_KINDS as readonly string[]).includes(rawKind) ? rawKind as OtherKind : 'file'
  if (kind !== rawKind) issues.push(`未知 kind: ${rawKind}`)

  let path: string | undefined
  if (typeof record.path === 'string' && record.path.trim() !== '') {
    try {
      path = normalizeRelative(root, record.path, 'path', true)
    } catch (error) {
      issues.push(error instanceof Error ? error.message : String(error))
    }
  }

  const rawSources = Array.isArray(record.sources)
    ? record.sources
    : typeof record.sources === 'string' ? [record.sources] : []
  const sources: string[] = []
  for (const source of rawSources) {
    if (typeof source !== 'string') continue
    try {
      sources.push(normalizeRelative(root, source, 'source'))
    } catch (error) {
      issues.push(error instanceof Error ? error.message : String(error))
    }
  }

  const external = record.external === true
  if (external && path !== undefined) issues.push('external entry 不能同时设置 path')
  if (path === undefined && sources.length === 0) issues.push('必须有 path 或 sources 之一')
  if (!external && path === undefined && sources.length > 0) {
    // Description-only entries are legal; they just have no inline asset.
  }
  if (external && sources.length === 0) issues.push('external entry 必须有 sources')

  const title = typeof record.title === 'string' && record.title.trim() !== ''
    ? record.title.trim().slice(0, 160)
    : path ?? sources[0] ?? id
  const description = typeof record.description === 'string'
    ? record.description.slice(0, 4000)
    : ''
  const pending = description.trim() === '' || description.includes('待说明')
  const order = typeof record.order === 'number' && Number.isFinite(record.order) ? record.order : index * 10
  const group = typeof record.group === 'string' && record.group.trim() !== ''
    ? record.group.trim().slice(0, 80) : undefined

  return {
    id,
    title,
    ...(group === undefined ? {} : { group }),
    kind,
    ...(path === undefined ? {} : { path }),
    sources,
    description,
    order,
    external,
    ...(typeof record.size === 'number' ? { size: record.size } : {}),
    issues,
    missing: false,
    pending,
  }
}

/** Parse and validate `other/index.yaml`; malformed entries remain visible. */
export async function readOther(root: string): Promise<OtherState> {
  const file = resolve(root, OTHER_INDEX)
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return {
      manifest: 'missing',
      entries: [],
      invalid: [],
      counts: { total: 0, pending: 0, invalid: 0, files: 0 },
    }
  }
  let value: unknown
  try {
    value = load(text)
  } catch (error) {
    return {
      manifest: 'invalid',
      entries: [],
      invalid: [{ index: 0, reason: error instanceof Error ? error.message : String(error) }],
      counts: { total: 0, pending: 0, invalid: 1, files: 0 },
    }
  }
  const rawEntries = isRecord(value) && Array.isArray(value.entries)
    ? value.entries
    : Array.isArray(value) ? value : null
  if (rawEntries === null) {
    return {
      manifest: 'invalid',
      entries: [],
      invalid: [{ index: 0, reason: 'other/index.yaml 缺少 entries 数组' }],
      counts: { total: 0, pending: 0, invalid: 1, files: 0 },
    }
  }
  const entries: OtherEntry[] = []
  const invalid: OtherInvalid[] = []
  const seen = new Set<string>()
  for (const [index, raw] of rawEntries.entries()) {
    if (!isRecord(raw)) {
      invalid.push({ index, reason: 'entry 不是映射' })
      continue
    }
    let entry: OtherEntry
    try {
      entry = normalizeOtherEntry(raw, index, root)
    } catch (error) {
      invalid.push({ index, reason: error instanceof Error ? error.message : String(error) })
      continue
    }
    if (seen.has(entry.id)) {
      const reason = `重复 id: ${entry.id}`
      invalid.push({ index, id: entry.id, reason })
      entry = { ...entry, issues: [...entry.issues, reason] }
    }
    seen.add(entry.id)
    if (entry.issues.length > 0) invalid.push({ index, id: entry.id, reason: entry.issues.join('; ') })
    let missing = false
    if (entry.path !== undefined) {
      try {
        const info = await stat(resolve(root, entry.path))
        missing = !(info.isFile() || info.isDirectory())
      } catch {
        missing = true
      }
    }
    for (const source of entry.sources) {
      try {
        await lstat(resolve(root, source))
      } catch {
        missing = true
      }
    }
    entries.push({ ...entry, missing })
  }
  entries.sort((left, right) => left.order - right.order || left.title.localeCompare(right.title))
  return {
    manifest: 'ok',
    entries,
    invalid,
    counts: {
      total: entries.length,
      pending: entries.filter((entry) => entry.pending).length,
      invalid: invalid.length,
      files: entries.reduce((sum, entry) => sum + Math.max(1, entry.sources.length), 0),
    },
  }
}

function sourceCovers(sources: readonly string[], path: string): boolean {
  return sources.some((source) => path === source || path.startsWith(`${source}/`))
}

async function mergeBaseline(
  root: string,
  existing: readonly OtherEntry[],
  baseline: readonly OtherEntry[],
  errors: string[],
): Promise<{ entries: OtherEntry[]; added: number }> {
  const entries = [...existing]
  let added = 0
  for (const candidate of baseline) {
    const uncovered = candidate.sources.filter((source) => !existing.some((entry) => sourceCovers(entry.sources, source)))
    if (uncovered.length === 0) continue
    const entry: OtherEntry = uncovered.length === candidate.sources.length
      ? candidate
      : {
        ...candidate,
        id: `${candidate.id}-${shortHash(uncovered.join('\n'))}`,
        sources: uncovered,
        size: candidate.size,
      }
    if (entry.path !== undefined && !entry.external) {
      for (const source of entry.sources) {
        const target = resolve(root, 'other/files', source)
        try {
          await mkdir(dirname(target), { recursive: true })
          await copyFile(resolve(root, source), target)
        } catch (error) {
          errors.push(`copy ${source}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    }
    entries.push(entry)
    added += 1
  }
  return { entries, added }
}

async function writeManifest(root: string, entries: readonly OtherEntry[]): Promise<void> {
  const payload = dump({
    version: 1,
    entries: entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      ...(entry.group === undefined ? {} : { group: entry.group }),
      kind: entry.kind,
      ...(entry.path === undefined ? {} : { path: entry.path }),
      ...(entry.external ? { external: true } : {}),
      sources: entry.sources,
      description: entry.description,
      order: entry.order,
      ...(entry.size === undefined ? {} : { size: entry.size }),
    })),
  }, { lineWidth: 120 })
  const file = resolve(root, OTHER_INDEX)
  const temporary = `${file}.tmp-${String(process.pid)}`
  try {
    await writeFile(temporary, payload, 'utf8')
    await rename(temporary, file)
  } catch {
    await writeFile(file, payload, 'utf8')
    try { await unlink(temporary) } catch { /* absent */ }
  }
}

/** Apply the fixed scaffold and baseline other entries. Original files stay in place. */
export async function applyProject(
  workspacePath: string,
  entry: ProjectEntry,
  scan?: ScanReport,
): Promise<{ scan: ScanReport; other: OtherState; added: number; errors: string[]; report: AdoptionReport }> {
  const inventory = scan ?? await scanProject(workspacePath, entry.root)
  if (inventory.truncated) throw new Error('扫描被截断，接管不会写入部分清单；请指定更小的项目子目录')
  const root = (await normalizeProjectRoot(workspacePath, entry.root)).absolute
  await mkdir(root, { recursive: true })
  await ensureScaffold(root, { id: entry.id, title: entry.title ?? entry.id })

  const existing = await readOther(root)
  if (existing.manifest === 'invalid' || existing.invalid.length > 0) {
    throw new Error('other/index.yaml 存在不可解析或非法条目；请先修复它，接管不会覆盖')
  }
  const errors = [...inventory.errors]
  const merged = await mergeBaseline(root, existing.entries, inventory.entries, errors)
  await writeManifest(root, merged.entries)

  const other = await readOther(root)
  const report: AdoptionReport = {
    version: 1,
    project: entry.id,
    root: entry.root,
    scannedAt: new Date().toISOString(),
    scan: {
      root: inventory.root,
      exists: inventory.exists,
      empty: inventory.empty,
      ...(inventory.id === undefined ? {} : { id: inventory.id }),
      ...(inventory.title === undefined ? {} : { title: inventory.title }),
      structure: inventory.structure,
      known: inventory.known,
      unclassified: inventory.unclassified,
      excluded: inventory.excluded,
      groups: inventory.groups,
      errors: inventory.errors,
      truncated: inventory.truncated,
      counts: inventory.counts,
    },
    added: merged.added,
    errors,
  }
  const reportDir = resolve(workspacePath, '.research-os', 'adoption', entry.id)
  await mkdir(reportDir, { recursive: true })
  await writeFile(resolve(reportDir, 'inventory.json'), JSON.stringify(report, null, 2), 'utf8')
  await writeFile(resolve(reportDir, 'report.json'), JSON.stringify(report, null, 2), 'utf8')
  return { scan: inventory, other, added: merged.added, errors, report }
}

/** Recompute adoption completeness from the current files and manifest. */
export async function checkAdoption(
  workspacePath: string,
  entry: ProjectEntry,
): Promise<AdoptionCheck> {
  const scan = await scanProject(workspacePath, entry.root)
  const root = (await normalizeProjectRoot(workspacePath, entry.root)).absolute
  const other = await readOther(root)
  const structure = await structureReport(root)
  const missingEntries = other.entries.filter((item) => item.missing).map((item) => `missing: ${item.id}`)
  const errors = [...scan.errors, ...missingEntries]
  const unmapped = scan.unclassified
    .filter((item) => !other.entries.some((itemEntry) => itemEntry.issues.length === 0 && !itemEntry.missing && sourceCovers(itemEntry.sources, item.path)))
    .map((item) => item.path)
  const pass = !scan.truncated
    && errors.length === 0
    && structure.fixed
    && other.invalid.length === 0
    && other.manifest === 'ok'
    && other.entries.every((item) => !item.missing)
    && unmapped.length === 0
  return { scan, other, structure, unmapped, errors, pending: other.counts.pending, pass }
}

/** Idempotently add missing fixed structure; no inventory and no lifecycle change. */
export async function repairProject(
  workspacePath: string,
  entry: ProjectEntry,
): Promise<{ structure: StructureReport; other: OtherState }> {
  const info = await normalizeProjectRoot(workspacePath, entry.root)
  const structure = await ensureScaffold(info.absolute, { id: entry.id, title: entry.title ?? entry.id })
  return { structure, other: await readOther(info.absolute) }
}

/** Read a small text preview from a project-relative path. */
export async function readProjectFile(
  workspacePath: string,
  entry: ProjectEntry,
  rawPath: string,
): Promise<{ relative: string; absolute: string }> {
  const info = await normalizeProjectRoot(workspacePath, entry.root)
  if (!info.exists) throw new PathError(404, `项目文件夹不存在：${entry.root}`)
  const relativePath = normalizeRelative(info.absolute, rawPath, 'path')
  const absolute = resolve(info.absolute, relativePath)
  const root = await realpath(info.absolute)
  try {
    const actual = await realpath(absolute)
    if (!isInside(root, actual)) throw new PathError(400, 'path escapes the project root')
    return { relative: relativePath, absolute: actual }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { relative: relativePath, absolute }
    throw error
  }
}

/** Resolve an existing path for image/raw serving, checking symlink escapes. */
export async function resolveAssetPath(
  workspacePath: string,
  entry: ProjectEntry,
  rawPath: string,
): Promise<{ relative: string; absolute: string }> {
  const info = await normalizeProjectRoot(workspacePath, entry.root)
  if (!info.exists) throw new PathError(404, `项目文件夹不存在：${entry.root}`)
  const relativePath = normalizeRelative(info.absolute, rawPath, 'path')
  const root = await realpath(info.absolute)
  const actual = await realpath(resolve(info.absolute, relativePath)).catch((error: NodeJS.ErrnoException) => {
    // A missing asset is the caller's mistake, not a server fault.
    if (error.code === 'ENOENT') throw new PathError(404, `${relativePath} not found`)
    throw error
  })
  if (!isInside(root, actual)) throw new PathError(400, 'path escapes the project root')
  const fileInfo = await stat(actual)
  if (!fileInfo.isFile()) throw new PathError(400, 'not a file')
  return { relative: relativePath, absolute: actual }
}
