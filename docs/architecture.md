# 架构与工作流

这份文档讲两件事：**这套框架怎么运转**，以及**每一层为什么这样设计**。
所有断言都指到代码位置；行号会随提交漂移，以文件搜索为准。

下图描述 DSH 的会话与工作台。Codex 通过 [本地入口](../src/codex/host.ts) 调用同一份 registerCommands 和 registerResearchTools。使用方法见[双端说明书](start.md)。

![分层架构](img/architecture-overview.svg)

![三段与门禁](img/architecture-lifecycle.svg)

![一次武装回合](img/architecture-turn.svg)

![三张词表](img/architecture-vocab.svg)

---

## 1. 信任链：谁能动什么

整个框架只有一条硬规矩：**合同文件的写通道只由你敲命令打开**。

| 层 | 能做什么 | 证据 |
|---|---|---|
| 你 | 敲 `/ros-*` 命令、通过阶段、回退、记一条裁决 | 16 条命令：`src/commands/index.ts` 的 `COMMAND_NAMES` |
| DSH 宿主 | 路由命令、注册工具和技能、往系统提示词加一段 | 12 个工具、8 个技能、一段每轮必到的提示 |
| 模型 | 调工具读文件；在本轮许可内写文件 | `research_write_artifact` 等工具 |
| 内核 | 校验、审计、记账；**永远不替你作决定** | `research_pass`/`research_back` 是空壳，只返回指针 |

写许可（permit）绑定三元组：**会话 × 技能 × 项目**。命令敲下去武装它，
这一轮结束作废（`src/policy/active.ts`）。切换项目不带走许可；
拿旧技能名冒充也不行（`src/index.ts` 校验 claimed === armed）。

没有命令时，合同文件是只读的：直接 `write`/`edit`/`shell` 会被
`tools/pre-execute` 门禁拒掉，拒绝信息告诉你先敲哪条命令。
shell 写目标含变量、命令替换或 `~` 时**拒绝而不猜**，fail-closed。

> 设计原则：**命令运行在你按键的那一刻**，模型伪造不了。这是整套
> 信任的根；其余一切（permit、门禁、审计）都是从这个根推出来的。

## 2. 三段与两个动作

七个阶段改成三个：**立题（frame）、实证（prove）、成稿（present）**。
理由是旧流程的一手观察：一个真实项目把调研到方案走完只用了一个下午，
中间四道门禁每道都要人重新读一张新卡，而六次否决里只有一次是在说「这个方向不行」。

| 段 | 交出 | 拥有的合同文件 |
|---|---|---|
| 立题 | 一份方案 | `plan.md`（含竞争解释集与 `insight_pins`）、`literature/survey.md`、`literature/novelty.md`、`literature/search-log.yaml`、`claims/claims.yaml`、`comparisons/*.yaml`、`rulings/`、`lessons/` |
| 实证 | 证据 | `experiments/<id>/{prereg,config,run,results,verdict}`、`evidence/frozen.yaml` |
| 成稿 | 交付物 | `paper/*`、`paper/figures/`、`reviews/*` |

段与段之间只有两个动作：

- `/ros-pass` 通过当前段。门禁必须过，`passStage` 只接受 `actor: 'human'`。
- 一段被回退出去三次，门禁报 `stalled` 并停在那里：同一份产物再改一遍不解决方向问题，人写一条 `clears_stall` 裁决才继续。
- `/ros-back <理由>` 通过之后回退。理由必填。框架做三件事：`project.yaml` 退回上一段、
  你的原话逐字记成一条裁决（`source: back`）、账本记一条 `stage.back`。它不改方案版本：
  改方案是在当前阶段写 `plan.md`，版本由写入通道加一，不用回退。
  后续阶段的文件留在原地，列在 `later` 里，不挡门禁。

**没有拒绝。** 你说"不行"，那句话变成一条裁决（`rulings/rulings.yaml`），
不是一次点击。段内模型自由迭代，你随时可以打断。

> 设计原则：**一次点击换不来一次判断**。人只在"有东西可看"的时候点头，
> 平时用一句话改方向。

## 3. 单方案、失效与清退

同一时刻只有一个 `plan.md`。它的 frontmatter 有 `version: N`。
其它合同文件写 `based_on_plan: N`。

