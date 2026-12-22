/**
 * Compile `paper/main.tex`.
 *
 * Narrow on purpose: one fixed working directory, one fixed entry file, shell
 * escape disabled, a timeout, and the last errors extracted. It replaces an
 * external plugin's tool so the writing stage does not depend on another
 * package being installed — and it writes `paper/main.pdf`, which is a contract
 * artifact, so the ledger gets a row.
 */
import { execFile, spawnSync } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { safeAppend } from './ledger.js'
import { bumpRevision } from './state-cache.js'

const run = promisify(execFile)

export type LatexEngine = 'latexmk' | 'pdflatex' | 'xelatex' | 'lualatex'

/** Engines in preference order: latexmk drives the passes itself. */
export const ENGINE_ORDER: readonly LatexEngine[] = ['latexmk', 'pdflatex', 'xelatex', 'lualatex']

/** Whether one engine answers `--version`. */
export function engineAvailable(engine: LatexEngine): boolean {
  try {
    const result = spawnSync(engine, ['--version'], { timeout: 5000, stdio: 'ignore' })
    return result.error === undefined && result.status === 0
  } catch {
    return false
  }
}

/** The first engine installed, or `undefined`. */
export function detectEngine(preferred?: string): LatexEngine | undefined {
  if (preferred !== undefined && ENGINE_ORDER.includes(preferred as LatexEngine)) {
    const engine = preferred as LatexEngine
    return engineAvailable(engine) ? engine : undefined
  }
  return ENGINE_ORDER.find((engine) => engineAvailable(engine))
}

export interface CompileInput {
  readonly root: string
  readonly ubuntu?: boolean
  readonly engine?: LatexEngine
  readonly timeoutMs?: number
  readonly project?: string
  readonly skill?: string
}

export interface CompileResult {
  readonly ok: boolean
  readonly engine: LatexEngine
  readonly exitCode: number
  readonly errors: string[]
  readonly logTail: string
  readonly pdfBytes?: number
}

/** Pull the lines a human would act on out of a TeX log. */
export function latexErrors(output: string): string[] {
  const errors: string[] = []
  for (const line of output.split('\n')) {
    const trimmed = line.trim()
    if (/^!/.test(trimmed) || /^.*:\d+: /.test(trimmed)) {
      if (trimmed.length > 0 && trimmed.length < 400) errors.push(trimmed)
    }
  }
  return [...new Set(errors)].slice(0, 20)
}

function argsFor(engine: LatexEngine): string[] {
  const common = ['-interaction=nonstopmode', '-file-line-error', '-no-shell-escape']
  return engine === 'latexmk' ? ['-pdf', '-interaction=nonstopmode', '-halt-on-error', 'main.tex'] : [...common, 'main.tex']
}

export async function compileLatex(input: CompileInput): Promise<CompileResult> {
  const paperDir = join(input.root, 'paper')
  const tex = await stat(join(paperDir, 'main.tex')).catch(() => null)
  if (tex === null) throw new Error('paper/main.tex 不存在')
  if (input.ubuntu && (process.platform !== 'win32' || !input.engine))
    throw Error('通过 WSL 编译时，请在 Windows 上明确指定 Ubuntu 中的 TeX 引擎。')
  const engine = input.engine ?? detectEngine()
  if (engine === undefined) {
    throw new Error('没有可用的 LaTeX 引擎（找过 latexmk / pdflatex / xelatex / lualatex）；装 TeX Live 或把引擎放进 PATH')
  }

  const timeout = input.timeoutMs ?? 180_000
  let output = ''
  let exitCode = 0
  // latexmk resolves cross-references by itself; the plain engines need two passes.
  const passes = engine === 'latexmk' ? 1 : 2
  for (let pass = 0; pass < passes; pass += 1) {
    try {
      // The login shell picks up TinyTeX's PATH. Keep arguments out of shell source.
      const args = input.ubuntu
        ? ['-d','Ubuntu','--exec','bash','-lc','exec "$@"','ros-tex',engine,...argsFor(engine)]
        : argsFor(engine)
      const result = await run(input.ubuntu ? 'wsl.exe' : engine, args, {
        cwd: paperDir, timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true,
      })
      output += `${result.stdout}\n${result.stderr}`
      exitCode = 0
    } catch (error) {
      const failed = error as { stdout?: string; stderr?: string; code?: number; killed?: boolean }
      output += `${failed.stdout ?? ''}\n${failed.stderr ?? ''}`
      exitCode = typeof failed.code === 'number' ? failed.code : 1
      if (failed.killed === true) {
        throw new Error(`编译超时（${String(timeout / 1000)}s）；检查是否有交互式提示或死循环`)
      }
      break
    }
  }

  const errors = latexErrors(output)
  const pdf = await stat(join(paperDir, 'main.pdf')).catch(() => null)
  const ok = exitCode === 0 && pdf !== null && pdf.size > 0
  if (ok) {
    bumpRevision()
    await safeAppend(input.root, {
      type: 'artifact.write',
      actor: 'ai',
      ...(input.project === undefined ? {} : { project: input.project }),
      ...(input.skill === undefined ? {} : { skill: input.skill }),
      generated: ['paper/main.pdf'],
      data: { kind: 'compile', engine, bytes: pdf.size, ...(input.ubuntu ? { platform: 'WSL Ubuntu' } : {}) },
    }).catch(() => null)
  }
  const tail = output.split('\n').filter((line) => line.trim() !== '').slice(-12).join('\n')
  return {
    ok,
    engine,
    exitCode,
    errors,
    logTail: tail,
    ...(pdf === null ? {} : { pdfBytes: pdf.size }),
  }
}
