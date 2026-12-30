# 权限与状态的形式模型

这份文件定义结构层：谁能写哪条路径、阶段怎么变、门禁何时算通。结论真假不在其中，门禁也判不了。

下文的回合生命周期描述 DSH。Codex 由宿主和会话判断用户授权范围。[会话工具](../src/codex/confirmation.ts) 的 `research_submit` 收到一批操作后直接执行，插件按项目和命令核对许可，批次结束即收回。插件无法独立验证聊天原文。中断会阻止后续操作，已经完成的写入保留。

阶段与裁决由研究者在 `research_decide` 的会话预览或表单中确认。缺少交互能力、回复无效或请求过期时不执行决定。科研写入入口拒绝插件目录。宿主其他工具的文件访问由宿主权限控制。

### 宿主与会话边界

正式操作只在 Harness 会话内发起。Codex 仅暴露 `research_submit` 和 `research_decide`。后者默认通过 proposal 发起文字确认。只有本人明确要求表单才传 confirmation=form。只传目录会被拒绝，模型参数不含同意字段。文字确认只处理宿主提供的 Stop 和 UserPromptSubmit 事件。插件在本地内存核对当前会话、项目、版本、预览全文和下一条本人消息，不保留聊天记录。MCP 连接和宿主是信任边界，模型工具调用带有 callId，不能充当交互事件。DSH 使用本人输入的会话命令。禁止系统窗口、外部确认服务、日志解析、文件投递以及静默重试。插件不修改宿主权限。

开发验收用 `pnpm run accept-codex-form` 启动隔离的 Codex app-server。可用 `ROS_CODEX` 指定与桌面应用一致的可执行文件。测试仅使用临时项目和临时 Codex 配置，不请求模型。对照覆盖宿主自动拒绝、客户端声明表单输入能力、取消和按需审批下的裁决录入与撤回。另用 `pnpm run accept-codex-chat` 在隔离的临时插件配置中测试完全访问模式。文字验收用固定预览模拟 Stop，下一条确认由真实宿主的 UserPromptSubmit 送达。测试驱动不随插件安装。

## 1 基本集合

```
S = {frame, prove, present}          τ: frame↦0, prove↦1, present↦2
P = 项目（id, root）
A = 合同路径集合（相对项目根的路径模式）
X ⊆ A                                当前存在的产物
F = 自由路径（other/**, README.md, project.yaml）
Λ = 账本（rulings, lessons, frozen, claims, …）
ω: A → S                             归属函数：哪一段第一次产出这个产物
```

`ω` 的实例就是 `src/kernel/capability.ts` 的 `ARTIFACT_OWNERS` 表。

## 2 权限格

```
α ∈ {0, W_s (s∈S), W⊤, H}
0 < W_s ≤ W_s'  iff  τ(s) ≤ τ(s')
W_s < W⊤ < H
```

- `0`：只读回合，任何写都被拒。
- `W_s`：阶段写。允许 `{a ∈ A | τ(ω(a)) ≤ τ(s)} ∪ F`。
- `W⊤`：维护写。允许 `A ∪ F`，但每次新建或改写 `a` 必须带来源 `prov(a) ∈ X`。
- `H`：人类权限。改阶段、写裁决账、改身份、删项目。

许可 `π = (α, p)`，由命令发出，只在一次回合内有效。

## 3 命令 → 权限（全函数，一张表）

```
/ros-frame /ros-prove /ros-present     W_s        s = 当前阶段
/ros-review                            W_s
/ros-save                              仅 handoff.md
/ros /ros-next /ros-check /ros-session /ros-rule  0
/ros-doctor /ros-use                   0
/ros-add-rule /ros-edit-rule /ros-drop-rule /ros-pass /ros-back H
/ros-new /ros-rename /ros-move /ros-remove H
/ros-adopt /ros-rebuild                H + 按选择打开维护回合
/ros-project new|rename|move|remove    H
/ros-project adopt|rebuild             H（内核）+ 打开 W⊤ 回合
/ros-enable /ros-disable               H
```

这张表必须是全函数：每个命令恰好一行，测试不许有漏项。

## 4 状态与转移

状态 `σ = (s, X, Λ)`。操作 `o` 定义为一对条件：`Pre(o, σ)` 与 `Post(σ, o, σ')`。

