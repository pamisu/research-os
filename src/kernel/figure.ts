/**
 * Figures: the binary and text materials that carry evidence.
 *
 * Contract text goes through `writeArtifact` (schema + style). A figure is not
 * a contract document — a PNG has no schema — but it lands on the same
 * controlled surface, so it needs the same two guarantees: the path must be one
 * of the figure directories, and the write must be recorded. This module owns
 * that second channel; the permit check stays with the tool.
 */
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { safeAppend } from './ledger.js'
import { ArtifactError, MAX_ARTIFACT_BYTES } from './write.js'
import { bumpRevision } from './state-cache.js'

/** Bigger than a contract file: a figure may be a real plot, not prose. */
export const MAX_FIGURE_BYTES = 16 * 1024 * 1024

const FIGURE_PATHS: readonly RegExp[] = [
  /^paper\/figures\/[A-Za-z0-9._-]+\.(png|svg|pdf|csv|md|json|jpe?g|webp)$/,
]

/** Whether a project-relative path is a figure slot. */
export function isFigurePath(path: string): boolean {
  return FIGURE_PATHS.some((re) => re.test(path))
}

export interface WriteFigureInput {
  readonly path: string
  readonly bytes: Buffer
  readonly project?: string
  readonly skill?: string
  readonly source?: string
}

export interface WriteFigureResult {
  readonly path: string
  readonly bytes: number
  readonly sha256: string
}

/**
 * Write one figure. Existing symlinks and directories are refused, the file is
 * replaced atomically, and the ledger row carries the digest so a figure can be
 * matched to the run that produced it.
 */
export async function writeFigure(root: string, input: WriteFigureInput): Promise<WriteFigureResult> {
  const path = input.path.trim().replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (!isFigurePath(path)) {
    throw new ArtifactError(
      `不是图的落地位置：${path}（图只落 paper/figures/<名字>.<png|svg|pdf|csv|md|json>；实证段不出图）`,
    )
  }
  if (input.bytes.length === 0) throw new ArtifactError('图的内容为空')
  if (input.bytes.length > MAX_FIGURE_BYTES) {
    throw new ArtifactError(`图超过 ${String(MAX_FIGURE_BYTES / 1024 / 1024)} MB`)
  }

  const absolute = resolve(root, path)
  try {
    const info = await lstat(absolute)
    if (info.isSymbolicLink()) throw new ArtifactError(`${path} 是符号链接，拒绝写入`, 409)
    if (info.isDirectory()) throw new ArtifactError(`${path} 是目录`, 409)
  } catch (error) {
    if (error instanceof ArtifactError) throw error
    // ENOENT is the normal create path.
  }

  const sha256 = createHash('sha256').update(input.bytes).digest('hex')
  await mkdir(dirname(absolute), { recursive: true })
  const temporary = `${absolute}.tmp-${String(process.pid)}`
  try {
    await writeFile(temporary, input.bytes)
    await rename(temporary, absolute)
  } catch (error) {
    await unlink(temporary).catch(() => undefined)
    throw new ArtifactError(`写入 ${path} 失败：${error instanceof Error ? error.message : String(error)}`, 500)
  }
  bumpRevision()

  const ledgerError = await safeAppend(root, {
    type: 'artifact.write',
    actor: 'ai',
    ...(input.project === undefined ? {} : { project: input.project }),
    ...(input.skill === undefined ? {} : { skill: input.skill }),
    generated: [path],
    data: {
      kind: 'figure',
      bytes: input.bytes.length,
      sha256,
      ...(input.source === undefined ? {} : { source: input.source }),
    },
  })
  if (ledgerError !== null) {
    // The file is on disk; report the bookkeeping failure rather than pretend.
    throw new ArtifactError(`图已写入 ${path}，但 ledger 失败：${ledgerError}`, 500)
  }
  return { path, bytes: input.bytes.length, sha256 }
}

/** Read a source file the caller wants to copy into the figures directory. */
export async function readFigureSource(
  projectRoot: string,
  workspacePath: string,
  raw: string,
): Promise<{ bytes: Buffer; relative: string }> {
  const absolute = isAbsolute(raw) ? resolve(raw) : resolve(workspacePath, raw)
  const info = await stat(absolute).catch(() => null)
  if (info === null || !info.isFile()) throw new ArtifactError(`source 不存在：${raw}`)
  if (info.size > MAX_FIGURE_BYTES) throw new ArtifactError(`source 超过 ${String(MAX_FIGURE_BYTES / 1024 / 1024)} MB`)
  const inside = relative(resolve(projectRoot), absolute)
  const relativeToProject = inside.startsWith('..') || isAbsolute(inside) ? raw : inside.replace(/\\/g, '/')
  return { bytes: await readFile(absolute), relative: relativeToProject }
}

/** Decode base64 with a clear error instead of silently writing garbage. */
export function decodeBase64(raw: string): Buffer {
  const cleaned = raw.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) throw new ArtifactError('contentBase64 不是合法 base64')
  const bytes = Buffer.from(cleaned, 'base64')
  if (bytes.length === 0) throw new ArtifactError('contentBase64 解码为空')
  return bytes
}

export { MAX_ARTIFACT_BYTES }
