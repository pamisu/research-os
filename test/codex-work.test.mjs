import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, symlinkSync, rmSync, readdirSync, appendFileSync, linkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'

const cli = resolve('codex/work.mjs')
function sample(t) {
  const home = mkdtempSync(join(tmpdir(), 'research-work-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const base = join(home, '研究 项目')
  const root = join(base, 'research', 'prove-ready')
  cpSync('evals/fixtures/prove-ready', root, { recursive: true })
  const dir = join(home, 'Research OS', 'example')
  mkdirSync(join(base, '.research-os'))
  const registry = join(base, '.research-os/registry.yaml')
  const register = (projects) => writeFileSync(registry, JSON.stringify({projects}))
  register([{ id: 'prove-ready', root: 'research/prove-ready', lifecycle: 'active' }])
  const run = (args, input, cwd = home) => spawnSync(process.execPath, [cli, ...args], {
    cwd, input, encoding: 'utf8', env: { ...process.env, USERPROFILE: home, HOME: home },
  })
  const ok = (args, input, cwd) => {
    const r = run(args, input, cwd)
    assert.equal(r.status, 0, r.stderr)
    return JSON.parse(r.stdout)
  }
  const fail = (args, input) => assert.equal(run(args, input).status, 1)
  const connect = () => ok(['connect', 'example', base, 'prove-ready'])
  return { home, base, root, dir, register, ok, fail, connect }
}
function fingerprint(root) {
  const paths = readdirSync(root, {recursive:true, withFileTypes:true})
  return paths.map(x => x.name + (x.isFile() ? createHash('sha256').update(readFileSync(join(x.parentPath,x.name))).digest('hex') : '')).sort()
}

test('resume an external project, preserve one discussion across sessions, refuse stale edits and keep source unchanged', t => {
  const {base, root, dir, ok, fail, connect} = sample(t)
  writeFileSync(join(base,'AGENTS.md'), '简单基线解释收益时停止。\n')
  const before = fingerprint(base)
  assert.equal(connect().source, root)
  assert.equal(connect().workingDirectory, dir)
  const start = ok([],undefined,dir)
  assert.equal(start.项目, 'prove-ready')
  assert.equal(start.阶段, '实证')
  assert.equal(start.需辨明适用范围的工作区说明.节选[0].line, 1)
  assert.equal(start.本地讨论, null)
  assert.match(ok([base]).记录位置, /两端共用/)
  const issued = start.保存讨论所需版本
  const text = '# 研究进展\n\n缺少同一组样本上的对照。'
  const saved = ok(['@example','--save',issued], text)
  assert.equal(ok(['@example']).本地讨论, text)
  const independent = ok(['@example','--explore'])
  assert.equal(independent.研究问题, start.研究问题)
  assert.deepEqual(independent.研究者原话节选, start.研究者原话节选)
  assert.doesNotMatch(JSON.stringify(independent), /缺少同一组样本上的对照|当时建议|当前主张/)
  fail(['@example','--save',issued], '过时建议')
  fail([base,'--save',issued], '不能写入项目')
  const after = ok(['@example','--save',saved.revision], '已重新比较两种解释')
  assert.equal(ok(['@example','--note']).body, '已重新比较两种解释')
  assert.equal(ok(['--note'],undefined,dir).body, '已重新比较两种解释')
  assert.deepEqual(readdirSync(dir).sort(), ['讨论进展.md','研究项目.json'].sort())
  assert.deepEqual(fingerprint(base), before)
  appendFileSync(join(root,'plan.md'),'\n改变了内容但没有改版本\n')
  assert.equal(ok(['@example']).本地讨论, null)
  assert.equal(ok(['@example','--note']).stale, true)
  fail(['@example','--save',after.revision], '过时')
  assert.match(readFileSync(saved.saved,'utf8'), /已重新比较/)
})

test('direct project sessions share one page and dry-run migration never writes to contracts', t => {
  const {root,base,ok,fail,connect} = sample(t)
  const before = fingerprint(base)
  const summary = ok([root,'--rebuild'])
  assert.ok(summary.current.some(item=>item.file==='plan.md'))
  assert.ok(ok([root,'--rebuild','1']).items.length)
  assert.deepEqual(fingerprint(base),before)
  const state = ok([root])
  const plan = readFileSync(join(root,'plan.md'),'utf8')
  ok([root,'--save',state.保存讨论所需版本],'需要先比较两个原因')
  assert.equal(ok([base]).本地讨论,'需要先比较两个原因')
  assert.match(readFileSync(join(root,'other/assets/research-discussion.md'),'utf8'),/先比较两个原因/)
  const version=ok([root]).保存讨论所需版本
  const args=[root,'--draft','plan.md',version]
  fail([root,'--draft','rulings/rulings.yaml',version],'伪造裁决')
  fail([root,'--draft','../plan.md',version],'越界')
  fail([root,'--legacy','other/assets/../../private.md'])
  ok(args,plan+'\n改写后的讨论\n')
  assert.equal(readFileSync(join(root,'plan.md'),'utf8'),plan)
  assert.ok(ok([root,'--rebuild']).current.find(f=>f.file==='plan.md').draft)
  fail(args,'意外覆盖')
  connect()
  fail(['@example','--draft','plan.md',version],'别名模式禁止')
})

test('registration rejects ambiguous, inactive, mismatched, redirected and unsafe sources', t => {
  const {root, base, dir, home, register, connect, fail} = sample(t)
  fail(['connect','../x',base])
  connect()
  const entry = { id: 'prove-ready', root: 'research/prove-ready' }
  register([entry, { id: 'p', root: 'research/p' }])
  fail([base])
  register([{...entry, lifecycle: 'paused'}])
  fail(['@example'])
  register([{...entry, id: 'x'}])
  fail([base])
  register([{...entry,root:'../outside'}])
  fail([base])
  symlinkSync(root,join(base,'external'),'junction')
  register([{...entry, root: 'external'}])
  fail([base])
  register([entry])
  const outside = join(home, 'out')
  writeFileSync(outside, 'untouched')
  linkSync(outside, join(dir, '讨论进展.md'))
  fail(['@example'])
  assert.equal(readFileSync(outside,'utf8'), 'untouched')
})

test('section selection handles Chinese headings, nested content, truncation and fenced examples', t => {
  const {base,root,ok,fail} = sample(t)
  const file = 'other/assets/设计.md'
  mkdirSync(join(root,'other/assets'),{recursive:true})
  writeFileSync(join(root,file),'# 标题\n## 6. 分析\n### 6.5 设计\n正文\n~~~\n### 6.6 例子\n~~~\n#### 细节\n细节内容\n### 6.6 结束\n下一节')
  const section = ok([base,'--section',file,'6.5'])
  assert.deepEqual([section.from,section.to,section.continueAt],[3,9,null])
  assert.match(section.lines.join(),/细节内容/)
  assert.doesNotMatch(section.lines.join(),/下一节/)
  appendFileSync(join(root,file),'\n## 7. 现状\n'+'正文\n'.repeat(100))
  assert.equal(ok([base,'--section',file,'7']).continueAt,72)
  fail([base,'--section','other/assets/../secret.md','6.5'])
  fail([base,'--section','other/assets/credentials.json','6.5'])
  fail([base,'--section',file,'6.50'])
  fail([base,'AGENTS.md'])
})

test('paired measurements use the selected comparison and exact subgroup denominator', t => {
  const {root, ok, fail} = sample(t)
  const stats = (hits, fp) => ({n:100, positives:20, negatives:80, tpr_at_1fpr:hits/20, fpr_at_1fpr:fp/80})
  const data = { experiment:'e1', metrics:{
    pooled_action_level:{ a:stats(16,2), b:stats(19,5), c:stats(1,1) },
    pooled_per_condition:{ a:{fpr:{test:0.25}}, b:{fpr:{test:0}} },
    matched_comparisons:{ a_vs_b:{delta_tpr_at_1fpr_pp:-15}, a_vs_c:{delta_tpr_at_1fpr_pp:0} }
  },denominators:{positives:20,negatives:80,actions_test:8,positives_test:0}}
  const stamp = () => {
    const raw = JSON.stringify(data)
    const path = 'experiments/e1/results.json'
    writeFileSync(join(root,path),raw)
    writeFileSync(join(root,'experiments/e1/run.yaml'),JSON.stringify({experiment:'e1',exit_code:0,
      outputs:[{path,sha256:createHash('sha256').update(raw).digest('hex')}]}))
  }
  stamp()
  const args = [root,'--pair','e1','/metrics/pooled_action_level','a','b']
  const all = ok(args).comparison
  const matched = ok([root,'--experiment','e1']).matched
  assert.deepEqual(matched[0].检出, ['16/20', '19/20'])
  assert.deepEqual(matched[0].误报, ['2/80', '5/80'])
  assert.equal(matched[0].检出数之差, -3)
  assert.match(matched[1].warning, /不符/)
  assert.equal(all.byCondition, undefined)
  Object.assign(data.denominators, { actions_other:92, positives_other:20 })
  Object.assign(data.metrics.pooled_per_condition.a, { recall:{other:0.8}, fpr:{test:0.25,other:0} })
  Object.assign(data.metrics.pooled_per_condition.b, { recall:{other:0.95}, fpr:{test:0,other:5/72} })
  stamp()
  const groups = ok(args).comparison.byCondition
  const options = ok([root, '--explore', 'e1']).指定实验.原始对照
  const call = options[0].查询分组
  assert.match(options[0].竞争解释, /报警门槛/)
  assert.equal(options[1].查询分组, undefined)
  assert.deepEqual(ok([root,...call]).comparison.byCondition, groups)
  fail([root, '--pair', 'e1', '2'])
  assert.match(groups.table[2], /other.*16\/20.*19\/20/)
  assert.match(groups.table[3], /test.*—.*2\/8.*0\/8/)
  data.metrics.pooled_per_condition.a.recall.other = 0.9
  stamp()
  assert.equal(ok(args).comparison.byCondition, undefined)
  const exploration = ok([root,'--explore','e1','/metrics/pooled_action_level'])
  assert.match(exploration.指定实验.原始对照.table.join(), /0.8/)
  assert.doesNotMatch(JSON.stringify(exploration), /explanation|previousSuggestion/)
  assert.match(all.table[2],/16\/20.*19\/20.*-3 个/)
  assert.match(all.limits[0],/5.00 个百分点/)
  assert.match(all.warnings.join(),/实际误报率/)
  const sub = ok([...args,'test']).comparison
  assert.deepEqual([sub.positives,sub.negatives],[0,8])
  assert.match(sub.table[2],/2\/8.*0\/8/)
  assert.match(sub.limits[0],/0.00 个百分点/)
  assert.equal(sub.table.length,3)
  fail([...args,'unknown'])
  fail([...args.slice(0,-1),'a'])
  data.metrics.pooled_action_level.a.tpr_at_1fpr=0.802
  stamp()
  assert.doesNotMatch(ok(args).comparison.table[2],/16\/20/)
  data.denominators.actions_test=200
  stamp()
  fail([...args,'test'])
  data.metrics.pooled_action_level.b.negatives=75
  stamp()
  fail(args)
  writeFileSync(join(root,'experiments/e1/results.json'),'{}')
  assert.equal(ok([root,'--experiment','e1']).matched, undefined)
  fail(args)
})
