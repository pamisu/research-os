# ros-review-parse — 拆解审稿意见

## When
收到 `reviews/<round>/` 的审稿材料，`ros-present` 的第一步。

## Do
1. 每条意见拆成原子问题，编号 `R1.1`、`R1.2`…；
2. 每个原子问题标注：
   - 类型：事实错误 / 证据不足 / 表述不清 / 要求新实验 / 范围质疑；
   - 它挑战的 claim id 或章节；
   - 是否可当场回答（有证据）还是需要新实验。
3. 合并重复问题，但保留每个审稿人的原话位置。
4. 写 `reviews/<round>/comments.md`。

## Outputs
`reviews/<round>/comments.md`（原子问题表）。

## Stop
拆解完成即停。

## Forbidden
- 不曲解审稿人原意。
- 不把“无法回答”写成“已解决”。
