# ros-repro — 复现检查

## When
投稿前，或结果可疑/需要复验时。

## Do
1. 检查每个实验目录：`config.yaml`、`run.py`、`run.yaml`、`results.json`、`verdict.md` 是否齐全；
2. 检查 `run.yaml`：命令、环境、输入输出 sha256 是否与磁盘一致；不一致就是复现风险；
3. 检查 `results.json`：seed/trial、指标分母、版本（模型/代码 commit）、成本；
4. 检查失败运行与负结果是否保留（不能只留成功）；
5. 检查 prereg 冻结哈希是否仍与批准时一致（audit 的 `prereg.modified`）；
6. 检查 `literature/search-log.yaml` 是否存在，调研是否可复现；
7. 输出可复现性结论：`reproducible / partially / not-reproducible` + 缺什么。

## Outputs
复现检查清单（写进 review 报告或回复）。

## Stop
清单完成即停。

## Forbidden
- 不把“能跑通”当可复现。
- 不忽略被删掉的失败运行。
