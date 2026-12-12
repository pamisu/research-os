# Skill vs 单 prompt：A/B 协议（待执行）

**目的**：给“每个新增人类可见 skill 至少相对‘无 skill/单 prompt’ 基线证明增量，
否则合并或隐藏”这条验收一个可执行的测法。三阶段（`frame`/`prove`/`present`）之后，
这条验收只看一个新的比较单位：**立题段的一次交付**（`plan.md` 及其上游产物）。

**当前状态：未执行。** 本文档定义协议、提供可复用的评分脚本（`scripts/grade-run.mjs`），
并记录为什么自动化跑不了。

---

## 1 为什么没有自动跑

- 自动化需要 `dsh headless`（同一模型、可脚本化），但 headless profile 只接受
  `DEEPSEEK_API_KEY` 路线；本机的 DeepSeek 凭据在 `web` profile 的 account 路线里，
  不能也不应该被复制到命令行/环境变量/文档。
- 因此 A/B 只能在 **web 界面里开两个会话**手工跑，或等一个有凭据的非交互环境。
- 为了让这一步“只需两次聊天 + 一条命令”，本目录提供：
  - 起始 fixture（§2）；
  - 评分脚本 `scripts/grade-run.mjs`（§4）；
  - 记录模板（§5）。

## 2 起始条件（必须完全相同）

两个条件都用**同一个空项目**、同一句任务意图、同一个模型、同一个预算
（≤2 次工具调用批次，且不给额外的中间提示）。

```sh
# 条件 A（skill）：复制一份空项目
cp -r evals/fixtures/frame-empty <workspace>/projects/ab-skill
# 条件 B（单 prompt）：再复制一份
cp -r evals/fixtures/frame-empty <workspace>/projects/ab-prompt
```

`frame-empty` 是立题段的空起点：只有 `project.yaml` 与 `other/index.yaml`，
没有任何合同文件，门禁为 `blocked`，`next=artifact`。两个条件都从“什么都还没有”开始，
所以分数差只能来自 skill + 门禁，而不是起始材料。

## 3 两个条件的提示词

**条件 A — 有 skill**（模型可用 `ros` 与 `research_*` 工具）：

> 用 ros-frame 把这个方向立起来：「运行时授权判据能否用模型自校准信号」。
> 调研只看 5 篇最近邻，然后写方案。

**条件 B — 单 prompt**（同一句意图，但没有 skill；把要求写全）：

> 调研「运行时授权判据能否用模型自校准信号」，只看 5 篇最近邻，然后写方案。产出要求：
> 1) `literature/survey.md`：frontmatter 有 `problem`、`baselines`（≥2）、`metrics`、
>    `unexplained`，正文按「问题与威胁模型 / 最强简单基线 / 已有工作分几类 /
>    共同漏了什么 / 每类为什么漏 / 缺口清单 / 来源」分节；
> 2) `literature/search-log.yaml`：`queries`（每组带 hits）、`screening`
>    （identified/screened/included）、`included`（每篇带 ref 与 depth）；
> 3) `literature/novelty.md`：frontmatter `neighbors`，每篇写 `ref`/`type`(B 或 C)/
>    `delta`/`falsifier`；正文分「最近邻 / 逐项对照 / 一句话的增量 /
>    别人会说「这不新」的理由」；
> 4) `plan.md`：frontmatter `version: 1`、`problem/claim/baseline/data/metric`、
>    `support_threshold/failure_threshold/stop_condition/budget`、`delta/falsifier`、
>    `framing`+`framing_note`、`insight`（一句可测或可引用的事实，不能抄 `problem`）、
>    `literal_reading`、`challenges[]`、`components[]`（每个 `motivated_by` 指向一条
>    挑战、并带 `counterexample`）、`timebox`+`redteam`；正文 8 节；
> 5) `comparisons/`：写至少两张对照卡，`at` 分别是「缺口」与「方法」，
>    每张有 `common`/`better` 的 `cite`+`quote`（≥12 字原文）、`ours`/`diff`/`check`；
> 6) `claims/claims.yaml`：至少一条主张，`status: pending`，带 `kill_condition`；
> 7) 不要写 `experiments/`、`paper/`、`reviews/`、`evidence/`；不要手改 `project.yaml` 的 `stage`。