```
write(a, content)   Pre: α ≥ W_{s} ∧ a ∈ allowed(α, s)
                    Post: X' = X ∪ {a} ∧ (α = W⊤ ⟹ prov(a) ∈ X)

retire(r, files)    Pre:  ∃ lesson ∈ Λ 引用这些文件
                    Post: X' = X \ files ∧ Λ' = Λ ∪ {lesson}

pass(target)        Pre:  α = H ∧ target = s+1 ∧ gate(σ) = pass
                    Post: s' = target

back(target)        Pre:  α = H ∧ τ(target) ≤ τ(s)
                    Post: s' = target ∧ 下游产物标 stale

rebuild             Pre:  α = H ∧ 项目目录存在
                    Post: σ' 满足 I1 ∧ I6 恒等式重算
```

## 5 不变量

```
I1 归属完备     ∀a ∈ A. ω(a) 有定义；A 之外只有 F
I2 阶段写健全   α = W_s ⟹ 本回合写入 ⊆ {a | τ(ω(a)) ≤ τ(s)}
I3 维护来源     α = W⊤ ∧ 写 a ⟹ prov(a) ∈ X；删除只经 retire
I4 阶段权威     s 只在 α = H 下改变
I5 无静默丢弃   删 a ⟹ Λ 增一条 lesson 引用 a
I6 门禁严格     gate(σ) = pass ⟺ required(s) ⊆ X
                              ∧ schema 通过 ∧ ¬stale（只算立题文档与 claims）
                              ∧ audit = ∅
I7 许可时效     π 只在一次回合内有效，回合结束即失效
```

可证的是 I1 到 I7。内容层（结论真假、洞察是否成立）没有形式判据。

## 6 现状与模型的差

```
D1 ω 与 α 合在一起
   代码：canWrite(stage, path) 只有一个参数 stage（capability.ts:135）
   后果：W⊤ 无法表达，维护类操作只能借某个 W_s 冒充

D2 单调带来的隐性依赖
   W_s 随 s 单调增 ⟹ 同一条 rebuild 在 present 阶段能重写全项目，
   在 frame 阶段不能。行为随阶段变，却没有一处文档声明这件事

D3 命令 → 权限不是显式表
   分散在 STAGE_SKILLS、SKILL_COMMANDS、ARMABLE 三处（commands/index.ts:66-124）

D4 删除没有统一入口
   retire 要求 lesson，但没有 prov；别处删文件不受约束

D5 提前产物只报不挡
   后续阶段的文件已经在盘上时，门禁把它们列在 later 里，不判来源也不挡当前段；
   判断它们是不是现役证据落到 claims 与 based_on_plan 上
```

D1 是 rebuild 被塞进 `ros-frame` 的根因：权限是阶段的函数，而 rebuild 要的不是某个阶段的权限。

## 7 按模型要改的地方

```
M1 canWrite(α, s, path)，许可里存 α；写工具按 α 判
M2 增加 W⊤：/ros-project adopt|rebuild 打开维护回合
M3 写入 schema 增加可选字段 rebuilt_from
M4 门禁加一条：W⊤ 回合写出的产物必须带 rebuilt_from，且来源文件存在
M5 命令 → 权限表落成一个常量，测试覆盖全函数性与 I1–I7
M6 文档与回执如实写：维护回合可以写三段，但不许产生新结论
```

M1 到 M5 是结构性改动，M6 是随之更新的说明。

## 8 边界

这份模型不覆盖：内容质量、阈值合理性、文献贡献判断、评审意见。那些靠人和证据，不靠门禁。

## 9 技能的需求与供给

技能卡声明它产出什么，权限表决定它某段能写什么。两者必须逐条对得上，否则技能会被卡在「干不成原本的活」和「能写不该写的东西」之间。

```
Req(k)        = manifest.outputs ∪ 它可调用工具的最小产物
                retire → lessons/lessons.yaml；rule → rulings/rulings.yaml；session → handoff.md
Prov(k, s)    = allowed(α(k), s)        该技能在阶段 s 能写的路径
Inv(k)        = manifest.stage          该技能声明可运行的阶段集合
```

两条判据：

```
S1 够用    ∀s ∈ Inv(k). Req(k) ⊆ Prov(k, s)
S2 不过量  Prov(k, s) \ Req(k) 为空，或差额只含 W⊤ 下带来源约束的路径
```

