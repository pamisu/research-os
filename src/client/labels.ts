/**
 * Human labels for the workbench.
 *
 * The kernel speaks in contract paths (`literature/survey.md`) because that is
 * the machine API. The human should see "调研结论", "预注册（e1）", "评审意见（r1）".
 * Raw paths stay available in a technical-details disclosure for debugging.
 */
import type { IconName } from './icons.js'
import type {
  ArtifactFile,
  LedgerEvent,
  LiteratureEntry,
  NextAction,
  RunSummary,
} from './types.js'

interface Rule {
  readonly re: RegExp
  readonly label: string
  readonly description: string
}

const RULES: readonly Rule[] = [
  { re: /^plan\.md$/, label: '方案', description: '问题、主张、洞察、挑战与组件、对照、判据与预算' },
  { re: /^literature\/survey\.md$/, label: '调研结论', description: '问题、最强基线、数据/指标、已知局限' },
  { re: /^literature\/novelty\.md$/, label: '查新结论', description: '最近邻 A/B/C、相对增量、可推翻实验' },
  { re: /^literature\/search-log\.yaml$/, label: '检索记录', description: '检索式、命中数、筛选计数' },
  // 旧版合同文件保留只读显示：老项目还有它们，但门禁与本阶段材料只认 plan.md。
  { re: /^route-card\.md$/, label: '路线卡（旧）', description: '旧版路线卡；方案已迁到 plan.md' },
  { re: /^method\/method\.md$/, label: '方法说明（旧）', description: '旧版方法说明；并入 plan.md 的方案小节' },
  { re: /^claims\/claims\.yaml$/, label: '主张账本', description: '可证伪的主张与证据' },
  { re: /^comparisons\/_targets\.yaml$/, label: '对照对象', description: '立题时固定的三篇对照工作' },
  { re: /^comparisons\/([a-z0-9-]+\.yaml)$/, label: '对照卡', description: '常见做法 vs 优秀做法，带原文引文' },
  { re: /^rulings\/rulings\.yaml$/, label: '裁决账', description: '你说过的话，逐字留存，每条带检查方式' },
  { re: /^lessons\/lessons\.yaml$/, label: '教训账', description: '被清退的路线与复活条件（产物已删，不是归档区）' },
  { re: /^evidence\/frozen\.yaml$/, label: '冻结表', description: '每个可引用数字一行：值、来源、run、seed' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/prereg\.yaml$/, label: '预注册', description: '预测、阈值、数据/划分、预算' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/run\.yaml$/, label: '运行记录', description: '命令、环境、输入输出哈希、seed、成本' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/results\.json$/, label: '实验结果', description: '指标、seed、版本、成本' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/verdict\.md$/, label: '实验判决', description: '支持/反驳/不确定 + 归因 + 下一步' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/config\.yaml$/, label: '运行配置', description: '模型、seed、数据、预算' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/run\.py$/, label: '运行脚本', description: '最小可复现脚本' },
  { re: /^experiments\/([a-z0-9][a-z0-9-]*)\/figures\/[^/]+$/, label: '实验图', description: '实验产生的图' },
  { re: /^paper\/main\.tex$/, label: '论文正文', description: 'LaTeX 正文' },
  { re: /^paper\/main\.pdf$/, label: '论文 PDF', description: '编译后的论文' },
  { re: /^paper\/claims-map\.yaml$/, label: '主张—章节映射', description: '每条主张对应哪节/哪张图' },
  { re: /^paper\/references\.bib$/, label: '参考文献', description: 'BibTeX，引用唯一权威' },
  { re: /^paper\/figures\/[^/]+$/, label: '论文图', description: '论文配图' },
  { re: /^reviews\/([a-z0-9][a-z0-9-]*)\/review\.md$/, label: '评审意见', description: '多角色意见、问题清单、最强反对意见' },
  { re: /^reviews\/([a-z0-9][a-z0-9-]*)\/comments\.md$/, label: '审稿问题', description: '拆成原子问题的审稿意见' },
  { re: /^reviews\/([a-z0-9][a-z0-9-]*)\/responses\.yaml$/, label: '逐条回应', description: '每条审稿问题的回应与证据' },
  { re: /^ledger\/events\.jsonl$/, label: '过程记录', description: '谁在什么时候做了什么' },
  { re: /^other\/index\.yaml$/, label: '其他材料清单', description: '框架无法归类的材料' },
  { re: /^other\/assets\/[^/]+$/, label: '其他附件', description: '其他页的图片/表格/文本' },
]

