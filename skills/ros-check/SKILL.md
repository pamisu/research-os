# ros-check — 人读的文字体检

## When
人想让人读的东西更顺，或者交稿前想把关。用户说“查一下文风”“读起来累不累”“检查术语”“这稿能给人看吗”“通读一遍”。任何阶段、任何项目都能用，只在人敲命令时跑，不自动触发。

## 范围
只做被点名的部分：查被点名的文本，不改它。默认查当前阶段的主文件：frame 查 `plan.md`，present 查 `paper/main.tex`，prove 查最近一份 `experiments/*/verdict.md`，session 查 `handoff.md`。人点名别的文件（`literature/survey.md`、某一节、这一轮的回复）就只查那个。

两种深度，由人点：
- 快检（默认）：只跑确定性检查，不调用子智能体。适合每次改稿后。
- 深检（人说“逐句”“认真查”“deep”）：加一次子智能体逐句审查。一个文档一次，适合收口前。

## Do
1. 调 `research_skill_start({skill: "ros-check"})`，拿到阶段与项目根。
2. 定目标。默认按上面那张表取；人点名的路径优先。目标不存在就直说，不换一个代替。
3. 快检，四件事，按顺序做：
   1. 风格检查。项目里有 `other/assets/voice-examples.md` 就跑
      `node "$DSH_PROFILE_DIR/node_modules/research-os/scripts/style-check.mjs" <文件> --baseline other/assets/voice-examples.md`；
      没有就去掉 `--baseline`，并在报告里写“句长没有示例可比”。
   2. 术语。读 `other/assets/rejected-terms.md`，把每个词在目标文件里的出现次数数出来；再读 `glossary.md`，找出正文用了英文概念却没按表里写法的地方。
   3. 标点与句长。数破折号、句内冒号、括号插叙、`不是X而是Y`；量句长中位与 p90，和示例的中位、p90 并排。
   4. 用 `node "$DSH_PROFILE_DIR/node_modules/research-os/scripts/voice-calibrate.mjs"` 跑一遍目标文件和示例文件，拿分布，不手算。
4. 深检（只有人点了才做）。起一个子智能体，按 `../references/ros-voice.md` 的「子智能体审查」一节给它指令，再给它四样东西：目标文件全文、`voice-examples.md`、`rejected-terms.md`、词表里与本文相关的行。只要“原文 → 问题 → 改法”的清单。
5. 报告。按严重度排：必修（读者要读两遍、术语不合规、自造词）在前，建议在后。每条带 `文件:行`、逐字原文、问题、改法。同类的合并成一条并写清有几处，不要刷屏。结尾三行：查了什么、几处必修、还缺什么（没有就写无）。

## Output
回复里的清单，不写文件。要留档就写 `other/assets/style-check-<日期>.md`，那是自由路径，不算合同文件。

结尾三行固定：
查了什么：<文件与检查项，一句>
必修：<N 处；没有就写 零>
还缺什么：<没查到的部分，例如没有示例语料、正文没在本地；没有就写 无>
下一步：<一行给人敲的命令，或“按清单改完再查一次”>

## Stop
清单交完就停。不改文件，不顺手重写段落，不把“我帮你改好了”当成回报。

人当场说“按清单改”，那要另开对应阶段的命令（`/ros-frame`、`/ros-present`），因为改合同文件需要那一段的许可。

## Forbidden
- 不写合同文件、不改 stage：这一回合是只读技能，写工具会拒绝。
- 不把“建议加强文风”当一条 issue。每条必须指到一句原文和一种改法。
- 不因为清单长就只报前三条。要么全报，要么写“同类还有 N 处”，让人知道总量。
- 不评价研究内容（主张是否成立、实验是否合理）。那是 `ros-review` 的事。
- 不把列表、表格、代码块、引用块算成“句子”。

## 参考
`../references/ros-voice.md`（判据与子智能体指令）。风格脚本在插件包里：`$DSH_PROFILE_DIR/node_modules/research-os/scripts/`。
