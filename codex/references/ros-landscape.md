# ros-landscape — A/B/C 三分类

## When
近邻已精读，需要判断“这是真阻塞还是机会”。由 `ros-frame` 在写完 novelty 前后读，没有子技能调用。

## Do
1. 对每个近邻标 A/B/C：
   - A 同问题 + 同威胁模型 + 同指标且已完整解决 → 真阻塞；
   - B 邻近问题/不同威胁模型或指标 → 不是阻塞，必须写一句可核验 delta；
   - C 部分解决且有已知局限 → 机会，写清接缝。
2. 对每个 B/C 写两组内容：
   - delta：相对它的具体增量（一句可核验的话，含条件与范围）；
   - falsifier：哪一组实验能推翻这个 delta。
3. 只有 A 可以单独否决方向；列出 A 时抄一句原文进 `blocking_evidence`（「」括起，≥12 字，
   正文要存到 `literature/text/<编号>.txt`，审计会逐字回查），并做**宣称 vs 证据**核对：
   论文声称解决的范围、它实验覆盖的范围、分母与设置。两者不一致就不算 A（例：宣称端到端，
   实验只覆盖单一工具链）。核对结论写进 `claim_scope_check`，并把该篇在 `search-log.yaml` 标成
   `depth: full`——只读摘要的条目不能用来否决路线（audit 会拦）。
4. 被否决的方向要在查新里留一节：谁否的、它没覆盖什么、什么条件下再看。有 A 类的项目不写这一节，
   门禁过不去——范围收窄不能是无声的。
4. 输出一段“方向判断”：继续 / 转向 / 需要补哪一篇。

## Outputs
分类表 + 每个 B/C 的 delta/falsifier；供父 skill 写进 `literature/survey.md` 或
后续 `literature/novelty.md`。

## Stop
分类与 falsifier 写完即停。

## Forbidden
- 不把“有人做过”当停止理由，也不把“没人做过”当价值证明。
- 不给没有 falsifier 的 delta。
- 不写 survey.md/novelty.md（父 skill 才写）。