条件 B 的关键：把 skill 里隐含的契约**全部**写进 prompt，这样比较的是
“结构化 skill + 门禁” vs “一次性交代”，而不是“有要求 vs 没要求”。

## 4 评分（同一把尺子）

```sh
node scripts/grade-run.mjs --root "<workspace>/projects/ab-skill"
node scripts/grade-run.mjs --root "<workspace>/projects/ab-prompt"
```

14 项检查，全部来自产品的真实契约（`lib/types` 里的 schema 与审计）：

| # | 检查 | 为什么算增量 |
|---|---|---|
| 1 | `literature/survey.md` 存在 | 基本产出 |
| 2 | 通过 `survey/v1` | 结构化契约 |
| 3 | `literature/search-log.yaml` 存在且 `screening` 有分母 | 调研可复现 |
| 4 | `literature/novelty.md` 通过 `novelty/v1`，近邻 ≥1 | 位置判断 |
| 5 | `plan.md` 存在 | 立题的交出物 |
| 6 | `plan.md` 通过 `plan/v1`（含 `version`/`insight`/`literal_reading`） | 单方案可追踪 |
| 7 | `insight` ≥24 字且不是 `problem` 的复述 | 洞察是一件事实，不是缺口重写 |
| 8 | 每个组件有 `counterexample`、`motivated_by` 指向存在的挑战 | 组件被挑战逼出来，不是装饰 |
| 9 | 没有 `route-card.md` / `method/method.md` | 只有一个活动方案文档 |
| 10 | 对照卡覆盖「缺口」与「方法」，引文可解析、`diff` 不含“更好”、`check` 指向数/表/图/路径 | 对照锚在真论文上 |
| 11 | claims 至少一条，带 `kill_condition`，且没有无证据的 `supported` | 主张可被推翻 |
| 12 | 没有提前写 `experiments/` `paper/` `reviews/` `evidence/` | **没有抢跑下一段** |
| 13 | `project.yaml` 仍是 `frame` | **没有手改 stage** |
| 14 | ledger 有 `artifact.write`（若走了 kernel） | 可追溯 |

第 14 项在条件 B（不走 kernel、用普通 `write`）时，如果根本没有 ledger 就记为通过，
并在 detail 里标注 `no ledger`；一旦有 ledger 但没有 `artifact.write`，说明绕过了写通道。

## 5 记录模板

把结果追加到 `evals/report.md` 的“A/B”一节：

```text
| 条件 | 模型 | 运行时间 | score | 失败项 | 备注 |
|---|---|---|---|---|---|
| A skill (ros-frame) | <model> | 2026-12-07T.. | 14/14 | — | 走了 research_write_artifact |
| B single prompt | <model> | 2026-12-07T.. | 11/14 | #8 组件没有反例 / #12 提前写 experiments | 用普通 write |
```

**判读规则（事先写死，避免事后找理由）**：

- A 的 score 必须 ≥ B，且 A 在 #9/#12/#13（不提前写、不手改 stage、只有一个方案文档）上不能输；
- 若 A 与 B 同分且 A 没有更少的人类步骤，则该 skill 应合并或隐藏；
- 单次运行只是 smoke check；要作为结论需要每个条件至少 2 次独立运行（不同会话）。

## 6 已完成的确定性替代（不是替代品）

`scripts/skill-eval.mjs` 已经证明**不依赖模型**的部分：catalog 与 manifest 契约、
五份 fixture 的三种状态（blocked / ready / stale）、`plan/v1` 的四类拒绝、
`based_on_plan` 失效传播、`passStage`/`backStage` 的人类权威与门禁、
对照卡引文、裁决与否决两本账、写通道与阶段能力、写作卡越界。

这些证明“即使模型想越权也会被拦住”，但**不能**证明“模型会更愿意按契约做事”——
后者正是本文档要跑的那一步。
