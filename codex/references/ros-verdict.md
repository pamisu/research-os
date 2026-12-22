# ros-verdict — 三判决与归因

## When
`results.json` 已产出，`ros-prove` 需要判决。

## Do
1. 对照 prereg 的 `support_threshold` / `failure_threshold` 判定：
   `support`（达到支持阈值）/ `refute`（达到失败阈值）/ `uncertain`（两者都不满足）。
2. 写归因：从 `config | implementation | scoring | method` 中至少排除一类，并给出证据
   （`attribution_evidence` 指向日志/配置 diff/评分脚本/对照运行）。不确定时写 `uncertain`
   并在 `diagnosis` 指名一个能解决的诊断。
3. 写 `next_change`（config/implementation/scoring/method/stop/minimal_reproduction）+ `next_detail`：
   只改一个变量，或明确停止该主张。
4. 写 `experiments/<id>/verdict.md`（frontmatter `experiment/verdict/attribution/attribution_evidence/next_change/next_detail`；
   `uncertain` 加 `diagnosis`）。有局部正例时写 `positive_signal`，下一步优先 `minimal_reproduction`。
5. 负结果写明受检的版本和条件。检查竞争解释，说明什么机制改动能改变结果。给出原判决之后再讨论后续改进。

## Outputs
`experiments/<id>/verdict.md`（schema `verdict/v1`）。

## Stop
verdict 写完即停。

## Forbidden
- 不用“这不能说明 X 也不能说明 Y”当判决。
- 不在缺 (a) 判决 (b) 归因 (c) 下一步 时收尾。
- 不改 prereg 阈值来迁就结果。
