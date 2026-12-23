// Both hosts read one project. Direct mode can save a discussion and propose
// revisions in other/. Both hosts promote drafts through research_write_artifact.
import { assertResearchTarget, readMaterial, stageRewrite } from './reader.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

const home = join(homedir(), 'Research OS')
const hash = text => createHash('sha256').update(text).digest('hex')
const config = '研究项目.json'
const page = '讨论进展.md'
const stages = { frame: '立题', prove: '实证', present: '成稿' }
const verdicts = { support: '支持', refute: '反驳', uncertain: '未定' }

function read(...args) {
  return readMaterial(args)
}

function normal(path, directory = false) {
  let stat
  try { stat = lstatSync(path) } catch (e) {
    if (e.code === 'ENOENT') return false
    throw e
  }
  if (stat.isSymbolicLink() || (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1 || stat.size > 128 * 1024))
    throw Error('工作目录和记录必须使用独立的普通目录或文件')
  return true
}

function folder(alias, create = false) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(alias) || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(alias))
    throw Error('项目别名需要使用字母、数字、下划线或短横线')
  const dir = join(home, alias)
  for (const path of [home, dir]) {
    if (!normal(path, true)) {
      if (!create) throw Error('未连接该项目。也可以直接传入项目路径。')
      mkdirSync(path, { mode: 0o700 })
    }
  }
  return dir
}

async function connect(alias, source, id) {
  if (!source) throw Error('需要研究目录')
  const base = realpathSync(resolve(source))
  const project = await read(base, '--locate', ...id ? [id] : [])
  const dir = folder(alias, true)
  if (inside(project.root, dir) || inside(dir, project.root)) throw Error('本地讨论目录应与科研项目分开')
  const path = join(dir, config)
  const next = JSON.stringify({ source: base, id: project.id, project: project.root }, null, 2) + '\n'
  if (normal(path)) {
    if (readFileSync(path, 'utf8') !== next) throw Error('这个别名已连接其他项目。请换一个别名。')
  } else {
    if (normal(join(dir, page))) throw Error('这里已有未关联的讨论记录，请换一个别名')
    writeFileSync(path, next, { flag: 'wx', mode: 0o600 })
  }
  return { project: project.id, workingDirectory: dir, source: project.root }
}

function inside(root, path) {
  for (let d = resolve(path); ; d = dirname(d)) {
    if (d === resolve(root)) return true
    if (d === dirname(d)) return false
  }
}

async function open(target, id) {
  if (!target.startsWith('@')) {
    const path = resolve(target)
    if (dirname(path) !== home) {
      const project = await read(path, '--locate', ...(id ? [id] : []))
      return { ...project, dir:join(project.root,'other','assets'), shared:true }
    }
    target = '@' + basename(path)
  }
  const dir = folder(target.slice(1))
  const path = join(dir, config)
  if (!normal(path)) throw Error('缺少本地项目连接')
  const saved = JSON.parse(readFileSync(path, 'utf8'))
  const active = await read(saved.source, '--locate', saved.id)
  if (active.root !== saved.project || active.id !== saved.id || id && active.id !== id ||
    inside(active.root, dir) || inside(dir, active.root)) throw Error('项目位置或编号已变化，请先核对工作目录')
  return { ...active, dir }
}

async function state(project) {
  const shared = join(project.root,'other','assets','research-discussion.md')
  const available = normal(dirname(dirname(shared)),true) && normal(dirname(shared),true)
  const path = project.shared ? shared : join(project.dir, page)
  const local = (!project.shared || available) && normal(path) ? readFileSync(path, 'utf8') : ''
  const text = local || (!project.shared && available && normal(shared) ? readFileSync(shared,'utf8') : '')
  const snapshot = (await read(project.root, '--snapshot')).snapshot
  const revision = hash(JSON.stringify([project.root, path, snapshot, text]))
  const match = /^<!-- source:([a-f0-9]{64}) -->\r?\n/.exec(text)
  return { path, revision, snapshot, body: text.slice(match?.[0].length ?? 0).trimEnd(), stale: !!text && match?.[1] !== snapshot }
}

function comparisons(experiment) {
  return experiment.matched?.map((row, i) => {
    if (row.warning) return row
    const [left, right] = row.误报.map(value => Number(value.split('/')[0]))
    const sameDirection = row.检出数之差 * (left - right) > 0
    return {
      ...row, 查询分组: ['--pair', experiment.id, String(i + 1)],
      竞争解释: sameDirection
        ? '检出和误报一起变化。仅调整报警门槛也可能产生这个现象。先比较相同误报水平，再用只改结构的对照判断机制。'
        : undefined,
    }
  })
}

async function start(project) {
  const before = await state(project)
  const info = await read(project.root)
  if ((await state(project)).revision !== before.revision) throw Error('读取期间材料变动，请重新接手')
  const plan = info['plan.md']
  const handoff = info['handoff.md']
  const experiments = info.recentExperiments.map(e => ({
    实验: e.id, 原判: verdicts[e.verdict] ?? e.verdict, 依据方案: e.judged, 观察: e.explanation,
    按方法顺序配对的动作数: comparisons(e),
    核对: [e.resultCheck, ...e.warnings],
  }))
  return {
    项目: project.id, 目录: project.root, 阶段: stages[info['project.yaml'].stage],
    方案版本: plan?.version, 研究问题: plan?.problem, 当前主张: plan?.claim,
    研究者原话节选: info['rulings/rulings.yaml'], 最近实验: experiments, 共用数据的实验: info.sharedDatasets,
    上次交接: handoff && { 时间: handoff.at, 已做到: handoff.progress, 待核对: handoff.open, 当时建议: handoff.previousSuggestion },
    本地讨论: before.body && !before.stale ? clip(before.body) : null,
    记录位置: project.shared ? '项目内 other/assets/research-discussion.md，两端共用' : '独立目录，保存仅影响本地',
    提醒: [...info.warnings, ...before.stale ? ['原项目或讨论记录已变化。已隐藏旧讨论，可以用 --note 回查。'] : []],
    需辨明适用范围的工作区说明: project.review.length ? { 文件: project.instructionFile, 节选: project.review } : undefined,
    保存讨论所需版本: project.dir ? before.revision : undefined,
  }
}

