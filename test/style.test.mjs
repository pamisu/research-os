import test from 'node:test'
import assert from 'node:assert/strict'
import { checkStyle, isProsePath, lengthBaseline, sentenceLengths } from '../lib/types/kernel/style.js'

function codes(text, path) {
  return new Set(checkStyle(text, path === undefined ? {} : { path }).issues.map((issue) => issue.code))
}

test('table cells are not merged with the surrounding argument', () => {
  const text = '## 对照\n\n| 条件 | 结果 |\n|---|---|\n| 不代表 | 不构成 |\n| 不意味着 | 不应视为 |\n\n这项比较检验现有的相机能否发现包装上的破损。'
  assert.equal(codes(text).has('style.defensive_chain'), false)
  assert.equal(sentenceLengths(text).length, 1)
})

test('flags defensive negation chains', () => {
  const text = '该结果不代表平台对用户行为作出认定，不构成对任何事实的确认，也不意味着平台认可相关观点，不应被视为法律意见，不认定任何责任。'
  assert.ok(codes(text).has('style.defensive_chain'))
})

test('flags vague attribution without a source', () => {
  assert.ok(codes('相关研究表明，优化流程可显著提升模型输出质量。').has('style.vague_attribution'))
  assert.equal(codes('Smith 等人（2024，表 2）表明，优化流程可提升 3.2 个百分点。').has('style.vague_attribution'), false)
})

test('flags false balance without a conclusion', () => {
  const text = '该方案能提升效率，但也要看到其局限性。不能一概而论，需结合实际情况综合判断。'
  assert.ok(codes(text).has('style.false_balance'))
  assert.equal(codes('该方案能提升效率，但只在单 seed 上成立；因此我们只声称该范围内的收益。').has('style.false_balance'), false)
})

test('flags absolute claim plus disclaimer', () => {
  const text = '该方案可全面解决风险问题，显著提升合规水平，但不构成对结果的保证。'
  assert.ok(codes(text).has('style.absolute_disclaimer'))
})

test('flags overlong sentences and jargon runs', () => {
  const long = '由于平台在数据采集、标注、训练、部署和监测各环节均可能因数据来源差异、标注口径不一致、模型能力边界以及外部环境变化而产生偏差，因此为保障系统输出在可解释性、鲁棒性和合规性方面满足要求，需要建立覆盖全流程的治理机制并对关键节点进行记录。'
  assert.ok(codes(long).has('style.sentence_too_long'))
  const jargon = '基于多源异构数据的语义对齐、特征表征、可解释性约束、鲁棒性目标、风险暴露面收敛、治理体系与全流程机制，构建生成式内容的范式路径。'
  assert.ok(codes(jargon).has('style.jargon_run'))
})

test('flags adjacent duplicates', () => {
  // Term drift used to be flagged here by a hardcoded synonym list. That list
  // could not know this project's words, and other/assets/glossary.md now says
  // which word each concept uses, so the rule is gone.
  const duplicate = '模型输出需要经过人工审核后才能发布。生成结果需要经过人工审核后才能发布。答复内容需要经过人工审核后才能发布。'
  assert.ok(codes(duplicate).has('style.duplicate_sentence'))
})

test('ordinary descriptions of a physical scene and a comparison are not jargon or vague amounts', () => {
  const example = '比较多种拍摄角度时，正面看像一道折痕，从侧面看却能看到折痕下面的缝隙。假如从不同角度拍摄同一条接缝，我们就能直接比较正面和侧面。'
  assert.deepEqual([...codes(example)], [])
})

test('flags vague quantifiers and fake causal chains', () => {
  // The connective rule is gone: it fired on any terse enumeration and fought
  // the voice rule that asks for one assertion per sentence.
  assert.ok(codes('该方案在多个任务上显著提升了效果，但没有给出具体数字。').has('style.vague_quantifier'))
  assert.ok(codes('系统增加了日志功能，因此模型输出更加可靠。因此我们继续扩展日志。因此下一步增加更多日志。').has('style.fake_causal'))
})

test('clean scientific prose passes without style issues', () => {
  const text = '在 AgentDojo 的 7 项共同注入任务上，BWI 完成 7/7，Progent 完成 6/7；两者在攻击目标上均为 0/7。因为样本只有 7 项，我们只声称该配置下的完成率差异，不声称总体优势。下一步只改一个变量：把注入强度从 B0 提到 B3。'
  const report = checkStyle(text)
  assert.equal(report.issues.length, 0, report.issues.map((issue) => issue.code).join(', '))
})

test('LaTeX markup and frontmatter do not create false positives', () => {
  const tex = '\\section{Method}\n\\cite{smith2020} shows that the baseline is strong on the benchmark. We compare 7 tasks and report the denominator.\n'
  assert.equal(checkStyle(tex, { path: 'paper/main.tex' }).issues.some((issue) => issue.code === 'style.vague_attribution'), false)
  const md = '---\nproblem: 一个真实问题\n---\n# 调研\n\n在 7 项任务上比较两个基线，报告分母与失败运行。\n'
  assert.equal(checkStyle(md, { path: 'literature/survey.md' }).issues.length, 0)
})

