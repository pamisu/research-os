# ros-result-to-claim — 结果回写主张

## When
`verdict.md` 已写好，需要更新 `claims/claims.yaml`。

## Do
1. 逐条对照 claim 的 `text` 与 `kill_condition`：
   - verdict=support 且证据覆盖 claim 范围 → `supported` + evidence 指针；
   - verdict=refute 且命中 kill_condition → `refuted` 或 `invalidated`（说明区别）；
   - verdict=uncertain → 保持 `pending`，写清缺哪个诊断。
2. evidence 只放真实存在的东西：`{kind: experiment, ref: experiments/e1/verdict.md}`；
   `ref` 必须能解析到 `experiments/<id>` 且有 `support` 判决，否则 audit 会报
   `claim.evidence.unresolved` / `claim.supported.no_support` 并卡住门禁。
3. 不扩大 claim 范围：单 seed 的结果不写成“稳定”；单数据集不写成“通用”。
   支撑钉了 `sha256` 的，文件改过就要重钉或把主张标 `contested`（`claim.support.hash_mismatch`）。
4. 交父 skill 用 `research_write_artifact` 写回 `claims/claims.yaml`。

## Outputs
更新后的 `claims/claims.yaml` 文本。

## Stop
claims 更新即停。

## Forbidden
- 不把 pending 改成 supported（没有证据）。
- 不用未读过的论文当 evidence。
- 不改 claim 文本以迁就结果；确需收窄或换范围，把方案与 claims 按当前版本重新声明（方案改版由写入通道加版本，不用 `/ros-back`），或另开一条主张。
