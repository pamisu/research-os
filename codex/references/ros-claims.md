# ros-claims — 可证伪的主张账本

## When
`plan.md` 已定稿，`ros-frame` 需要把方案里的判断写成可被推翻的 `claims/claims.yaml`。

## Do
1. 从路线卡的主张拆出 1–5 条 claim，每条：
   - `id`（c1、c2…）
   - `text`：一句话、可证伪、含范围（“在 X 数据上，Y 机制相对 Z 基线在指标 M 上……”）
   - `status`: `pending`（未实测前不允许写 supported）
   - `scope`：适用条件/边界（必填）
   - `evidence`：先留空数组；实验完成后再填 `{kind: experiment, ref: experiments/e1/verdict.md}`
     （ref 必须是存在的 `experiments/<id>/...`；不确定就留空，不要写未来实验）
   - `kill_condition`：什么结果会让这条主张作废（必填）
2. 每条 claim 必须能对应到路线卡的支持/失败阈值；对不上的删掉或改写。
3. 不把方法模块名当主张；不写“我们提出 X 框架”这类无判别内容的句子。
4. 交父 skill 用 `research_write_artifact` 写入（schema `claims/v1`）。

## Outputs
`claims/claims.yaml` 文本。

## Stop
claims 完成即停。

## Forbidden
- 不写 `status: supported`（没有实验证据）。
- 不写不可证伪的主张。
- 不引用未读过的论文作为 evidence。
