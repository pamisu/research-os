/**
 * Where a full text comes from when a project wants to reuse one.
 *
 * `research_write_artifact` writes contract files, and `literature/text/<编号>.txt`
 * is one of them: the audit checks every quote in a comparison card or an A-class
 * neighbour against that file, character by character. The text therefore has to
 * end up *inside* the project, but a human should not have to remember where the
 * other copy lives. So `source` accepts three spellings:
 *
 *   - a path (absolute, workspace-relative, or project-relative);
 *   - an arXiv id, looked up in the workspace library and in every registered
 *     project (this project first), because "那篇 2609.30217 我在别的项目里读过"
 *     is how the human says it;
 *   - a PDF either way. The host turns it into text with `pdftotext`, because the
 *     audit reads text and a PDF is a container.
 *
 * Reading across project roots is allowed and always was: the gate guards writes.
 * The copy is still a deliberate act in the target project's armed turn, so
 * isolation stays the default and sharing stays one paper at a time.
 */
import { execFile } from 'node:child_process'
import { readdir, readFile, stat } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { ArtifactError, MAX_ARTIFACT_BYTES } from './write.js'

const run = promisify(execFile)

/** One registered project, absolute root. Same shape the gate uses. */
export interface PaperRoot {
  readonly id: string
  readonly root: string
}

/** `2609.30217`, `2609.30217v2`, `arxiv:2609.30217`, optionally with .txt / .pdf. */
const PAPER_ID = /^(?:arxiv:\s*)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.(txt|pdf))?$/i

interface PaperId {
  readonly id: string
  readonly ext?: 'txt' | 'pdf'
}

/** The arXiv id a `source` string names, or undefined when it is a path. */
export function paperIdOf(raw: string): PaperId | undefined {
  const match = PAPER_ID.exec(raw.trim())
  if (match === null) return undefined
  const id = match[1] as string
  const ext = match[2]?.toLowerCase()
  return ext === undefined ? { id } : { id, ext: ext as 'txt' | 'pdf' }
}

export interface PaperSource {
  /** The text, ready to be written into `literature/text/`. */
  readonly text: string
  /** Absolute path the text came from; the batch path derives the name from it. */
  readonly absolute: string
  /** Where it came from, as a path relative to the project or the workspace. */
  readonly relative: string
  /** Other copies of the same paper that were found and not used. */
  readonly alternatives: readonly string[]
  /** True when the file was a PDF that `pdftotext` turned into text. */
  readonly converted: boolean
}

export interface PaperSourceInput {
  readonly workspacePath: string
  /** Project the copy lands in; its own copies are searched first among projects. */
  readonly targetRoot: string
  readonly roots: readonly PaperRoot[]
  readonly raw: string
}

/** Files whose name carries `id`, in one directory. Missing directories are fine. */
async function filesIn(dir: string, id: string, exts: readonly string[]): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile()
      && entry.name.includes(id)
      && exts.some((ext) => entry.name.toLowerCase().endsWith(ext)))
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((entry) => join(dir, entry.name))
}

/**
 * Every copy of one paper, in the order they should be tried: the workspace
 * library, then the target project, then the other projects in registry order.
 */
export async function findPaperFiles(
  workspacePath: string,
  targetRoot: string,
  roots: readonly PaperRoot[],
  paper: PaperId,
): Promise<string[]> {
  const exts = paper.ext === undefined ? ['.txt', '.pdf'] : [`.${paper.ext}`]
  const ordered = [
    ...roots.filter((root) => root.root === targetRoot),
    ...roots.filter((root) => root.root !== targetRoot),
  ]
  const homes: string[] = [join(workspacePath, 'litlib'), join(workspacePath, 'litlib', 'text')]
  for (const root of ordered) homes.push(join(root.root, 'literature', 'text'))
  for (const root of ordered) homes.push(join(root.root, 'other', 'files'))
  const found: string[] = []
  for (const home of homes) {
    for (const file of await filesIn(home, paper.id, exts)) {
      if (!found.includes(file)) found.push(file)
    }
  }
  return found
}

/** A path relative to the project or workspace when it sits inside one. */
function labelOf(workspacePath: string, targetRoot: string, absolute: string): string {
  for (const base of [targetRoot, workspacePath]) {
    const rel = relative(base, absolute)
    if (rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)) return rel.split(sep).join('/')
  }
  return absolute
}

/** Resolve a path spelling to one existing file. Same order the tool documents. */
async function resolveExisting(workspacePath: string, targetRoot: string, raw: string): Promise<string> {
  const candidates = isAbsolute(raw) ? [resolve(raw)] : [resolve(workspacePath, raw), resolve(targetRoot, raw)]
  for (const candidate of candidates) {
    const info = await stat(candidate).catch(() => null)
    if (info?.isFile() === true) return candidate
  }
  throw new ArtifactError(`source 不存在：${raw}（工作区相对路径、项目相对路径、绝对路径，或 arXiv 编号都行）`)
}

/**
 * Turn a PDF into text with `pdftotext`.
 *
 * Spawning a system tool is the same bargain the LaTeX compile makes: no parser
 * dependency in the package, and a clear error when the tool is absent. The
 * audit reads the text file, so "PDF 我觉得可以" is answered by converting once.
 */
export async function extractPdfText(absolute: string): Promise<string> {
  let stdout: string
  try {
    const result = await run('pdftotext', ['-enc', 'UTF-8', '-nopgbrk', absolute, '-'], {
      maxBuffer: MAX_ARTIFACT_BYTES,
      timeout: 120_000,
    })
    stdout = result.stdout
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      throw new ArtifactError('没装 pdftotext（poppler-utils）：装上再试，或把正文手工存成 txt 后复制。')
    }
    throw new ArtifactError(`pdftotext 转换失败：${basename(absolute)}（${code ?? String(error)}）`)
  }
  if (stdout.trim() === '') {
    throw new ArtifactError(`${basename(absolute)} 没抽出文字：可能是扫描版 PDF，先 OCR，或把正文复制成 txt。`)
  }
  return stdout
}