- **任何阶段都能改方案**：写 `plan.md` 即可。写入通道比较新旧内容（忽略 `version` 与
  `as_of`），内容变了就把版本加一并记 `plan.amend`；内容没变不升版，也不写文件。
  模型写进去的版本会被覆盖；账本说方案到过 vN，文件里的版本比 N 小就报 `plan.version.regressed`。
- 版本只追到主张这一层。`literature/survey.md`、`literature/novelty.md`、`comparisons/*.yaml`
  与 `claims/claims.yaml` 落后即 `stale`，所在阶段门禁不放行（`frame` 段四类都查，
  `prove` 与 `present` 段只查必需的 `claims`）。
- 证据（`experiments/*`、`evidence/frozen.yaml`）保留产生它时的版本，只作为 `behind` 显示，
  不重跑、不清退。要引用旧版证据，就在当前版本的 claims 里重新声明。
- **待重签是一个期限，不是一个标签。** 落后只有两条出路：按新方案重签（内容没变就只改
  `based_on_plan`），或者清退（第 3.2 节，只有路线确定死掉时才做）。证据的版本落后不是
  这两条里的任何一条。

### 3.1 方案只描述当前这一条路线

`plan.md` 是贯穿全项目的那一份文档：立题段产生它，实证段依据它实施并把结果报回来，
成稿段依据它和实证段的素材写作。它只描述一条完整的路线，不掺任何补充说明。

所以里面**没有**历史节、没有备选清单、没有"已否决方案"附录、没有修改记录。
第一版有一个「修改记录」小节，现在删了：改动的理由在裁决账里，改动本身在账本事件里，
方案里那一份只是重复。写作卡把这条规矩变成硬错误：`plan.md` 出现卡外小节
（`doc.section.unknown`）就挡门禁；那张卡的 7 节全部必需，没有可选节。
版本是方案唯一的指针：旧版本不存档，新版本就在原来的文件里。

### 3.2 清退：先洗涤，再删除

一条路线死掉会留下垃圾：旧方案版本的预注册、跑过的实验、为它写的论文小节。
第一版的做法是给这些文件打 `archived_at` 全部保留，理由是"删掉就没有负结果"。
这个理由在两个地方站不住。下一个会话读到残留文件，会把它当成现役证据；
项目每换一次方向就厚一层，四十次之后没人读得完。**留下的应该是教训，不是尸体。**

现在的规矩：一条死路线留下一条**教训**，产物全部删除，只留它测出来的数。

| 字段 | 写什么 |
|---|---|
| `route` | 被放弃的是哪条路线，一行 |
| `why` | 死于哪个数或哪次观察，一行 |
| `cite` | 这条死因靠什么成立：裁决 id、对照卡 id、实验 id 或一个存在的文件 |
| `revive_if` | 什么条件下值得重做 |
| `salvaged` | 还有用的碎片进了哪个普通文档（`to` + `what`） |

清退由工具 `research_retire` 执行，顺序是强制的，不是靠自觉：

1. **先写碎片。** `salvaged.to` 指向的文件必须已经存在，否则拒绝。写着"以后补"的
   碎片会和尸体一起消失。
2. **再记账。** 五个字段缺一个就拒绝。`why` 写不出来，说明这条路线不是被证据否掉的。
3. **最后删文件。** 删之前逐个检查：`plan.md`、两本账、`project.yaml`、`ledger/`
   一律不能碰；声明着当前方案版本的文件还在服役，也拒绝；`other/` 这类普通文件
   不在受控面，直接自己删，不走这个工具。

`run.yaml` 的机器段由 `research_run` 写，不由模型写。它起子进程跑命令，记下开始时间、用时、退出码、
输入与输出的 sha256、运行环境；带 `machine:` 的清单，写通道不再接受手改，只能重跑覆盖。

数字不跟着删。`evidence/frozen.yaml` 里 `source` 或 `run` 指向被删产物的行留着，
补上 `retired_by`（哪条教训）与 `retired_at`（哪天）。这样"这条路试过，逃逸率回到
61%"以后还有出处，负结果不退化成一句叙述。配套的硬错是 `frozen.retired.cited`：
`paper/claims-map.yaml` 不能把这个数挂成某条 claim 的支撑。写进正文讲清退原因允许，
因为正文是自然语言，判不了"引用"和"叙述"的区别；能判的只有那一处结构化的声明，
所以只判那一处。