S1 不成立的表现就是「技能被限制到完不成功能」；S2 不成立的表现是「技能能写它不该写的东西」。

现状实测（2026-12-09，按 `ARTIFACT_OWNERS` 与各 `manifest.yaml` 逐条比对）：

```
ros-frame     三个阶段够用
ros-session   只读接手
ros-save      仅交接
ros-prove     立题段拒（应然），实证段起够用
ros-present   立题与实证段拒（应然），成稿段起够用
ros-review    manifest 写 stage: any，唯一产物 reviews/*/review.md 归成稿段
              ⟹ 立题段与实证段拒写，S1 不成立
rebuild       Req = A（三段产物），任何 W_s 都不够 ⟹ 只能给 W⊤
```

`ros-review` 这一条是真实的冲突，不是将来才有：立题段的工作区简报把它列为本段可用技能（`skills=ros-frame,ros,ros-review,ros-session`），它却写不出自己的唯一产物。

三条修法，择一：

```
a  reviews 路径按阶段分家（reviews/<stage>/review.md），归属随阶段变
   代价：ω 不再是静态表，capability 表要多一列
b  ros-review 在成稿段之前只读，意见只进回复与 handoff
   代价：立题段的评审不再落盘
c  reviews/*/review.md 的归属改成 frame（立题段起可落盘），成稿段仍可写
   代价：评审文件在立题段也算本段产物，提前产物清单会列出它
```

## 10 落地记录（2026-12-09）

```
M1  canWriteWith(authority, stage, path)                 src/kernel/capability.ts
M2  Permit 带 authority；/ros-project rebuild|adopt 发 maintain   src/policy/active.ts
    维护回合起 ros-rebuild 技能，不再借阶段技能          src/commands/index.ts
M3  research_write_artifact 增加 rebuilt_from            src/index.ts
M4  越段写缺来源或被指来源不存在就直接拒                  src/index.ts
M5  COMMAND_AUTHORITY 全函数表 + I1/I2/I7/S1 测试         test/permission-model.test.mjs
M6  回执并入同一条消息；简报写明维护权限                  src/commands/index.ts
```

第 9 节那条 `ros-review` 冲突按 c 方案修掉：`reviews/*/review.md` 的归属改成 `frame`，成稿段仍可写。

维护回合的边界落在工具层：`research_run` 与 `research_write_figure` 在维护回合直接拒，`research_retire` 照常可用。

`rebuilt_from` 只核「文件存在且在项目内」，不核内容是不是真搬过来的。内容身份判不了，这一条靠评审，不靠内核。

### 2026-12-16 补丁：`research_write_artifact` 收 `source`

同一工作区里两三个项目同方向时，读过的全文要重复搬一遍。原先唯一的入口是 `content`，字节得跟着模型走：
一篇两百 KB 的全文就是几万 token，还容易被抄坏。现在给了 `source`：路径（绝对、工作区相对、
项目相对）、arXiv 编号（按工作区库、本项目、其他登记项目的顺序找）或一份 PDF（宿主用 `pdftotext`
转成文本）。也可以给一个目录或用逗号/换行列出的一列，一次复制多篇：每篇各走一遍路径与阶段检查、各记一条账，
已存在且内容相同的跳过，内容不同的不覆盖，一次上限 100 篇。单篇上限 4 MB，含 NUL 的按二进制拒收，
扫描版或没装 poppler 时明说失败。`content` 与 `source` 二选一。

边界没有放宽：落点仍要过 `normalizeArtifactPath` 与阶段权限，仍受 permit 的项目绑定；
`literature/text/*.txt` 的归属仍是 `frame`，所以任何阶段都能往里复制全文，审计照常逐字回查。
账本里的 `artifact.write` 多一行 `source`，与 `sha256` 并列，事后能核对这份文件从哪来。

### 2026-12-09 补丁：全文抽取可写

`literature/text/*.txt` 过去既不是合同产物也不在自由路径，任何权限都写不进去，于是对照卡的引文永远只能是 `comparison.quote.unverified`。现在它归 `frame`，阶段权限与维护权限都能写。

维护回合的简报也改了顺序：权限段从扫描清单后面提到前面。扫描清单有二十行文件名，读到这里就停的读者只会看到 `scope=write:` 那行阶段范围，以为这一回合写不了三段。
