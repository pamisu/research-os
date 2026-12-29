/**
 * Instrumented runs: the machine writes the manifest, not the model.
 *
 * `run.yaml` used to be hand-written prose about a run. A cost of 0.00 and a
 * hash copied from an old run were indistinguishable from a real measurement.
 * This module runs the command and writes the part of the manifest a model
 * cannot know: when it started, how long it took, what it exited with, which
 * inputs went in and which files came out, with their digests.
 *
 * Only fresh execution reports can supply seeds for this invocation.
 */
import { spawn } from 'node:child_process'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { dump, load } from 'js-yaml'
import { fileSha256 } from './hash.js'
import { permitsSeeds, readRulings } from './records.js'
import { freezePrereg } from './write.js'
import { appendEvent } from './ledger.js'
import { reportedSeeds, RUN_PATH } from './run.js'
import { bumpRevision } from './state-cache.js'

/** How much of a command's output is kept in the reply. The manifest keeps none. */
const MAX_OUTPUT_CHARS = 4000

export interface ExecuteRunInput {
  readonly project: string
  readonly experiment: string
  readonly command: string
  readonly skill?: string
  /** Wall-clock limit; the process is killed past it and the run is recorded as timed out. */
  readonly timeoutSeconds?: number
  /** Substrate notes the caller knows: model name, image digest, benchmark commit. */
  readonly substrate?: Readonly<Record<string, string>>
}

export interface ExecuteRunResult {
  readonly experiment: string
  readonly command: string
  readonly exitCode: number
  readonly wallSeconds: number
  readonly timedOut: boolean
  readonly stdout: string
  readonly stderr: string
  readonly inputs: readonly { readonly path: string; readonly sha256: string }[]
  readonly outputs: readonly { readonly path: string; readonly sha256: string }[]
}

export class RunError extends Error {
  readonly status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Files a run normally consumes; only those that exist are declared. */
const INPUT_CANDIDATES = ['config.yaml', 'run.py', 'prereg.yaml']
/** Files a run normally produces. Missing ones are simply not declared. */
const OUTPUT_CANDIDATES = ['results.json', 'verdict.md']

// An earlier run may have left both files in place. A successful shell exit
// alone does not make those files products of the new command.
async function outputStamp(path: string) {
  const info = await stat(path, { bigint: true }).catch(() => null)
  return info?.isFile() ? [info.ino, info.size, info.mtimeNs, info.ctimeNs].join('/') : null
}

async function hashRows(root: string, dir: string, names: readonly string[]): Promise<{ path: string; sha256: string }[]> {
  const rows: { path: string; sha256: string }[] = []
  for (const name of names) {
    const relative = `${dir}/${name}`
    const info = await stat(resolve(root, relative)).catch(() => null)
    if (info === null || !info.isFile()) continue
    const hashed = await fileSha256(root, relative)
    if (hashed.ok !== true || hashed.sha256 === undefined) continue
    rows.push({ path: relative, sha256: hashed.sha256 })
  }
  return rows
}

/** Run one command and write the machine half of `experiments/<id>/run.yaml`. */
export async function executeRun(root: string, input: ExecuteRunInput): Promise<ExecuteRunResult> {
  const experiment = input.experiment.trim()
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(experiment)) {
    throw new RunError('experiment 必须是 experiments/<id> 里的 id：小写字母、数字、连字符')
  }
  const command = input.command.trim()
  if (command === '') throw new RunError('command 不能为空：要跑的就是它')
  const dir = `experiments/${experiment}`
  const hasPrereg = (await stat(resolve(root, `${dir}/prereg.yaml`)).catch(() => null)) !== null
  if (!hasPrereg) throw new RunError(`先写 ${dir}/prereg.yaml：预注册是承诺，跑之前要有`, 409)