审计在事后重复同样的检查（`lesson.*`），所以手改账本绕不过去：

- `lesson.why.missing` / `lesson.why.calendar`：死因缺失，或者只拿工期解释。
- `lesson.revive.missing`：说不出复活条件。
- `lesson.cite.missing` / `lesson.cite.dangling`：死因没有出处，或者指不到东西。
- `lesson.salvage.dangling`：说碎片进了某个文件，那个文件不存在。
- `lesson.route.duplicate`：两条教训说的是同一条路线，说明没有洗涤。
- `lesson.ledger.sprawl`：超过 25 条就报错。垃圾桶满了要倒，不是换个大桶。

**垃圾桶在哪。** 还有用的碎片写进 `other/` 下的普通文档（`other/` 是自由面，
`write` 随便写）。方案里不许出现教训的 id：教训留在教训账里，方案只写现在这条路。

### 3.3 为什么 `rm` 是拒的

`rm`/`unlink`/`mv` 指向受控面时，写门禁一律拒绝（`src/policy/gate.ts` 的
`WRITE_ALL_ARGS`）。删证据是唯一一种"做错了就补不回来"的操作，所以它不能是
一条随手敲的命令：要么走 `research_retire`（带一条完整教训），要么就别删。
这是这一版里唯一为"删除"开的口子，也是唯一按设计会改文件系统的工具。

## 4. 两本账：裁决与教训

| 文件 | 记什么 | 规矩 |
|---|---|---|
| `rulings/rulings.yaml` | 人说过的话：逐字原话、一句可执行的规则、一个检查方式、一条事故出处 | 只增不删；被取代写 `superseded_by`，撤回写 `dropped`；原话与规则只有人能改 |
| `lessons/lessons.yaml` | 一条死路线的摘要，产物已删 | 五字段齐；`avoid` 写 2–4 个短语，下一版方案命中就报 `lesson.revived`；碎片必须落地；超过 25 条要合并 |

审计的硬规矩，都实现了：

- 每条裁决必须有 `check`（机器检查 id 或人工复核步骤），否则 `ruling.check.missing` 报错。
- 每条教训必须有 `why`、`cite`、`revive_if`，否则对应规则报错。
- 机器规则必须追得回一条裁决（`rule.origin.unknown`）。`lesson` 与 `style` 组豁免：
  教训账的来源就是"放弃"这个动作本身，而每条教训又必须 cite 到具体证据；文风是软性检查，不需要裁决授权。
- 每条裁决该写 `accident`（这条规则防的是哪次事故或哪次观测），缺了报
  `ruling.accident.missing`。**规则只能被事故删掉**：写不出事故的规则，日后没有理由删，
  规则集只会增，最后没人读。`accident` 由模型补，`quote` 与 `rule` 只有人能改；
  写通道会拿新稿与盘上的条目逐字比对，改了原话直接拒（409）。

写通道每写一份合同文件，都在账本里记下内容 sha256、判定它的写作卡哈希与风格规则版本。
于是两件事有了名字：文件在写入之后被别的方式改过（审计报 `artifact.hash.drift`），
以及产物是用旧版卡判的（`/ros-doctor` 列「规则变过」）。

`/ros-rule <一句话>` 让你直接记一条；模型也可以把你刚才说的话逐字转录进去，
转录错字你自己改文件更省事。回退理由也走这条路：`/ros-back` 的原文就是一条裁决。

> 设计原则：**否决要留复活条件**。没有复活条件的否决等于没认真考虑过它。

## 5. 对照

`comparisons/<id>.yaml` 是这一版最强的一条约束，也是唯一一条要求"引文逐字命中本地全文"
的约束。它把"我们比它好"换成"我们在哪个对象、哪个量、哪个时刻上不一样"。

### 5.1 一张卡长什么样

七个字段：`job`（这张卡服务于哪个决定、`at` 是哪一格、`supports` 指方案或论文的哪一节）、
`common`（这一类通常怎么做：cite + 逐字 quote + 一句 what）、`better`（做得更好在哪：
cite + 逐字 quote + 一句 what）、`ours`（我们选哪边）、`diff`（差在哪个对象、哪个量）、
`check`（怎么看出我们做到了：一个数、一张表、一张图或一条命令）、`verdict`
（`adopt-common` / `adopt-better` / `third-way`）。

