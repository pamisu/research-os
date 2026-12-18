# ros-frame — 立题

## When
项目在 `frame`，或用户说“调研/选题/查新/写方案/改方案”。十三步走完，交一份 `plan.md` 与一组对照卡。改版时同一套步骤：直接写新方案，版本由写入通道加一；旧路线只有确定死掉时才清退。

## 范围
人类可以只点名其中一步，例如“只做调研”“只把 novelty 的 A 类邻居核一遍”“只改方案的第 6 节”。只做被点名的部分，不补没点名的产物。前置不够就停下来说清楚（调研的前置是 `other/assets/glossary.md`，对照对象的前置是 `plan.md`）。
做多少都在回复末尾报三行：这次写了什么、还缺什么、下一步（与 `/ros-next` 一致）。

## Do
1. 调 `research_skill_start({skill: "ros-frame"})`；读现状：`plan.md` 与 `version`、`literature/survey.md`、`search-log.yaml`、`literature/novelty.md`、`comparisons/_targets.yaml`、`claims/claims.yaml`。简报里的 `handoff=` 行是上一轮留下的下一步与悬而未决，先看它再动手。
2. 定词 → `other/assets/glossary.md`（每条带来源），它是 `literature/survey.md` 的写入前提。往下走：术语库有来源列，没词的概念先进 `coined.md` 隔离。
3. 调研 → `literature/survey.md`，用 `cards/survey.yaml`。往下走：每条谱系有两个以上代表工作，每节的现象带分母。
4. 缺口 → 同一文件的「缺口清单」节（同一张卡），检索分母落进 `search-log.yaml`。往下走：每条缺口有现象（数字与分母）、有谁试过失败在哪；共同遗漏要点名两篇以上在同一个点上漏；整节的检索分母（命中/筛后/纳入）与 `search-log.yaml` 对得上。
5. 查新 → `literature/novelty.md`，用 `cards/novelty.yaml`。往下走：每篇最近邻有 delta 与 falsifier，delta 要指到一个可核对的对象（数、表、图、节、文件）；A 类命中又给不出 delta 才换方向，而 A 类的 `blocking_evidence` 要抄一句原文（「」括起，≥12 字，审计会回查 `literature/text/`），`claim_scope_check` 要指到它测到哪（表号、分母、节号）与它没覆盖的那一块；一份 A 类挡不住时降成 B 写出增量，别急着收窄范围。有 A 类时「被否决的方向」一节必填：谁否的、它没覆盖什么、什么条件下再看。
6. 候选问题 → 读 `../references/ros-question-candidates.md`，从缺口与查新里给**恰好 3 个**候选（每个：一句话主张、最强简单基线、判别数据与主指标含分母、资源预算、停止条件、delta 与 falsifier、within 还是 reframe，至少一个 reframe），给推荐但**选哪个由人**。往下走：三个候选都摆在回复里，人选完才写 `plan.md` 的 `problem`、`claim`、`framing`；候选不落文件，方案里不留备选清单。人选中的方向如果没在 `novelty.md` 里核过，先回到第 5 步把最近邻核一遍再往下走。
7. 洞察与挑战 → `plan.md` 的 `explanations`、`insight_pins`、`insight`、`literal_reading`、`challenges`，用 `cards/frame-plan.yaml` 第 2、3 节。往下走：竞争解释 2–4 条、每条预测不同、`insight_pins` 指到一条；洞察是一句可测或可引用的事实、与 `problem` 不重样、写清它是假的会塌哪一步；挑战 ≥2 条。
8. 方法候选 → 读 `../references/ros-method-candidates.md`，在写 `components` 之前比较 2–3 个变体（每个：针对哪个失败模式、机制改了什么、相对最强简单基线的 delta 与能推翻它的实验、实现依赖、主要失败模式、预算），至少一个是**最强简单扩展**，跨域迁移写清来源机制与失效条件。往下走：变体比较摆在回复里，人选一个；加参数、调阈值、多路加权只能当对照。
9. 方法与反例 → `plan.md` 的 `components` 与「反例表」，同一张卡。往下走：每个组件 `motivated_by` 指向一条存在的挑战（没有孤儿），每个组件配一个去掉它就失败的输入（输入先写，模块后写）。
10. 对照卡 → `comparisons/<id>.yaml`，用 `cards/comparison.yaml`。往下走：`at` 为缺口、方法各至少一张；`diff` 里没有「更好/更全面/更创新」，`check` 指向一个数、一张表、一张图或一个可跑的检查。
11. 收口 `plan.md`：7 节齐、阈值与预算各写出处。`version` 与 `as_of` 由写入通道管：内容变了它自动加一，内容没变不升版，不用自己写。收口后按 `ros-voice` 的「子智能体审查」起一次文风审查，改完再跑 `style-check.mjs`。往下走：没有待重签的立题文档，`based_on_plan` 等于当前 `version`。
12. 清退旧路线（可选，只在路线确定死掉时）：还有用的碎片先写进 `other/` 的普通文档，再调 `research_retire` 记一条教训（`route` / `why` / `cite` / `revive_if` / `salvaged`）并删掉旧产物。冻结表里这条路线测出的数字不删，工具自动标 `retired_by`，别手工清掉。改版本、过门禁都不要求先清退；不做的路线就留在原处，证据的旧版本只作溯源。
13. 主张 → `claims/claims.yaml`（字段由 `claims/v1` 卡着）：1–5 条，每条有 `scope` 与 `kill_condition`。往下走：`kill_condition` 与 `plan.md` 的失败阈值说的是同一件事。`evidence` 可以带 `sha256` 把支撑钉在文件那一版上；支撑过期或被改过，这条主张标 `contested`，其他 supported 主张不受牵连。