  const prereg: unknown = load(await readFile(resolve(root, dir, 'prereg.yaml'), 'utf8'))
  if (!isRecord(prereg)) throw new RunError('预注册格式无效，未启动实验。')
  const planned = prereg.seeds === undefined ? 1 : prereg.seeds
  if (typeof planned !== 'number' || !Number.isSafeInteger(planned) || planned < 1) {
    throw new RunError('预注册 seeds 必须是正整数，未启动实验。')
  }
  if (planned > 1 && !permitsSeeds(await readRulings(root), prereg.seed_permit, experiment, planned)) {
    throw new RunError(`实验 ${experiment} 计划使用 ${planned} 个种子，预注册缺少匹配的有效 seed_permit，未启动实验。`, 409)
  }
  await freezePrereg(root, experiment)
  const inputs = await hashRows(root, dir, INPUT_CANDIDATES)
  const path = RUN_PATH(experiment)
  const previousStamp = await outputStamp(resolve(root, path))
  const prior = await Promise.all(OUTPUT_CANDIDATES.map(name => outputStamp(resolve(root,dir,name))))
  const timeoutSeconds = Math.min(Math.max(input.timeoutSeconds ?? 3600, 1), 24 * 3600)
  const startedAt = new Date()
  const started = Date.now()
  const child = spawn(command, {
    cwd: root,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  })
  let stdout = ''
  let stderr = ''
  child.stdout?.on('data', (chunk: Buffer) => { stdout = (stdout + chunk.toString('utf8')).slice(-MAX_OUTPUT_CHARS) })
  child.stderr?.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString('utf8')).slice(-MAX_OUTPUT_CHARS) })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    child.kill('SIGKILL')
  }, timeoutSeconds * 1000)
  const exitCode = await new Promise<number>((resolveExit) => {
    child.on('error', () => resolveExit(127))
    child.on('close', (code) => resolveExit(code ?? (timedOut ? 124 : 1)))
  })
  clearTimeout(timer)
  const wallSeconds = Number(((Date.now() - started) / 1000).toFixed(2))

  const after = await Promise.all(OUTPUT_CANDIDATES.map(name => outputStamp(resolve(root,dir,name))))
  const updated = OUTPUT_CANDIDATES.filter((_,i) => after[i] !== null && prior[i] !== after[i])
  const outputs = await hashRows(root, dir, updated)

  const previous = await readFile(resolve(root, path), 'utf8').catch(() => null)
  let previousDoc: Record<string, unknown> = {}
  if (previous !== null) {
    try {
      const parsed: unknown = load(previous)
      if (isRecord(parsed)) previousDoc = parsed
    } catch {
      // A broken manifest is replaced by this run's facts; the audit said so already.
    }
  }
  if (previousStamp === await outputStamp(resolve(root, path))) {
    delete previousDoc.seed
    delete previousDoc.seeds
    delete previousDoc.seed_permit
    delete previousDoc.trial
  }
  if (updated.includes('results.json')) {
    const raw = await readFile(resolve(root, dir, 'results.json'), 'utf8')
    let result: unknown
    try { result = JSON.parse(raw) } catch { /* audit reports invalid output */ }
    if (isRecord(result) && result.experiment === experiment) {
      const seeds = reportedSeeds(result)
      if (seeds.length && previousDoc.seeds === undefined) previousDoc.seeds = seeds
      if (typeof result.seed_permit === 'string') previousDoc.seed_permit = result.seed_permit
    }
  }
  const previousCost = isRecord(previousDoc.cost) ? previousDoc.cost : {}
  const machine = {
    written_by: 'research_run',
    planned_seeds: planned,
    ran_at: startedAt.toISOString(),
    wall_seconds: wallSeconds,
    timeout_seconds: timeoutSeconds,
    timed_out: timedOut,
    substrate: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      ...input.substrate,
    },
  }
  const record: Record<string, unknown> = {
    ...previousDoc,
    ...(planned > 1 ? { seed_permit: prereg.seed_permit } : {}),
    version: 1,
    experiment,
    command,
    started_at: startedAt.toISOString(),
    exit_code: exitCode,
    wall_seconds: wallSeconds,
    inputs,
    outputs,
    // The interpreter that ran the command is the runner's; the project's own
    // versions are kept when the manifest already named them.
    versions: isRecord(previousDoc.versions)
      ? previousDoc.versions
      : { node: process.version, platform: process.platform },
    cost: { ...previousCost, wall_seconds: Math.round(wallSeconds), machine_reported: true },
    machine,
  }
  if (exitCode !== 0) {
    record.failures = [
      {
        reason: timedOut
          ? `超时 ${String(timeoutSeconds)} 秒，进程被 SIGKILL`
          : `命令退出码 ${String(exitCode)}${stderr.trim() === '' ? '' : `：${stderr.trim().split('\n').slice(-1)[0] ?? ''}`}`,
      },
    ]
  } else {
    delete record.failures
  }
  await mkdir(dirname(resolve(root, path)), { recursive: true })
  await writeFile(resolve(root, path), dump(record, { lineWidth: 120 }), 'utf8')
  bumpRevision()
  await appendEvent(root, {
    type: 'run.execute',
    actor: 'ai',
    project: input.project,
    ...(input.skill === undefined ? {} : { skill: input.skill }),
    generated: [path],
    data: {
      experiment,
      command,
      exit_code: exitCode,
      wall_seconds: wallSeconds,
      timed_out: timedOut,
      inputs: inputs.map((row) => row.path),
      outputs: outputs.map((row) => row.path),
    },
  }).catch(() => undefined)

  return {
    experiment,
    command,
    exitCode,
    wallSeconds,
    timedOut,
    stdout,
    stderr,
    inputs,
    outputs,
  }
}
