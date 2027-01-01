# ros-prove — 实证

## When
项目在 `prove`，`plan.md` 已通过。用户说“按方案跑/看结果/写判决/冻结数字”。走完交证据：每个数字可追。

## 范围
人类可以只点名其中一步，例如“只写预注册，先别跑”“只跑这一个反例实验”“只把冻结表补齐”。只做被点名的部分，不补没点名的产物。前置不够就说清楚（跑的前置是 `prereg.yaml`，判决的前置是 `results.json`）。
做多少都在回复末尾报三行：这次写了什么、还缺什么、下一步（与 `/ros-next` 一致）。

## Do
1. 调 `research_skill_start({skill: "ros-prove"})`。读 `plan.md`（`version`）、`experiments/*/prereg.yaml`、`claims/claims.yaml`、`evidence/frozen.yaml`。已有的 prereg 是承诺，不是草稿。若要接续上次工作，调用 `research_context` 核对交接和当前证据。独立分析时先读原始材料。
2. 先读 `../references/ros-baseline.md`，核查同问题已发表的强方法，记录能否同条件复现。预注册 → `experiments/<id>/prereg.yaml`：`distinguish` 写 `{pair: [两条解释 id], how: 怎么分开}`、预测、支持与失败阈值（从 `plan.md` 抄，不重拍）、数据与划分、基线、指标、预算、停止条件、`based_on_plan`。往下走：阈值与 `plan.md` 一致，并先说清哪个结果算失败。反例表每一行在这里变成一个实验配置，每个组件一条去掉它的运行。
3. 跑 → `config.yaml`、`run.py`，命令交给 `research_run`：它起进程、记退出码与用时、算输入输出 sha256、写 `run.yaml` 的 machine 段。命令与预算先写在回复里，消耗新付费资源前请求授权。带 `machine:` 的 `run.yaml` 不许手改，只能重跑覆盖；seed、成本备注、失败说明写进它保留的字段。
4. 结果 → `results.json`：metrics、denominators、per_fold 与 fold_split、versions、cost。写 `per_fold` 就必须写 `fold_split`（一句话说清一折是哪个子集），少于两个点不收；不能切分的测量就别写 `per_fold`，把「为什么只有一份」写进判决的边界节。保留失败运行，不挑结果；把它写进 `run.yaml` 的 `outputs` 并附真实 sha256，不在 `outputs` 里的结果等于手打。本段到原始数据为止，不出图。
5. 判决 → `verdict.md`，用 `cards/experiment.yaml`：`support|refute|uncertain`、`attribution` 写排除过哪类归因、`next` 只写一个变量。消融未见差异时，交代哪些条件下测过、哪些解释仍然成立。
6. 冻结 → `evidence/frozen.yaml`：每个数字一行 `{value, unit, source, run, seed, based_on_plan}`。往下走：`verdict.md` 里出现的每个数都能追到一行，`results.json` 与这里逐个一致。

## 在实证段改方案
实验判决跟随预注册。判断方法去留时，先核对实现、数据、容量和比较条件，再从失败例出发，设计能发挥原方法优势的新做法。说明原方法和新做法在哪些例子上会有不同预测，什么结果会让你改选。已有充分对照仍看不到价值时，把暂停理由和其他方向交给研究者。

## 对不上怎么办
结果未支持主张时如实更新主张状态。停止条件适用于原实验。新想法单列为待验证的假设，与原判并存。
不许改数、不许改阈值、不许换分母、不许把失败运行从 `results.json` 里删掉。看到结果之后才想到的阈值，写进下一版 prereg，不写在这一版。

## Outputs
`experiments/<id>/{prereg.yaml, config.yaml, run.py, run.yaml, results.json, verdict.md}`、`evidence/frozen.yaml`、更新后的 `claims/claims.yaml`。

## Stop
冻结表写完停：报每个实验的判决、被支持的 claim、没被支持的 claim 与下一步。判决文件记录本次选择，讨论中可以比较其他值得做的改进。通过由人按 `/ros-pass prove`。

## Channel
写合同文件必须带 `skill: "ros-prove"`；不匹配本回合的命令许可会被拒绝。

## Forbidden
- 不在看到结果后改 prereg 的阈值、分母、seed、划分。
- 不编造、不挑选、不隐瞒失败运行与成本；引用数字只从 `frozen.yaml` 抄，不从记忆抄。
- 不把「实现跑通」当方法有效，不把 pending 写成 supported。
- 不在未授权时启动新的付费资源。
- 不出图：图属于成稿段，那里才知道目标版的栏宽、字号与配色。要看形状用工作台的逐折点与成对比较，那是从 `results.json` 直接画的；确实需要一张图判断要不要继续，放 `other/`，不进合同面。
- 不自己改 `project.yaml` 的 stage；`plan.md` 可以改，但版本由写入通道加一，改完要重签 claims，不能手改 `version` 或把旧证据的 `based_on_plan` 改成新版。
- 不在看到结果后改预注册的阈值、分母、seed、划分；要改判据就改方案并新开一个实验 id。

## 参考
按需读，不要一次全读：`../references/ros-prereg.md`、`ros-run.md`、`ros-verdict.md`、`ros-result-to-claim.md`、`ros-repro.md`、`ros-dev.md`、`ros-voice.md`（写判决与结论之前）。
`/ros-rebuild` 起的那一回合读 `ros-rebuild.md`：把散落的预注册、运行记录、结果数字归到 `experiments/` 与冻结表。