const PATTERN_RULES: readonly Rule[] = [
  { re: /^comparisons\/\*\.yaml$/, label: '对照卡', description: '每个环节的关键对照' },
  { re: /^experiments\/\*\/prereg\.yaml$/, label: '预注册', description: '每个实验的预注册' },
  { re: /^experiments\/\*\/run\.yaml$/, label: '运行记录', description: '每个实验的运行记录' },
  { re: /^experiments\/\*\/results\.json$/, label: '实验结果', description: '每个实验的结果' },
  { re: /^experiments\/\*\/verdict\.md$/, label: '实验判决', description: '每个实验的判决' },
  { re: /^experiments\/\*\/config\.yaml$/, label: '运行配置', description: '每个实验的配置' },
  { re: /^experiments\/\*\/run\.py$/, label: '运行脚本', description: '每个实验的脚本' },
  { re: /^reviews\/\*\/review\.md$/, label: '评审意见', description: '每轮评审' },
  { re: /^reviews\/\*\/responses\.yaml$/, label: '逐条回应', description: '每轮回应' },
  { re: /^reviews\/\*\/comments\.md$/, label: '审稿问题', description: '每轮原子问题' },
  { re: /^paper\/figures\/\*$/, label: '论文图', description: '论文配图' },
  { re: /^experiments\/\*\/figures$/, label: '实验图目录', description: '实验产生的图' },
  { re: /^other\/assets\/\*$/, label: '其他附件', description: '其他页附件' },
]

function withId(label: string, match: RegExpExecArray | null): string {
  const id = match?.[1]
  if (id === undefined || id === '') return label
  const clean = id.replace(/\.yaml$/, '')
  return `${label}（${clean}）`
}

/** Human name for a contract path or a gate pattern. */
export function artifactLabel(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\s*\([^)]*\)\s*$/, '')
  for (const rule of RULES) {
    const match = rule.re.exec(normalized)
    if (match !== null) return withId(rule.label, match)
  }
  for (const rule of PATTERN_RULES) {
    if (rule.re.test(normalized)) return rule.label
  }
  const base = normalized.split('/').filter(Boolean).at(-1) ?? normalized
  return base === '' ? '材料' : base
}

/** One-line human explanation of why a contract file matters. */
export function artifactDescription(path: string): string {
  const normalized = path.replace(/\\/g, '/').replace(/^\.\/+/, '').replace(/\s*\([^)]*\)\s*$/, '')
  for (const rule of RULES) {
    if (rule.re.test(normalized)) return rule.description
  }
  for (const rule of PATTERN_RULES) {
    if (rule.re.test(normalized)) return rule.description
  }
  return '项目里的材料'
}