### 5.2 它怎么被执行

四道关，全部在代码里，不靠模型自觉：

1. **写的时候卡形状。** `writeArtifact` 按 `comparison/v1` 校验：两个 `cite` 非空、
   两个 `quote` 至少 12 字、`what` 至少 6 字。少一个字段，文件根本写不进去。
2. **审的时候核引文。** `audit.ts` 的对照块把每条 `cite` 解析到检索记录、本地全文
   或 bib；`literature/text/*.txt` 存在时，引文必须在那份全文里**逐字命中**
   （`normalizeQuote` 去空白后子串匹配）。找不到就是 `comparison.quote.unverified`。
   没有本地全文时降级为警告，并要求把全文放进 `literature/text/`。
3. **绑门禁。** 立题段要 `at: 缺口` 与 `at: 方法` 各至少一张（`COMPARISON_SLOTS`），
   缺一格门禁不放行。成稿段每个一级小节至少要有一张。
   对照对象在 `comparisons/_targets.yaml` 里立题时一次固定两到三篇，之后新增的卡
   若引用了名单之外的论文，报 `comparison.target.outside`：临时挑的对照是给自己
   找的最舒服的对手。
4. **追版本。** 每张卡写 `based_on_plan`。方案升版后卡变 `comparison.stale`（warning）：
   按当前方案核对并更新这一行，只有确定不成立时才清退。

六条审计规则：`comparison.cite.unresolved`、`comparison.quote.short`、
`comparison.quote.unverified`、`comparison.diff.vague`（"更好/更全面/更创新"这类词）、
`comparison.check.missing`、`comparison.stale`；外加 `comparison.target.outside`
与 `comparison.targets.missing`（名单少于两篇）。

### 5.3 你在哪儿看见它

对照卡的覆盖情况在 `/ros-next`、`research_context` 的 `comparisons=` 行、
工作台的对照条上都直接显示（`缺口✓ 方法✗` 这种）。没覆盖的那一格会被点名，
因为那一格意味着"这里只有模型自己的判断，没有同类工作的原文依据"。

## 6. 投喂：卡、词表、回执

**写作卡**（`cards/*.yaml`，9 张卡）：
每节写四件事——这一节回答什么问题、写成什么形状（几句话、什么顺序）、一对差/好例句、什么时候这句话才成立。
清单型小节按条给结构，论文的长度由 `paper/venue.yaml` 的页数定。两张新卡：`frame-plan.yaml`（方案 8 节）与 `comparison.yaml`。

**三张词表**：全局表 136 个概念（随插件走）；项目术语库（每条带来源）；
自创术语隔离区 `other/assets/coined.md`。回执只报差集：用了但不在表里的词、
表里有但写法不一致的词、隔离区里的自创词。不再每轮全量重投（dsn 的用词表已到
194 条 1.7 万字，全量重投等于没有约束）。

**写入回执**会根据文件类型提供章节检查、写作提示和术语差异。写作提示与会话共用 `VOICE_RECEIPT`。

**每轮必到的那一段**：系统提示段里现在装着文风块与三条禁令（说人话、术语首次给白话、
不编造引用）。这是会话里唯一无条件到达的通道，`check-alignment.mjs` 守着它的字数。

## 7. 审计

`src/kernel/audit.ts` 的定位没变：查"这些文件互相之间对得上吗"，不判科学质量。
三道分工：

- **事实**：引用能不能解析、数字有没有分母、主张有没有证据、冻结表追不追得到。
- **越界**：写了别的阶段的文件、裁决没有检查、教训说不清为什么死或凭什么复活、
  对照卡引文对不上、方案里出现历史节。
- **投喂**：风格、用词、篇幅、结构。这些多数是警告，不是门禁；文风提醒也会进审计警告与开工简报，保持持续可见。

一个已经修掉的 bug 值得写在这里：`cards.ts` 把四条卡违规标成 `severity: 'error'`，
`audit.ts` 的卡片循环却一律以 `'warning'` 推入，于是"不按卡写"在门禁上等于不存在。
现在按 issue 自带 severity 分流（`audit.ts` 的 `report`）。

