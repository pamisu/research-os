---
round: r1
verdict: WARN
reviewers:
  - role: rigor
    verdict: WARN
    score: 6
    issues:
      - id: R1-1
        severity: major
        problem: 工具名密集的任务族只有 38 次运行，9 个百分点的差值没有置信区间
        fix: 给该族补一次分层自助法区间，或把它从主结论里移出去
      - id: R1-2
        severity: minor
        problem: 弃权率 37% 只写在边界一节，没有进主表
        fix: 主表加一列弃权率，让读者一眼看到分母的变化
  - role: clarity
    verdict: PASS
    score: 8
    issues: []
meta:
  verdict: WARN
  strongest_objection: 30 个百分点可能来自判定器同时看到了更多信息，而不是判定对象变了
  strongest_version: 把结论收窄到"在同历史基线与同信息通道下，判定对象改变带来 30 个百分点"
independence:
  context: fresh reviewer, no access to the author session
  model_family: fixture
  same_as_proposer: false
based_on_plan: 1
---
## 1 按什么标准判

三个角色，各管一类问题：rigor 只问"这个差值能不能解释成别的变量"，clarity 只问"读者能不能在五分钟内
找到分母与范围"，reproducibility 这次没有单独设角色，由 rigor 代看 run.yaml 的可重跑性。
写作与格式不在这次范围内，那是成稿段自己的事。

## 2 最有力的反对意见

最有力的反对意见是：判定器在会话内看到了账本，而同历史基线只看到文字历史；30 个百分点可能来自
信息通道的差别，而不是判定对象从调用换成了效果。这句话之所以成立，是因为两组的输入确实不同：
基线拿不到对象同一性与来源传播这两类结构化信息。要压住它，要么给基线同样的账本，要么把结论收窄到
"同信息通道下，判定对象改变带来 30 个百分点"，后一种更便宜，也不需要新实验。

## 3 证据链逐条核对

- c1 的 30 个百分点：results.json 里 escape_rate 0.16 与 baseline_escape_rate 0.46，分母 150，算得上。
- 消融表的 25/2/3 分账：per_fold 只给三折，没有给逐组件分母，分账结论只能算方向，不能算区间。
- 干净完成率降幅 3 个百分点：138/150 与 133/150 对得上，但弃权没有进主表，读起来像是零弃权。

## 4 我没检查什么

没有检查实验代码本身（run.py 只读了输出契约，没有验证实现与 plan.md 第 3 节逐条对应），
也没有检查第二个运行时上的表现——那一部分数据不存在；参考文献没有逐条回原文核对，
只核对了 search-log 里的纳入记录。这三处是这次评审的盲区，读者应当知道。
