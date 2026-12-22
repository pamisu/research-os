# ros-plan-write — 把方案写成一份判断链

## When
方向、缺口、洞察已经想清楚，`ros-frame` 要把它们落成 `plan.md`（`plan/v1`）。
这是立题段的主文件：一份方案、一个版本、只写当前这条路线。

## Do
1. 先读写作卡 `cards/frame-plan.yaml`：它有七节、每节的问法、每节的形状（form 与条数）与一对好坏例。卡里不写字数；七节的顺序就是这一点能过的依据。
   正文按这七节写：缺口、洞察、挑战与组件、反例表、对照、判据与预算、已知风险。
2. frontmatter 一处不落：`version`（写入通道管：新方案从 1 起，内容变了自动加一）、`problem`、`claim`、`baseline`、
   `data`、`metric`、`support_threshold`、`failure_threshold`、`budget`、`stop_condition`、
   `delta`、`falsifier`、`insight`、`literal_reading`、`framing` 与 `framing_note`、
   `explanations`（2–4 条，各带不同预测）、`insight_pins`（押在一条解释上）、
   `challenges`、`components`（每条带 `motivated_by` 与 `counterexample`）、`timebox`。
   跨领域迁移再加 `transfer` 的七问。
3. 判断链要闭合：每条组件由一条挑战逼出来，没有孤儿组件，也没有没人承接的挑战；
   每条解释有一个能让它塌的观测；洞察与缺口不重样。
4. 阈值可判定（数字、比例或明确规则），预算写资源量不写天数。
5. 改版时直接写新版；正文不留历史节、备选清单、归档区。写入通道比较新旧内容，内容变了
   把 `version` 加一并记一条 `plan.amend`；内容没变不升版。不用自己写 `version`，也不用先清退旧路线。
   改完把立题段的调研、查新、对照卡与 `claims/claims.yaml` 按新版重签（内容没变就只改 `based_on_plan`）；
   实验与 `evidence/frozen.yaml` 保留产生它们时的版本，只作溯源。

## Outputs
`plan.md` 的完整文本，交给父 skill 用 `research_write_artifact` 写入。

## Stop
方案写完即停；门禁与下一步由 `/ros-next` 报。

## Forbidden
- 不在方案里写修改记录、候选清单或“下一步排期”。
- 不写无法判定的阈值，不承诺未实测的效果。
- 不手改 `version`：版本由写入通道加，模型写进去的版本会被通道覆盖。
