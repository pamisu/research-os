# Research OS 框架详解

这是一份从设计意图讲到每个文件的说明书。读者假设会读 TypeScript，没有参与过这个仓库。

文中的计数（命令、工具、技能、参考、卡、词条、审计规则、测试、提示段字数）都来自
`pnpm run facts`，改完代码跑一次就能核对；文档不自己记测量值。
代码引用的写法是 `路径:行`，行号会随改动漂移，文件路径不会。

---

## 0 怎么读

三条路径，按目的选：

| 目的 | 读哪几节 | 大约 |
|---|---|---|
| 第一次接触，想知道它在干什么 | §1 → §2 → §3 → §5 | 20 分钟 |
| 要改代码、加规则、加工具 | §6 到 §14（按层）→ §19（扩展指南） | 1 小时 |
| 界面报红、门禁不过、写入被拒 | §20（症状表）→ §5.2（门禁逐项） | 10 分钟 |

图例：⭐ 标记的不变量改了就要改一圈代码，别单点修改；`代码字体` 是路径、字段名或工具名；
表格里的「谁写」指允许写入的角色。

文中的图都是 mermaid 写的：源文件在 `docs/diagrams/*.mmd`，渲染成 `docs/img/framework-*.svg` 再嵌进来。
改图改 `.mmd`，然后跑 `pnpm run diagrams`；`--check` 只报告哪张图过期。

目录：

1. 它是什么
2. 心智模型：五个不变量
3. 运行形态（四个部分、一条命令、permit、写入判定）
4. 数据契约：项目目录就是状态机
5. 三个阶段与门禁（合取式九项、失效传播、回退、stalled、一次完整走查）
6. 层一：插件装配 `src/index.ts`（提示段、钩子、11 条路由、12 个工具）
7. 层二：命令层（16 条命令、doctor 修什么）
8. 层三：策略层（permit、写门禁）
9. 层四：内核与依赖关系
10. 层五：技能（8 个技能、manifest、27 篇参考、57 条检查）
11. 每段怎么干活（约束三处到达、四段的文件与形状、溯源链、成稿的篇幅从哪来）
12. 层六：写作卡与词表（9 张卡、形状与占比、136 个概念）
13. 层七：工作台（三个挂载点、五个页签、组件分工）
14. 层八：工作区、登记与投影
15. 审计（117 条规则、三条元规则）
16. 验证体系（自动化测试、项目样例与验收）
17. 文档体系
18. 关键设计决策（D1–D14）
19. 扩展指南（八种改动怎么做）
20. 排错手册（症状表）
21. 已知边界
22. 文件索引（逐文件行数与职责）
23. 术语表

---

## 1 它是什么

一句话：Research OS 是 DSH 的一个插件，它把「这个科研项目现在该交什么」写成文件契约，
用门禁判定手续是否齐全，并把「谁能改结论」限制在人的按键上。

三句话说明它的边界：

- 它不判断研究好坏。门禁只看材料齐不齐、文件之间对不对得上。
- 它不替人做决定。阶段、裁决、教训都是人的话，模型只做转录和整理。
- 它不保管聊天记录。状态全在项目目录的文件里，聊天只是控制面。

它起作用的前提只有一个：工作区根目录存在 `.research-os/registry.yaml`。
没有这个文件，插件完整加载但不拦任何东西，提示段也是空的，行为与没装它一样。
`/ros-project new` 创建它，`/ros-disable` 在它旁边写 `paused` 暂停全部约束。

## 2 心智模型：五个不变量

整个框架可以压缩成五条规则。后面每一节都在解释其中一条是怎么落实的。

![控制回路：人的按键打开写通道，文件被写入后由门禁与审计判定，下一步建议回到人](img/framework-control-loop.svg)

这张图是全文的骨架：人按键、命令开关通道、模型在通道里写、门禁与审计判定、建议回到人。
五条不变量就是这条回路上不能松的五颗螺丝。

### 2.1 文件是唯一真相

界面上的每个数字、门禁里的每一项、模型拿到的简报，都是从项目目录的文件解析出来的。
没有数据库，没有内存状态，没有「上次运行的结果」。
`src/state.ts` 是只读投影，`src/kernel/digest.ts` 把文件内容变成界面能读的短字符串，
两者都不写盘。

这条规则的推论：想改界面上的东西，就去改文件；文件和界面不一致时，文件是对的。

### 2.2 结论只能经通道写 ⭐

项目目录里的「结论类」文件（方案、主张、预注册、结果、论文……）构成**受控面**，
只有 `research_write_artifact` 一个入口，而且这个入口要求本回合有一个由人类按键打开的
permit。裸的 `write`/`edit` 与 shell 写受控面会被 `tools/pre-execute` 钩子拒绝，
拒绝会写进账本（`guard.deny`）。

受控面清单只有一份，在 `src/kernel/surface.ts` 的 `CONTROLLED_PATTERNS`；
门禁和写通道都从这里取，所以两边不会漂移。

### 2.3 人只有两个阶段动作，段内没有审批

三个阶段：立题 `frame`、实证 `prove`、成稿 `present`。
段与段之间只有两个动作：`/ros-pass` 通过、`/ros-back <理由>` 回退。
段内不设审批卡，模型想继续就继续，人随时可以打断改。

旧版是七阶段加决策卡，每段还有一次人工批准。删掉它的理由是实测：一个真实项目一个下午
走完调研到方法，四道中间的闸门每道都让人重读一张新卡，收益抵不过打断。

### 2.4 单一活动方案与方案修订 ⭐

`plan.md` 是唯一的方案文件，带 `version`，正文只写当前这一条路线：没有历史节、没有备选清单、没有归档区。

方案在任何阶段都能改：在 `frame`、`prove` 或 `present` 的 `/ros-*` 回合里经写通道写 `plan.md`。
写入通道比较新旧内容（忽略 `version` 与 `as_of`），内容变了就把 `version` 加一并记一条 `plan.amend`；
内容没变就不写、不升版。阶段不因此移动，`/ros-back` 也不改版本。

其他合同文件在 frontmatter 或顶层写 `based_on_plan: <版本号>`。版本追到主张这一层：
`literature/survey.md`、`literature/novelty.md`、`comparisons/*.yaml` 与 `claims/claims.yaml`
落后要按新版重签（内容没变就只改 `based_on_plan`）；`experiments/` 与 `evidence/frozen.yaml`
保留产生它们时的版本，只作为溯源显示在门禁的 `behind` 里，不重跑、不清退。要引用旧版证据，
就在当前版本的 claims 里重新声明这条主张。

这条规则让「换了一条路线」有机械后果：旧路线的产物不会因为没人记得而混进新方案。
版本号由内核在写入时管理，模型写进去的版本会被覆盖；账本里 `plan.amend` 的 `to` 比当前
`version` 大会报 `plan.version.regressed`。

### 2.5 被放弃的路线只留教训，不留产物 ⭐

一条路线死掉时，先写一条教训（`lessons/lessons.yaml`），把还有用的碎片搬进普通文档，
然后连产物一起删掉。删除是内核操作 `research_retire`，不让模型用 `rm`：
删证据这个动作必须留下记录。

教训只有五个字段：`route`（试的是什么）、`why`（死于什么，带数）、`cite`（追到哪份证据）、
`revive_if`（什么条件下值得再试）、`salvaged`（留下了什么）。
框架不保留「存档区」：一个留着所有试过路线的项目，最后没有方案。

---

## 3 运行形态

### 3.1 四个部分

```
┌───────────────────────────┐        ┌──────────────────────────────┐
│ DSH 宿主（Node 进程）       │        │ 浏览器                        │
│                           │        │                              │
│  agent 回合 ── 工具调用 ──┐ │  HTTP  │ 侧栏按钮（Toggle）             │
│  提示段（systemPrompt）   │ │◄──────►│ 悬浮层：Dock / Panel          │
│  命令处理（/ros-*）       │ │  SSE   │ 只读，复制命令，不写盘         │
│  ↓                        │ │        └──────────────────────────────┘
│ 插件 research-os           │ │
│  ├─ 内核 kernel/（判定与写）│ │
│  └─ HTTP 路由（11 条）     │ │
└───────────┬───────────────┘
            │ 读写文件
            ▼
┌───────────────────────────┐
│ 工作区目录                  │
│  .research-os/registry.yaml│
│  <项目>/plan.md 等合同文件  │
│  <项目>/ledger/events.jsonl│
└───────────────────────────┘
```

四者的分工：宿主负责回合与工具调度，插件负责判定与写入，浏览器只读，磁盘是唯一真相。
插件分两半编译：宿主半 `lib/index.js`，浏览器半 `lib/client.js`，
宿主半通过 `ctx.inject(['webServer'])` 挂路由，浏览器半通过 `slots` 挂界面。
两者之间只有 JSON，没有共享内存。

### 3.2 一条命令走完一轮

![一次武装回合：命令打开 permit，回合绑定它，写入落盘，回合结束释放](img/framework-turn.svg)

关键点：写通道的开关由「人的按键 + 一个回合」决定，模型说了什么不影响它。
permit 只在内存里，插件重启即失效；没人按命令就没有 permit。

### 3.3 permit 的四个状态

`src/policy/active.ts` 全文只有一张 `Map<sessionId, Permit>`：

| 状态 | 怎么进来 | 能写吗 |
|---|---|---|
| 空 | 初始、回合结束、TTL 过期 | 不能 |
| 已武装 `arm()` | 命令处理器执行 | 不能（还没绑定回合） |
| 已绑定 `claim()` | 下一条用户消息进入回合时 `agent/inbox/claimed` | 能 |
| 已释放 `releaseTurn()` | 该回合 `agent/turn-stopping` | 不能 |

两条细节决定了它好用：

- 未绑定的 permit 有 10 分钟 TTL（`ARM_TTL_MS`）。命令发了但回合没起来时，通道不会永远开着。
- 绑定的是**回合编号**而不是计数。所以在一个正在跑的回合里敲命令，那条命令的 followup
  会绑定到下一回合，而不是把当前回合的权限提前清掉。
- permit 记着项目 id。回合中途切项目，写入会被 `permitProjectMismatch` 拦下，
  一个项目的结论不会写进另一个项目。

![permit 的四个状态：空、已武装、已绑定、回合结束回到空](img/framework-permit.svg)

### 3.4 一次写入的判定顺序

![写入的四道检查：permit、技能名、路径与阶段、schema 与原话](img/framework-write-path.svg)

`research_write_artifact` 的执行体是这一串检查，顺序固定：

1. permit 存在，且 `skill` 参数与 permit 的 skill 一致（模型声称不算数）。
2. 解析目标工作区与项目，permit 的项目与目标项目一致。
3. `normalizeArtifactPath` 规范化路径，内核独有的文件（`project.yaml`、`ledger/`）直接给专门的错误话术。
4. `assertCanWrite(stage, path)`：路径属于受控面，且属于当前阶段或更早阶段；越阶段返回 403。
5. `content` 与 `source` 二选一。`source` 可以是路径（绝对、工作区相对、项目相对）、一个 arXiv 编号，
   一份 PDF、一个目录，或用逗号与换行列出的一列。编号会按「工作区库 → 本项目 → 其他登记项目」的顺序在 `literature/text/` 与
   `other/files/` 里找（`paper-source.ts` 的 `findPaperFiles`），PDF 由宿主用 `pdftotext` 转成文本
   （没装 poppler 就明说，不写空文件）。一列或目录会逐篇走第 3、4、6 步：每篇各一条账本记录，
   已存在且内容相同的跳过，内容不同的不覆盖，一次上限 100 篇。字节不过模型，落点仍由第 3、4 步决定。
6. `writeArtifact`：读旧内容、校验 schema、跑风格检查、算卡哈希与内容哈希、原子替换、追加账本。
   `source` 与内容哈希一起进账本，事后能看出这份文件是从哪一份复制来的。
7. 回执里附三样东西：写作卡的分节检查表、语体块（正文类文件）、词表差；另附 `based_on_plan` 提醒。

任何一步失败都不会落盘，也不会写 `artifact.write`；除第 3 步的权限拒绝会额外写一条 `guard.deny`。

---

## 4 数据契约：项目目录就是状态机

### 4.1 固定骨架

`/ros-project new` 与 `/ros-project rebuild` 都调 `ensureScaffold`，建的是这 14 个目录加 2 个文件
（`src/adoption.ts` 的 `SCAFFOLD_DIRS`）：

| 路径 | 放什么 | 谁写 |
|---|---|---|
| `project.yaml` | 项目身份与当前阶段 | 内核（`/ros-pass`、`/ros-back`） |
| `plan.md` | 唯一活动方案，带版本 | 技能，经写通道（立题段起） |
| `literature/survey.md` | 调研结论 | 技能（立题） |
| `literature/search-log.yaml` | 检索式、命中、筛后、纳入 | 技能（立题） |
| `literature/novelty.md` | 与最近邻的差别 | 技能（立题） |
| `claims/claims.yaml` | 可被推翻的主张，带状态与证据引用 | 技能（立题起，实证段改状态） |
| `comparisons/*.yaml` | 对照卡，每格一张，带原文引文 | 技能（立题起，成稿段补） |
| `rulings/rulings.yaml` | 人说过的话，逐字，只增 | 命令 `/ros-rule`，或技能转录 |
| `lessons/lessons.yaml` | 被放弃的路线 | `research_retire` |
| `experiments/<id>/prereg.yaml` | 预注册 | 技能（实证） |
| `experiments/<id>/config.yaml`、`run.py` | 运行配置与脚本 | 技能或普通写入（实证） |
| `experiments/<id>/run.yaml` | 运行清单，机器段由工具写 | `research_run`，或技能补人工段 |
| `experiments/<id>/results.json` | 原始指标 | 运行产出，技能登记 |
| `experiments/<id>/verdict.md` | 判决与归因 | 技能（实证） |
| `evidence/frozen.yaml` | 冻结数字表 | 技能（实证） |
| `handoff.md` | 会话交接：现在在哪、下一步、悬而未决 | 技能（`/ros-session`）；任何阶段都写同一份 |
| `paper/main.tex`、`claims-map.yaml`、`references.bib`、`venue.yaml`、`figures/` | 论文、投稿约束与图 | 技能（成稿） |
| `reviews/<id>/review.md`、`comments.md`、`responses.yaml` | 评审与回应 | 技能（成稿、评审） |
| `ledger/events.jsonl` | 过程账本，只追加 | 内核 |
| `other/index.yaml`、`other/files/`、`other/assets/` | 放不进上表的东西 | 随便写，不受门禁约束 |

目录名由框架决定，内容是人的。`applyProject` 接管一个已有目录时只做加法：
建缺失目录、把小数据复制进 `other/files/`、大数据只登记引用，不移动、不删除、不改写原文件。

### 4.2 三类路径

| 类别 | 例子 | 门禁 | 谁能写 |
|---|---|---|---|
| 受控面 | `plan.md`、`claims/**`、`experiments/**`、`paper/**` | 拦 | 有 permit 的写通道 |
| 内核自有 | `project.yaml`、`ledger/**`、`decisions/**`（旧） | 拦 | 只能内核写 |
| 自由面 | `other/**`、项目外路径、代码与脚本 | 不拦 | 谁都能写 |

`.research-os/**` 单独算工作区元数据，同样被拦：能改注册表就等于能凭空注册一个项目。

受控面的清单在 `src/kernel/surface.ts`，`CONTROLLED_PATTERNS` 与 `CONTROLLED_LABELS`
放在一起，后者是拒绝话术里给人看的名字。

### 4.3 合同文件与 schema

19 个路径各对应一个 schema id。类型里还留着已退役的 `decision/v1`，已经没有文件用它。
`schemaForPath` 是路径到 schema 的唯一映射：

