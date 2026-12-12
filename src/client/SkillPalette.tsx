import { Icon } from './icons.js'
import type { SkillCatalogWire, SkillInfo } from './types.js'

// 三阶段；`any` 表示跨阶段技能（如 /ros-review），排序时排在三阶段之后。
const STAGE_ORDER = ['frame', 'prove', 'present']

const STAGE_LABELS: Record<string, string> = {
  any: '跨阶段',
  frame: '立题',
  prove: '实证',
  present: '成稿',
}

function distance(skill: SkillInfo, stage: string): number {
  if (skill.stage === 'any') return STAGE_ORDER.length + 1
  const at = STAGE_ORDER.indexOf(skill.stage)
  const current = STAGE_ORDER.indexOf(stage)
  if (at < 0 || current < 0) return STAGE_ORDER.length
  return at === current ? -1 : Math.abs(at - current)
}

interface Props {
  skills: SkillCatalogWire | null
  stage: string
  onStart: (skill: string) => void
  onExpand: () => void
}

/**
 * Skill palette: only the human-visible entry points (≤10). Sub-skills stay
 * hidden; the count is shown so the cap is auditable from the UI.
 */
export function SkillPalette({ skills, stage, onStart, onExpand }: Props) {
  const human = [...(skills?.human ?? [])].sort((left, right) => distance(left, stage) - distance(right, stage))
  return (
    <section className="ros-dock-section" id="ros-skills">
      <div className="ros-dock-section-head">
        <span>技能</span>
        <span className="ros-dock-count">{human.length} / 10</span>
      </div>
      {skills === null ? <div className="ros-empty-inline">读取技能目录…</div> : null}
      {skills !== null && human.length === 0 ? <div className="ros-empty-inline">技能目录为空</div> : null}
      {human.map((skill) => {
        const current = skill.stage === stage
        return (
          <button
            key={skill.name}
            type="button"
            className={`ros-skill${current ? ' is-current' : ''}`}
            onClick={() => { onStart(skill.name) }}
            title={skill.description}
          >
            <span className="ros-skill-head">
              <code>{skill.name}</code>
              <span className="ros-skill-stage">{STAGE_LABELS[skill.stage] ?? skill.stage}</span>
              {current ? <span className="ros-skill-now">当前阶段</span> : null}
            </span>
            <span className="ros-skill-desc">{skill.description}</span>
            <span className="ros-skill-meta">
              {skill.delegates.length > 0 ? `子 skill ${String(skill.delegates.length)} 个` : '路由'}
              {skill.outputs.length > 0 ? ` · 产物 ${String(skill.outputs.length)}` : ''}
            </span>
          </button>
        )
      })}
      <div className="ros-dock-foot-row">
        <span>{skills === null ? '' : `隐藏子 skill ${String(skills.sub.length)} 个`}</span>
        <button type="button" className="ros-link-btn" onClick={onExpand}>
          <Icon name="overview" size={12} />
          全屏工作台
        </button>
      </div>
      {skills !== null && skills.errors.length > 0 ? (
        <div className="ros-issue">技能目录问题：{skills.errors.map((item) => `${item.skill}: ${item.reason}`).join('；')}</div>
      ) : null}
    </section>
  )
}
