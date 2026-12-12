# ros-plan-write — 把方案写成一份判断链

## When
方向、缺口、洞察已经想清楚，`ros-frame` 要把它们落成 `plan.md`（`plan/v1`）。
这是立题段的主文件：一份方案、一个版本、只写当前这条路线。

## Do
1. 先读写作卡 `cards/frame-plan.yaml`：它有七节、每节的问法、每节的形状（form 与条数）与一对好坏例。卡里不写字数；七节的顺序就是这一点能过的依据。
   正文按这七节写：缺口、洞察、挑战与组件、反例表、对照、判据与预算、已知风险。
2. frontmatter 一处不落：`version`（从 1 起，改一版加一）、`problem`、`claim`、`baseline`、
   `data`、`metric`、`support_threshold`、`failure_threshold`、`budget`、`stop_condition`、
   `delta`、`falsifier`、`insight`、`literal_reading`、`framing` 与 `framing_note`、
   `explanations`（2–4 条，各带不同预测）、`insight_pins`（押在一条解释上）、
   `challenges`、`components`（每条带 `motivated_by` 与 `counterexample`）、`timebox`。
   跨领域迁移再加 `transfer` 的七问。
3. 判断链要闭合：每条组件由一条挑战逼出来，没有孤儿组件，也没有没人承接的挑战；
   每条解释有一个能让它塌的观测；洞察与缺口不重样。
4. 阈值可判定（数字、比例或明确规则），预算写资源量不写天数。
5. 改版时先清退旧路线（教训先进 `lessons/`），再写新版；正文不留历史节、备选清单、归档区。
   `version` 加一，下游按 `based_on_plan` 自动过期。

## Outputs
`plan.md` 的完整文本，交给父 skill 用 `research_write_artifact` 写入。

## Stop
方案写完即停；门禁与下一步由 `/ros-next` 报。

## Forbidden
- 不在方案里写修改记录、候选清单或“下一步排期”。
- 不写无法判定的阈值，不承诺未实测的效果。
- 不改 `version` 却不改内容，也不改内容却不加 `version`。