function clip(text) {
  return text.length > 5000 ? text.slice(0, 5000) + '\n（节选，请用 --note 查看完整记录）' : text
}

// The first pass deliberately withholds previous recommendations, including
// the model's diagnosis. Return the researcher's constraints and measured
// comparisons. The second pass uses the normal view to check prior decisions.
async function explore(project, args) {
  const [experiment, pointer] = args
  if (args.length > 2) throw Error('请给出实验编号和指标组，或省略两者查看问题')
  const original = await state(project)
  const info = await read(project.root)
  const evidence = pointer ? await read(project.root, '--compare', experiment, pointer)
    : experiment ? await read(project.root, '--experiment', experiment) : null
  if ((await state(project)).revision !== original.revision) throw Error('分析期间项目已变化，请重新读取')
  return {
    项目: project.id, 研究问题: info['plan.md']?.problem,
    研究者原话节选: info['rulings/rulings.yaml'], 共用数据的实验: info.sharedDatasets,
    实验索引: info.recentExperiments.map(e => ({ 实验: e.id, 原判: verdicts[e.verdict] ?? e.verdict, 问题: e.question, 成对结果: comparisons(e) })),
    指定实验: evidence && { 来源: evidence.result, 方案版本: evidence.resultPlan, 原判: evidence.verdict,
      核验: evidence.resultCheck, 原始对照: evidence.comparison ?? comparisons(evidence), 注意: evidence.warnings },
    提醒: info.warnings,
    提示: '这一步省略了上次建议和讨论。先据观察寻找不同解释。提出建议前再读普通接手视图，核对当前选择、已做的尝试和约束。',
  }
}

// Compare and swap one Markdown page. Never accept a destination path from the model.
async function remember(project, revision) {
  if (!project.dir || !/^[a-f0-9]{64}$/.test(revision ?? '')) throw Error('请先在已连接的工作目录里接手项目，使用返回的版本保存')
  const contents = readFileSync(0, 'utf8').replace(/^\uFEFF/, '').trim()
  if (!contents || contents.includes('\0') || contents.includes('<!-- source:') || Buffer.byteLength(contents) > 64000)
    throw Error('需要一份有效的 Markdown 讨论记录')
  if (project.shared) {
    if ((await state(project)).revision !== revision) throw Error('项目已变化，请重新接手')
    for (const dir of [dirname(project.dir),project.dir]) if (!normal(dir,true)) mkdirSync(dir,{mode:0o700})
  }
  const lock = join(project.dir, '.saving')
  const temp = join(project.dir, '.' + randomUUID() + '.tmp')
  writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 })
  try {
    const old = await state(project)
    if (revision !== old.revision) throw Error('原项目或讨论记录已经更新，请重新读取并保留对方的修改')
    const text = '<!-- source:' + old.snapshot + ' -->\n' + contents + '\n'
    writeFileSync(temp, text, { flag: 'wx', mode: 0o600 })
    if ((await state(project)).revision !== revision) throw Error('材料在保存时发生变化，请重新读取')
    renameSync(temp, old.path)
    return { saved: old.path, revision: (await state(project)).revision }
  } finally {
    try { unlinkSync(temp) } catch {}
    unlinkSync(lock)
  }
}

async function main([target = '.', op, ...args]) {
  if (target.startsWith('--')) return main(['.', target, ...(op ? [op, ...args] : [])])
  if (target === 'connect' && args.length >= 1 && args.length <= 2) return connect(op, ...args)
  const project = await open(target, op === '--project' ? args[0] : undefined)
  if (op === '--draft' || op === '--save') {
    assertResearchTarget(realpathSync('.'))
    assertResearchTarget(project.shared ? project.root : project.dir)
  }
  if (!op || op === '--project' && args.length === 1) return start(project)
  if (op === '--explore') return explore(project, args)
  if (op === '--pair' && /^[1-8]$/.test(args[1]) && [2, 3].includes(args.length)) {
    const [id, ordinal, group] = args
    const info = await read(project.root, '--experiment', id)
    const entry = info.matched?.[Number(ordinal) - 1]
    if (!entry || entry.warning) throw Error('缺少已核对的配对结果，请用 --experiment 查看当前实验')
    return read(project.root, '--pair', id, '/metrics/pooled_action_level', ...entry.methods, ...(group ? [group] : []))
  }
  if (op === '--save' && args.length === 1) return remember(project, args[0])
  if (op === '--draft' && args.length === 2) {
    if (!project.shared) throw Error('独立目录的原件只读。请在项目原目录启动迁移。')
    const contents = readFileSync(0,'utf8').replace(/^\uFEFF/,'')
    if ((await state(project)).revision !== args[1]) throw Error('原项目已经变化，请重读')
    return stageRewrite(project.root,args[0],contents)
  }
  if (op === '--note' && !args.length) {
    const { stale, body } = await state(project)
    return { stale, body }
  }
  return read(project.root, op, ...args)
}
try {
  console.log(JSON.stringify(await main(process.argv.slice(2)), null, 2))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
