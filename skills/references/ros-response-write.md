# ros-response-write — 逐条回应

## When
原子问题拆好后，`ros-present` 写 `responses.yaml`。

## Do
1. 每个原子问题一条回应（schema `responses/v1`）：
   - `id` 必须等于 review 的 issue id（如 `R1-1`）；
   - `issue`（问题原文）、`status`（addressed/disputed/partial/pending）、`response`、
     `evidence`（章节/图/实验 id/引用）；可加 `action` 说明改了什么。
   - 最新一轮的每个 issue 都要覆盖；不同意也要写 `status: disputed` 与理由，不能沉默跳过。
2. 需要新实验的，写清“需要什么实验、预算、谁能做”，不假装已有结果。
3. 不新增未支持的主张；新增引用必须过 `ros-citation`。
4. 先回应最关键的 3 条，再处理其余；不写空泛感谢。
5. 写 `reviews/<round>/responses.yaml`。

## Outputs
`reviews/<round>/responses.yaml`。

## Stop
回应写完即停；提交由人类做。

## Forbidden
- 不编造实验/引用/数字。
- 不回避真实缺陷。
- 不新增未支持主张。
