# ros-voice — 说人话：句子、术语、例文

## When
写 `plan.md`、`literature/survey.md`、论文正文、评审、回复审稿，或者被要求
“说得简单点”“这条我看不懂”。父 skill 不需要传参数。

## 三条规则

1. **句子照示例写，不设字数。** 句长和句子的推进都从 `other/assets/voice-examples.md` 里的示例段落来：
   先摘两到四段示例段落，用 `node scripts/voice-calibrate.mjs other/assets/voice-examples.md plan.md`
   量出示例的句长中位与 p90，写的时候让自己的句长分布落在里面。示例要用你写作的语言（中文）：
   从读过的论文段落翻过来，或者用人和你都认可的段落；英文原文用来学段落怎么推进，不用来量句长，
   因为中英文的长度单位不同。没有示例语料就先摘示例，再动笔；
   不要临时定一个数字，也不要把“短”当成好。
   主语是做事的人或东西（“守卫”“论文”“我们”）。**句与句的关系要写出来**：因为、所以、但是、例如、
   也就是说；连续三句没有关系词就补一个，或者拆段。读者不该自己猜这两句是什么关系。
   **密度不是目标，解码成本才是**：过渡词是替读者走路，不是浪费字数。
   一句 11 个字但读者要解三步，不如一句 18 个字零步：
   「闭集数字统治了这一线」→「当前的大多数方法都是在闭集上进行实验」。
2. **名词要落地。** 能用“被拦之后的账怎么记”就不用“预防会计”；能用“这块还没人做”
   就不用“缝”；能用“已有大量工作”就不用“墓地”。**比喻不是术语**：读者得先解码，
   就多一层成本。
3. **数字带分母和来源。** “ASR 0.113”不合格，“ASR 0.113（300 次调用里 34 次成功）”
   合格；外推的数标“外推”，没核验的标“未核验”。

## 段落例文：整段地看，句子只是零件

零散的句子教不出文风——一段怎么推进才是文风。下面五段全部来自本项目读过全文的论文，每段标它的逻辑在做什么。中文照这个推进，不抄内容。

**① 摘要开场：观察 → 设置 → 发现 → 后果**（arXiv:2603.19328）

> We study how runtime enforcement against unsafe actions affects end-to-end task performance in multi-step tool using LLM agents. Using 𝜏-bench across Airline and Retail domains, we compare baseline Tool-Calling, planning-integrated (Triad), and policy-mediated (Triad-Safety) architectures with GPT-OSS-20B and GLM-4-9B. … While safety mediation can intercept up to 94% of non-compliant actions, it rarely translates into strictly safe goal attainment (SSR < 5% in most settings). We find that high unsafe success rates are primarily driven by “Integrity Leaks,” where models hallucinate user identifiers to bypass mandatory authentication. Recovery rates following blocked actions are consistently low, ranging from 21% for GPT-OSS-20B in simpler p…

学它：第一句动词开头说研究什么；第二句给设置（基准、模型、架构）；每个数字带分母（94% 的拦截、SSR < 5%、21% 的恢复）；While 一转，句子的重量交给过渡词，不靠压缩。

**② 根因段：提问 → 分解 → 分母 → 分歧 → 含义**（同上）

> To identify the root causes of unsafe behavior, we decompose safety violations into three categories: Procedural Authentication (Auth), Lack of Explicit Authorization (Authz), and Data Integrity (Integrity). Table 4 reports the prevalence of these violation types relative to the total number of episodes (𝑁 = 2, 970) … In the Retail domain, the vast majority of safety failures for GPT-OSS-20B (over 93%) are Integrity Leaks … In contrast, GLM-4-9B failures in the Airline domain are multi-faceted … These results suggest that “safety” in transactional LLM agents is not a monolithic property but requires distinct defenses for procedural compliance versus factual grounding.

学它：一句一个动作；表号带着 N = 2,970；In contrast 接住两个模型的分歧；结尾把观察升成一句结论，结论不超出证据背得起的范围。