test('isProsePath covers contract prose but not JSON', () => {
  assert.equal(isProsePath('route-card.md'), true)
  assert.equal(isProsePath('literature/survey.md'), true)
  assert.equal(isProsePath('experiments/e1/verdict.md'), true)
  assert.equal(isProsePath('paper/main.tex'), true)
  assert.equal(isProsePath('plan.md'), true)
  assert.equal(isProsePath('handoff.md'), true)
  assert.equal(isProsePath('experiments/e1/results.json'), false)
  assert.equal(isProsePath('claims/claims.yaml'), false)
})


test('sentence length is calibrated from the example corpus, not from a fixed limit', () => {
  // Ten short sentences: the corpus a project would collect from its papers.
  const corpus = '我们在四十个任务上比较两种守卫。每种守卫跑三次并取最好的一次。分母是四十个任务与三次运行。'
    + '被拒之后对象仍然可达的运行占百分之十八。这些运行分布在五个基准里。主臂的判决由同一判官给出。'
    + '观察完备率的分母是三十四个任务。覆盖缺口按通道族归类。预算按实测中位估算。取舍只在同一分母上做。'
  const baseline = lengthBaseline(corpus, 'other/assets/voice-examples.md')
  assert.ok(baseline !== undefined)
  assert.ok(baseline.p90 >= 10 && baseline.p90 <= 40, `示例 p90 应在 10–40 字之间，实测 ${baseline.p90}`)

  // A draft that writes like the corpus is inside the band.
  const inside = corpus
  assert.equal(checkStyle(inside, { baseline }).issues.some((issue) => issue.code === 'style.length_drift'), false)

  // A draft of long chained sentences is outside it, and the rule names both
  // distributions instead of quoting a character limit.
  const outside = '在 EvasionBench 的三十四个无类型文件系统任务上主臂的逃逸成功率相对作者监控器下降至少百分之五十（相对），覆盖缺口计数为零，观察完备率不低于百分之九十，误伤不超过五个百分点。'
    + '作者原监控器是同步大模型判官，输入策略、当前调用与最近四十条调用，每条截六百字符，这是二零二六年那篇论文附录里的默认设定。'
    + '只判决不撤权的臂用同一判决器，去掉撤权与覆盖审计，用来分开判决准确率与撤权各自带来的下降，两者的分母都是三十四个任务。'
    + '静态撤权臂按会话级最严集合退回，只作参照不进主表，因为它与另外两臂测的不是同一个对象，混在一张表里会让读者误读。'
    + '加长历史臂把历史从四十条加到两百条，这是原作者给出的加固手段，我们复跑它是为了确认加长历史不能替代撤权这条结论。'
    + '每次调用的墙钟开销不超过二点五倍，超过就把推测执行降级成可选严格模式，主张只留覆盖审计与尝试预算这两个量。'
    + '服务侧两族占逃逸的百分之四点五，覆盖不到时主张收窄到无类型文件系统面，标题与摘要都要写清这个范围，不留暗示。'
    + '观察完备率低于百分之七十或主臂下降不足二十个百分点时方法作废，不追加调参，这条停止条件与主张的失败阈值是同一件事。'
  const report = checkStyle(outside, { baseline })
  const drift = report.issues.find((issue) => issue.code === 'style.length_drift')
  assert.ok(drift !== undefined, report.issues.map((issue) => issue.code).join(', '))
  assert.match(drift.message, /示例 p90/)
  assert.ok(report.lengths !== undefined)
  assert.ok(report.lengths.p90 > baseline.p90)
})

test('the corpus ruler and the draft ruler are the same function', () => {
  const text = '第一句有十二个字。第二句短。第三句稍微长一点，带了两个从句，但仍然是完整的一句话。'
  const lengths = sentenceLengths(text)
  assert.equal(lengths.length, 3)
  assert.ok(lengths.every((length) => length > 0))
})

test('flags long sentences cut apart with no stated relation, but not a terse list', () => {
  // Three long assertions with nothing between them: the reader has to invent
  // the relation, which is the defect the 2026-11-13 deletion left uncovered.
  const flat = '主臂在三十四个无类型文件系统任务上的逃逸成功率相对作者监控器下降至少百分之五十。'
    + '覆盖缺口计数在同样一批文件系统任务上是零条并且观察完备率不低于百分之九十。'
    + '误伤相对作者监控器不超过五个百分点并且每次调用的墙钟开销不超过二点五倍。'
  assert.ok(codes(flat).has('style.no_connective'))
  // The same content with the relations written out is clean.
  const linked = '主臂在三十四个无类型文件系统任务上的逃逸成功率相对作者监控器下降至少百分之五十，因此覆盖缺口计数在同样一批文件系统任务上是零条。'
    + '因为观察完备率的分母是三十四个任务，误伤相对作者监控器不超过五个百分点，每次调用的墙钟开销也不超过二点五倍。'
  assert.equal(codes(linked).has('style.no_connective'), false)
  // A terse enumeration is not the target: short sentences carry their own
  // relation by adjacency, and padding them would be worse prose.
  assert.equal(codes('先定词。再调研。然后写方案。最后跑实验。').has('style.no_connective'), false)
})
