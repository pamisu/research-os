# ros-rebuild — 把既有内容按框架归位

## When
人敲了 `/ros-project rebuild <id>` 或 `/ros-project adopt <id> <目录>`，内核补完骨架、两本账与阶段名，把这一回合交给你。这一回合要做的只有一件事：读懂项目里已经有的东西，把它放到框架要求的位置、写成框架要求的形状。

这跟正常走一段不一样。正常走是空着手做，重建是抱着一堆旧文件做：`route-card.md`、`method/`、`decisions/`、`paper/`、`other/`、`experiments/` 里都可能是成品的一部分。同一条信息可能在三份文件里出现三次，也可能只在一个人写的便条里出现一次。

归位的内容按当前阶段定，三个阶段各一套。内核给的清单第一行就写着现在是哪一段、本段能写哪些路径。

## 边界
- 只归位，不重新立题：不为了凑格式新做一轮调研，不新开检索，不重新选方法。材料不够写某一节，就写清缺什么，让它进缺口清单。
- 只写本段与更早阶段的产物。清单里那行「本段可写」就是全部，超出它写不进去。
- 写更早阶段的产物等于改结论。`prove` 段里改 `plan.md`、`present` 段里改 `experiments/`，只有门禁判它不合格才动，动之前先想清楚这是修字还是改判断。
- 更晚阶段的产物写不了。它们要么用 `research_retire` 清退，要么留在原地等人推进阶段后再重建。
- 原件不删。除了 `research_retire` 明确清退的产物，一个字都不删；旧文件留着当证据，新文件是它的重写版。
- 不编数字。每个数要么能在某个文件里找到出处，要么写成判断值并标「未实测」。

## Do
1. 读内核给的清单，再读它列出的文件。清单是内核扫的路径与体量，先信它，别重扫。按这个顺序读：
   - `route-card.md`（旧方案，`plan.md` 的前身）
   - `method/`（当时的方案长文）
   - `decisions/`（当时的取舍；类型看文件名：question / method / prereg / waiver）
   - `literature/`（调研与查新）
   - `experiments/`、`evidence/`、`other/`（数据与来源）
   - `paper/`、`reviews/`（成稿与评审）
2. 按阶段归位。三套动作在下面三节，只做本段那一套，外加需要清退的旧路线。

### frame 段
把散落的方案材料写成 `plan.md`。按写作卡 `cards/frame-plan.yaml` 的七节，一节一节问：这一节的信息在哪个旧文件里，它回答的是不是这一节的问法。然后用自己的话重写进这一节，不是把旧段落粘过来。

frontmatter 同一次写全：旧方案里已经有的字段（`problem`、`claim`、`baseline`、`data`、`metric`、两个阈值、`budget`、`stop_condition`、`delta`、`falsifier`）照实搬，搬之前核一遍数字还在不在原处；旧方案里没有的（`explanations`、`insight_pins`、`challenges`、`components`、`timebox`、`literal_reading`、`framing_note`）从 `method/` 与 `decisions/` 里读出来再写。

版本：已经有 `plan.md` 就把 `version` 加一，同号重写等于下游看不见这次重写；没有就从 1 起，`legacy: route-card.md` 记住它从哪来。

同段的其他产物一起归位：`literature/survey.md`、`literature/novelty.md`（每篇最近邻有 delta 与 falsifier）、`claims/claims.yaml`、`comparisons/*.yaml` 的缺口与方法两格。

### prove 段
每个 `experiments/<id>/` 看它有什么，缺什么补什么：

- `prereg.yaml`：从当时的方案与决策卡还原假设、预测、区分实验、阈值。**只能是 `status: draft`。** 跑完之后补的预注册写成 `approved`，就是把看过结果说成设计；这条门禁查不出来，评审会查。找不到设计日期的证据就在缺口清单里点名。
- `run.yaml`：记录真跑过的命令、退码、耗时、输入输出哈希。没有就别造，标未记录。
- `results.json`：把散在日志、`other/` 里的读数收成一个文件，每个数配来源。
- `verdict.md`：按预注册的阈值判支持还是推翻，指到具体数。
- `evidence/frozen.yaml`：每个可引用数字一行，带来源文件与它的 sha256。冻结表里这条路线测出的数字不删，清退时工具自动标 `retired_by`。

`plan.md` 与 `claims/claims.yaml` 也是本段门禁的一部分，但它们属于前一段：只在门禁判它不合格时改。

### present 段
`paper/main.tex`：把散落的稿子合成一份，每节对照写作卡。`paper/claims-map.yaml`：每条 claim 指到承载它的节，每节指回它承载的 claim，对不上的删节或降级。

正文里的每个数只能来自 `evidence/frozen.yaml`。表里没有的数，要么补进冻结表并写清来源，要么不写。表里标了 `retired_by` 的数可以写进清退说明，不能挂成主张的支撑。

`reviews/<rN>/review.md`：旧评审意见收进独立评审的报告格式；有评审就配 `responses.yaml`，一条意见一行，写清改了哪里或为什么争。`paper/venue.yaml` 写投稿的篇幅与页数。

### 三段共用：清退与缺口
已经被放弃的路线，产物不能留成现役：还有用的碎片先写进 `other/` 的普通文档，再调 `research_retire` 记一条教训（`route` / `why` / `cite` / `revive_if` / `salvaged`）并删掉产物。教训账里每一条都要对得上账本里的一次回退。

最后按三行写：
- 这次写了什么：文件与节，一句话一条。
- 还缺什么：缺哪一节、缺哪个字段、缺哪张对照卡；每条说清为什么缺（材料没有、材料互相矛盾、要人拍板）。越段产物如果留着没清退，也写在这里。
- 下一步：一行人可以原样敲的命令。

## 判据
- frame：`plan.md` 每一节都能指出它来自哪个旧文件，且没有一节的正文是从旧文件整段拷来的。
- prove：每个 `experiments/` 目录在冻结表或 `run.yaml` 里有对应记录，没有只存在于旧文件里的数字；没有一条 `approved` 的预注册是事后补的。
- present：正文引用的每个数都能在冻结表里找到同一行；每条 claim 都有节，没有孤儿节。
- 三段共用：缺口清单里每一条都能被另一个人独立核实，他说得出文件在哪、缺的是什么。

## 不要做
- 不生成占位骨架。写着「待补」的成品比空文件更糟，它看起来像做完了。
- 不把旧文件删掉来让门禁变绿。
- 不在这回合推进阶段，也不替人敲 `/ros-pass`。
- 不把「旧文件里都写着」当成核验。旧文件里的数可能已经过时。
- 不把结果反写成预注册，也不为了好看把「没记录」写成「跑过了」。