/** Read the text a `source` argument names, converting a PDF when needed. */
export async function readPaperSource(input: PaperSourceInput): Promise<PaperSource> {
  const raw = input.raw.trim()
  const paper = paperIdOf(raw)
  let absolute: string
  let alternatives: readonly string[] = []
  if (paper !== undefined) {
    let found = await findPaperFiles(input.workspacePath, input.targetRoot, input.roots, paper)
    // "2609.30217.txt" 只是记忆里那个后缀：真只有 PDF 时仍然找得到。
    if (found.length === 0 && paper.ext !== undefined) {
      found = await findPaperFiles(input.workspacePath, input.targetRoot, input.roots, { id: paper.id })
    }
    if (found.length === 0) {
      throw new ArtifactError(`没找到 ${paper.id} 的全文：把它放进工作区或某个项目的 literature/text/、other/files/，或者直接给一个路径。`)
    }
    absolute = found[0] as string
    alternatives = found.slice(1).map((file) => labelOf(input.workspacePath, input.targetRoot, file))
  } else {
    absolute = await resolveExisting(input.workspacePath, input.targetRoot, raw)
  }
  const info = await stat(absolute).catch(() => null)
  if (info === null) throw new ArtifactError(`source 不存在：${raw}`)
  if (info.size > MAX_ARTIFACT_BYTES) {
    throw new ArtifactError(`source 超过 ${String(MAX_ARTIFACT_BYTES)} 字节：${labelOf(input.workspacePath, input.targetRoot, absolute)}`)
  }
  const relative = labelOf(input.workspacePath, input.targetRoot, absolute)
  if (absolute.toLowerCase().endsWith('.pdf')) {
    const text = await extractPdfText(absolute)
    if (Buffer.byteLength(text, 'utf8') > MAX_ARTIFACT_BYTES) {
      throw new ArtifactError(`PDF 抽出的文本超过 ${String(MAX_ARTIFACT_BYTES)} 字节：${relative}`)
    }
    return { text, absolute, relative, alternatives, converted: true }
  }
  const bytes = await readFile(absolute)
  // A binary renamed to .txt would land in the contract surface as garbage that
  // no quote check can read. NUL is the cheap tell.
  if (bytes.includes(0)) {
    throw new ArtifactError(`source 不是文本文件：${relative}（PDF 就用 .pdf，宿主会转；其他格式先转成 txt）`)
  }
  return { text: bytes.toString('utf8'), absolute, relative, alternatives, converted: false }
}

/** A batch is a one-line request: a list of ids/paths, or one directory. */
export interface PaperSources {
  readonly items: readonly PaperSource[]
  /** True when more than one paper is coming, so the caller writes them in a loop. */
  readonly batch: boolean
}

/** One shared library should not be able to fill a project by accident. */
export const MAX_BATCH_PAPERS = 100

/** Commas, semicolons and newlines all read as "and" when someone lists papers. */
const LIST_SEPARATOR = /[\n,，、;；]+/

/** The path part of a `source` that names a directory, if it does. */
async function resolveDirectory(workspacePath: string, targetRoot: string, raw: string): Promise<string | undefined> {
  const candidates = isAbsolute(raw) ? [resolve(raw)] : [resolve(workspacePath, raw), resolve(targetRoot, raw)]
  for (const candidate of candidates) {
    const info = await stat(candidate).catch(() => null)
    if (info?.isDirectory() === true) return candidate
  }
  return undefined
}

/**
 * Every text a `source` argument names.
 *
 * "把 A 项目那一批共享过来" has two honest spellings: list the ids, or name the
 * directory they sit in. Both end up here. A directory contributes its `.txt` and
 * `.pdf` files (PDFs are converted), and the caller writes one contract file per
 * paper so the ledger keeps one row per paper.
 */
export async function readPaperSources(input: PaperSourceInput): Promise<PaperSources> {
  const parts = input.raw.split(LIST_SEPARATOR).map((part) => part.trim()).filter((part) => part !== '')
  if (parts.length === 0) throw new ArtifactError('source 是空的：写编号、路径、目录，或用逗号与换行列出几篇。')
  const items: PaperSource[] = []
  let batch = parts.length > 1
  for (const part of parts) {
    const directory = await resolveDirectory(input.workspacePath, input.targetRoot, part)
    if (directory === undefined) {
      items.push(await readPaperSource({ ...input, raw: part }))
      continue
    }
    batch = true
    const entries = await readdir(directory, { withFileTypes: true })
    const files = entries
      .filter((entry) => entry.isFile() && /\.(txt|pdf)$/i.test(entry.name))
      .map((entry) => join(directory, entry.name))
      .sort((left, right) => left.localeCompare(right))
    if (files.length === 0) {
      throw new ArtifactError(`${labelOf(input.workspacePath, input.targetRoot, directory)} 里没有 .txt 或 .pdf`)
    }
    for (const file of files) items.push(await readPaperSource({ ...input, raw: file }))
  }
  if (items.length > MAX_BATCH_PAPERS) {
    throw new ArtifactError(`一次最多 ${String(MAX_BATCH_PAPERS)} 篇：分几次复制，或只复制你要用的那几篇。`)
  }
  return { items, batch }
}

/** `2609.30217.pdf` becomes `2609.30217.txt`: literature/text/ only holds text. */
export function targetNameOf(absolute: string): string {
  return basename(absolute).replace(/\.pdf$/i, '.txt')
}