## 不审批与清退
段内不审批：人随时打断，原话进 `rulings/rulings.yaml`；方案只留当前一条路线，没有历史、备选、归档。
清退在步骤 12：先留碎片，再 `research_retire`，冻结数字不删、标 `retired_by`；不留 `archived` 文件，教训超过 25 条先合并。

## Outputs
`plan.md`、`literature/survey.md`、`literature/search-log.yaml`、`literature/novelty.md`、`comparisons/*.yaml`（含 `_targets.yaml`）、`claims/claims.yaml`、`rulings/rulings.yaml`、`lessons/lessons.yaml`（只在清退时经 `research_retire` 写）、`other/assets/glossary.md`。

## Stop
十三步走完停：报缺口几条、候选问题 3 个里有几个 reframe（人挑了哪个）、方法变体几个（人挑了哪个）、洞察一句、组件几个、反例几条、对照几张、主张几条、最可能死在哪、清退了几条旧路线、这一轮否决了几条方向（范围从哪收到哪）。通过由人按 `/ros-pass frame`，你说的「可以了」不算。

## Channel
写合同文件必须带 `skill: "ros-frame"`；不匹配本回合的命令许可会被拒绝。

## Forbidden
- 不写 `experiments/`、`paper/`，不手改 `project.yaml` 的 stage。
- 不开决策、不要求人审批段内产物。
- 不写孤儿组件、不写没有反例的组件、不写复述缺口的洞察。
- 不在 `plan.md` 里写历史、备选或归档节；旧路线不进方案，进教训账。
- 不编造引用、分母、检索计数；查不到写「未核验」。
- 不拿一篇论文当理由收窄整个方向：A 类要写出它测到哪、我们剩什么，写不出就降成 B。
- 不静悄悄缩小范围：每否决一条方向都要留一行，回执里也要报出来。
- 不跳过候选比较直接写方案：问题与方法是两次要人挑的选择，各给 2–3 个变体。
- 不把候选问题或方法候选写进合同文件：它们在回复里给，方案里只留选中的那一个。

## 参考
步骤里必读：`../references/ros-voice.md`（动笔之前，句长先从示例里量）、`ros-question-candidates.md`（第 6 步）、`ros-method-candidates.md`（第 8 步）。
其余按需读：`../references/ros-lit-search.md`、`ros-paper-read.md`、`ros-landscape.md`、`ros-plan-write.md`、`ros-claims.md`。
`/ros-project rebuild` 起的那一回合读 `ros-rebuild.md`：按它把旧方案、方法长文里的内容归位，不生成占位骨架。
