# ros-review-report — 评审报告

## When
`ros-review` 检查完 claim-evidence、引用与复现后。

## Do
1. 写 `reviews/<round>/review.md`，frontmatter：
   `round`、`verdict: PASS|WARN|FAIL`、`reviewers: [{role, verdict, score, issues: [{id, severity, claim, section, problem, fix}]}]`、
   `meta: {verdict, strongest_objection, strongest_version}`。
   旧格式 `issues: [...]` 仍可读，但新评审用带 id 的对象，rebuttal 才能逐条核对。
2. 正文写：
   - 每条 claim → 证据 → 章节的链接是否成立；
   - 无证据主张清单；
   - 引用与复现问题；
   - 最强反对意见；
   - 最强版本（如果只修一处，修哪）。
3. FAIL 必须每条都可定位、可修复（给出文件/行/实验 id）。
4. 不改论文原文。

## Outputs
`reviews/<round>/review.md`（schema `review/v1`）。

## Stop
报告写完即停。

## Forbidden
- 不把格式问题当科学问题，反之亦然。
- 不给无法定位的“建议加强”。