## 8. 技能

8 个技能，每个正文 ≤180 行、≤8KB：

- `ros-frame` 在立题时核对已有工作，提出并比较研究问题和方法。研究者分别选定问题和做法后，助手再把选择写入方案。
- `ros-prove`：实证段，6 步（预注册 → 跑 → 结果 → 判决 → 冻结表 → 回流主张），外加一节「回流给立题」：判决 `refute`、反例跑不出差别、门槛不可达，三种情况都要人按 `/ros-back` 开闸回到立题。
- `ros-present`：成稿段，6 步（大纲 → 逐节写 → 逐节对照 → 独立评审 → 投稿/汇报）。
- `ros-review`：跨阶段反方评审。
- `ros-session`：阶段不限，记录或接手会话交接。
- `ros-next` 在各阶段都可以只读讨论下一步。研究问题比较方法与代价，操作问题给命令和理由。写工具拒绝这类回合。
- `ros-check`：阶段不限，只读体检：文风、术语、句长；默认只跑确定性检查，人说「逐句」才起子智能体。
- `ros-rebuild`：维护回合，只由 `/ros-project rebuild` 打开，把人接管进来的材料按当前框架归位。

详细做法是 `skills/references/` 里的 27 篇参考文档，不是技能。
`/ros <自然语言>` 按当前阶段路由到对应技能。

### 8.1 会话交接

交接不属于任何一段，写在项目根目录的 `handoff.md` 里。它是项目文件，跟着仓库走；换会话、换模型、换机器之后，下一个会话第一次调 `research_skill_start` 就读到它。简报里的交接摘要最多三行：写的时间、阶段、方案版本与之后账本多了几条事件，然后是一行下一步与一行悬而未决（前两条）。摘要不只 `/ros-session` 有，每个技能开工都带。收工或接手时人敲 `/ros-session`：记录模式写这一页，接手模式先回文件核对四件（阶段与方案版本、门禁现状、交接点名的文件、下一步的前置），再给一个下一步。交接是每段门禁的必交产物：文件缺失、schema 不过、三节不全或落后都会挡住阶段推进。

记忆放在项目文件里，理由有两个：DSH 宿主的会话日志换机器、换模型就读不到；外部记忆 MCP 服务不在项目目录里，评审、git 和 `/ros-doctor` 都看不见。账本自动记过程，交接记判断。摘要靠人敲 `/ros-session` 更新，跟「阶段只能人推进」是同一条原则。

## 9. 迁移

旧项目（七阶段）不需要手工改：

- `readStage` 认旧名并映射：`survey|idea|novelty|plan → frame`，`experiment → prove`，`writing|rebuttal → present`。
- `/ros-project rebuild` 把 `project.yaml` 写回新名，建空的 `rulings/` 与 `lessons/`，
  然后把整棵目录树扫成一份事实清单，起一个维护回合交给 `ros-rebuild`（权限类比阶段高一档，
  只用于归位）：读 `route-card.md` 与既有材料，写成 `plan.md` 与各段产物。
  内核不生成占位骨架——「待补」会把没读过的东西冒充成方案。
  旧的 `rejections/rejections.yaml`
  逐条转成教训（`what → route`、`ruling → cite`、`revive_if` 照搬），写完删掉旧文件。
  转出来的条目缺 `retired_plan` 与 `salvaged`；`retired_plan` 现在是清退时的方案版本，
  不再要求与历史上的回退次数对账。
- `decisions/` 保留只读，不再参与任何门禁。

## 10 这份架构自己哪里还不好

框架判得了手续，判不了研究。117 条审计规则全是跨文件一致性，没有一条能判一句洞察是不是错的。
这不是缺一条规则，是这一层的能力边界：手续齐不等于研究成立，没有门能判坏想法，
失效粒度仍然停在主张层：方案改版要重签 claims 与立题文档，证据的版本只作溯源。
这三条是已知的，短期做不了，能做的是不要让它假装判了。

短期做不了「判研究」，但可以做一件便宜的事：不要让它假装判了。

诚实说明：**旧项目的 `method/method.md` 不再是合同文件**，它的内容需要人工并进
`plan.md`。迁移不自动合并，因为自动合并会把两条路线的产物拼成一份四不像。