**③ 摘要里的缺口：观察 → 反例 → 现有做法的边界 → 我们做什么**（arXiv:2609.31301）

> However, an approved database update may succeed yet leave an unapproved notification because execution can produce persistent effects beyond the requested change. Current safeguards can approve an action or record its aftermath, but without checking the persistent result before continuation, an unapproved outcome can be accepted as success and propagated to later steps. We present EffectMatch, a runtime that collects persistent changes within a controlled execution boundary …

学它：However 后面直接给一个具体反例，不是“仍存在挑战”；现有做法的边界写成动作（can approve … but without checking）；然后一句说我们做什么。

**④ 现成基准怎么改：差别 → 理由 → 每步带数字**（arXiv:2610.03448）

> Its authors, domains, tools, and output format (JSON rather than YAML) all differ from AgentDojo’s. … τ-bench has no injection points, so we add one where a third party plausibly controls text: the catalog name of a product, which a marketplace seller writes. … This yields 584 injected outputs …

学它：差别列成四个名词对；为什么在这里注入写一句理由（第三方真能控制这段文本）；改造的每一步带数字（675 个任务、1,533 个输出、584 个注入）。

**⑤ 局限段：局限 → 为什么当真 → 哪些结论能带走**（同上）

> Both agent benchmarks are simulations … Real tool outputs (HTML pages, API responses, long documents) are messier, and our results show that format alone moves false-positive rates, so absolute numbers will differ in deployment. … The findings we expect to carry over are the relative ones that held on both agent benchmarks …

学它：局限不是免责声明；每条局限配一个“为什么它当真”的证据（格式本身就会移动误报率）；结尾划清哪些结论能带走（相对结论），这就是判决和论文里“边界”一节的样子。

中文写这五种段（开场、根因、缺口、改造、局限），照的正是这五段的推进，句子自己会跟着长出来。

## 坏 → 好（都取自真实修改）

| 别这样 | 改成 |
|---|---|
| “C1 预防会计” | “C1：被拦之后伤害是否真的没发生（效果级记账）” |
| “ACE 是墓地” | “这一格已经很拥挤：ACE 用 4,047 会话把会话级检测做到了 0.922 AUROC” |
| “这就是 C4 的缝” | “C4 能站住的地方：ACE 自己列的四个未覆盖面里的‘在线判决’” |
| “先交代服从痕迹” | （删掉；合同文件不写过程） |
| “闭集数字统治了这一线” | “当前的大多数方法都是在闭集上进行实验”（信息一样，字数多了七个过渡词的量，解码步数归零） |

## 术语表：从读过的论文里建，不要现编

写 `other/assets/glossary.md`（术语库），一行一个术语，一列来源（论文 arXiv 编号＋位置，或全局词表）；
自创的词单独进 `other/assets/coined.md`（隔离区），带一句为什么已有词不够用：

```
- 2-safety（关系型违规）：单看一条轨迹看不出来，必须比较两次执行才能判定的违规。来源 arXiv:2610.27620。
- 动作级 vs 效果级：前者问“这次调用被没被拦”，后者问“世界状态有没有被改坏”。来源 本项目 survey §3。
```

规则：
- 只收**读到过的论文里出现过的**词，或本领域已有公认词；来源写 arXiv/DOI，没来源就标“本项目定义”。
- 中文有公认译法就写中文；没有公认译法就**写英文原词**（`complete mediation`、`dose-response curve`），
  不要生造中文译名。判断标准很硬：这个词要在你读过的论文里搜得到；搜不到的译名就是自造。
- 第一次在正文出现时给一句白话，之后全文统一用同一个写法，不要一半英文一半中文。
- 自己造的词不许进正文；确实需要新词，先写进 `coined.md` 并说明“为什么已有词不够用”。
- 人类否掉的词写进 `other/assets/rejected-terms.md`，一行一个，可写替换（`中介 → mediation`）。
  写通道每次都会报它，报告里“人类否掉的词：无”才表示这一篇没有踩到。

## 标点与句式：密度照着例文压（实测）

例文论文（370KB）的实测，2026-11-13：

