# ros-review — 独立反方评审

## When
用户要“审一下/找问题/反方意见”，或 `ros-present` 在投稿前需要内部评审。

## 范围
人类可以只点名审一样东西，例如“只查引用”“只核对这条 claim 的证据链”“只复现这一个实验”。只做被点名的部分，不顺手把没点名的也审一遍；没点名就按门禁的审计错误与主张证据链挑最可能错的先审。
做多少都在回复末尾报三行：这次审了什么、还缺什么、下一步（与 `/ros-next` 一致）。

## Do
1. 调 `research_skill_start({skill: "ros-review"})`；读 claims、claims-map、main.tex、verdicts、
   `evidence/frozen.yaml`、`comparisons/`。
2. **角色分离**：在独立上下文里做，不复用写方案的推理；若当前就是写方案的上下文，明确说明，
   只做“最强反对意见 + 最强版本”的书面评审。
3. **多角色评审**（至少 rigor + clarity，可加 novelty）：每个角色给 PASS/WARN/FAIL 与 issue；
   声明 `independence: {context, model_family, same_as_proposer}`；
   issue 必须有 `id`（如 `R1-1`）、`severity`、它挑战的 claim/实验/章节、可执行的修法。
4. **claim → evidence → 章节**逐条检查：claim 是否有 verdict/实验支撑；pending 是否被写成结论；
   claims-map 是否漏项或引用不存在的 claim；正文与判决里的数字是否都能追到
   `evidence/frozen.yaml` 的一行；每个一级小节是否至少有一张对照卡。
5. clarity 角色按文风十查列 issue；**另按 `../references/ros-voice.md` 查两件事**：
   自造术语/比喻（把度量叫“会计”、把方向叫“墓地”这类），以及术语表（`other/assets/glossary.md`）
   与正文用词是否一致——同一概念两种叫法就是一条 issue。（防御链/术语漂移/模糊归因/假平衡/绝对化+免责/长句/无连接/模糊量词/假因果/重复）；
   按 `../references/ros-citation.md` 执行：抽查（至少所有新增引用）；按 `../references/ros-repro.md` 执行：检查 run.yaml、prereg 冻结、
   search-log、seed、分母、成本、失败运行。
6. 写 `reviews/<round>/review.md`（schema `review/v1`）：`round`、顶层 `verdict`、`meta.strongest_objection`、
   `meta.strongest_version`（必填）、
   `reviewers: [{role, verdict, score, issues: [{id, severity, claim, section, problem, fix}]}]`、
   `meta: {verdict, strongest_objection, strongest_version}`。
   FAIL 必须列出可修复问题；顶层 verdict 要与 reviewer 的最差结论一致。
   判 PASS 也要至少写一条 minor 问题（表述、分母、图注、复现步骤都算）：一条都没有会被记成
   `review.rubber_stamp`——走过场。

## 自创术语复查
逐条过 `other/assets/coined.md`：用 `research_arxiv` 查这个词在文献里是否已经存在。
查到了 → 把它移进术语库并补上来源（隔离区清掉这行）；查不到 → 保留，理由照旧。
结论写进评审报告（每条一行：去留＋依据），由人类在评审里确认。

## Outputs
`reviews/<round>/review.md`（schema `review/v1`）+ 问题清单（每条可修复、可定位）。

## Stop
报告写完即停；不改论文原文、不替作者改主张。

## Channel
写合同文件必须带 `skill: "<本 skill 名>"`；不匹配本回合的命令许可会被拒绝。

## Forbidden
- 不修改 `paper/main.tex` 或 claims；只报告问题。
- 不与提案同一上下文连续完成而不声明。
- 不把“格式正确”当科学正确。

## 参考
这些是本人该阶段的详细做法，按需读，不要一次全读：

- `../references/ros-review-report.md` — ros-review-report — 评审报告
- `../references/ros-citation.md` — ros-citation — 引用零信任核查
- `../references/ros-repro.md` — ros-repro — 复现检查
