# ros-run — 执行

## When
`prereg.yaml` 已冻结（`status: approved` 且带 `frozen.sha256`），`ros-prove` 要真正跑一次。

## Do
1. 读 `prereg.yaml`：方法、数据、seed 与预算就是合同，不能临时扩大。
2. 写 `experiments/<id>/config.yaml`：模型与版本、seed、数据路径、参数、费用上限。
   配置是参数的唯一来源，`run.py` 只读它，不把参数散在脚本里。
3. 写 `experiments/<id>/run.py`：最小可复现脚本，输出 `results.json` 到同目录。
4. 在回复里给出**将执行的命令 + 预计调用/费用**；消耗新的付费资源前先让人授权。
5. 用 `research_run({experiment, command, timeout_seconds, model?, image_digest?})` 执行，不要自己跑：
   - 它起子进程（cwd 是项目根）、记退出码、墙钟时间、输入输出 sha256、`substrate`；
   - 跑之前先把 `prereg.yaml` 冻上，记录的输入哈希就是这次实际用的那一版；
   - 产物写进 `run.yaml` 的 `machine` 段，账本追加 `run.execute`。
6. 失败运行保留：非零退出码会写 `failures` 原因，不重试到成功，不挑 seed。
   带 `machine:` 的 `run.yaml` 之后只能靠重跑覆盖，补说明写在 `note` 类字段。
7. 把结果整理成 `results.json`（`results/v1`）：`experiment`、`metrics`（带分母口径）、
   可切分的写 `per_fold`（≥2 点）与 `fold_split`、`versions`、`cost`。`run` 字段可指向本次 `run.yaml`。
8. 与预注册的任何偏离单列记录；先排查配置与接线，再归因方法。

## Outputs
`config.yaml`、`run.py`、`run.yaml`、`results.json`。

## Stop
结果写盘即停；判决交给 `ros-verdict`。

## 溯源
`run.yaml` 的 `inputs` 记 `config.yaml` / `run.py` / `prereg.yaml` 的 sha256，`outputs` 记
`results.json` / `verdict.md`。审计会对每个声明的文件重算哈希，不一致报 `run.hash_mismatch`（error）。
没有 `run.yaml` 的实验只算 `run.missing`（warning），但它的数字进不了冻结表的可信来源。

## Forbidden
- 不改阈值、不扩大预算、不换数据、不换 seed。
- 不亲自手写 `machine` 段或复制旧哈希。
- 不在未授权时启动付费资源或远程队列。