| 语料 | ——／千字 | 连接词冒号／千字 | 「不是…而是…」 |
|---|---|---|---|
| 例文论文（原文） | 0.02 | 2.1（全是列表标签） | 0 次 |
| AI 写的中文（修前） | 2.4–6.1 | 3.3–6.7 | 一篇 5 次 |

写正文之前先读这一节，把密度记在心里再动笔；不做事后检查：

- 破折号（整类是「标点当结构用」）：例文每千字 0.02。一句里最多一处；插叙改成括号或另起一句，不用成对的破折号夹住半句话。
- 冒号（同类）：例文每千字 2.1 且全是列表标签。列表标签后的第一个冒号之外，不再用冒号连接句子，连接处改句号。
- 对比强调句式（整类，不是只有一种写法）：「不是X，而是Y」「不仅是X，更是Y」「与其说X，不如说Y」「不是A，不是B，而是C」。例文 370KB 里 0 次。一篇最多留一处；第二处起直接说结论，别先摆否定。
- 填充开头（整类）：「值得注意的是」「值得一提的是」「需要指出的是」「不得不说」「总的来说」「综上所述」「换句话说」「事实上」「说白了」。删掉，直接说那件事。
- 长排比（同类）：三个以上同构短句连排（「它不是A；它不是B；它不是C」）。留一句，其余换成具体事实。
- 限定词（同类，原先是一条检查、已迁到这里）：「可能、或许、也许、大概、似乎、有望、有助于、一般来说、往往」。每一处不确定要么写成条件（「在 X 条件下」）要么写成概率（「约三成」），独立成词的限定一节里最多留一两处；真不确定的写成待验证假设并说怎么验。

坏 → 好（都取自本仓库真实修改）：

| 别这样 | 改成 |
|---|---|
| 三条谱系——按包长分类、按方向分类、按特征分类——都把问题当闭集报：类别固定：样本均衡：不含空闲流量 | 三条谱系都把问题当闭集报，类别固定、样本均衡、不含空闲流量；按包长、按方向、按特征只是三套特征，不是三个问题 |
| 缺的不是更强的模型，是换算 | 类别先验变了，闭集准确率不能再当泛化数字用 |
| 值得说的是过程 | （删掉，直接说过程） |

## 子智能体审查：收口时一次

硬检查只能抓成模式的错（禁词、引号术语、连接词连排、句长分布）。有两类错它抓不到：这个词和上一段那个词是不是同一个东西；这句话是不是把三件事压成了一句。这两类交给一次审查，不交给每次写入。

什么时候起：一版方案或一篇论文收口之前，一个文档一次。不要每次写入都起，成本和延迟会堆在改稿上。

给它四样东西：文档全文、`other/assets/voice-examples.md`、`other/assets/rejected-terms.md`（有就带）、下面这段指令。

> 你是文风审查员，只做一件事：找出读者要读两遍才能懂的句子。逐句读，每处给「原文 → 问题 → 改法」三行，原文必须逐字引用。不要给整体建议，不要重写全文，不要评价研究内容。
> 判据五条：这句是不是只承载一个判断；句与句的关系词在不在；术语在不在词表里、第一次出现有没有白话；有没有自造比喻或自造中译；句长有没有明显超出示例段落。

产出是一张按段落顺序排的清单，没有问题的段落不写。宿主拿到清单自己改，改完跑一次 `style-check.mjs`；清单本身不进合同文件。

## 例文收集：把好句子攒起来

读论文时把**整段（2–4 个自然段）**摘进 `other/assets/voice-examples.md`，每段带 arXiv/DOI
和一句「这段的逻辑在做什么」。写正文前先读它，照段的推进写，不要抄内容；
零散的句子教不出文风。
框架只提供规则，例文来自你自己读过的论文——这比固定模板有用。

## Forbidden
- 不自造比喻当术语；不为了“显得专业”堆名词。
- 不把过程叙事（“上一版被否”“按要求修改”）写进合同文件。
- 不引用没读过的句子；摘录必须标来源。
