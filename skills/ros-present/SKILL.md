# ros-present — 成稿

## When
`evidence/frozen.yaml` 与 `experiments/*/verdict.md` 已存在，项目在 `present`。用户说“写论文/写某节/画图/查引用/回复审稿”。走完交交付物：正文、对照卡、评审。

## 范围
人类可以只点名其中一节，例如“只写引言”“只做这一节的对照卡”“只回应审稿第 3 条”。只做被点名的部分，不补没点名的章节。前置不够就说清楚（写正文的前置是 `claims-map` 与冻结数字，对照卡的前置是 `_targets.yaml`）。
做多少都在回复末尾报三行：这次写了什么、还缺什么、下一步（与 `/ros-next` 一致）。

## Do
1. 调 `research_skill_start({skill: "ros-present"})`。读 `claims/claims.yaml`、`paper/claims-map.yaml`、`evidence/frozen.yaml`、`plan.md`、`comparisons/_targets.yaml` 与已有对照卡、`experiments/*/verdict.md`。若要接续上次工作，调用 `research_context` 核对交接和当前证据。独立分析时先读原始材料。
2. 大纲 → `paper/claims-map.yaml`：章节树 + 每节承载哪条 claim。没有 claim 支撑的节删掉，没有节承载的 claim 补写或降级。节名与节数按投稿模板定（Method/Methodology、Experiments/Results 都行），不必和写作卡一字不差。同时写 `paper/venue.yaml`（`venue`、`pages`，可加 `body_words`）：篇幅由投稿定，卡里的占比只是参考。往下走：每条 supported 的 claim 都有节，每个一级小节都有 claim。
3. 逐节写 → `paper/main.tex`，用 `cards/writing.yaml`，写完立即编译，能编译再继续。只写 supported／pending，pending 写成「待验证」；`contested` 的主张不许进正文，它挡成稿；正文每个数字从 `evidence/frozen.yaml` 抄，不出现没有分母的数。一图一 claim、可从聚合结果复现，图只落 `paper/figures/`；引用逐条核验，查不到的一律删或标「未核验」。
4. **对照（硬步骤，不许跳过）**：每写完一节，开一张对照卡 `comparisons/<id>.yaml`，用 `cards/comparison.yaml`（`at` 写写作、`supports` 写这一节），对照三篇固定工作的同名小节。往下走：每个一级小节至少一张对照卡，`diff` 里没有「更好/更全面/更创新」，`check` 指向表号／图号／路径。
5. 独立评审 → 换一个上下文调 `ros-review`，写 `reviews/<round>/review.md`。FAIL 先修再谈投稿；PASS 也要有一条 minor。往下走：评审 verdict 不是 FAIL，每条 issue 有回应。
6. 交付 → 投稿与汇报材料交给人；回复审稿写 `reviews/<round>/comments.md` 与 `responses.yaml`，用 `cards/rebuttal.yaml`。通过由人按 `/ros-pass present`，不替人投。

## 证据不够画图或写数时
成稿需要的逐折值、分母、组件分账如果 `results.json` 里没有，只有两条路，别自己编：
- 补一趟数据：在 present 段直接重跑那一个实验（`research_run`；命令改了就是新的 `run.yaml`），再改这一节。重跑会改 `results.json`，它的哈希变过，`claims` 里钉了 `sha256` 的支撑要一起更新，或者把该主张标 `contested`。
- 降主张：这条结论这一版写不了，标 `contested` 或收窄范围，写清缺的是哪个数。
不许做的事：把缺的分母空着、拿分数冒充小数、拿别的实验的数顶替。

## 方案要改时
成稿时证据逼着收窄主张、改判据或删组件，可以在这一段改 `plan.md`：直接写，写入通道把 `version` 加一，阶段不动，不用 `/ros-back`。改完把 `claims/claims.yaml` 按新版重签，再把 `paper/claims-map.yaml` 与正文跟着改；实验与冻结表保留原版本，不用重跑或清退。方向性改动先说明给人，等人点头再写。

## 对照的三条硬规矩
1. 对象固定：只对照 `comparisons/_targets.yaml` 里的三篇，不临时挑更弱的对手；要加第四篇，先有一条裁决放行。
2. 位置固定：对照的是同名小节（Introduction 对 Introduction、Method 对 Method），不是「最像的那一段」。
3. 结论可查：每张卡的 `check` 指向表号、图号或路径；两边都指不出，这张卡没写完。

## Outputs
`paper/main.tex`、`paper/main.pdf`、`paper/claims-map.yaml`、`paper/venue.yaml`、`paper/references.bib`、`comparisons/*.yaml`（`at` 为写作）、`reviews/<round>/{review.md, comments.md, responses.yaml}`。

## Stop
评审处理完停：报每个一级小节的对照卡、未解决的 issue、还缺哪张图或哪个引用。不写“可以投了”。

## Channel
写合同文件必须带 `skill: "ros-present"`；不匹配本回合的命令许可会被拒绝。

## Forbidden
- 不写没有 claim 或冻结数字支撑的结论；不把 pending 写成 supported。
- 不加没对照过的节；不为了好写把三篇固定工作换成更弱的。
- 不编造引用、数字、分母、seed、成本；不去 AI 味时改事实。
- 不手改 `plan.md` 的 `version`；不在看到数字后改预注册或冻结表来迎合主张，要收窄就改方案并重签 claims。
- 不替人投稿或决定改投。

## 参考
按需读，不要一次全读：`../references/ros-outline.md`、`ros-section-write.md`、`ros-figure.md`、`ros-citation.md`、`ros-deai.md`、`ros-voice.md`。
`/ros-rebuild` 起的那一回合读 `ros-rebuild.md`。
