# ros-prereg — 预注册

## When
`plan.md` 的版本已定，`ros-prove` 要把方案里的一条预测变成一次可判定的实验。一个实验一个 id（`e1`、`e2`）。

## Do
1. 读 `plan.md`（`version`、`support_threshold`、`failure_threshold`、`budget`、`components`）、
   `claims/claims.yaml`、已有的 `experiments/*/prereg.yaml`。阈值沿用方案。先用可用的开发数据估算，即使完美预测，最多能比指定对照高多少个百分点？如有无法达到的条件，指出哪个分母和上下限导致问题。原实验保留原判，新实验开始前再请研究者选择公平的比较方式。
2. 写 `experiments/<id>/prereg.yaml`（`prereg/v1`）：
   - `question` / `hypothesis`：要区分哪两条解释，假设成立时看到什么；
   - `predictions`：可判定的预测，与方案的 `explanations` 对上；
   - `distinguish`：`{pair: [解释 id, 解释 id], how: 怎么分开}`，`pair` 必须是方案里存在的解释；
   - `data` / `split`：数据来源、版本、任务数、划分方式与 seed；
   - `baselines` / `methods` / `metrics`：参考 `ros-baseline.md`，比较已发表的强方法和同预算的简单方法，交代复现条件，指标带分母口径；
   - `support_threshold` / `failure_threshold`：数字或明确判定规则，与 `plan.md` 一致；
   - `budget`：资源量（调用 / 数据条数 / GPU·h），不写天数；
   - `stop_condition`：什么结果算失败、失败后停哪一步；
   - `status: draft` 先写，定稿改成 `approved`。
3. 定稿写 `status: approved` 时，写通道会自动补 `frozen.sha256`：这个哈希是去掉 `status` 与
   `frozen` 之后的整份内容的指纹，就是承诺本身。冻结之后
   - 结果出现之前还改判据：允许，哈希跟着重算（那是同一个实验还在定稿）；
   - `results.json` 或 `verdict.md` 已经在盘上：写通道拒绝改判据（409）。改判据就新开实验 id。
4. 反例表的每一行在这里变成一个实验配置：每个组件一条去掉它的运行，写进 `predictions` 或 `split`。

## Outputs
`experiments/<id>/prereg.yaml`。

## Stop
预注册写完即停；跑由 `ros-run` 接手。

## 结果与对照

预注册可写 `experiment_type`。纯采集用 `collection`，可行性验证用 `feasibility`，这两类可以省略基线。方法比较用 `comparison`，消融用 `ablation`。诊断和独立确认分别用 `diagnostic` 和 `confirmation`。

在 `results.json` 中，若比较的是 `metrics.a.rate` 和 `metrics.b.rate`，可写 `"comparisons":[{"method":"a","baseline":"b","metric":"rate"}]`。两个值都应是数字。分母相同可以共用 `denominators.n`。不同指标的样本范围不同时，在 `metric_definitions` 中按指标填写，例如 `"a.rate":{"denominator":"denominators.cases"}`。原始计数和耗时可分别注明 `"kind":"count"` 和 `"kind":"duration"`。

## 种子预算
预注册的 `seeds` 是计划数量。实际用量取自本次运行的 `run.yaml` 和列入输出、实验编号匹配的 `results.json`。用 `seed` 写单个值，或用 `seeds` 列出实际种子。缺少记录时先查执行回执，不能从退出码推断是否派发。

默认只用一个种子。多种子实验开始前请研究者亲自记裁决，使用“允许实验 e1 使用至多 3 个种子”这样的格式，把 e1 和上限换成实际值。在预注册中填写计划数量 `seeds` 和裁决编号 `seed_permit`。启动前框架核对多种子预算，执行后另记实际种子。审计按不同种子计数，核对实验编号、上限和裁决是否有效。旧裁决原话不符合格式时请研究者复核，保留原记录。

## Forbidden
- 不写不可判定的阈值（“显著提升”“更好”）。
- 不省略基线或分母。
- 不在 `results.json` 出现之后改这份文件；也不手改 `frozen`。