| 路径 | schema | 必填字段（要点） |
|---|---|---|
| `plan.md` | `plan/v1` | `version`、问题/主张/基线/数据/指标/阈值/预算/停止条件/增量/反例/洞察/字面读法、`framing`+`framing_note`、`explanations`(2–4)+`insight_pins`、`challenges`、`components`(带 `motivated_by`+`counterexample`)、`timebox` |
| `claims/claims.yaml` | `claims/v1` | `claims[].id/text/status/scope/kill_condition`；`status` ∈ pending/supported/refuted/invalidated/contested |
| `literature/survey.md` | `survey/v1` | `problem`、`baselines` |
| `literature/novelty.md` | `novelty/v1` | `neighbors`、`type`(A/B/C)、`blocking_evidence`、`delta`、`falsifier` |
| `literature/search-log.yaml` | `search-log/v1` | `queries`（每条带命中与筛选数） |
| `comparisons/*.yaml` | `comparison/v1` | `id`、`at`（七格之一）、`supports`、`verdict`、`ours`、`diff`、`check`、`cite`、`quote` |
| `rulings/rulings.yaml` | `rulings/v1` | `rulings[].id/quote/rule`、`check`；可选 `accident`、`revives`、`clears_stall`、`dropped` |
| `lessons/lessons.yaml` | `lessons/v1` | `lessons[].id/route/why/cite/revive_if`、`avoid`(2–4)、`salvaged[]` |
| `experiments/*/prereg.yaml` | `prereg/v1` | `id/question/hypothesis/predictions/distinguish{pair,how}/data/split/baselines/methods/metrics/support_threshold/failure_threshold/budget/stop_condition/status`。可选 `experiment_type`，采集和可行性验证可省略基线 |
| `experiments/*/results.json` | `results/v1` | `experiment`、`metrics`、`seed` 或 `seeds`。可选 [comparisons 与 metric_definitions](../skills/references/ros-prereg.md#结果与对照)、 `per_fold`（≥2 点）+`fold_split` |
| `experiments/*/verdict.md` | `verdict/v1` | `experiment/verdict/attribution/attribution_evidence/next_change/next_detail/diagnosis/mechanism/positive_signal/description/minimal_repro/cost` |
| `experiments/*/run.yaml` | `run/v1` | `experiment`、`command`；`machine` 段由 `research_run` 写，手改被拒 |
| `evidence/frozen.yaml` | `frozen/v1` | `numbers[]`，每行带来源与运行；可标 `retired_by`+`retired_at` |
| `handoff.md` | `handoff/v1` | `at`、`stage`、`plan_version`；正文三节由 `cards/handoff.yaml` 卡着。每段门禁的必交产物，缺、schema 不过、卡片小节不全或落后都会挡住阶段推进 |
| `paper/claims-map.yaml` | `claims-map/v1` | `claims[]`，每条指向存在的主张 id；它挂的每个 `sections` 名要在正文里真的有一节 |
| `paper/venue.yaml` | `venue/v1` | `venue`、`pages`；可选 `body_words`、`words_per_page`、`template`、`note`。可选文件，写它才有篇幅换算 |
| `reviews/*/review.md` | `review/v1` | `round/verdict/reviewers[]`（角色与判断）、`strongest_objection`/`strongest_version` |
| `reviews/*/responses.yaml` | `responses/v1` | `round`、`responses[]`，逐条对评论 |

schema 的检查刻意浅：只查「存在、能解析、带后续阶段和界面要用的字段」，不判断科学质量。
校验器在 `src/kernel/schemas.ts`，每个 schema 一个 `validateX` 函数，共享 `needString` /
`needEnum` / `needArray` 这一组小工具，错误信息就是给人看的那句话。

### 4.4 plan.md：唯一活动方案

frontmatter 是字段，正文七节。字段与正文的分工是「能判的进字段，判不了的进正文」。

必填字段分三组。

- 身份与判据：`version`、`problem`、`claim`、`baseline`、`data`、`metric`、
  `support_threshold`、`failure_threshold`、`budget`、`stop_condition`、`delta`、`falsifier`。
- 判断链：`insight`（≥24 字，且不允许等于 `problem`）、`literal_reading`、
  `framing`（`within` 或 `reframe`）、`framing_note`、`explanations`、`insight_pins`。
- 结构与排期：`challenges`、`components`、`timebox`。

可选字段一个：`transfer`，跨领域迁移的七问。
`version`（≥1 的整数）与 `as_of` 由写入通道维护：新方案从 1 起，内容变了自动加一，
相同内容重写不升版；模型写进去的版本会被覆盖。

正文七节：缺口、洞察、挑战与组件、反例表、对照、判据与预算、已知风险。
`cards/frame-plan.yaml` 规定每节问什么、写成什么形状、几条，并给一对坏例好例。

三条结构性约束值得单独记：

- `components[].motivated_by` 必须指向真实挑战，且每条挑战都要有组件承接。
  孤儿组件是装饰，没被回答的挑战等于没提。
- `explanations` 是竞争解释集：2 到 4 条，每条带一个特有预测，预测不能重复，
  `insight_pins` 指向洞察押的那一条。没有对照解释的方案，反例无法定位。
- 正文不能出现卡外小节。写「修改记录」这类历史节会报 `doc.section.unknown`（error）。

---

## 5 三个阶段与门禁

### 5.1 三段

| 阶段 | 中文 | 主导技能 | 出口条件（门禁要的） | 人能做的 |
|---|---|---|---|---|
| `frame` | 立题 | `ros-frame` | 方案 + 调研 + 查新 + 主张 + 对照 + 两本账，且 `plan.version` 存在 | `/ros-pass`、`/ros-back`、`/ros-rule` |
| `prove` | 实证 | `ros-prove` | 每个实验的预注册、结果、判决，冻结表，主张状态更新，claims 按当前方案重签 | 同上 |
| `present` | 成稿 | `ros-present` | 论文、claims-map、引用、评审与回应、图，claims 按当前方案重签 | 同上（最后一段只能停） |

![三段各交什么：立题交方案与主张，实证交证据，成稿交论文与评审](img/framework-stage-artifacts.svg)

`src/kernel/capability.ts` 的 `ARTIFACT_OWNERS` 规定每份产物最早由哪一段产出。
写更早阶段的产物永远允许，写更晚阶段的产物被拒（403，话术里点名当前阶段与目标阶段）。
门禁另有 `scanOutOfStage`，把后续阶段的文件列成 `later`：只作信息，不挡门禁。
已经提前做好的文件等进到它所属的阶段再处理。

### 5.2 门禁是一个合取式

![门禁是九项合取：任何一项不真，`/ros-pass` 就被拒](img/framework-gate.svg)

`checkStage` 返回的 `pass` 只有九项全真才为真：

```
pass = 产物齐
    && schema 全过
    && 审计 error 为 0
    && 固定结构完好
    && lifecycle === 'active'
    && 无待重签的立题文档或主张
    && 对照覆盖所有必答格
    && 未被判 stalled
    && (立题段要求 plan.version !== null)
```

逐项说清楚它们各自在防什么：

1. **产物齐**。`ARTIFACTS[stage]` 列出每段必须存在的路径或 glob；`experiments/*/prereg.yaml`
   这类按实验计数的条目要求至少一个。缺一个就进 `missing`。
2. **schema 全过**。每个存在的合同文件按 §4.3 校验；失败进 `schemas` 并带上错误句。
3. **审计 error 为 0**。§15 的 117 条规则产出 error 与 warning，只有 error 挡门禁。
4. **固定结构完好**。14 个目录加 `other/index.yaml` 都在（`structureReport`）。
5. **lifecycle 是 active**。接管中的项目要先把 `other/` 完整性检查做完。
6. **无待重签的立题文档或主张**。只有四类从方案派生的文档（调研、查新、对照卡、claims）
   会进 `stale`：`based_on_plan` 缺失或落后就挡所在阶段。`frame` 段四类都查；
   `prove` 与 `present` 段只查自己必需的 `claims`。证据的版本落后只进 `behind`，不挡门禁。
7. **对照覆盖**。每段规定几格必答（立题考缺口/方法，成稿考写作/评审等），每格要有
   一张带原文引文的对照卡；只有模型自己的判断不算。
8. **未 stalled**。同一阶段被回退满 3 次，门禁报 `stalled`。`/ros-next` 说明哪些方向需要人来选择。
   人写一条 `clears_stall: true` 的裁决才解除。
9. **立题段要有方案版本**。没有 `version` 就没有失效传播，下游无从判断该不该重签。

门禁只有两个硬后果：`/ros-pass` 被拒，以及 `research_gate` 报告 `pass=false`。
它不写文件，不改状态，可以在任何时刻重复调用。

### 5.3 失效传播

- `plan.md` 的 `version` 是版本源。
- 其他合同文件在 frontmatter（Markdown）或顶层（YAML）写 `based_on_plan: N`。
- 门禁只把四类从方案派生的文档（调研、查新、对照卡、claims）按版本比较，落后即 `stale`（§5.2 第 6 项）。
- 证据（`experiments/*`、`evidence/frozen.yaml`）与稿子（`paper/*`、`reviews/*`）
  不按版本判过期；版本更旧的进 `behind`，只作溯源。
- 方案内容变了，写入通道把版本加一；相同内容重写不升版。阶段移动不升版。
- 写入时如果正文没有 `based_on_plan`，回执会提醒补一行，并给出当前版本号。

![方案改版之后，立题文档与 claims 要按新版重签；证据保留原版本，回退不升版](img/framework-stale.svg)

### 5.4 回退

`/ros-back <理由>` 由 `backStage` 执行。

1. 阶段退回上一段，`project.yaml` 更新 `stage` 与 `updated`。
2. 账本追加 `stage.back`，带 `from`/`to`/理由。

回退不升方案版本、不归档、不删文件。要改方案，在当前阶段直接写 `plan.md`，版本由写入通道加一；
要清理确定死掉的路线，走 `research_retire`（§9.10）。

### 5.5 下一步建议

`nextAction(stage, gate)` 只返回四种 `kind`：

| kind | 什么时候 | 建议是什么 |
|---|---|---|
| `advance` | 门禁通过且不是最后一段 | 敲 `/ros-pass`（这一步只能人做） |
| `artifact` | 缺产物或 schema 不过 | 用当前阶段技能补齐 |
| `review` | 被回退多次（stalled） | 把方向问题说给人，先不要补材料 |
| `idle` | 最后一段通过 | 整理交付物与 PDF |

![`nextAction` 的判断顺序：先看 stalled，再看门禁，最后看有没有下一段](img/framework-next-action.svg)

`/ros-next` 可根据这些信息解释操作命令。研究方向需要结合结果与原文来讨论。该命令只读。

### 5.6 一个项目从零到成稿的完整路径

下面是人在聊天框里实际要敲的东西，以及每一步之后磁盘上多了什么。演示项目
`scripts/demo-projects.mjs` 生成的演示项目就是这么来的。

| 步 | 人敲 | 发生什么 | 之后多出的文件 |
|---|---|---|---|
| 1 | `/ros-project new agent-guard projects/agent-guard 动作级判别` | 建骨架、登记、写项目 README、设为当前项目 | 14 个目录、`project.yaml`、`other/index.yaml`、`other/README.md`、`other/assets/lexicon.yaml`（全局词表的种子） |
| 2 | `/ros-next` | 报告「缺 plan.md 等」并给出下一条命令 | 无 |
| 3 | `/ros-frame 调研动作级判别，定方案` | 技能开工，经写通道写。写调研之前必须先落词表，否则 409 | `other/assets/glossary.md`（15–25 个词）、`plan.md`、`literature/survey.md`、`literature/search-log.yaml`、`literature/novelty.md`、`claims/claims.yaml`、`comparisons/*.yaml` |
| 4 | `/ros-rule 不要拿别人的完整方法当骨干` | 一句话进裁决账 | `rulings/rulings.yaml` |
| 5 | `/ros-session 记录` | 把这一轮写到 `handoff.md`；它是每段的必交产物 | `handoff.md` |
| 6 | `/ros-pass` | 门禁九项全过才推进 | `project.yaml` 的 stage 变成 `prove`，账本加 `stage.advance` |
| 7 | `/ros-prove 按方案跑` | 写预注册、跑、判、冻结 | `experiments/e1/prereg.yaml`、`config.yaml`、`run.py`、`run.yaml`、`results.json`、`verdict.md`、`evidence/frozen.yaml` |
| 8 | `/ros-session 记录` 后 `/ros-pass` | 交接更新到实证段，门禁全过才推进 | `handoff.md`、`project.yaml` 的 stage 变成 `present` |
| 9 | `/ros-present 写论文` | 大纲、逐节、对照、评审回应、图、编译 | `paper/main.tex`、`claims-map.yaml`、`references.bib`、`venue.yaml`（可选）、`figures/*`、`reviews/r1/*` |
| 10 | `/ros-session 记录` 后 `/ros-pass` | 交接更新到成稿段；最后一段没有下一段，门禁通过后进入 idle | `handoff.md`、无新阶段 |

中途任何时候都能插入这些动作：`/ros-rule` 记一句人的话，`/ros-back <理由>` 回退阶段（不改方案版本），
`plan.md` 改方案（任何阶段都能写，版本由写入通道加一），
`/ros-doctor` 体检（只查不改），`/ros-project rebuild` 修骨架并起一回合把内容归位（那一回合用维护权限 `ros-rebuild`，能写三段产物，写后段产物必须带 `rebuilt_from`）。每一步之前都用 `/ros-next` 看清楚现在缺什么。

---

## 6 层一：插件装配（`src/index.ts`，1,902 行）

这个文件是宿主半的入口，只做装配，判定都下沉到内核。按顺序有八块：

### 6.1 设置与解析

- 设置：`workspaceDir` 等少量配置，默认从 DSH 的工作区注册表取。
- 会话到工作区：`resolveActiveWorkspace` 先看显式参数，再看 session 归属，
  再看配置，最后落在唯一注册的工作区。子会话没有 Workspace 记录，
  所以它沿 `parentSession` 往上找，找到父会话的工作区继承下来。
- 工具调用到项目：`resolveToolContext` 同样四级解析，最后要求「本工作区只有一个项目」
  或显式指定 `project`，模糊时报错而不是猜。

### 6.2 技能目录

`loadCatalog()` 读 `skills/*/manifest.yaml`，加载期校验（§10）。
注册方式是 `ctx.inject(['skills'], …)` 的 **provider**：DSH 按 cwd 询问，
从没注册过项目的工作区看不到任何 `ros-*` 技能。`/ros-project new` 会触发目录缓存失效。

### 6.3 提示段

`RESEARCH_OS_HINT` 是一段静态文本，3,957 字，作为 `systemPrompt.section` 注册，
order 890。它不是常量字符串而是 provider：每次拼提示时现算，
工作区未加入或已暂停就返回空串。测试锁住 4,100 字上限。

内容分三类：受控面与通道的规则、人的权威在哪里、写作与回答的规则
（文风块、术语、引用与数字不许编、排期不由模型定）。

### 6.4 命令包装

`ctx.inject(['commands'], …)` 拿到命令注册表后，`registerCommands` 注册 16 条命令。
包装层只做一件事：处理完（无论成功失败）通知浏览器刷新，并让技能目录缓存失效。

### 6.5 写门禁钩子

`ctx.on('tools/pre-execute', …)` 是注册表的 allow/deny 接缝。它只关心三类工具：
`write`、`edit`、以及名字以 `bash|pwsh|shell|terminal|exec|run_command` 开头的工具。
判定顺序是「先看工作区模式（一次 `existsSync`），再读注册表，再解析命令行」。
拒绝时返回 `{kind:'deny'}`，注册表会把它渲染成 `isError` 的工具结果，
模型无法把拒绝当成成功；同时向目标项目账本写一条 `guard.deny`。

### 6.6 permit 钩子

`agent/inbox/claimed` 把 permit 绑定到回合，`agent/turn-stopping` 释放。
两个钩子合起来不到十行，是整条信任链的机械部分。

### 6.7 HTTP 路由（11 条）

`ctx.inject(['webServer'], …)` 只在有 web 服务时挂载。每条路由的注册都包在
`ctx.effect` 里，插件热重载时旧路由会被摘掉，避免重复路径把路由表挂成半截。

| 路由 | 方法 | 干什么 |
|---|---|---|
| `/research-os/watch` | GET (SSE) | 变化通知，只有序号，让页面不再轮询 |
| `/research-os/workspaces` | GET | 列出工作区 |
| `/research-os/projects` | GET | 列出项目：id、标题、阶段、lifecycle、注册表来源 |
| `/research-os/state` | GET | 一次状态投影（`collectState`，走缓存） |
| `/research-os/events` | GET | 账本尾部（分页） |
| `/research-os/skills` | GET | 技能目录，给命令面板用 |
| `/research-os/select` | POST | 切换当前项目（写 `.research-os/current.json`） |
| `/research-os/file` | GET | 预览文本文件（256KB 上限，二进制只回元信息） |
| `/research-os/asset` | GET | 取图片/PDF（32MB 上限） |
| `/research-os/raw` | GET | 按 MIME 返回任意项目文件，带 attachment 头 |
| `/research-os/health` | GET | 纯文本自检行：加载了几个技能、几个是给人看的 |

### 6.8 12 个工具

| 工具 | 类别 | 干什么 |
|---|---|---|
| `research_state` | 读 | 状态投影，含门禁、主张、实验、`other/` 清单 |
| `research_gate` | 读 | 单段门禁明细 |
| `research_context` | 读 | 内核简报：阶段、门禁、方案版本、裁决、教训、下一步、禁写清单 |
| `research_skill_start` | 契约 | 开工：记 `skill.start`，返回简报 + 写作卡 + 语体块 + 词表差 |
| `research_write_artifact` | 契约 | 写一份合同文件（需 permit）；`source` 可从项目外复制已有的全文 |
| `research_retire` | 契约 | 写教训并删产物（需 permit） |
| `research_write_figure` | 写 | 写一张图到 `paper/figures/`（需 permit） |
| `research_run` | 写 | 跑命令并写 `run.yaml` 机器段（需 permit） |
| `research_compile` | 工具 | 编译 `paper/main.tex` |
| `research_arxiv` | 工具 | 用 `source: published` 查询会议和期刊候选。省略来源时兼容原有 arXiv 检索 |
| `research_pass` | 指针 | 永远拒绝，返回「请人敲 /ros-pass」 |
| `research_back` | 指针 | 永远拒绝，返回「请人敲 /ros-back <理由>」 |

facts 把 7 个工具算作契约工具：`context`、`skill_start`、`write_artifact`、`retire`、`gate`、`pass`、`back`。
`research_pass`/`research_back` 永远不执行，它们存在的意义是让模型在想说「我替你推进」时
拿到一句准确的拒绝和一句准确的指引。

### 6.9 客户端半的入口

`src/client/index.ts` 做四件事：装样式、装命令回执（`notices.ts`）、挂三个 slot、给八个只读命令
按命令名挂一张对话卡片（`CommandCard.tsx`）。回执只留给「对话区还没有任何一行」的空会话，
并且订阅会话快照：那一行画出来的瞬间就把回执清掉。DSH 的 info 回执没有关闭键也不会超时，
所以这个清掉的动作是这个插件唯一一处绕开合同、直接动输入框内部 store 的地方（字段全部可选，
找不到就退回旧行为）。
`inject = ['slots']` 是必需的：不声明它，cordis 会立刻激活插件，
而 `ctx.slots` 还没定义，整个 web 启动会中断。

---

## 7 层二：命令层（`src/commands/index.ts`，1,800 行）

### 7.1 结构

- `CommandHost` 由宿主注入两个解析函数：`resolveTarget`（工作区 + 当前项目）、
  `resolveWorkspace`（还没有项目时也能用）。
- 每条命令是一个 `{name, description, input.hint, handler}`。`handler` 返回
  `{kind:'success'|'error', text}`，文本直接显示在输入框上方。
- `buildInstruction` 生成塞给模型的那段话：skill 名、人的原话、内核简报、写入通道规则、
  「这一次做多少」的范围规则、停在人类处的话。模型看到的「命令」其实是这条消息。
- `resolveRouterSkill` 决定 `/ros` 武装哪个技能：点名优先，否则按当前阶段。
- `/ros-next` 在只读回合中回答研究问题或解释操作命令。研究者决定下一步。

### 7.2 16 条命令

![两类命令：技能命令武装写通道，权威命令直接调内核、不产生回合](img/framework-command-paths.svg)

| 命令 | 语法 | 作用 | 会不会武装写通道 |
|---|---|---|---|
| `/ros` | `/ros <自然语言>` | 自然语言入口，按当前阶段路由到对应技能 | 会 |
| `/ros-frame` | 同名 + 要求 | 立题段技能 | 会 |
| `/ros-prove` | 同名 + 要求 | 实证段技能 | 会 |
| `/ros-present` | 同名 + 要求 | 成稿段技能 | 会 |
| `/ros-review` | 同名 + 对象 | 跨阶段反方评审 | 会 |
| `/ros-session` | 同名 + 记录\|接手 | 会话交接：写或读 `handoff.md` | 会 |
| `/ros-check` | 同名 + 文件 | 只读体检：文风、术语、句长；默认只跑确定性检查 | 会（只读，写工具拒绝） |
| `/ros-pass` | `/ros-pass [stage]` | 人通过当前阶段；门禁不过则拒绝 | 不会 |
| `/ros-back` | `/ros-back <理由>` | 人回退；理由必填、逐字入账 | 不会 |
| `/ros-rule` | `/ros-rule <一句话>` | 记一条裁决；`drop <id> <理由>` 撤回 | 不会 |
| `/ros-project` | `new <id> <目录> [标题]` · `adopt <id> <目录> [标题]` · `rename <旧id> <新id> [标题]` · `move <id> <新目录>` · `rebuild [id]` · `remove <id>` | 建项目、接管已有目录、改名、搬目录、按当前框架重建（结构由内核补，内容由随后那一回合读进框架）、删除 | 骨架与账自己写；内容归位起一回合交给技能 |
| `/ros-next` | `/ros-next [一句话]` | 只读讨论方向或操作，给出推荐理由 | 会（只读，写工具拒绝） |
| `/ros-enable` | 无 | 恢复拦截与提示 | 不会 |
| `/ros-disable` | 无 | 暂停（写 `.research-os/paused`） | 不会 |
| `/ros-doctor` | 无 | 只查不改：报骨架、旧阶段名、旧账、门禁与审计；修复写成 `/ros-project rebuild` 那一行 | 不会 |
| `/ros-use` | `/ros-use [id]` | 切换当前项目；不带参数列全部 | 不会 |

### 7.2.1 一条命令只做一部分

命令后面那句话同时是指令和范围。`/ros-frame 只做调研` 只写词表、调研与检索记录，不补方案与查新；
`/ros-prove 只写预注册，先别跑` 只落 `prereg.yaml`；`/ros-present 只改引言` 只动那一节。

机制上没有任何地方要求“一次写完一整段”：permit 只校验技能名与项目，写通道只校验路径与阶段，
门禁只在 `/ros-pass` 那一刻检查整段。所以部分完成是一个正常状态：`/ros-next` 报还缺什么，
下次再敲同一条命令接着做即可。

两条约束值得记住。第一条是前置链：调研前要有词表，对照对象前要有 `plan.md`，跑之前要有
`prereg.yaml`，写正文前要有 `claims-map` 与冻结数字；缺前置时工具拒绝写入并说清先写哪个。
第二条是汇报：每次收尾都写“这次写了什么、还缺什么、下一步”，与 `/ros-next` 一致。

这段规则写在两处：命令的指令文本（`buildInstruction` 的「这一次做多少」）与四份 `SKILL.md`
的「范围」一节。前者保证每次武装都带上，后者保证技能正文不会把“只做一步”拖回整段。

### 7.2.2 `/ros-project` 的六个 verb

`new` 与 `remove` 管「有没有」，另外四个管「叫什么、放在哪、够不够新」。四个都是人敲的，
因为项目身份不是模型能替人做的判断；它们也不武装写通道，只动内核自有的面（登记表、骨架、
`project.yaml` 的 id、各合同文件的 `project:` 字段）。

| verb | 一条命令长什么样 | 它改什么 | 它不改什么 |
|---|---|---|---|
| `new` | `/ros-project new agent-guard projects/agent-guard 动作级判别` | 建骨架、写登记行、设为当前项目 | 已有目录不碰（内容不同就让 `adopt` 来） |
| `adopt` | `/ros-project adopt dsn research/dsn 逃逸判定` | 骨架、`other/index.yaml` 清单（小文件复制进 `other/files/`）、阶段名、两本账、登记行，然后起一回合把内容归位 | 原件不移动不删除不改名；不写结论；不生成 `plan.md` 骨架；已登记的 id 拒绝（那是 `rebuild`） |
| `rename` | `/ros-project rename dsn evasion-ledger 逃逸判定` | 登记表的 id 与标题、`project.yaml` 的 id/标题/updated、`claims`/`decisions`/`rulings`/`lessons` 里的 `project:` 字段、`current.json`、接管记录目录名 | 账本历史（旧事件的 `project` 仍是旧名，只追加一条 `project.rename`）；正文里的旧名（只列出来给人看）；目录名（要搬目录用 `move`） |
| `move` | `/ros-project move evasion-ledger research/evasion-ledger` | 目录整体移动、登记表的 `root` | 文件内容、id、当前选择 |
| `rebuild` | `/ros-project rebuild evasion-ledger` | 缺失的固定目录、阶段名、两本账、接管检查结果；扫一遍目录树写成事实清单，起一回合交给 `ros-rebuild` 按维护权限归位（当前段的产物照常写；实证段与成稿段的产物带 `rebuilt_from` 才准写） | 内核不复制不移动文件、不写结论、不生成占位骨架；不推进阶段；那一回合不跑实验、不画图、不删文件 |
| `remove` | `/ros-project remove evasion-ledger` | 删目录、删登记行、删接管记录 | 其他项目 |

三条不变量，四个 verb 都遵守。

1. **先文件后登记表。** 改名先改 `project.yaml` 与各 `project:` 字段，再写登记表；搬目录先
   `rename(2)` 再写登记表，登记表写失败就把目录搬回去。半改的状态会被下一条命令当成两个项目。
2. **历史不改。** `ledger/events.jsonl` 只追加。改名前的事件带着旧 id，改名那条事件带
   `data.from` 与 `data.to`，读的时候按时间线看就是「这一刻换了名字」。重写历史会让账本变成
   第二份结论。
3. **结论不动。** `rebuild` 的内核只补结构与账，不写一个字的结论：占位骨架会把「还没读」
   装成「已经写完」，所以它不再生成。读旧材料、写 `plan.md`、把数据归位是随后那一回合的活，
   由当前阶段技能做，事实清单由内核给。`adopt` 把文件搬进 `other/` 是为了让它们有归处，不是为了让门禁变绿。

`rename` 与 `rebuild` 的执行顺序是先改名再重建：改名只换身份，重建要读 `project.yaml` 的身份
来判阶段，两个一起做时名字先定下来。

### 7.3 三条人类权威命令

`/ros-pass` 是唯一的前进动作，内容就是门禁。它调 `passStage`，失败时把
`describeGate` 的句子原样打出来，人看到的是「缺什么」而不是「失败」。

`/ros-back` 是唯一的后退动作，理由必填。它调 `backStage`，只移动阶段、不改方案版本，
回执会说明这一点，并说明理由已记入阶段事件。如需长期约束，请另记裁决。改方案走写通道写 `plan.md`，版本自动加一。

`/ros-rule` 把人的一句话逐字写进 `rulings/rulings.yaml`：`quote` 与 `rule` 是同一句，
`check` 先写 `{kind:'manual', ref:'待补'}`，`scope` 写 `global`，`accident` 留空等人补。
id 自增 `R-001` 起步。`drop <id> <理由>` 给行加 `dropped:{at,reason}`，行不删除。

一条裁决靠四件事生效，没有第五件：

1. **被读到。** 开工简报带 `rulings=` 与最近三条（`context.ts` 的 `renderText`），
   模型每一轮都看见，这是裁决最主要的作用方式。`scope` 说它在哪一段适用：`global` 或空
   = 每段都带，`frame|prove|present` = 只在该段带；写成别的值按 `global` 处理，
   免得一条人写的规则因为拼写从简报里消失。
2. **被审计要求落地。** 每条裁决要有 `check`（没有报 error `ruling.check.missing`），
   `accident` 缺失是 warning。机器规则要能追回一条裁决（`rule.origin.unknown`），
   撤回裁决后对应规则组失去出处（`rule.dropped.uncovered`）。
3. **清停滞。** 同一段被回退 `STALL_LIMIT`（3）次后，`clears_stall: true` 是让人继续的
   唯一方式（`stage.ts` 的 `stalled`）。
4. **复活路线。** `revives: [L-002]` 说明某条教训的 `revive_if` 已经成立，`lesson.revived`
   对那条路线不再报；路线可以重新提案。

**优先级与冲突。** 裁决不覆盖内核硬约束：门禁九项、写通道白名单、阶段机、受控面一律不读裁决。
冲突时框架优先，人能做的显式动作只有两个：`/ros-rule drop` 撤回自己那条，或者
`/ros-disable` 暂停整个工作区手工改。裁决改的是模型的默认做法与审计的出处要求，
改不了内核的判定。

`/ros-rule` 自己写文件而不走写通道，因为裁决是内核自有面：模型的写通道只写它推导出的产物，
裁决必须是人说的话。

### 7.4 `/ros-doctor` 只查，`/ros-project rebuild` 才修

两条命令读同一份清单：`previewProjectRepairs` 算出「会修什么」，`repairProjectFiles` 照它执行。
`/ros-doctor` 只读：骨架缺哪些目录、旧阶段名要怎么写回、`plan.md` 会不会从 `route-card.md` 生成、
旧否决账会迁几条、哪本账是空的，每条都写成 `/ros-project rebuild <id>` 那一行，一个文件都不动。
`/ros-project rebuild` 是执行者：对任意已登记项目跑同一份清单，顺带做接管检查，
`lifecycle: adopting` 的项目在这里转成 `active`。

修复清单只做加法与格式迁移：建缺失目录、补 `other/index.yaml`、补项目 `README.md`、
阶段名写回（`survey|idea|novelty|plan → frame`、`experiment → prove`、`writing|rebuttal → present`）、
`route-card.md` 生成 `plan.md` 骨架、旧否决账 `rejections/` 迁成 `lessons/lessons.yaml`、
缺账时按模板建空账。

两条命令都不改结论：不补字段内容、不改阶段、不改裁决、不改教训、不删文件。
doctor 额外报门禁与审计的事实（缺产物、要补字段、核对错误、待重签项、旧版证据、缺对照、
旧卡判过的产物、下一步），这样「哪里坏了」和「怎么修」是两件事，读报告不会改盘。

### 7.5 命令到技能的映射### 7.5 命令到技能的映射

`SKILL_COMMANDS` 有六条：`ros-frame`、`ros-prove`、`ros-present`、`ros-review`、`ros-session`、`ros-next`。
`/ros` 路由到的那条也算。其余命令一律不武装，`research_write_artifact` 会因为没有 permit 而拒绝。

---

## 8 层三：策略层（`src/policy/`）

### 8.1 `active.ts`：permit

113 行，一张表。导出 `arm`、`disarm`、`current`、`currentPermit`、`currentProject`、
`claim`、`releaseTurn`，加两个测试缝 `resetPermits`、`peek`。

TTL 只在「已武装未绑定」状态生效：命令发出去 10 分钟内回合没起来，permit 作废。
已绑定的 permit 由回合结束释放，与时间无关。

### 8.2 `gate.ts`：写入拦截

450 行，三块：

1. **文件工具**（`write`、`edit`）：解析参数里的路径，先按字面判，再按真实路径判。
   `canonicalTarget` 取最长的已存在前缀做 `realpath`，所以 `other/link/claims.yaml`
   这种软链绕行也拦得住。
2. **shell**：解析命令行的动词与参数。`rm`、`tee`、`sed -i`、`>` 重定向、`mv`、`cp`
   等等按「写这个路径」处理；`git reset --hard`、`rm -rf .` 这类指向目录本身的命令，
   用 `rootOrAncestor` 判断它瞄准的是项目根，同样拒绝。
3. **工作区元数据**：`.research-os/**` 一律拒绝，话术单独一套。

代码里明说这是启发式：它提高误写的成本，不证明绕过不可能。
真正的边界是 DSH 的沙箱；这层只保证「结论不会在没人按键的情况下被改」。

三种 `GateCode`：`ROS_CONTROLLED_SURFACE`（项目内受控面）、
`ROS_CONTROLLED_SHELL`（shell 写同样的面）、`ROS_WORKSPACE_METADATA`（注册表与元数据）。

---

## 9 层四：内核（`src/kernel/`）

内核是纯函数加文件读写的集合：不依赖 HTTP，不依赖浏览器，不依赖 DSH 的具体服务。
测试大多直接对内核函数写。

### 9.1 `hash.ts`：内容指纹

- `canonicalYamlHash(parsed, omitFields)`：键排序后序列化再哈希，并跳过内核允许改写的字段
  （`status`、`frozen`）。批准一份预注册不该改变科学承诺本身的哈希。
- `fileSha256(path)`：只哈希声明的输入输出，8MB 上限，不跟随软链，超限报「跳过」而不是静默。
- 用途：预注册冻结、运行清单核对、写通道记账、图与产物的漂移检测。

### 9.2 `glob.ts`：唯一的 glob 展开器

两种形状：整段星（`experiments/*/prereg.yaml`）和段内星（`comparisons/*.yaml`）。
门禁和审计共用它。之前审计自己有一份只认整段星的实现，导致绑在部分星路径上的产物
从来没被检查过。

### 9.3 `surface.ts`：受控面

`CONTROLLED_PATTERNS`、`CONTROLLED_LABELS`、`KERNEL_OWNED_PATTERNS`、
`WORKSPACE_CONTROLLED_PATTERNS` 四张表，加 `isControlled`、`classifyAgainst`、
`kernelOwnedPattern`、`denialText`。写通道和门禁都从这里读，所以两份视图不会漂移。

### 9.4 `schemas.ts`：合同校验

1,159 行，18 个 schema 各一个 `validateX` 函数，加一组共享小工具。三种文件形态：
frontmatter（Markdown）、YAML 顶层、JSON（`results.json`）。
`validateText` 负责拆 frontmatter 再分派，`validateFile` 负责读盘。
`splitFrontmatter` 是全仓唯一的 frontmatter 解析器。

### 9.5 `records.ts`：三本账

- `plan.md`：`readPlanState` 读版本与 as_of；方案内容由写通道写。
- `rulings/rulings.yaml`：`readRulings`、`appendRuling`，解析时给缺字段项补默认值。
- `lessons/lessons.yaml`：`readLessons`、`appendLesson`；旧否决账 `rejections/` 只读兼容。
- 另外读 `comparisons/*.yaml`，产出 `ComparisonSet`（卡片与对照对象）。

解析器一律「读不懂就记警告，不抛异常」：账本坏一行不该让整个项目打不开。

### 9.6 `ledger.ts`：过程账本

`ledger/events.jsonl`，一行一个事件，只追加。字段是 W3C PROV 的子集：
`ts`、`type`、`actor`（human/ai/kernel）、`project`、`skill`、`agent`、`used`、`generated`、`data`。

十种事件：`skill.start`、`artifact.write`、`plan.amend`、`stage.advance`、`stage.back`、
`ruling.add`、`ruling.drop`、`lesson.retire`、`run.execute`、`guard.deny`。

`appendEvent` 用 `safeAppend`：写入失败不影响主操作，账本是痕迹不是凭据。
`artifact.write` 记 `{schema, styleWarnings, sha256, cardHash, styleHash}`，方案写入还带
`planVersion` 与 `planBumped`；后三个字段支撑「文件被通道外改过」「用旧卡判过」两类审计。
`plan.amend` 记 `{from, to}`：写通道把方案的 `version` 往上加一的时候追加一条。

### 9.7 `stage.ts`：阶段机与门禁

924 行。对外的是 `STAGES`、`checkStage`、`passStage`、`backStage`、`nextAction`，
另有 `readStage`、`stageIntegrity`、`listExperiments`、`scanOutOfStage` 供投影与门禁使用。
`ARTIFACTS` 表规定每段要什么，`STALE_EXEMPT` 规定哪些文件不参与待重签判定，
`EXPERIMENT_SLOTS` 规定每段至少几个实验。

`stageIntegrity` 交叉核对 `project.yaml` 的 stage 与账本里最后一次 `stage.advance`，
不一致时在简报里出一条 warning。

### 9.8 `audit.ts`：跨文件审计

最大的文件。117 条规则，两种严重度（§15）。
结构是「按主题分段，每段三到八条 `report(makeIssue(...))`」，没有规则引擎，
每条规则就是一段带条件的代码。

三个贯穿全文件的约定：

- 不抛异常。读不懂的数据变成一条 issue 或直接跳过。
- severity 与落进哪个数组必须一致。`error` 进 `errors`，`warning` 进 `warnings`，
  因为门禁只看 `errors`。
- 每条 issue 带 `requirement`，格式是 `组:对象`，供「规则追不回裁决」与界面分组使用。

### 9.9 `write.ts`：受控写入

271 行，整个受控面的唯一写入口（图走 `figure.ts`）。执行顺序：

1. 路径规范化：必须是项目内相对路径，不能含 `..`。
2. 内核自有面拒绝：`project.yaml` 给专门话术（阶段只能由两个命令改），
   `ledger/**` 与旧 `decisions/**` 给「只能由内核写入」。
3. 白名单：`WRITABLE` 列出所有可写模式，附带给人看的说明；不在表里就报
   「不是可写的合同文件」并列出允许项。
4. 前置产物：`WRITE_AFTER` 规定先后顺序。目前只登记两条依赖，词表先于调研
   （`other/assets/glossary.md` → `literature/survey.md`），方案先于对照对象
   （`plan.md` → `comparisons/_targets.yaml`）。先定词再写正文，先有主张再谈对照。
5. 大小上限 4MB，空内容拒绝。
6. schema 校验，失败抛 409 并带完整错误句。
7. 风格检查（只对正文类文件），结果进回执的 warning，不挡写入。
8. 机器段保护：`experiments/*/run.yaml` 已有 `machine:` 时拒绝手改，只能重跑覆盖。
9. 原话保护：`PRESERVED` 里 `rulings/rulings.yaml` 的 `quote` 与 `rule` 不许改，
   只允许补 `accident` 这类分析字段。模型转录人的话，不改写。
10. 软链与目录拒绝，然后原子替换（临时文件加 rename），最后追加账本
    `artifact.write`（含内容哈希、卡哈希、风格版本）。

`ArtifactError` 带状态码：`403` 表示权限（越阶段），`409` 表示状态冲突
（schema、原话、机器段、符号链接），`500` 表示 IO 失败。

### 9.10 `retire.ts`：清退

406 行。`retireRoute` 的执行顺序是硬编码的：

1. 校验教训五字段完整（`why` 带数、`cite` 能追、`revive_if` 可判）。
2. 校验 salvage 目标已经存在（「我本想留一段」是碎片丢失的典型方式）。
3. 写入教训（含从路线文本派生的 `avoid` 短语）。
4. 冻结表里这条路线产出的数字标注 `retired_by`/`retired_at`，保留可引用。
5. 删除产物文件与目录。
6. 账本追加 `lesson.retire`。

拒绝三种情况：教训不完整、salvage 目标不存在、目标仍是当前方案的证据。

### 9.11 `cards.ts`：写作卡

653 行。`loadCards()` 读 `cards/*.yaml`，`cardsForStage` 按阶段挑卡，
`cardForPath` 按文件挑卡，`checkAgainstCard` 在写完后核对，
`sectionTable` 生成回执里的分节检查表。

卡的结构：`stage`、`path`、`title`、`unit`、`purpose`、`note`、`guide`、`flexible`、`sections[]`；
每节有 `ask`（问什么）、`form`（写成什么形状）、`items`（条数范围）、`share`（占正文多少，
只用于成稿卡）、`aliases`（可以换的名）、`pairs`（坏例、为什么坏、好例、什么时候适用）。
卡里没有字数：长度由形状与条数间接定，成稿段的长度由 `paper/venue.yaml` 定。
`venue.ts`（77 行）读那份投稿约束：`venue`、`pages` 必填，`body_words` 与 `words_per_page` 可选。

### 9.12 `style.ts`：风格检查

检查密集否定、含糊归因、长句和术语堆叠等问题。检查器忽略表格行和排版标记，保留方案头部的多行正文。提示供修改时参考，详见[写作指南](STYLE.md)。

### 9.13 `lexicon.ts`：词表

297 行，三个来源：全局词表 `lexicon/cs-security-ai.yaml`（136 个概念，每个概念给中文词、
英文词、一句白话）、项目词表 `other/assets/glossary.md`（15–25 个本项目在用的词）、
自造词 `other/assets/coined.md`。审计只抓便宜的一半：引号里出现却没登记的术语。

### 9.14 `capability.ts`：阶段能力表

`ARTIFACT_OWNERS`（21 条路径规则）、`FIGURE_DIRS`（`paper/figures`）、
`stageOrder`、`ownerStage`、`canWrite`、`assertCanWrite`。
它与 `stage.ts` 只有类型依赖，避免循环引用。

### 9.15 `figure.ts`、`latex.ts`、`bibtex.ts`、`arxiv.ts`：外部材料

- `figure.ts`：图走第二条写通道，路径限 `paper/figures/`，16MB 上限，记 size 与 sha256。
- `latex.ts`：固定工作目录、固定入口 `paper/main.tex`、关闭 shell escape、带超时，
  按 `latexmk → pdflatex → xelatex → lualatex` 的顺序找可用引擎，只回最后几条错误。
- `bibtex.ts`：宽容的 BibTeX 读取器，只取 key 与 DOI/arXiv/标题/年份，坏条目记成数据。
- `arxiv.ts`：一个 Atom 查询加一个小解析器，不引入客户端库。

### 9.16 `run.ts` 与 `run-exec.ts`：运行清单

- `run.ts` 是读者：`verifyRun` 检查 `run.yaml` 声明的输入输出哈希，缺清单只算 warning。
- `run-exec.ts` 是写者：`executeRun` 起子进程跑命令，记退出码、墙钟时间、输入输出哈希、
  运行环境到 `machine` 段，失败也写清单并记 `failures`。
  带 `machine:` 的清单，写通道拒绝手改；人要写的是 `failures`、`seeds`、`cost` 这些机器不知道的话。

### 9.17 `digest.ts`、`context.ts`、`state-cache.ts`：三个读视图

- `digest.ts`：把方案、调研、查新、预注册、论文、评审解析成界面能直接渲染的短字段。
  字段不存在时留空，界面显示「没有」，不显示 0。
- `context.ts`：技能开工时拿到的简报，二十来行：阶段、门禁、方案版本、缺失、待重签、
  后续阶段材料、旧版证据、
  审计错误、对照覆盖、裁决（最多三条）、教训（最多两条）、可写范围、禁写提示、最近事件。
  它有行预算，因为它每一段长文都要重读一次。
- `state-cache.ts`：投影缓存。内核写操作 bump 一个 revision，命中即失效；
  手工改文件最多 60 秒（`DEFAULT_TTL_MS`）后被看到。工具调用不走缓存，永远读新鲜的。

### 9.18 `workspace-mode.ts`

三态：`unjoined`（没有注册表）、`paused`（有 `paused` 标记）、`enforced`。
一个 `existsSync` 决定。提示段、门禁、命令面板都读它，所以暂停是一个动作生效、
不需要重启。

### 9.19 依赖方向

![内核依赖：箭头指向被依赖的一方，底层是 hash、glob、surface](img/framework-kernel-deps.svg)

没有循环：`capability` 只从 `stage` 取类型，`audit` 只从 `stage` 取 `basedOnPlan` 与类型。

---

### 9.20 `identity.ts`：改名

一个函数 `renameIdentity(root, from, to, title?)`，做三件事并返回一份账单：

- 重写 `project.yaml` 的 `id`、可选 `title`、`updated`；`created` 不动（项目还是那一天开始的）。
- 把 `claims/claims.yaml`、`rulings/rulings.yaml`、`lessons/lessons.yaml`、`decisions/*.yaml`
  顶层 `project: <旧id>` 那一行改成新 id。只认整行，正文里出现的旧名不碰。
- 扫一遍项目（跳过 `.git`、`ledger/`、`other/files/`、`other/assets/`、二进制与大于 512KB 的文件，
  最多 400 个），把仍然提到旧名的文件列出来。这是给人读的线索：`other/index.yaml` 的条目 id、
  路线卡正文里的会场名，改不改是人的判断。

ledger 不在改写范围里：历史事件保留旧 id，命令行随后追加一条 `project.rename`。改名是身份变化，
不是历史修正，这条边界与「账本只追加」是同一条。

## 10 层五：技能（`skills/`）

### 10.1 八个技能

| 技能 | 阶段 | 一句话 | 正文行数 |
|---|---|---|---|
| `ros-frame` | frame | 把方向、方法、判据一次定下来，交一份方案 | 43 |
| `ros-prove` | prove | 预注册、跑、判、冻结数字 | 35 |
| `ros-present` | present | 大纲、逐节写、对照、评审回应 | 39 |
| `ros-review` | any | 跨阶段反方评审 | 48 |
| `ros-session` | any | 会话交接：写或接手 `handoff.md`，新会话接着干 | 30 |
| `ros-next` | any | 只读讨论方向或操作，给出推荐理由 | 23 |
| `ros-check` | any | 只读体检：查文风、术语、句长，默认只跑确定性检查，人说“逐句”才起子智能体 | 32 |

`skills/registry.ts` 在加载期校验：人类可见技能上限 7（`MAX_HUMAN_SKILLS`），
注册目录固定 8 个（`EXPECTED_SKILL_COUNT`，测试锁住；其中 `ros-rebuild` 只由 `/ros-project` 打开，不算人类可见名额），正文不超过 120 行
（`MAX_BODY_LINES`），每个技能最多引 8 篇参考（`MAX_REFERENCES`）。
校验失败会 `console.warn` 并跳过该技能，不会静默改变行为。

### 10.2 manifest 的字段

```yaml
name: ros-frame
version: 1.0.0
kind: primary            # router | primary | sub（sub 只剩类型，防止旧清单静默通过）
description: …           # 给人和给模型看的一句话
when_to_use: …           # 什么时候该用
stage: frame             # frame | prove | present | any
intents: [立题, 调研, …]  # 自然语言线索
requires: [project]
delegates: [ros-lit-search, …]   # 指向 references/，不是子技能
outputs:                 # 声明它产出什么，审计会核对
  - path: plan.md
    schema: plan/v1
decisions: []            # 决策卡已删除，字段保留为空以兼容旧清单
forbid: [ … ]            # 这个技能明确不许做的事
read_only: true          # 只读技能：不声明 outputs，写工具会拒绝（目前只有 ros-next）
invocation: { user: true, model: true }
```

`delegates` 指向 `skills/references/` 里的 27 篇程序文档（合计 54KB、922 行），
按需读取。没有子技能这一层：一层技能加一层参考文档，比两三层技能树好维护，
也让「技能数量」这个上限可以硬编码进测试。

### 10.3 SKILL.md 写什么

正文只写这个技能的执行顺序、判断标准、以及三到五条禁令。字段表在 schema 里，
每节该问什么在写作卡里，正文不重复这两样。模型开工时通过 `research_skill_start` 一次拿到
manifest 摘要、简报、写作卡、语体块与词表差，正文里重复的内容只会挤占注意力。

### 10.4 evals

每个技能目录下有 `evals/*.yaml`，两类用例：正常输入该产出什么，禁止行为该被拒绝。
`scripts/skill-eval.mjs` 跑 57 条检查（29 条用例），全部离线、确定性，不调用模型。

### 10.5 技能的粒度

一个技能对应一段，但一次调用不必做完整段。六份正文都有「范围」一节，说明三件事：

- 只做被点名的部分，不补没点名的产物。
- 前置不够就停下来说清楚，不为凑齐而编。
- 结尾报三行：写了什么、还缺什么、下一步。

`/ros-review` 也一样：可以只点名审引用、只核一条主张的证据链、只复现一个实验；
没点名时它按审计错误与证据链挑最可能错的先审。

技能的 `outputs` 清单是这一段**应该**产出的全集，不是每次调用的最低要求；门禁在 `/ros-pass`
时才要求全集。两者不矛盾：清单说明这一段的终点，范围说明这一次走多远。

---

## 11 每段怎么干活

前面几章讲的是机制：文件、门禁、写通道。这一章讲操作，按段回答四个问题：写哪些文件、被什么约束、
约束在什么时候以什么形式到达模型、怎么算这一段做完。

三段加一个跨段评审，每段都有主文件与一批台账；细节最多的是实证段（代码、运行、溯源）与成稿段
（写作卡、对照、评审），所以这两段写得最长。

### 11.1 约束怎么到达模型

同一个约束会在三个时刻出现，每次的形式不同。理解这一点，才知道为什么门禁能拦住一个模型
已经“写完了”的东西。

**第一处：开工注入。** `research_skill_start` 的返回文本由五段拼成。

1. 头部：技能名、版本、kind、stage、要读的参考文档、声明的产物、本段生效的写作卡路径、禁令。
2. 内核简报：阶段、门禁、方案版本、缺失产物、待重签项、后续阶段材料、旧版证据、审计错误、对照覆盖、裁决与教训、
   可写范围、禁写提示、最近事件。
3. 写作卡全文，由 `renderCard` 渲染成一节一段的可读文本。
4. 篇幅换算行（只有带占比的卡才有）：读 `paper/venue.yaml`，把「Introduction 8–16%」
   换成「约 1.0–2.1 页」；没有那份文件就说还没有，不编页数。
5. 会话和文档共用的写作提示（`VOICE_RECEIPT`）。
6. 词表差集，四行。

其中内核简报里还有一到三行会话交接（§11.7）：上一份交接写于何时、哪个阶段与方案版本、
之后账本又多了多少条事件，然后是一行下一步与一行悬而未决（只列前两条）。它在任何技能的开工里都出现，
不只是 `/ros-session`：新会话不记得问，所以不能只在问的时候给。

写作卡的渲染格式是固定的，下面是 `cards/frame-plan.yaml` 的节选：

```
【写作卡】方案 → plan.md
用途：交出判断链，不是交出方案书……
先定词：每节的用词来自你的项目用词表（other/assets/glossary.md）……
注意：frontmatter 由 schema 卡着，正文只写展开与出处……

■ 1. 缺口　2–6 条
  问：每条写四件事：现象（别人测到的数，带分母）、为什么现有做法解释不了……
  形（每条）：现象（数字与分母）→ 解释不了或没覆盖 → 谁试过 → 失败在哪一步；节末一句检索分母
  差：「现有方法在复杂场景下仍有不足，值得进一步研究。」　← 空
  好：「同一模型同一任务集上，三种运行时防御……⟨0/7⟩ 对 ⟨1/17⟩……」
  能这么写的条件：现象要带数字和分母，而且这个数字是别人已经报告过的……
```

语体块是固定的三行：句子照 `other/assets/voice-examples.md` 的示例段落写，没有示例先摘两段；
判断之间的关系用连接词写出来（因为、所以、但是、例如），连续三句没有关系词就补一个或拆段，
破折号插叙改括号、冒号只用在列表标签后、「不是X，而是Y」一篇最多一处、开头不写「值得注意的是」；
术语用读过的论文里的词，没有公认中译就写英文原词，新词先进 `other/assets/coined.md`，
第一次出现给一句白话。

词表差集是四行：用了但不在词表或隔离区的词、表里有但写法不一致的词、隔离区自创词漏进正文的、
词表条数。它只报这一份文件造成的差，不重投整张表。

这三样都在**工具结果**里，不在系统提示词里。系统提示词只有一段 3,957 字的静态说明，
写的是规则边界（人能做什么、模型不能做什么、回答怎么组织）。理由有两个：写作卡只在动手前需要，
四十 KB 的正文在每一节都要重读一次，放进系统提示词等于每回合都付一次钱；工具结果是按需拉的，
拉一次用一次。

**第二处：写入时。** `research_write_artifact` 是合同的检查站，五道关按顺序：permit 与技能名、
路径与阶段、schema、专业前置（词表先于调研、`plan.md` 先于对照对象、机器段不许手改、原话不许改、
预注册冻结），最后是风格检查。前四道拒绝写入，第五道只在回执里警告。

回执本身也是约束的一部分，四块内容：

- `wrote <path> (<bytes> bytes, schema <id>)` 与警告行；
- 节检查表：每节实际字数或条数、这一节的形状与它要回答的问题；成稿段有投稿约束时
  再换算成占正文的百分比与页数；形状不合时附一条例句；
- 锚点：语体块（正文类文件）、词表差集、`based_on_plan` 提醒；
- 下一步提示：阶段推进是人的动作。

**第三处：事后审计。** `auditProject` 在门禁、`/ros-doctor`、`research_gate`、
工作台投影四个地方被调用。它读已经落盘的文件，按写作卡逐节核对（`doc.*` 八条），
再做跨文件一致性（引用、冻结表、主张证据链、对照卡引文等）。

三处分工的意图：卡在动手前把写法给定下来，写入时把结构错挡在磁盘外，事后审计只兜一致性。
把全部约束压到审计一处，结果是每次写完都要重写一遍，而重写正是写作卡想避免的事。

### 11.2 frame 段（立题）

立题段交一份判断链：为什么是这个缺口、为什么这条路线能解释它、怎么判它失败。

#### 11.2.1 写哪些文件

| 文件 | schema | 写作卡 | 谁写 | 段内的作用 |
|---|---|---|---|---|
| `other/assets/glossary.md` | 无（词表格式） | 无 | 技能 | 15–25 个本项目在用的词，调研的写入前提 |
| `literature/survey.md` | `survey/v1` | `cards/survey.yaml` | 技能 | 现状、最强基线、未解释现象、缺口清单 |
| `literature/search-log.yaml` | `search-log/v1` | 无 | 技能 | 检索式、命中、筛后、纳入与阅读深度 |
| `literature/novelty.md` | `novelty/v1` | `cards/novelty.yaml` | 技能 | 最近邻的 A/B/C 分类、delta、可推翻实验 |
| `plan.md` | `plan/v1` | `cards/frame-plan.yaml` | 技能 | 唯一活动方案，带版本 |
| `comparisons/*.yaml` | `comparison/v1` | `cards/comparison.yaml` | 技能 | 每一格必答的同类工作对照，带原文引文 |
| `claims/claims.yaml` | `claims/v1` | 无 | 技能 | 1–5 条可被推翻的主张，带状态与证据指针 |
| `rulings/rulings.yaml` | `rulings/v1` | 无 | 人（`/ros-rule`）或技能转录 | 人说过的话，逐字，只增 |
| `lessons/lessons.yaml` | `lessons/v1` | 无 | `research_retire` | 被放弃的路线 |
| `handoff.md` | `handoff/v1` | `cards/handoff.yaml` | 技能（`/ros-session`） | 每段必交；本段收尾写成本段的 stage |

#### 11.2.2 方案的结构

`plan.md` 的 frontmatter 分三组：身份与判据（`version` 与问题、主张、基线、数据、指标、
两个阈值、预算、停止条件、增量、反例）、判断链（`insight`、`literal_reading`、`framing` +
`framing_note`、`explanations` + `insight_pins`）、结构与排期（`challenges`、`components`、
`timebox`）。正文七节由卡规定：缺口、洞察、挑战与组件、反例表、对照、判据与预算、已知风险。

三条结构约束由 schema 在写入时拒绝，不是靠审计提醒：

- `components[].motivated_by` 必须指向真实挑战，且每条挑战都要有组件承接；
- `explanations` 2 到 4 条，每条带一个不同预测，`insight_pins` 指向其中一条；
- 正文不能出现卡外小节（写「修改记录」会被 `doc.section.unknown` 挡）。

#### 11.2.3 立题段四张卡的节与形状

卡不是建议清单，是写入后审计逐节核对的依据。卡里没有字数：每节给一个 `form`
（写成什么形状）和/或 `items`（几条）。形状定死了，一节不容易写散；真需要多写时，
也不会被一个数字拦住。下表是四张卡实际的节与形状（`—` 表示这一节不是清单）：

| 卡 | 节（按卡顺序） | 条数 | 形状 |
|---|---|---|---|
| `survey` | 问题与威胁模型 | — | 四句：谁 → 什么条件 → 什么手段 → 什么目的；加一句边界 |
| | 最强简单基线 | 2–6 | 每条两句：怎么做 → 它报过的数字与分母 |
| | 已有工作分几类 | 3–6 | 每条三句：谱系与判什么 → 代表工作 → 共同看不见什么 |
| | 共同漏了什么 | — | 三句：缺口 → 点名几篇漏在同一点 → 为什么是整条谱系 |
| | 每类为什么漏 | 1–6 | 每条两句：三种原因选一个 → 证据 |
| | 缺口清单 | 2–6 | 每条四句：现象 → 解释不了 → 谁试过 → 失败在哪一步 |
| | 未核验 | 0–10 | 每条一句：哪篇的哪个结论 → 读到几分 → 补什么 |
| | 来源 | 1–60 | 每篇一行：名字 → arXiv/DOI → 阅读深度 → 本地路径 |
| `novelty` | 最近邻 | 1–3 | 每篇两句：它做了什么（带数字）→ 差在哪个量 |
| | 逐项对照 | — | 一张表最多四行：维度 → 它 → 我们 → 这一行是否改变结论 |
| | 一句话的增量 | — | 一句：我们做了什么它没做，句末指向判别实验 |
| | 别人会说「这不新」的理由 | 2–3 | 每条两句：点名论文与它的说法 → 你的回答 |
| `comparison` | job / common / better / ours / diff / check / verdict | — | 每节一句到三件：决定（带 at/supports）、cite + 逐字 quote + what、选哪边、A 是 X 我们是 Y、表号或命令、三选一 |
| `frame-plan` | 缺口 | 2–6 | 每条四句：现象 → 解释不了 → 谁试过 → 失败在哪；节末检索分母 |
| | 洞察 | — | 两句：一句事实 → 这句假了方法哪一步塌 |
| | 挑战与组件 | 2–5 | 每条三句：组件 ← 哪条挑战 → 堵哪一步 → 去掉它哪个反例通过 |
| | 反例表 | — | 四列表：输入 → 去掉谁 → 指标变成多少 → 说明什么 |
| | 对照 | — | 每张对照卡一句：选哪边 → 差在哪个数 |
| | 判据与预算 | — | 四句：支持阈值、失败阈值、停止条件、预算，各带一句来源 |
| | 已知风险 | — | 两条：最可能的死法 → 最便宜能区分的实验 |

审计对卡只判结构。五条 error：没一级小节（`doc.sections.missing`）、卡外小节
（`doc.section.unknown`）、缺必需节（`doc.section.missing`）、空节（`doc.section.empty`）、
节序不符（`doc.section.order`）。三条 warning 不挡门禁：条数不在区间（`doc.items.count`）、
节里还有占位（`doc.section.placeholder`）、成稿段的占比偏出常见区间（`doc.section.share`）。
没有一条规则因为「写太长」报错。

#### 11.2.4 台账与对照

- **调研**：`survey/v1` 要求 `problem` 与至少两条 `baselines`；`metrics`、`unexplained`、
  `transfer_candidates`、`data_strategy`、`semantic_separation` 可选。卡要求八节，
  其中「共同漏了什么」与「缺口清单」是判断链的入口。
- **检索记录**：`search-log/v1` 的 `queries[]` 记检索式与命中数，`screening` 记
  筛前、筛后、纳入、排除四个数，`included[]` 每条记 `ref`、`depth`（full / abstract / title）、
  本地文件（`file`，旧写法 `path` 也读）或 `url`。分母对不上 `search-log` 的缺口会被审计点名。
  引文逐字回查只读 `literature/text/*.txt`：PDF 放在 `other/files/` 不算读过，正文要转成文本。
- **查新**：`novelty/v1` 的 `neighbors[]` 按 A/B/C 分类。A 类（别人已经做完同一件事）必须写
  `blocking_evidence`、`why_fully_solved`、`claim_scope_check` 三个字段，这是唯一能一票否决路线的分类；
  B 类（部分重叠）与 C 类（同方法不同场景）写 `delta` 与 `falsifier`。
  一票否决要付三笔代价。`search-log` 里这篇的 `depth` 必须是 `full`（否则错误
  `novelty.blocking.abstract_only`）；`blocking_evidence` 要抄一句原文（「」括起，≥12 字），
  本地有 `literature/text/<编号>.txt` 时逐字回查，抄不出或对不上是错误 `novelty.evidence.unquoted`
  / `novelty.evidence.unverified`，没有本地全文时降为警告；`claim_scope_check` 要指到它测了什么
  （表号、分母、图、节号），指不出来是警告 `novelty.veto.unspecified`，因为判断这篇读够没有是人的事。
  有 A 类时「被否决的方向」一节必填（错误 `novelty.veto.unrecorded`）：谁否的、它没覆盖什么、
  什么条件下再看。这一节在 `novelty.md` 里，不在 `plan.md` 里，方案仍然只有当前这一条路线。
  B/C 的 `delta` 与 `falsifier` 至少一处要指到一个可核对对象（数、表、图、节、数据或文件），
  两处都指不出是警告 `novelty.delta.vague`；方案的 `delta` / `falsifier` 同一套判据（`plan.delta.vague`）。
- **对照**：`comparison/v1` 的 `at` 只能是七格之一（缺口、问题、洞察、方法、实验、写作、评审），
  `verdict` 三选一（adopt-common、adopt-better、third-way），`common` 与 `better` 各带
  `cite`、`quote`、`what`。立题段门禁要求缺口与方法两格至少各一张卡。
  引文要逐字：本地有全文时审计在 `literature/text/*.txt` 里找这句话，找不到是 error。
- **主张**：`claims[].status` 五态（pending、supported、refuted、invalidated、contested），
  非 pending 必须有至少一条 `evidence`；`evidence[].kind` 三选一（experiment、paper、analysis），
  `ref` 必须能解析；可选 `artifact` 与 `sha256` 把支撑钉在文件的那一版上。

#### 11.2.5 顺序与前件

两条前置由写通道强制：

- 写 `literature/survey.md` 之前必须有 `other/assets/glossary.md`（先定词再写正文）；
- 写 `comparisons/_targets.yaml` 之前必须有 `plan.md`（先有主张再谈对照）。

词表本身是一张 Markdown 表，五列：概念（英文）、用词、一句定义、范围、来源。来源一列是审计的依据，
没有来源的行算「未核验」。自造词先放进 `other/assets/coined.md` 隔离，进了正文才算出版面。

#### 11.2.6 什么时候算做完

`/ros-next` 报的不是「还缺灵感」，而是门禁的合取式：五份产物与 `handoff.md` 存在且 schema 通过、
两格对照覆盖、审计 error 为 0、固定结构完好、`plan.version` 非空、claims 已按当前方案重签。
通过由人敲 `/ros-pass`。

### 11.3 prove 段（实证）

实证段把方案里的一条预测变成一次可追的运行。这一段的每个数字都要能追回一次进程。

#### 11.3.1 六个文件

| 文件 | schema | 谁写 | 内容 |
|---|---|---|---|
| `experiments/<id>/prereg.yaml` | `prereg/v1` | 技能 | 问题、假设、预测、区分对、数据与划分、基线、方法、指标、两个阈值、预算、停止条件 |
| `experiments/<id>/config.yaml` | 无 | 技能 | 模型与版本、seed、数据路径、参数、费用上限 |
| `experiments/<id>/run.py` | 无 | 技能 | 最小可复现脚本，读 `config.yaml`，写 `results.json` |
| `experiments/<id>/run.yaml` | `run/v1` | `research_run`（机器段）+ 人补注 | 命令、退出码、用时、输入输出哈希、环境 |
| `experiments/<id>/results.json` | `results/v1` | 运行产出，技能整理 | 指标、分母、逐折值、版本、成本 |
| `experiments/<id>/verdict.md` | `verdict/v1` | 技能 | 判决、归因、偏离、边界、失败 |
| `evidence/frozen.yaml` | `frozen/v1` | 技能 | 每个可引用数字一行，带来源与运行 |
| `handoff.md` | `handoff/v1` | 技能（`/ros-session`） | 每段必交；实证段收尾前更新到实证 stage |

#### 11.3.2 代码怎么管

- **参数只在一处**：`config.yaml`。模型名、版本、seed、数据路径、超参、费用上限都写这里；
  `run.py` 读它，不把参数散在脚本里。改一个参数就是改一行配置，哈希随之变化。
- **脚本最小可复现**：`run.py` 从项目根运行，只依赖 `config.yaml`，把 `results.json` 写回同目录。
  依赖、数据说明、临时脚本放 `other/`，它们不进合同面。
- **执行通过工具**：`research_run({experiment, command, timeout_seconds, model?, image_digest?})`
  起子进程，cwd 是项目根，shell 执行，超时用 SIGKILL 杀掉并记 `timed_out`。

工具写进 `run.yaml` 的机器段字段是真名实姓：

```
machine:
  written_by: research_run
  ran_at: 2026-12-08T06:12:44.318Z
  wall_seconds: 41.2
  timeout_seconds: 3600
  timed_out: false
  substrate: { node: v24.19.0, platform: linux, arch: x64, model: …, image_digest: … }
```

`machine` 之外，工具还写 `command`、`started_at`、`exit_code`、`wall_seconds`、`inputs`、`outputs`、
`versions` 与 `cost.wall_seconds`。两个哈希列表各有内容：`inputs` 记配置、脚本、预注册三个文件的指纹，
`outputs` 只记录本次检测到新建或更新的结果与判决文件。账本同时追加一条 `run.execute`。

失败运行的写法和成功一样，只是多一个 `failures: [{reason}]`，`exit_code` 是非零。
带 `machine:` 的清单，写通道拒绝手改（409），只能重跑覆盖；要补说明就写 `note` 类字段。

#### 11.3.3 预注册的冻结

`prereg.yaml` 的 `status: approved` 是承诺的时刻。写通道在这一刻自动补 `frozen.sha256`，
哈希是去掉 `status` 与 `frozen` 之后整份内容的 canonical 哈希，审计用同一个函数重算。

四个时刻的行为不同：

- 写一份 `approved` 的 prereg：自动盖哈希。
- 结果出现之前改阈值：允许，哈希跟着重算。这是同一个实验还在定稿。
- `results.json` 或 `verdict.md` 已在盘上再改判据：写通道拒绝（409）。改判据就新开实验 id，
  或由人手工改文件并写一条裁决说明。
- `research_run` 启动前还会再冻一次：手写、脚本生成、还没盖哈希的 prereg，在跑之前补上。
  所以「有结果却没有冻结哈希」这个状态不会出现。

判决按 `cards/experiment.yaml` 的五节写：主结果、机制证据、与预注册的差别、结论的边界、
失败与异常（可选，0–8 条）。每节的形状是固定的：主结果是「主指标 → 基线同一指标 → 差值与区间」，
机制证据是「消融支持了哪条机制 → 哪条竞争解释还没排除」，偏离是「偏离了哪处 → 为什么 →
哪条结论打折」，边界是「什么条件下成立 → 条件破了会怎样」。审计逐节核对结构，
`verdict.md` 里出现的每个数还要能在冻结表找到一行。

#### 11.3.4 溯源链

一条数字从方案到正文要经过六份文件，每一跳都有可核对的指纹：

1. **方案版本**：`plan.md` 的 `version`，prereg 的 `based_on_plan` 抄它。
   版本落后就是 `stale`。
2. **预注册指纹**：`prereg.frozen.sha256`。冻结后被改，审计报 `prereg.modified`（error）。
3. **运行清单**：`run.yaml.machine` 与 `inputs`、`outputs`。审计对每个声明的文件重算 sha256，
   不符报 `run.hash_mismatch`（error）；退出码非零但没有 `failures` 报 `run.invalid`。
4. **原始结果**：`results.json` 的 `metrics`、`denominators`、可选 `per_fold` + `fold_split`、
   `versions`、`cost`。有 `metrics` 没分母报 `results.denominator.missing`，没有基线报
   `results.baseline.missing`。
5. **判决**：`verdict.md` 的 `verdict`、`attribution`、`attribution_evidence`、`next_change`、
   `diagnosis`、`mechanism`、`boundary`、`failures`。全部不确定报 `verdict.all_uncertain`；
   说支持但证据指针缺失报 `verdict.evidence_missing`。
6. **冻结表**：`evidence/frozen.yaml` 每个数字一行 `{name, value, source, run}`，
   可带 `seed` 与 `based_on_plan`。少一行报 `frozen.missing`，来源版本落后报 `frozen.stale`；
   被清退路线的数字保留并标 `retired_by` + `retired_at`，拿它当支撑报 `frozen.retired.cited`。
7. **主张与正文**：`claims` 的 `evidence` 指到上面某一份文件，可带 `sha256`。
   成稿段的正文数字从冻结表抄，抄错只能靠对照卡与评审发现，这是全书唯一没有机械保证的一跳。

![实证的溯源链：方案版本、预注册哈希、运行清单哈希、结果、判决、冻结表、主张、正文](img/framework-provenance.svg)

#### 11.3.5 溯源不到的地方

诚实列清楚，免得把「有清单」当「全可复现」：

- **数据内容**：`research_run` 只哈希固定的三个输入（配置、脚本、预注册）。数据文件的内容哈希
  没有自动记录，数据版本靠 `prereg.data` 与 `results.json.versions` 的一句话。
- **模型侧调用**：API 调用次数与花费要人写进 `cost`，工具只记墙钟时间。
- **硬件与环境**：`substrate` 自动记 Node 版本与平台，模型名与镜像摘要由调用方传参。
- **时钟**：`ran_at` 是运行机器的时钟，跨机器比对时要考虑时区。

#### 11.3.6 什么时候算做完

门禁要求每份证据存在且 schema 通过：至少一个实验的 prereg、results、verdict，冻结表，
更新过的 claims，以及 stage 为实证、没有落后的 `handoff.md`。对照覆盖要求「实验」一格。审计 error 必须为 0：
预注册冻结、运行清单、判决、冻结表、主张证据链都在这一层检查。

### 11.4 present 段（成稿）

成稿段把判决写成能投的稿。写作约束在这一段最密，因为它要同时约束结构、篇幅、语体、术语、
数字与引用；其中篇幅是唯一一条由投稿而不是由框架定的。

#### 11.4.1 篇幅从哪来：venue 定总量，卡给占比

论文的节数、节名、长度都由投稿决定，所以成稿卡不写字数，也不要求节名一字不差。
两张东西分工：

- `cards/writing.yaml`：常见的七节，每节一个问题、一个形状、一对好坏例，外加一个
  「占正文多少」的参考区间。七节都可以换名（`Method` / `Methodology`、`Experiments` /
  `Results`、`Threats to Validity` / `Limitations`，登记在 `aliases` 里），也可以增减。
  这张卡是 `flexible: true`：卡外小节（`Background`、`Appendix`）不算错，只有 Introduction 是必需的。
- `paper/venue.yaml`：这个项目投哪里、正文几页。它可选；写它是为了让「几页」变成一个数字：

  ```yaml
  venue: USENIX Security 2027
  pages: 13            # 正文页数上限，不含参考文献与附录
  body_words: 7500     # 可不写，默认 pages × 600
  ```

  有了它，回执把每节的词数换算成页数；没有它，回执只报「占正文百分之几」。

卡里各节的参考占比（占正文词数）与形状：

| 节 | 常见占比 | 形状 |
|---|---|---|
| Introduction | 8–16% | 四步按顺序：重要性 → 前人 → 我们做了什么 → 结论与边界 |
| Related Work | 5–12% | 每条线一句「它在做什么」+ 一句「最近那篇差在哪个实验」 |
| Method | 12–28% | 先总述，再每个组件一句「读什么、写什么、省哪一步」 |
| Experiments | 20–38% | 设置 → 主表 → 消融；每个数字带分母 |
| Threats to Validity | 3–8% | 每条：破坏了哪个条件 → 结论变成多少 |
| Discussion（可省） | 2–10% | 只写解释不了的和与文献不一致的 |
| Conclusion | 2–5% | 三句：结论 → 边界 → 下一步的具体实验 |

占比只在一个条件下被检查：项目写了 `paper/venue.yaml`。审计算每节占正文的百分比，
超出参考区间上限一倍半或低于下限一半才报 `doc.section.share`（warning）；正文总词数
超过 `body_words` 的 5% 报 `paper.length.over`（warning）。两条都不挡门禁，砍哪一段
是作者的决定。

结构上仍然有硬约束，只是不以卡为准：Introduction 必须在（`doc.section.missing`，error），
空节是 error，`claims-map` 把主张挂到一个正文里不存在的节上也是 error
（`claims_map.section_missing`）。节序乱了只报 warning（`doc.section.order`）。
`/ros-doctor` 会把「按旧卡判过的产物」列出来，卡改过之后它不会沉默。

#### 11.4.2 一节写下来的顺序

1. 先定篇幅与章节树。`paper/venue.yaml` 记投稿与页数（可选，但没有它就没有页数换算）；
   `paper/claims-map.yaml` 记章节树与每节承载的主张。没有主张支撑的节删掉，没有节承载的主张
   补写或降级。每条可带 `sections`、`figures`、`numbers`（冻结表里的名字）。
2. 逐节写 `paper/main.tex`，写完立即 `research_compile`，能编译再写下一节。
3. 每写完一节，开一张对照卡（`at: 写作`），对照三篇固定工作的同名小节。这是硬步骤，
   `ros-present` 的正文写着「不许跳过」，门禁要求「写作」一格至少一张卡。卡有七节：
   job、common、better、ours、diff、check、verdict，每节的形状见 §11.2.3。
4. 独立评审：换一个上下文调 `ros-review`，写 `reviews/<round>/review.md`。
5. 回应：`reviews/<round>/comments.md` 与 `responses.yaml`，用 `cards/rebuttal.yaml`。

#### 11.4.3 数字、引用、术语

- **数字**：正文每个数从 `evidence/frozen.yaml` 抄；`claims-map` 的 `numbers` 把一条主张
  与冻结表的行对上。没有分母的数、拿分数冒充小数的写法在审计里会被点名。
- **引用**：`paper/references.bib` 由审计的引用规则核验。正文有引用但没有 bib 文件报
  `bib.missing`（warning）；引用键在 bib 里找不到报 `citation.undefined`（error）；
  bib 条目没被正文引用报 `citation.unused`（warning）；`novelty` 的最近邻引用解析不到报
  `novelty.ref.unchecked`。
- **术语**：`paper/main.tex` 在 `VOCAB_PATHS` 里，写入回执带词表差；引号里的自造词未登记报
  `vocab.coined.bare`。
- **语体**：`checkStyle` 九条规则在写入时以 warning 返回（防防御式链、含糊归因、虚假平衡、
  绝对加免责、长句、术语堆叠、术语漂移、重复句、缺连接词）。它们不挡写入，但会出现在回执里。

#### 11.4.4 图与编译

- 图只落 `paper/figures/`，用 `research_write_figure` 写，16MB 上限，账本记大小与 sha256。
  实证段不产图，理由见 §18 的 D6。
- `research_compile` 固定入口 `paper/main.tex`，固定工作目录 `paper/`，关闭 shell escape，
  按 `latexmk → pdflatex → xelatex → lualatex` 的顺序找引擎，非 latexmk 引擎跑两遍，
  只回最后几条错误，成功时写 `paper/main.pdf` 并记账。
- 图的引用与图注：`paper.caption.missing` 检查每个 `figure` 环境有没有 `\caption`；
  `claims_map.figure_missing` 检查 claims-map 声明的图是否存在。

#### 11.4.5 评审与回应

`reviews/<round>/review.md` 的 schema 要求：`round`、`verdict`（PASS / WARN / FAIL）、
至少两个 `reviewers`，每人有 `role`（novelty / rigor / clarity / reproducibility）与
自己的 `verdict`、`issues[]`；`meta` 里写 `strongest_objection` 与 `strongest_version`。
至少一个 rigor 角色、一个 clarity 角色。独立性写在 `independence: {context, model_family,
same_as_proposer}`；缺这一节或把 `same_as_proposer` 写成 true，审计报
`review.independence.missing`（warning），因为同上下文评审不算独立。

评审是独立上下文，不改原文（`ros-review` 的禁令）。FAIL 会挡住成稿门禁：`review.md` 的
`verdict: FAIL` 在门禁里被当成 schema 失败。回应要覆盖每一条 issue：`responses.yaml`
的 `responses[]` 每条有 `id`、`response`、`status`（addressed / disputed / partial / pending），
pending 或未覆盖的会被 `review.response.pending`、`review.issue.unaddressed` 点名。
回复本身按 `cards/rebuttal.yaml` 三节写：逐条回应（1–20 条，每条三句：原话 →
做了什么 → 改在哪份文件的哪一节）、没改的与为什么不改（0–10 条，每条三句：意见要点 →
不采纳的理由 → 给审稿人的台阶）、改完之后主张的变化（每条 claim 一句：改动方向 → 新范围 →
论文里的位置）。

#### 11.4.6 什么时候算做完

门禁要求 `plan.md`、`handoff.md`、`claims`、`claims-map`、`main.tex`、至少一份 `review.md` 存在且通过 schema，
「写作」一格对照覆盖，审计 error 为 0。成稿段不查 stale：稿子由评审与对照来判，
缺一个 LaTeX 版本号不该把交付段锁死。

### 11.5 ros-review（跨段）

`ros-review` 不是一个阶段，是一个可以在任何阶段调用的审稿技能。它的输出固定是
`reviews/<round>/review.md`，`round` 由人给（`r1`、`r2`）。

它读的东西：`claims`、`claims-map`、`main.tex`、`verdicts`、`evidence/frozen.yaml`、`comparisons/`。
它不写的东西：论文正文、冻结表、主张状态。审出问题就写 issue，不替作者改。

审计对评审有四类检查：`review.independence.missing`（没写独立性字段）、
`review.rubber_stamp`（PASS 但一条 issue 都没有）、`review.verdict.inconsistent`
（顶层与 meta 的判断不一致）、`review.response.thin`（回应只有一句「已修改」）。

### 11.6 五根线，每段都用

- **版本线**：`plan.md` 的 `version` → 下游 `based_on_plan`。哪一段写的文件，都要在 frontmatter
  或顶层写它；不写，回执会提醒，就说不清它基于哪一版。方案改版后，立题文档与 claims 要按新版本重签；
  证据保留产生它时的版本，只作溯源。
- **账本线**：每次写入都记 `artifact.write`（内容哈希、卡哈希、风格版本），每次运行记
  `run.execute`，每次阶段动作记 `stage.advance`/`stage.back`。账本是过程事实，不是研究结论。
- **裁决线**：人的一句话进 `rulings/`，随后每一段的规则都追它。追不到来源的规则会被
  `rule.origin.unknown` 点名。
- **记忆线**：账本自动记下每一次写入与运行，`handoff.md` 记下账本里看不出来的判断与下一步；
  两者在开工简报里合成一份「上一轮做到哪」，新会话据此接着干（§11.7）。
- **词表线**：`glossary.md` 定义这一段的用词，写作卡与回执反复引用它，审计抓引号里的未登记词。


### 11.7 会话交接（跨段）

一个项目比一段对话活得久。新会话开始时，模型手里有文件、有账本，没有上一轮为什么这么改的推理。
交接就是那一页，把「现在在哪、下一步做什么、哪里还没定」带过去。

**文件**：`handoff.md`，项目根目录，受控面，schema `handoff/v1`。frontmatter 三字段：

| 字段 | 含义 |
|---|---|
| `at` | 写这份交接的时间（加引号写本地时间）；账本从这一刻之后开始数 |
| `stage` | 写的时候在哪个阶段 |
| `plan_version` | 写的时候方案是第几版 |

正文三节由 `cards/handoff.yaml` 规定：现在在哪（3–6 句）、下一步（2–3 句，第一句就是动作）、
悬而未决与坑（0–5 条）。没有「这次改了哪些文件」一节：账本已经记了每一次写入与运行，
交接只写账本里看不出来的那部分。

三处到达，与 §11.1 是同一套机制：

1. **开工**：任何技能的 `research_skill_start` 都带交接摘要（时间、阶段、版本、之后多少条事件、
   下一步、悬而未决前两条），不只是 `/ros-session`。
2. **写入**：`/ros-session` 武装写通道，`research_write_artifact` 校验 `handoff/v1`，
   回执照常带节检查表（§11.1 第二处）。
3. **事后**：`handoff.md` 是每段门禁的必交产物，缺失、schema 不过、三节不全或空节都会挡住阶段推进。
   审计另外报三条：`handoff.invalid`（读不出来，warning）、`handoff.stale`（之后超过 20 条事件、
   阶段变了或方案版本变了，error）、`handoff.missing`（项目跑了 30 条事件还没有交接，warning）。
   交接是下一个会话的入口，所以它跟着产物一起进硬约束，落后也会挡门禁。

![会话交接：A 收工写 handoff.md，B 开工时简报把它和账本增量合成一份；落后就重写](img/framework-handoff.svg)

两个模式。`/ros-session 记录` 写交接；`/ros-session 接手` 读交接，回文件核对四件事：
阶段与方案版本、门禁现状、交接点名的文件还在不在、下一步的前置有没有。对不上的地方当场点名，
再给一个下一步。接手只读研究文件，不改结论。

为什么不放在宿主或外部记忆服务里。DSH 的会话日志属于宿主，换一台机器、换一个模型、换一个会话
就读不到；Memorix、engram 这类记忆服务同样不在项目目录里，评审看不见它，git 记不住它，
`/ros-doctor` 也没法检查它。这个框架的不变量是「文件是唯一真相」，记忆不能例外：放在项目里，
它才能被审计、被版本控制、被下一个人读到。代价是摘要有赖于人敲 `/ros-session` 更新；
过程由账本自动记录，摘要由人触发，这与「阶段只能人推进」是同一条原则。

## 12 层六：写作卡与词表（`cards/`、`lexicon/`）

### 12.1 为什么是卡而不是事后检查

旧设计在文档写完后查字节预算、一串风格规则、术语表。四十 KB 的稿子每一项都变成一次重写，
重写是上下文膨胀的主要来源。卡把顺序反过来：先给结构、形状、条数、可用术语、一对好坏例，
模型照着写；写完之后同一张卡再核对一次。

卡里没有字数，是这一版最要紧的改动。字数上限一旦写进卡，内容一多就变成压缩任务，
而压缩出来的段落往往正是最难读的那几段；论文尤其如此，篇幅由 venue 决定，不由框架决定。

### 12.2 九张卡

`cards/` 下九张：`frame-plan`、`survey`、`novelty`、`comparison`、`experiment`、
`writing`、`review`、`rebuttal`、`handoff`，合计 55KB。每张卡对应一类文件，
`stage` 与 `path` 决定它在什么时候、对哪个文件生效。

一节的五件东西：

- `ask`：这一节回答什么问题，写成一句可执行的话。
- `form`：写成什么形状。几句话、按什么顺序、一张表几列。这是替代字数的那一件：
  一节被规定成「四句按顺序」，就很难写成论文，但内容真需要时也不会被数字卡住。
- `items`：条数范围。清单类小节按条给结构，六条缺口就是六条，不用凑也不用压。
- `share`：占正文多少（只有成稿卡用）。它是参考，不是配额；没写 `paper/venue.yaml` 时
  审计连这一条都不看。
- `pairs`：一个坏例、为什么坏、一个好例、什么条件下说得出来。

严格的卡只给内部合同写：节名、节序、条数都按卡。论文那张卡是 `flexible: true`，
节可以换名（`aliases`）、可以增减，审计只报一次 warning，不挡门禁。

卡的形状来自一个测试：删掉这一节，下一段会不会多做一个错误的实验？答不上来的节不进卡。

### 12.3 词表

三层：全局词表（136 个概念）、项目词表（15–25 个本项目实际在用的词）、自造词登记表。
规则是「引号里的词必须在词表里，否则先补一行」。审计抓的是引号里出现却未登记的术语
（`vocab.coined.bare`）、项目词表缺失或过薄（`vocab.glossary.missing`、
`vocab.glossary.thin`）、以及刊出后没人再用的词（`vocab.term.unused`）。

`scripts/harvest-terms.mjs` 从论文里收候选术语，`research_context` 每次附上词表差：
哪些新术语出现了、哪些被替换了。

---

## 13 层七：工作台（`src/client/`，约 8,300 行）

### 13.1 三个挂载点

| slot | 组件 | 是什么 |
|---|---|---|
| `sidebar.footer.action` | `Toggle` | 侧栏底部的按钮，显示状态点（绿/黄/灰） |
| `shell.overlay`（order 19） | `Dock` | 侧栏式窄面板，非模态，边聊边看 |
| `shell.overlay`（order 20） | `Panel` | 展开的工作台，全屏 |

两种形态共用一套数据：`api.ts` 拉 `/research-os/state`，`store.ts` 存视图状态
（closed/dock/expanded），`viewState.ts` 把卡片顺序与备注存进 `localStorage`。
浏览器只读：所有按钮的动作是「复制一条命令」，由人去输入框敲。

### 13.2 Panel 的五个页签

主线（概览）、证据（主张与实验）、实验（指标表）、文献（调研与查新）、过程（账本）。

- `Overview` 是主线的容器：阶段进度条、门禁条、下一步按钮，加七张可拖动卡片
  （主张 × 证据、我们 vs 基线、图、方案版本、对照覆盖、裁决账、教训账）与阶段检查清单。
  卡片顺序与每卡备注存在浏览器 `localStorage`，不进项目目录。
- `StageView` 是按阶段变化的视图：立题看方案与调研，实证看实验与冻结，成稿看论文与评审。
- `PreviewView` 是文件预览，走 `/research-os/file`，二进制只显示大小与类型。

### 13.3 组件分工

- `Dashboard.tsx`（648 行）：面板外壳与一组小组件，含方案、裁决、教训、对照覆盖、
  证据树、指标表、实验、证据图、审计与阶段清单，外加大纲级的页头与页签。
- `story.tsx`（881 行）：内容层，把 digest 里的数字与句子画出来。
  规则是界面显示「项目发现了什么」，不显示「项目有哪些文件」；缺字段显示为缺口，不显示 0。
- `charts.tsx`：三个纯 SVG 图（证据关系、指标条、活动条），不引图表库。
- `labels.ts`：所有中文标签与语气映射的唯一来源。
- `styles.ts`（1,926 行）：手写样式。没有引入 CSS 框架，因为界面要跟 DSH 主题变量走，
  且需要在宿主里零配置加载。
- `wire-drift.test.mjs`：客户端类型必须逐字段复述宿主的投影。宿主加了字段而客户端没加，
  测试失败，防止界面悄悄少一块。

---

## 14 层八：工作区、登记与投影

### 14.1 `registry.ts`（459 行）

`.research-os/registry.yaml` 是唯一项目清单：

```yaml
version: 1
projects:
  - id: agent-guard          # 小写字母数字连字符，≤64
    root: projects/my-proj    # 相对工作区，'.' 表示工作区自身就是一个项目
    title: 动作级判别
    lifecycle: active        # adopting | active
    created: '2026-12-07'
    demo: true               # 演示项目标记
```

读取时逐行校验，坏行丢掉并记 warning，不猜；`valid:false` 时禁止写入，避免丢掉读不懂的行。
旧路径 `research/projects.yaml` 仍可读，下一次写入时迁移。
`removeProject` 会真删目录并回报文件数与大小，删前把 adoption 记录一起清掉。
`moveProject` 搬目录并改登记表的 `root`：先 `rename(2)` 再写表，写表失败把目录搬回去，
所以一次失败的搬迁不会留下指向空路径的登记行。目标不能已存在、不能是项目目录自己。

### 14.2 `adoption.ts`（1,001 行）

三件事：建骨架（`ensureScaffold`）、接管已有目录（`applyProject`）、管 `other/` 桶。

接管是加法：建缺失目录、写项目 README、把未分类的小文件复制进 `other/files/`、
大文件只登记引用（路径、大小、哈希），盘点结果写 `.research-os/adoption/<id>/`。
上限：单文件 16MB、总复制 256MB、扫描 20,000 个文件、`other/` 最多 500 条。
`readOther` 解析 `other/index.yaml`，界面用它显示「放不进框架的东西有多少」。

哪些文件算「框架的」由 `KNOWN_EXACT` 与 `KNOWN_PATTERNS` 决定。里面必须包含框架自己写的文件，
否则接管会把它们当用户数据复制一遍，而且因为骨架在扫描之后才写 README，`checkAdoption` 会永远
看到一份没归处的文件——接管永远完不成。清单里现在有 `README.md`、`handoff.md`、
`paper/references.bib`、`paper/venue.yaml` 这几份框架文件。

`checkAdoption` 产出 `{pass, unmapped, errors, pending}`，由 `adopt` 与 `rebuild` 写进
`.research-os/adoption/<id>/check.json`，`state.ts` 读它给界面画接管面板。`pass` 为真才把
`lifecycle` 从 `adopting` 改成 `active`；门禁的合取式里有 `lifecycle === 'active'` 一项，
所以「接管中」的项目过不了门禁——这是有意的，接管没做完的项目不该推进阶段。

### 14.3 `state.ts`（506 行）

`collectState` 拼出界面的全部数据：项目、结构、`other/`、三个阶段的报告、
产物清单、文件清单、主张、实验、下一步、账本尾部、审计、文献摘要、digest。
它只读，不判断；判断都在 `checkStage` 与 `auditProject` 里。

投影对象 `ProjectState` 有 27 个字段，`client/types.ts` 逐字段复述一遍，
两边由 `wire-drift` 测试锁住。

### 14.4 缓存

`state-cache.ts`：一个模块级 revision 加一个 Map。内核每次写盘 bump revision，
浏览器请求命中缓存；60 秒后无论如何重读。工具调用直接读盘，不走缓存。
理由是在网络文件系统上一次状态读取约 1.4 秒，而工作台会轮询。

---

## 15 审计：117 条规则

### 15.1 两种严重度

- `error`：合同的内部矛盾或骨架断了。主张说支持而判决是推翻；预注册在冻结后被改；
  引用了不存在的键；对照卡的引文在全文里找不到；教训账缺字段；合同文件在写通道之外被改过；
  交接落后于项目。挡门禁。
- `warning`：勤勉缺口。没有检索记录、没有运行清单、参考文献里有没引用的条目、
  冻结表缺一行、占位段落、引文没有本地全文可核、对照卡只写"更好"、文风问题。
  不挡门禁，但会出现在 `/ros-doctor`、开工简报与界面。

没有豁免：旧设计的决策卡可以豁免一条规则，现在只能改文件或改规则。

### 15.2 分组

117 条规则按前缀分 31 组，主要的几组：

| 组 | 条数 | 在查什么 | 代表规则 |
|---|---|---|---|
| `lesson` | 12 | 教训账的完整性与清退后果 | `lesson.why.missing`、`lesson.revive.missing`、`lesson.revived`、`lesson.legacy` |
| `comparison` | 8 | 对照卡锚在真论文上 | `comparison.quote.unverified`、`comparison.targets.missing`、`comparison.stale` |
| `claim` | 8 | 主张与证据链 | `claim.supported.no_verdict`、`claim.evidence.unresolved`、`claim.support.stale`、`claim.contested` |
| `vocab` | 7 | 术语登记 | `vocab.coined.bare`、`vocab.glossary.thin`、`vocab.promote` |
| `review` | 6 | 评审面板与回应覆盖 | `review.rubber_stamp`、`review.issue.unaddressed`、`review.verdict.inconsistent` |
| `run` | 7 | 运行清单、哈希与种子授权 | `run.missing`、`run.hash_mismatch`、`run.seeds.unauthorized` |
| `plan` | 7 | 唯一方案的结构与内容 | `plan.version.missing`、`plan.version.regressed`、`plan.insight.missing` |
| `frozen` / `prereg` / `novelty` / `search_log` / `verdict` / `ruling` | 各 3 | 冻结表、预注册、查新、检索记录、判决、裁决 | `frozen.stale`、`prereg.modified`、`verdict.all_uncertain` |
| `claims_map` | 4 | 主张 → 章节映射 | `claims_map.claim_missing`、`claims_map.section_missing`、`claims_map.figure_missing` |
| `doc` | 8 | 写作卡的结构与形状（由卡片参数化） | `doc.section.unknown`、`doc.section.empty`、`doc.section.share` |
| `paper` | 3 | 投稿约束与正文篇幅 | `paper.length.over`、`paper.venue.invalid`、`paper.caption.missing` |
| `handoff` | 3 | 会话交接是否还跟得上项目 | `handoff.stale`、`handoff.missing`、`handoff.invalid` |
| `style` | 1 | 文风的句长校准有没有示例语料（warning） | `style.baseline.missing` |
| 其余 13 组 | 1–2 | 单点规则 | `artifact.hash.drift`、`rule.dropped.uncovered`、`structure.stray_doc` |

`scripts/facts.mjs` 从编译产物里数规则 id，`scripts/audit-demo.mjs` 逐个演示七类缺陷。
风格脚本产出的 `style.no_connective` 等 11 条风格规则也会以 warning 出现在审计里；
它们计入前面的 11 条风格规则，不在这 117 条里。

### 15.3 三条元规则

这三条规则不针对某个文件，针对「规则本身」：

- `rule.origin.unknown`：这一轮跑过的每条机器检查都要追到一条裁决的 `check.ref` 前缀。
  追不到的会被点名，因为追不到来源的规则就是模型自造的规范。`lesson` 与 `style` 组豁免：
  教训的来源是放弃路线这个动作，文风是软性检查，不需要一条裁决当来源。
- `rule.dropped.uncovered`：一条裁决被撤回（`dropped`）后，它原来管的规则组还在跑，
  报这一条，提示删规则或让现役裁决接管。
- `artifact.hash.drift`：写通道记过 `sha256` 的文件，内容后来变了，报这一条。
  它区分不了「人手工改的」和「别的工具改的」，只负责指出改过。

### 15.4 谁在跑

门禁（`checkStage` 调 `auditProject`）、`/ros-doctor`、`research_gate` 工具、
浏览器投影（`collectState` 里带 `audit`）。同一份代码，四个调用点。

审计只读、不写、不抛异常。它报告事实，让门禁与界面去决定怎么呈现。

---

## 16 验证体系

### 16.1 七层

| 层 | 命令 | 规模 | 证明什么 |
|---|---|---|---|
| 单元测试 | `pnpm test` | 324 条，28 个文件 | 内核、工具、命令、界面投影的行为 |
| 技能 eval | `node scripts/skill-eval.mjs` | 57 条检查 | 技能清单合法、技能行为可复现、反例被拒 |
| 审计演示 | `node scripts/audit-demo.mjs` | 7 类缺陷 | 每条规则真的会报，修好后回到 0 error |
| 验收 v5 | `node scripts/acceptance-v5.mjs` | 10 步 | 单入口写通道、命令、视图态 |
| 验收 iris | `node scripts/acceptance-iris.mjs` | 9 步 | 三段推进与回退、失效传播、人类动作 |
| 一致性 | `node scripts/check-alignment.mjs` | — | 文档覆盖全部命令，数字与代码一致 |
| 哈希 | `node scripts/refresh-fixture-hashes.mjs --check` | 5 份 fixture | 预注册与运行清单的声明哈希没漂 |
| 图 | `pnpm run diagrams -- --check` | 13 张 .mmd | 每张图都有对应的 SVG，且不比源文件旧 |

![验证流水线：先离线全绿，再跑验收、对齐与哈希，最后用 facts 核对文档里的计数](img/framework-verify.svg)

`scripts/facts.mjs` 是第八件：所有文档引用的计数都从编译产物现算。

### 16.2 测试文件分工

| 文件 | 条数 | 覆盖 |
|---|---|---|
| `audit.test.mjs` | 41 | 每条主要规则的正例与反例 |
| `codex-host.test.mjs` | 10 | 会话授权、目录隔离、项目迁移、正式写入、执行和阶段检查 |
| `codex-reader.test.mjs` | 10 | 只读项目、历史交接、结果比较与论文索引 |
| `codex-work.test.mjs` | 5 | 项目连接、跨会话记录、分组指标与原目录保护 |
| `publications.test.mjs` | 3 | 会议和期刊查询、不同版本的标识与网络限制 |
| `constraints.test.mjs` | 40 | schema 约束、供给检查、教训与预注册字段 |
| `tools.test.mjs` | 47 | 12 个工具、命令、`research_run` 端到端、doctor 漂移、改名与重建 |
| `kernel.test.mjs` | 26 | 门禁合取、回退、失效传播、清退、stalled |
| `plan-amend.test.mjs` | 5 | 任何阶段改方案、版本由写入通道管、证据保留原版本 |
| `cards.test.mjs` | 20 | 卡解析、形状与条数、论文的别名与占比 |
| `core.test.mjs` | 13 | 接管、注册表、投影 |
| `style.test.mjs` | 15 | 风格规则 |
| `gate.test.mjs` | 11 | 文件与 shell 拦截 |
| `lexicon.test.mjs` | 10 | 词表三层与审计 |
| `handoff.test.mjs` | 8 | 交接解析、落后判定、开工简报、写通道、路由 |
| `active.test.mjs` | 8 | permit 生命周期 |
| `surface.test.mjs` | 7 | 受控面分类 |
| `gate-adversarial.test.mjs` | 6 | 对抗性路径：符号链接、`..`、元数据 |
| `dashboard.test.mjs` | 6 | 投影字段 |
| `permission-model.test.mjs` | 5 | I1–I7 里便宜的那几条 |
| `skills-count.test.mjs` | 6 | 技能数量上限与目录形状 |
| `absorbed.test.mjs` | 4 | 吸收来的能力 |
| `state-cache.test.mjs` | 4 | 投影缓存与 revision |
| `contract-join.test.mjs` | 4 | 合同路径与 schema 的对应关系 |
| `dashboard-render.test.mjs` | 3 | 工作台渲染烟测 |
| `wire-drift.test.mjs` | 3 | 宿主投影与浏览器类型的字段漂移 |
| `client-cards.test.mjs` | 2 | 命令卡：只读命令才有卡片 |
| `client-render.test.mjs` | 2 | 界面组件能被渲染 |

测试导入的是 `lib/types/**`，也就是 `tsc` 的产物。所以顺序只能是
`pnpm build` 再 `pnpm test`；改完源码不编译就测，测的是上一次的代码。

### 16.3 fixture

`evals/fixtures/` 五份，每份都是一个能过自己门禁的完整项目：
`frame-empty`（空项目，验收起点）、`frame-ready`（立题齐全）、`frame-stale`（方案改版后待重签）、
`prove-ready`（证据齐全）、`present-ready`（成稿齐全）。

三个演示项目由 `scripts/demo-projects.mjs` 从 fixture 生成，所以演示不会与 fixture 漂移。
`human-test-demo` 从 `frame-ready` 生成，是给人上手点的那一份；两者都用 `--workspace` 指到工作区里生成，仓库不带这些目录。

---

## 17 文档体系

| 文档 | 回答什么问题 | 什么时候读 |
|---|---|---|
| 本文件 `framework.md` | 整个框架怎么设计的、代码在哪、怎么跑 | 第一次深入 |
| `architecture.md` | 四张图：分层、三段与门禁、武装回合、词表 | 想看图 |
| `permission-model.md` | 为什么写入只能经框架：I1–I7 七条不变量 | 改写通道之前 |
| `USER-GUIDE.md` | 装起来、每天按什么顺序点 | 使用者 |
| `STYLE.md` | 写作反模式与正向规则 | 写文档或正文 |
| `DEFERRED.md` | 故意不做的能力与触发条件 | 提需求之前 |
| 根 `README.md` | 字段与命令的完整参考 | 查细节 |

本文件与 `architecture.md` 的分工：那份给图，这份给推理链与文件索引。

---

## 18 关键设计决策

每条格式：背景、选择、替代方案、代价。

### D1 三段而不是七段

背景：七阶段的每道闸门都要人重读一张新卡。选择：三段，段内不设审批。
替代：保留七段但取消审批（结构还在，心智负担还在）。
代价：段内没人挡，质量靠门禁与审计的事后一致性；立题段因此变长。

### D2 删除决策卡，换成三本账

背景：八天十四张卡，六次「不」的理由躺在没人读的 YAML 里。
选择：`plan.md`（活方案）、`rulings/`（人说的话）、`lessons/`（死掉的路线的代价）。
替代：保留决策卡但简化（试过，简化不了：卡要求模型提出选项，选项本身就是决策）。
代价：裁决靠人主动说；没说过的约束不会自动出现。

### D3 阶段动作只有推进与回退

背景：审批、驳回、豁免三件套互相纠缠，豁免成了绕过门禁的合法通道。
选择：`/ros-pass` 与 `/ros-back`，驳回退化为一句裁决。
替代：保留「驳回」并让它写一条裁决（等于把回退拆成两件事）。
代价：想「部分通过」时只能回退重做。

### D4 单一活动方案，靠版本号传播失效

背景：多方案并存时，下游产物分不清自己在支撑哪一条。
选择：`plan.md` 带版本，任何阶段都能写，内容变了写入通道就加一；版本只追到 claims；
证据保留产生它时的版本。回退只移动阶段，不改版本。
替代：按文件时间戳判断新旧（时间戳会因复制、checkout 而说谎）。
代价：从方案派生的文档要按新版重签；证据的版本只是溯源，不再替你判断它是否还支撑当前主张。

### D5 清退即删除

背景：归档标签不是过滤器，下一个会话会把归档产物当现状读。
选择：写教训、搬碎片、删产物。删除是内核操作。
替代：`archive/` 目录加忽略规则（读的人还是会读）。
代价：删除不可逆；所以有「salvage 目标必须已存在」这一条硬检查。

### D6 图归成稿

背景：实证段画图会重做，因为图的版式、栏宽、图注取决于期刊与作者偏好。
选择：实证只出原始数字（`results.json` 的指标、分母、逐折数据），图只在 `paper/figures/`。
替代：两处都能画（实证段于是能提前产出交付物形状的文件）。
代价：实证段看不到图，只能看工作台从 `results.json` 画出的诊断图。

### D7 写权限绑在「人的按键 + 一个回合」

背景：让模型自己判断该不该写，等于让它自己发许可证。
选择：permit 由命令处理器打开、绑定到回合、回合结束关闭、未绑定时 10 分钟过期。
替代：按工作区或按项目长期开放（一次误配就是永久污染）。
代价：人每次要敲一条命令；模型连续写多份产物时要在一个回合内完成。

### D8 门禁只判手续

背景：曾经试图让门禁判断「调研够不够」「洞察对不对」，结果是一堆正则与词频。
选择：门禁判存在性、一致性、覆盖率、过期；质量判断交给对照卡与评审。
替代：LLM 打分（不可复现，且会把门禁变成第二个作者）。
代价：手续齐全的坏项目能过门禁，靠审计与评审兜。

### D9 写作卡前置

背景：写完再查是重写，重写是上下文膨胀。
选择：写之前发卡，写之后用同一张卡核。
替代：更细的风格检查器（始终是事后）。
代价：卡本身要维护，且卡写错会把整批产物带偏；所以卡有测试与哈希。

### D10 教训带 `avoid`，方案复活会被点破

背景：教训写了但没人对照新方案，同一条死路可以再走一遍。
选择：从路线文本派生 2–4 个短语，方案里再出现就报 `lesson.revived`，
除非有一条裁决写 `revives` 说明复活条件成立。
替代：只靠人记（试点结果：没记住）。
代价：只查决策字段，不查正文，误报与漏报都在。

### D11 仪器化运行

背景：手写的 `run.yaml` 里，`cost 0.00` 与复制来的哈希跟真跑过无法区分。
选择：`research_run` 起子进程，机器写退出码、用时、输入输出哈希、环境；手改被拒。
替代：只查 `run.yaml` 的字段完整性（手写也能过）。
代价：运行环境只自动记 Node 与平台，模型名与镜像摘要要调用方自己填。

### D12 尝试预算（stalled）

背景：同一阶段被回退三次时，缺的通常不是文件。
选择：门禁报 `stalled`，`/ros-next` 只给「把方向说给人」，人写 `clears_stall` 裁决才继续。
替代：无限回退（回退不再让下游过期，但方向没定的反复仍然没有代价约束）。
代价：三次这个数没有实验依据，是经验阈值；计数保留，解除后不重置。

### D13 记账内容哈希与卡哈希

背景：文件被通道外改过、或用旧版卡判过，事后无法区分。
选择：每次写入记 `sha256`、写作卡哈希、风格规则版本；审计比对。
替代：只记时间戳（改的内容与改的时间无关）。
代价：哈希只覆盖写通道写过的文件；手工建的文件没有基线，不报漂移。

### D14 两个演示项目从 fixture 生成

背景：手写的演示内容与 fixture 各有一份，改一处忘一处。
选择：`scripts/demo-projects.mjs` 从 fixture 物化，只覆盖自己的目录。
替代：手写演示（好写，但会腐烂）。
代价：演示不能有 fixture 之外的细节；想展示特例要先改 fixture。

### D15 记忆放在项目里，不放在宿主里

背景：换会话、换模型、换机器之后，模型可以从文件重建「现在有什么」，重建不了「为什么走到这一步」。
替代：DSH 的会话日志（属于宿主，跨机器读不到）、外部记忆服务 Memorix/engram（不在项目目录里，
评审与 git 都看不见）。
选择：`handoff.md` 写在项目根目录，schema 卡三字段三节；开工简报把它和账本增量合成一份「上一轮」；
审计报落后与缺失。
代价：摘要要人敲 `/ros-session` 才更新；接受这个代价，是因为过程已经由账本自动记录，
需要人触发的是判断，而判断本来就不该由框架代写。


---

## 19 扩展指南

六种常见改动，每种给出最小步骤和会被哪条测试挡住。

### 19.1 加一条审计规则

1. 在 `src/kernel/audit.ts` 找到对应主题的分段，加一段 `report(makeIssue(code, severity, …))`。
2. `code` 用「组.子项」格式，组名决定它追哪条裁决；新组要在裁决账里有来源，
   否则 `rule.origin.unknown` 会点名。
3. severity 与数组必须一致：`error` 进 `errors`（挡门禁），`warning` 进 `warnings`。
4. 在 `test/audit.test.mjs` 加正例与反例各一。
5. 跑 `node scripts/facts.mjs`，规则数会变；文档里引用的数字不用手改。
6. 若这条规则该在 demo 里演示，改 `scripts/audit-demo.mjs` 的缺陷清单。

### 19.2 加一份合同文件或一个 schema

1. `src/kernel/schemas.ts` 加 `ArtifactSchema` 成员、`validateX`、`schemaForPath` 一行。
2. `src/kernel/capability.ts` 的 `ARTIFACT_OWNERS` 加一行，指明最早阶段。
3. `src/kernel/surface.ts` 的 `CONTROLLED_PATTERNS` 与 `CONTROLLED_LABELS` 加对应项。
4. `src/kernel/stage.ts` 的 `ARTIFACTS` 加进某段的必交清单。
5. `src/kernel/write.ts` 的 `WRITABLE` 加白名单（否则写通道拒绝）。
6. 若它在某段之后必交，`stage.ts` 的 `EXPERIMENT_SLOTS` 之类无需改；
   待重签判定看它是否属于从方案派生的文档，必要时看 `based_on_plan` 是否可携带并加进 `STALE_EXEMPT`。
7. 测试：`test/constraints.test.mjs` 加 schema 正反例，`test/kernel.test.mjs` 加门禁用例。

### 19.3 加一个工具

1. `src/index.ts` 用 `defineTool({name, description, parameters, output: textOutput(), execute})` 注册。
2. 读类工具走 `resolveToolContext`；写类工具先查 permit 再调内核。
3. 工具名必须以 `research_` 开头，`test/tools.test.mjs` 断言工具清单。
4. 若它改变权威状态，让它永远拒绝并返回指向人类的命令（照 `research_pass` 写）。
5. 在 `README.md` 的工具表与 `docs/architecture.md` 的分层图里加一行。

### 19.4 加一条命令

1. `src/commands/index.ts` 的 `COMMAND_NAMES` 加名字，`registerCommands` 里注册。
2. 决定它是否武装技能：只有 `SKILL_COMMANDS` 里的四条会打开写通道。
3. 命令处理器自己写文件时，文件必须是内核自有面，并且要追加账本。
4. `docs/USER-GUIDE.md`、`README.md`、`AGENTS.md` 三处都要覆盖，
   `scripts/check-alignment.mjs` 会检查 16 条命令是否都被文档提到。
5. `test/tools.test.mjs` 有命令清单断言。

### 19.5 加一张写作卡

1. 在 `cards/` 新建 `xxx.yaml`，字段照 `cards/frame-plan.yaml`。
2. `stage` 与 `path` 决定何时生效；`path` 支持整段星与段内星。
3. 写完跑 `node scripts/skill-eval.mjs`，卡解析失败会出现在结果里。
4. 卡哈希会进 `artifact.write`，所以改卡之后旧产物的「用旧卡判过」会出现在 `/ros-doctor`。

### 19.6 加词条或改词表

1. 全局词表在 `lexicon/cs-security-ai.yaml`：每个概念给中文词、英文词、一句白话。
2. 项目词表是 `other/assets/glossary.md`，由人挑 15–25 个词。
3. 新词先登记再使用；引号里未登记的术语会报 `vocab.coined.bare`。
4. `node scripts/harvest-terms.mjs` 可以从论文里收候选词。

### 19.7 改提示段

`src/index.ts` 的 `RESEARCH_OS_HINT`。它是每一回合都要付的固定成本，
上限 4,100 字由 `test/core.test.mjs` 锁住。加一行之前先想清楚能不能放进
写作卡、词表或项目的 `README.md`。

### 19.8 改图

1. 源文件在 `docs/diagrams/*.mmd`，用 mermaid 语法写。
2. 改完跑 `pnpm run diagrams`，它会渲染成 `docs/img/framework-*.svg`。
3. 只报告不改：加 `--check`；只重画一张：加 `--only write-path`。
4. 图里的文字也算文档，`facts` 变了的数字要一起改；`--check` 会提示哪张图的源比图新。

### 19.9 加一个技能

现在不允许加。`skills/registry.ts` 的 `EXPECTED_SKILL_COUNT` 锁死 5 个，
`MAX_HUMAN_SKILLS` 也是 5。`ros-session` 是第五个：它解决的是会话之间的记忆，任何阶段都要用，
所以不能塞进某个阶段技能里。要加第六个，先删一个（或改测试并解释为什么第五个不够用）。
细节流程写成 `skills/references/` 里的一篇参考文档，而不是新技能。

---

## 20 排错手册

| 症状 | 原因 | 动作 |
|---|---|---|
| 写合同文件被拒，提示「需要先输入 /ros-<stage>」 | 本回合没有 permit：人没敲 `/ros-*`，或 permit 已随上一回合释放 | 请人敲一条 `/ros-frame\|/ros-prove\|/ros-present\|/ros-review` |
| 提示「skill 参数必须是本回合由命令启动的 X」 | 模型在 `research_write_artifact` 里填了别的技能名 | 填命令启动的那个技能名；`/ros` 路由到哪个技能，回执里有写 |
| 403「当前是 X 阶段，path 属于 Y 阶段的产物」 | 越阶段写入 | 先做完当前阶段，或请人 `/ros-pass` |
| 409「先写 other/assets/glossary.md」 | 写调研之前没有词表 | 先写词表，再写 `literature/survey.md` |
| 409「quote 是人的原话，模型不能改」 | 试图改裁决的原话 | 只补 `accident`；原话要改请人重新说一遍 |
| `/ros-pass` 被拒，输出里一串「缺少…/schema 不通过…」 | 门禁合取式有一项不真 | 按 `describeGate` 的句子逐项补；`/ros-doctor` 给的是同一份事实 |
| 门禁报 `stale` | 立题文档或 claims 的 `based_on_plan` 落后于方案版本 | 按当前版本重签；内容没变就只补一行 `based_on_plan` |
| 门禁报 `later` 里有文件 | 后续阶段的材料提前写好了 | 不用管：它不挡本段，等进到那个阶段再处理 |
| `behind` 里有证据 | 证据是在旧版方案下做的 | 只作溯源；要引用就在 claims 里按当前版本重新声明，不用重跑或清退 |
| 门禁报 `stalled` | 同一阶段被回退 ≥3 次 | 停下来，把方向问题说给人；人写 `clears_stall: true` 的裁决才继续 |
| `/ros-doctor` 说「规则变过」 | 产物是用旧版写作卡判的 | 按新卡重读，决定是否重写 |
| 门禁缺 `handoff.md` 或审计报 `handoff.stale` | 交接是每段必交产物；缺失、格式不对或落后都挡门禁 | 收工前敲 `/ros-session` 记录一份；新会话开工先读它 |
| 想把旧项目并进框架 | 目录里已有文件与自己的 `project.yaml` | `/ros-project adopt <id> <目录> [标题]`；已登记的用 `/ros-project rebuild <id>` |
| 项目 id 起得不对（例如拿会场名当了项目名） | id 是登记表、`project.yaml`、各合同文件共享的键 | `/ros-project rename <旧id> <新id> [标题]`，目录要跟着改名再 `/ros-project move` |
| `rename` 回执说「仍提到旧名的文件」 | 正文与清单描述里的旧名不自动改 | 逐个读：是项目名就改，是会场/文献名就留着 |
| 接管后界面显示「接管中」，门禁一直 blocked | `lifecycle` 还是 `adopting`：`check.json` 里 `pass` 为假 | 按回执列出没归处的文件补 `other/index.yaml`，再 `/ros-project rebuild <id>` |
| `rebuild` 报「后续阶段的产物已经在」 | 旧项目把后续阶段的文件放在当前阶段（例如 frame 段已有 `experiments/*/prereg.yaml`） | 这只是清单，不挡门禁；留在原地等阶段推进，`rebuild` 不替你删 |
| `rebuild` 之后审计报 `prose.placeholder` | `plan.md` 骨架里写着「待补：…」，这是迁移留的待办，不是坏文件 | 用 `/ros-frame` 把那一节补实；占位符写完就消失，别把「待补」留在结论文件里 |
| 审计报 `artifact.hash.drift` | 文件在写通道之外被改过，账本与内容对不上 | 用 `research_write_artifact` 重新走通道写一遍；只手工改文件不会让这条消失，门禁会挡住 |
| 审计报 `run.hash_mismatch` 类错误 | 运行清单声明的输入输出哈希与磁盘不符 | 用 `research_run` 重跑，或先跑 `scripts/refresh-fixture-hashes.mjs`（仅 fixture） |
| 审计报 `paper.length.over` | 正文词数超过 `paper/venue.yaml` 的 `body_words` | 删材料或移进附录；页数是硬约束，节占比只是参考 |
| 审计报 `claims_map.section_missing` | claims-map 挂的节名正文里没有 | 按正文实际标题改 claims-map，或补上那一节（节名不必照卡） |
| 审计报 `rule.origin.unknown` | 这一轮的机器规则追不到任何裁决 | 给每组规则记一条带 `check.ref` 的裁决，或删掉那组规则 |
| 界面里没有任何 ros-* 技能 | 工作区没登记项目 | `/ros-project new <id> <目录> [标题]` |
| 界面空白或 404 | 该组合没有 web 服务，路由未挂载 | 确认 DSH 的 web 组合在跑；插件只在 `ctx.inject(['webServer'])` 时挂路由 |
| 提示段里没有 Research OS | 工作区未加入或已暂停 | `/ros-enable` 恢复；未加入的工作区需要先建项目 |
| 状态数字 60 秒后才变 | 手工改文件，缓存按 TTL 失效 | 等一分钟，或用写通道改（立即失效） |
| fixture 哈希检查失败 | 改了 fixture 的内容却没过哈希 | `node scripts/refresh-fixture-hashes.mjs` 重算，再看 diff 是否真的该变 |

---

## 21 已知边界

这些是设计上承认的缺口，不是待修的 bug。每条的触发条件写在 `docs/DEFERRED.md`。

1. **门禁判不了研究质量。** 它判存在性、一致性、覆盖率、过期。一个手续齐全但洞察错误的项目能过门禁。
2. **正文数字是手抄的。** `paper/main.tex` 里的数不会从 `evidence/frozen.yaml` 自动生成；
   抄错只能靠对照卡与评审发现。
3. **裁决的 `check.ref` 不校验存在性。** 指向一条不存在的审计规则不会报错，
   只会在「规则追不回裁决」的反向检查里被间接暴露。
4. **`contested` 靠文书。** 主张标成争议状态是人的判断，框架不判断争议是否成立。
5. **shell 门禁是启发式。** 它拦得住常见写法，拦不住刻意构造的绕行；真正的边界是 DSH 沙箱。
6. **单机、无并发控制。** 两个会话同时对同一项目写入时，最后写入者赢；账本能看出发生过两次写。
7. **A/B 协议未执行。** `evals/AB-PROTOCOL.md` 定义了技能相对单 prompt 的增量测法，
   但没有可用的非交互凭据，所以只有协议与评分脚本。
8. **运行环境只自动记 Node 与平台。** 模型名、镜像摘要、硬件要调用方在 `run.yaml` 里补。
9. **交接只在人敲 `/ros-session` 时更新。** 账本自动记过程，但「为什么这么改、下一步做什么」
   只有人让模型写下来才存在；审计能发现它落后，不能替它补内容。
10. **篇幅只有写了 `paper/venue.yaml` 才被检查。** 没写就没有页数，审计不会因为论文太长或太短报
   任何东西；成稿卡里的占比是参考，除 Introduction 外每节都可以按论文类型增减。
   论文的结构靠 `claims-map` 与评审兜，不靠卡。

---

## 22 文件索引

`src/` 与 `scripts/` 全部列出，`test/` 与内容包列到文件级。行数是写作时的快照，用于判断体量。

### 22.1 宿主与投影

| 文件 | 行数 | 职责 |
|---|---|---|
| `src/index.ts` | 1,918 | 插件装配：设置解析、技能目录、提示段、命令包装、门禁钩子、permit 钩子、11 条路由、12 个工具 |
| `src/codex/host.ts` | 186 | 按目录定位项目，复用研究命令和工具 |
| `src/codex/confirmation.ts` | 139 | Codex 会话内提交、取消和研究者决定 |
| `src/codex/ros.ts` | 17 | 启动会话工具或只读查询 |
| `src/codex/reader.ts` | 536 | 读取项目、实验与文献 |
| `src/codex/scope.ts` | 14 | 区分科研目录与插件目录 |
| `src/codex/pair.ts` | 156 | 按共同条件比较实验结果 |
| `src/codex/papers.ts` | 15 | 检索发表记录 |
| `src/state.ts` | 508 | 只读投影 `collectState`，界面与工具共用 |
| `src/adoption.ts` | 1,002 | 骨架、接管、`other/` 清单与上限、接管检查 |
| `src/registry.ts` | 460 | 工作区项目注册表，含旧路径迁移、删除与搬迁语义 |
| `src/skills/registry.ts` | 431 | 技能清单加载与校验，注册为 DSH 的 skill provider |

### 22.2 命令与策略

| 文件 | 行数 | 职责 |
|---|---|---|
| `src/commands/index.ts` | 1,914 | 16 条命令（`/ros-project` 六个 verb）、指令文本、doctor 迁移、ruling 转录 |
| `src/policy/active.ts` | 132 | permit 表与生命周期 |
| `src/policy/gate.ts` | 455 | `tools/pre-execute` 判定：文件、shell、工作区元数据 |

### 22.3 内核

| 文件 | 行数 | 职责 |
|---|---|---|
| `src/kernel/audit.ts` | 2,615 | 跨文件审计规则（`makeIssue` 计 108 条不同 code） |
| `src/kernel/schemas.ts` | 1,199 | 19 份合同文件的校验 |
| `src/kernel/stage.ts` | 909 | 三段阶段机、门禁、推进与回退、下一步 |
| `src/kernel/records.ts` | 529 | 三本账与对照卡的读写 |
| `src/kernel/cards.ts` | 681 | 写作卡加载、形状核对、写后回执 |
| `src/kernel/venue.ts` | 78 | 读 `paper/venue.yaml` 的篇幅约束 |
| `src/kernel/digest.ts` | 623 | 把合同文件解析成界面字段 |
| `src/kernel/context.ts` | 286 | 技能开工简报，含交接摘要与行预算 |
| `src/kernel/handoff.ts` | 198 | 读写会话交接、数它落后了多少、渲染简报四行 |
| `src/kernel/identity.ts` | 235 | 改名：重写 `project.yaml` 与各文件的 `project:` 字段，只报正文里的旧名 |
| `src/kernel/retire.ts` | 385 | 清退：校验、写教训、标冻结、删产物 |
| `src/kernel/ledger.ts` | 134 | 过程账本，九种事件 |
| `src/kernel/style.ts` | 488 | 11 条风格规则 |
| `src/kernel/lexicon.ts` | 349 | 词表三层与术语检查 |
| `src/kernel/write.ts` | 553 | 受控写入：白名单、前置、schema、原话保护、记账 |
| `src/kernel/bibtex.ts` | 263 | 宽容的 BibTeX 读取 |
| `src/kernel/run-exec.ts` | 244 | 起子进程、写机器段 |
| `src/kernel/surface.ts` | 208 | 受控面与内核自有面的唯一清单 |
| `src/kernel/run.ts` | 113 | 运行清单核对 |
| `src/kernel/figure.ts` | 127 | 图的写通道 |
| `src/kernel/latex.ts` | 140 | 编译 `paper/main.tex` |
| `src/kernel/paper-id.ts` | 17 | 论文标识与版本 |
| `src/kernel/paper-source.ts` | 263 | 读取论文来源 |
| `src/kernel/publications.ts` | 48 | 正式发表记录查询 |
| `src/kernel/rebuild.ts` | 195 | 迁移盘点、备份和草稿检查 |
| `src/kernel/arxiv.ts` | 120 | arXiv 查询与解析 |
| `src/kernel/hash.ts` | 86 | 内容哈希与文件哈希 |
| `src/kernel/glob.ts` | 84 | 唯一的 artifact glob 展开器 |
| `src/kernel/state-cache.ts` | 69 | 投影缓存与 revision |
| `src/kernel/capability.ts` | 204 | 产物归属阶段、图目录、可写判定 |
| `src/kernel/workspace-mode.ts` | 52 | 三态模式判定 |
| `src/kernel/tool-def.ts` | 249 | 本地 `defineTool`：把 schema DSL 编译成 JSON Schema 并校验参数；宿主半因此不 import 任何 `@deepseek-ai/*` 的值 |

### 22.4 浏览器半

| 文件 | 行数 | 职责 |
|---|---|---|
| `src/client/Panel.tsx` | 1,366 | 展开的工作台：五个页签、阶段视图、文件预览 |
| `src/client/styles.ts` | 2,004 | 手写样式，跟随 DSH 主题变量；含对话里的命令卡片 |
| `src/client/story.tsx` | 882 | 内容层：把 digest 画成句子与数字 |
| `src/client/Dashboard.tsx` | 650 | 面板外壳与小组件（方案、裁决、教训、对照、证据树、指标、审计、阶段清单） |
| `src/client/Dock.tsx` | 638 | 侧栏式窄面板 |
| `src/client/types.ts` | 617 | 与宿主投影逐字段对应的类型 |
| `src/client/labels.ts` | 464 | 中文标签与语气的唯一来源 |
| `src/client/OtherView.tsx` | 383 | `other/` 桶的浏览 |
| `src/client/ProjectTab.tsx` | 296 | 项目切换与状态 |
| `src/client/charts.tsx` | 262 | 三个纯 SVG 图 |
| `src/client/notices.ts` | 231 | 命令回执：只留给还没有任何一行的空白会话 |
| `src/client/viewState.ts` | 129 | 卡片顺序与备注，存 localStorage |
| `src/client/api.ts` | 114 | 11 条路由的薄客户端 |
| `src/client/Markdown.tsx` | 114 | 只读 Markdown 渲染 |
| `src/client/CommandCard.tsx` | 92 | 只读命令在对话里的一行卡片（折叠一行结论，点开全文） |
| `src/client/store.ts` | 91 | 面板开合状态 |
| `src/client/AuditList.tsx` | 84 | 审计列表 |
| `src/client/index.ts` | 81 | 客户端插件入口：样式、回执、三个 slot、八条命令卡片 |
| `src/client/SkillPalette.tsx` | 79 | 命令面板 |
| `src/client/icons.tsx` | 74 | 图标集 |
| `src/client/Toggle.tsx` | 38 | 侧栏底部按钮 |

### 22.5 脚本

| 文件 | 行数 | 职责 |
|---|---|---|
| `scripts/codex-assets.mjs` | 6 | 为 Codex 同步写作卡、词表和参考文档 |
| `scripts/voice-calibrate.mjs` | 98 | 文风校准 |
| `scripts/skill-eval.mjs` | 970 | 57 条技能 eval 与对抗用例 |
| `scripts/acceptance-v5.mjs` | 342 | 写通道与命令的 10 步验收 |
| `scripts/acceptance-iris.mjs` | 201 | 三段推进回退的 9 步验收 |
| `scripts/demo-projects.mjs` | 153 | 从 fixture 物化三个演示项目 |
| `scripts/grade-run.mjs` | 185 | 按立题评分标准给一次运行打分 |
| `scripts/preview-html.mjs` | 157 | 渲染界面预览 HTML |
| `scripts/audit-demo.mjs` | 155 | 七类缺陷的审计演示 |
| `scripts/check-alignment.mjs` | 272 | 文档与代码对齐报告 |
| `scripts/facts.mjs` | 132 | 唯一计数来源 |
| `scripts/refresh-fixture-hashes.mjs` | 101 | 重算 fixture 声明哈希 |
| `scripts/style-check.mjs` | 97 | 单文件风格检查 |
| `scripts/harvest-terms.mjs` | 70 | 从论文收候选术语 |
| `scripts/lib/page.mjs` | 122 | 截图的 HTML 页模板 |
| `scripts/render-diagrams.mjs` | 179 | 把 `docs/diagrams/*.mmd` 渲染成 `docs/img/*.svg` |

### 22.6 测试

| 文件 | 条数 | 覆盖 |
|---|---|---|
| `test/client-cards.test.mjs` | 118 | 工作台卡片 |
| `test/codex-host.test.mjs` | 292 | 会话确认与正式操作 |
| `test/codex-reader.test.mjs` | 241 | 项目只读查询 |
| `test/codex-work.test.mjs` | 204 | 讨论、交接与项目连接 |
| `test/contract-join.test.mjs` | 85 | 合同关联 |
| `test/permission-model.test.mjs` | 90 | 权限模型 |
| `test/plan-amend.test.mjs` | 153 | 方案修订 |
| `test/publications.test.mjs` | 57 | 发表记录检索 |
| `test/audit.test.mjs` | 1,541 | 审计规则 |
| `test/constraints.test.mjs` | 1,157 | schema 与供给约束 |
| `test/tools.test.mjs` | 2,440 | 工具与命令 |
| `test/kernel.test.mjs` | 724 | 门禁、回退、清退、stalled |
| `test/cards.test.mjs` | 381 | 写作卡 |
| `test/handoff.test.mjs` | 184 | 会话交接 |
| `test/core.test.mjs` | 371 | 接管、注册表、投影、提示段预算 |
| `test/gate.test.mjs` | 181 | 文件与 shell 拦截 |
| `test/style.test.mjs` | 141 | 风格规则 |
| `test/active.test.mjs` | 98 | permit |
| `test/lexicon.test.mjs` | 318 | 词表 |
| `test/surface.test.mjs` | 156 | 受控面 |
| `test/dashboard.test.mjs` | 213 | 投影字段 |
| `test/gate-adversarial.test.mjs` | 141 | 对抗路径 |
| `test/absorbed.test.mjs` | 102 | arXiv、图、LaTeX |
| `test/skills-count.test.mjs` | 200 | 技能上限 |
| `test/state-cache.test.mjs` | 68 | 缓存 |
| `test/dashboard-render.test.mjs` | 211 | 渲染烟测 |
| `test/wire-drift.test.mjs` | 99 | 类型漂移 |
| `test/client-render.test.mjs` | 52 | 组件渲染 |

### 22.7 内容包

| 路径 | 内容 |
|---|---|
| `skills/ros-frame|ros-prove|ros-present|ros-review|ros-session|ros-next|ros-check/` | 技能的 `manifest.yaml`、`SKILL.md`、`evals/` |
| `skills/references/*.md` | 27 篇按需读取的程序文档 |
| `cards/*.yaml` | 9 张写作卡 |
| `lexicon/cs-security-ai.yaml` | 136 个概念的全局词表 |
| `evals/fixtures/*/` | 5 份能过门禁的完整项目 |
| `evals/report.md`、`evals/AB-PROTOCOL.md` | eval 结果与 A/B 协议 |
| `cordis.patch.yml` | 插件在 DSH 里的挂载声明 |
| `docs/diagrams/*.mmd` | 13 张图的 mermaid 源，渲染脚本从这里读 |
| `docs/img/framework-*.svg` | 渲染结果，嵌进本文件；不要手改 |

---

## 23 术语表

| 词 | 意思 |
|---|---|
| 受控面 | 项目里属于「结论」的文件集合，只能经写通道改 |
| 内核自有面 | `project.yaml`、`ledger/` 这类只能由内核写的文件 |
| 自由面 | `other/` 与项目外路径，不受门禁约束 |
| 会话交接 | `handoff.md`：上一条会话留下的三节；开工简报自动带上，`/ros-session` 写或接手 |
| permit | 一次命令打开的写许可，绑定到一个回合 |
| 武装 | 命令处理器写了 permit，但还没绑定回合 |
| 回合 | agent 的一次完整运行；permit 的生命周期单位 |
| 门禁 | `checkStage` 的九项合取，判手续是否齐全 |
| 手续齐全 | 门禁通过，只表示材料齐、互相对得上 |
| 方案版本 | `plan.md` 的 `version`，失效传播的源头 |
| `based_on_plan` | 下游产物声明的方案版本 |
| 待重签（stale） | 立题文档或 claims 声明的版本落后于当前方案 |
| 后续阶段材料（later） | 已经提前写好、留给后续阶段的文件；不挡当前门禁 |
| 旧版证据（behind） | 在旧版方案下产生的证据；只作溯源 |
| 裁决（ruling） | 人说的一句话，逐字记录，带检查方式 |
| 教训（lesson） | 一条被放弃路线的五个字段摘要 |
| 清退（retire） | 写教训、搬碎片、删产物的内核操作 |
| `avoid` | 从路线文本派生的短语，用来发现方案复活 |
| `revive_if` | 这条路线在什么条件下值得再试 |
| `revives` | 裁决声明它复活了某条教训 |
| `clears_stall` | 裁决声明「继续」，解除回退次数导致的 stalled |
| stalled | 同一阶段被回退 ≥3 次的判定 |
| 对照卡 | 每一格必答的同类工作对照，带原文引文 |
| 对照覆盖 | 每格是否真的有一张对照卡 |
| 写作卡 | 写在之前给的节结构、每节的形状与条数、好坏例；成稿卡再给占比 |
| 冻结表 | `evidence/frozen.yaml`，每个可引用数字的来源 |
| 主张（claim） | 可被推翻的一句话，带状态与证据引用 |
| `contested` | 主张处于争议状态，挡成稿 |
| 竞争解释集 | `plan.md` 里 2–4 条替代解释，各带特有预测 |
| `insight_pins` | 洞察押在哪条解释上 |
| 简报（context） | 技能开工时的紧凑内核事实 |
| 投影（state） | 界面与工具读的只读状态 |
| digest | 投影里解析好的内容字段，界面直接渲染 |
| 账本（ledger） | `ledger/events.jsonl`，只追加的过程记录 |
| 三本账 | `plan.md`、`rulings/`、`lessons/` |
| 单入口 | 所有合同写入都经过 `research_write_artifact` |
| 指针工具 | 永远拒绝并给出人类命令的工具，如 `research_pass` |
| 骨架 | 14 个固定目录加两个文件 |
| fixture | `evals/fixtures/` 下能过门禁的完整项目 |
| fact | `scripts/facts.mjs` 现算出来的计数 |
