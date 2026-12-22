# ros-outline — 大纲

## When
`ros-present` 开始写正文之前。

## Do
1. 读 `claims/claims.yaml`（哪些 claim 有证据）与 `experiments/*/verdict.md`。
2. 定篇幅：先问人投哪里、正文几页，写 `paper/venue.yaml`（`venue`、`pages`；
   已知词数就写 `body_words`）。没有它也能写，只是框架不知道「几页」，不会对篇幅说话。
3. 产出章节树（Introduction / Related / Method / Experiments / Limitations …），
   每节标注它承载的 claim id；没有 claim 支撑的节删掉或合并。
   节名按 venue 模板定：Method 还是 Methodology、Experiments 还是 Results，都行，
   不必和 `cards/writing.yaml` 一字不差；Background、附录这类卡外小节也允许。
4. 每节写 2–3 句“这一节要证明什么、用什么证据”，并按页数给一个大致占比。
5. 标出必须有的图（每个图对应一个 claim）。
6. 交父 skill；由它写 `paper/claims-map.yaml` 与 `paper/venue.yaml`。

## Outputs
章节树 + 每节 claim 映射 + 图清单。

## Stop
大纲完成即停。

## Forbidden
- 不为凑结构新增无证据的节。
- 不写正文（那是 ros-section-write）。
