# ros-figure — 图

## When
论文需要主图、消融图或示意图。

## Do
1. 每个图先写一句“它承载哪条 claim、看什么对比”。
2. 数据来自 `experiments/*/results.json` 或聚合文件。图只落 `paper/figures/`：实证段只出数据，图表由成稿段按目标格式与风格画。
3. 用可复现脚本生成（matplotlib/gnuplot），保存 png/svg/pdf；不把截图当证据。
   落盘用 `research_write_figure`（需要本回合有写许可）：它只接受 figures 槽位，并记录 sha256。
4. 轴标签写清指标与分母；误差/区间来源写清（单 seed 就标“单 seed”）。误差条只能来自 `per_fold`，画之前先看 `fold_split`：一折是任务族、折还是时间窗，决定这张图能不能叫「跨族一致」。
5. 在回复里给出图路径与它对应的 claim id。

## Outputs
图片文件 + 生成脚本 + claim 映射。

## Stop
图生成并登记即停。

## Forbidden
- 不用截图、示意图冒充实验结果。
- 不隐藏分母或误差来源。
- 不为好看而改数据。