const PATH_TOKEN = /\b(?:literature|claims|experiments|paper|reviews|comparisons|rulings|lessons|evidence|ledger|other)\/[A-Za-z0-9_./*-]+/g

/** Contract files that sit at the project root and carry no directory. */
const BARE_TOKEN = /\b(?:plan\.md|route-card\.md)\b/g

/**
 * Replace raw contract paths inside a kernel message with human labels.
 * Used for gate details, audit messages and next-action copy.
 */
export function humanizeText(text: string): string {
  return text
    .replace(PATH_TOKEN, (token) => artifactLabel(token.replace(/[.,;:]+$/, '')))
    .replace(BARE_TOKEN, (token) => artifactLabel(token))
}

export interface LaterGroup {
  readonly key: string
  readonly label: string
  readonly count: number
  readonly examples: string[]
}

function laterKey(path: string): { key: string; label: string } {
  if (/\/__pycache__\/|\.py[co]$/.test(path)) return { key: 'cache', label: 'Python 缓存' }
  if (/^experiments\/[^/]+\/outputs\//.test(path)) return { key: 'outputs', label: '实验输出' }
  if (/^experiments\/[^/]+\/figures\//.test(path)) return { key: 'figures', label: '实验图' }
  if (/^experiments\//.test(path)) return { key: 'experiments', label: '实验材料' }
  if (/^paper\//.test(path)) return { key: 'paper', label: '论文材料' }
  if (/^reviews\//.test(path)) return { key: 'reviews', label: '评审材料' }
  if (/^claims\//.test(path)) return { key: 'claims', label: '主张材料' }
  if (/^(comparisons|rulings|lessons)\//.test(path)) return { key: 'frame', label: '立题账本' }
  if (/^literature\//.test(path)) return { key: 'literature', label: '文献材料' }
  if (/^evidence\//.test(path)) return { key: 'evidence', label: '证据材料' }
  return { key: 'other', label: '其他文件' }
}

/** Group later-stage files so the gate can say "实验缓存 2 项" instead of 20 paths. */
export function laterGroups(paths: readonly string[]): LaterGroup[] {
  const groups = new Map<string, { label: string; paths: string[] }>()
  for (const path of paths) {
    const { key, label } = laterKey(path)
    const current = groups.get(key) ?? { label, paths: [] }
    current.paths.push(path)
    groups.set(key, current)
  }
  return [...groups.entries()]
    .map(([key, group]) => ({
      key,
      label: group.label,
      count: group.paths.length,
      examples: group.paths.slice(0, 3).map((path) => path.split('/').filter(Boolean).at(-1) ?? path),
    }))
    .sort((left, right) => right.count - left.count)
}

const AUDIT_LABELS: Record<string, string> = {
  'claim.evidence.unresolved': '主张证据缺失',
  'claim.supported.no_support': '主张与判决矛盾',
  'claim.evidence.literature_unchecked': '文献证据未核验',
  'experiment.id.mismatch': '实验编号不一致',
  'experiment.verdict.missing': '缺少实验判决',
  'prereg.modified': '预注册被修改',
  'prereg.legacy_unfrozen': '旧预注册未冻结',
  'claims_map.claim_missing': '主张映射缺失',
  'claims_map.figure_missing': '映射的图不存在',
  'citation.undefined': '引用不在参考文献',
  'citation.unused': '参考文献未被引用',
  'bib.parse_error': '参考文献格式错误',
  'novelty.ref.unchecked': '最近邻未核验',
  'review.issue.unaddressed': '审稿问题未回应',
  'review.response.pending': '回应尚未完成',
  'review.verdict.inconsistent': '评审结论不一致',
  'run.missing': '缺少运行记录',
  'run.hash_mismatch': '运行哈希不符',
  'run.invalid': '运行记录不合法',
  'run.unchecked': '运行文件未校验',
  'search_log.missing': '缺少检索记录',
  'search_log.invalid': '检索记录不合法',
  'ledger.malformed': '过程记录有坏行',
}

/** Human title for an audit code; the machine code stays available as a tooltip. */
export function auditCodeLabel(code: string): string {
  return AUDIT_LABELS[code] ?? code
}

export function imageFiles(files: readonly ArtifactFile[]): ArtifactFile[] {
  return files.filter((file) => /\.(png|jpe?g|webp|gif|svg)$/i.test(file.path))
}


// ── stage, status and time vocabulary ───────────────────────────────────────

/**
 * 三阶段。旧七个名字也留在这里，因为 ledger 里还留着旧项目的 stage 事件：那句话
 * 描述的是历史，不该因为阶段机改了就被翻译成新名字；但它们只能出现在历史里。
 */
const STAGE_LABELS: Record<string, string> = {
  frame: '立题',
  prove: '实证',
  present: '成稿',
  survey: '立题',
  idea: '立题',
  novelty: '立题',
  plan: '立题',
  experiment: '实证',
  writing: '成稿',
  rebuttal: '成稿',
}

export function stageLabel(stage: string | undefined): string {
  if (stage === undefined || stage === '') return '未开始'
  return STAGE_LABELS[stage] ?? stage
}

const COMPARISON_VERDICT_LABELS: Record<string, string> = {
  'adopt-common': '跟随常见做法',
  'adopt-better': '跟随优秀做法',
  'third-way': '走第三条路',
}

/** 对照卡选择了哪边；未知值是数据问题，原样显示比猜一个更诚实。 */
export function comparisonVerdictLabel(verdict: string | undefined): string {
  if (verdict === undefined || verdict === '') return '未写结论'
  return COMPARISON_VERDICT_LABELS[verdict] ?? verdict
}

const RULING_CHECK_LABELS: Record<string, string> = {
  audit: '审计规则',
  manual: '人工复核',
  missing: '没写检查',
}

export function rulingCheckLabel(kind: string | undefined): string {
  if (kind === undefined || kind === '') return '没写检查'
  return RULING_CHECK_LABELS[kind] ?? kind
}

/** 教训的来源是教训账。人的否决与模型自己的取舍不是一回事。 */
export function lessonByLabel(by: string | undefined): string {
  return by === 'human' ? '你否决' : 'AI 否决'
}

/**
 * 人类通过/回退阶段只有两个动作，都是会话命令。
 *
 * 工作台保留按钮只是为了少打字：按钮复制这一行，不代表界面能替人做决定。
 */
export function passCommand(): string {
  return '/ros-pass'
}

export function backCommand(): string {
  return '/ros-back '
}

const SKILL_LABELS: Record<string, string> = {
  ros: '研究助手',
  'ros-frame': '立题',
  'ros-prove': '实证',
  'ros-present': '成稿',
  'ros-review': '评审',
  // 旧技能名只出现在历史事件里，映射到它当时所属的合并阶段。
  'ros-survey': '立题',
  'ros-idea': '立题',
  'ros-novelty': '立题',
  'ros-plan': '立题',
  'ros-experiment': '实证',
  'ros-writing': '成稿',
  'ros-rebuttal': '成稿',
}

const SKILL_STAGE: Record<string, string> = {
  'ros-frame': 'frame',
  'ros-prove': 'prove',
  'ros-present': 'present',
  'ros-review': 'frame',
  'ros-survey': 'frame',
  'ros-idea': 'frame',
  'ros-novelty': 'frame',
  'ros-plan': 'frame',
  'ros-experiment': 'prove',
  'ros-writing': 'present',
  'ros-rebuttal': 'present',
}

export function skillLabel(skill: string | undefined): string {
  if (skill === undefined || skill === '') return '研究'
  return SKILL_LABELS[skill] ?? skill
}

export function claimStatusLabel(status: string | undefined): string {
  if (status === 'supported') return '已支持'
  if (status === 'refuted') return '已被反驳'
  if (status === 'invalidated') return '已失效'
  if (status === 'pending') return '待验证'
  return '未标状态'
}

export function claimTone(status: string | undefined): 'pass' | 'fail' | 'pending' {
  if (status === 'supported') return 'pass'
  if (status === 'refuted' || status === 'invalidated') return 'fail'
  return 'pending'
}

export function verdictLabel(verdict: string | undefined): string {
  if (verdict === 'support') return '支持'
  if (verdict === 'refute') return '反驳'
  if (verdict === 'uncertain') return '不确定'
  if (verdict === 'mixed') return '部分支持'
  return '未判决'
}

export function verdictTone(verdict: string | undefined): 'pass' | 'fail' | 'pending' | 'neutral' {
  if (verdict === 'support') return 'pass'
  if (verdict === 'refute') return 'fail'
  if (verdict === 'uncertain' || verdict === 'mixed') return 'pending'
  return 'neutral'
}

export function runStatusLabel(run: RunSummary): string {
  if (!run.present) return '运行记录缺失'
  return run.verified ? '运行可复现' : '运行待核对'
}

export function runTone(run: RunSummary): 'pass' | 'fail' | 'pending' {
  if (!run.present) return 'pending'
  return run.verified ? 'pass' : 'fail'
}

/** Human label for a bibliography key or an arXiv/DOI reference. */
export function referenceLabel(ref: string, entries: readonly LiteratureEntry[] = []): string {
  const clean = ref.replace(/^@/, '')
  const entry = entries.find((item) => item.key === clean)
  if (entry !== undefined && entry.title !== '') return entry.title
  if (/^arxiv:/i.test(ref)) return `arXiv ${ref.slice(6)}`
  if (/^doi:/i.test(ref)) return `DOI ${ref.slice(4)}`
  return clean
}

/** "刚刚 / 12 分钟前 / 3 小时前 / 10 月 31 日". */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return iso
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 45) return '刚刚'
  const minutes = Math.round(seconds / 60)
  if (minutes < 45) return `${String(minutes)} 分钟前`
  const hours = Math.round(minutes / 60)
  if (hours < 22) return `${String(hours)} 小时前`
  const days = Math.round(hours / 24)
  if (days < 6) return `${String(days)} 天前`
  return `${String(new Date(at).getMonth() + 1)} 月 ${String(new Date(at).getDate())} 日`
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export interface HumanEvent {
  readonly icon: IconName
  readonly title: string
  readonly detail: string
  readonly actor: '你' | 'AI' | '系统'
  readonly tone: 'pass' | 'fail' | 'pending' | 'neutral'
}

/**
 * Turn a ledger line into a sentence a human can scan.
 *
 * decisions 时代的 `decision.open` / `decision.resolve` 两类事件已删除：旧项目
 * 的 ledger 里可能还留着，它们落到 default 分支原样显示类型名，不会被这段代码
 * 编成一句假的"你批准了"。
 */
export function humanEvent(event: LedgerEvent): HumanEvent {
  const data = asRecord(event.data)
  const actor = event.actor === 'human' ? '你' : event.actor === 'ai' ? 'AI' : '系统'
  const id = asString(data.id)
  const generated = (event.generated ?? []).filter((path) => path !== 'project.yaml')
  switch (event.type) {
    case 'artifact.write': {
      const label = generated[0] === undefined ? '材料' : artifactLabel(generated[0])
      const extra = generated.length > 1 ? `，同时写入 ${String(generated.length - 1)} 个文件` : ''
      return {
        icon: 'file',
        title: `写好「${label}」`,
        detail: `${event.skill === undefined ? '' : `${event.skill} · `}已通过合同校验${extra}`,
        actor,
        tone: 'pass',
      }
    }
    case 'stage.advance':
      return {
        icon: 'chevron',
        title: `进入「${stageLabel(asString(data.to))}」`,
        detail: `从「${stageLabel(asString(data.from))}」通过${event.skill === undefined ? '' : ` · ${event.skill}`}`,
        actor,
        tone: 'pass',
      }
    case 'stage.back':
      return {
        icon: 'back',
        title: `退回「${stageLabel(asString(data.to))}」`,
        detail: asString(data.reason) || `从「${stageLabel(asString(data.from))}」退回`,
        actor,
        tone: 'fail',
      }
    case 'plan.amend':
      return {
        icon: 'info',
        title: `方案改到 v${typeof data.to === 'number' ? String(data.to) : asString(data.to)}`,
        detail: data.from === undefined || data.from === null
          ? '写入通道第一次给方案记版本'
          : `从 v${typeof data.from === 'number' ? String(data.from) : asString(data.from)} 改版；阶段没有移动`,
        actor,
        tone: 'neutral',
      }
    case 'skill.start': {
      const stage = asString(data.stage) || SKILL_STAGE[event.skill ?? ''] || ''
      return {
        icon: 'spark',
        title: `开始「${skillLabel(event.skill)}」`,
        detail: `${stageLabel(stage)}阶段 · ${actor}发起`,
        actor,
        tone: 'neutral',
      }
    }
    case 'guard.deny':
      return {
        icon: 'alert',
        title: '拦截了一次越界写入',
        detail: humanizeText(asString(data.reason) || asString(data.path) || '当前阶段不允许写这个文件'),
        actor,
        tone: 'fail',
      }
    default:
      return { icon: 'info', title: event.type, detail: id === '' ? event.skill ?? '' : id, actor, tone: 'neutral' }
  }
}

export function nextActionKindLabel(kind: NextAction['kind']): string {
  if (kind === 'artifact') return '需要补材料'
  if (kind === 'advance') return '可以推进'
  if (kind === 'review') return '需要评审'
  return '暂无阻塞'
}

export function formatMetric(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 100) return value.toFixed(0)
  if (Math.abs(value) >= 10) return value.toFixed(1)
  if (Math.abs(value) >= 1) return value.toFixed(2)
  return value.toFixed(3)
}
