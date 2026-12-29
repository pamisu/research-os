# Research OS

**[使用手册与技能示例（PDF）](docs/Research-OS-使用手册.pdf)** · [双端说明书和迁移步骤](docs/start.md) · [在 Codex 中开始研究](docs/codex.md)

Codex 和 DeepSeek Harness 可以各自完成立题、实证和成稿。切换时打开同一个项目，方案、实验、交接、裁决和账本都在原目录。旧版个人目录仍适合只读讨论。

Codex 插件 **0.4.0** 直接执行你在会话中明确授权的操作。DSH 在你输入 `/ros-*` 后启动相应回合。两端都用 `research_write_artifact` 提交文稿，研究者亲自决定阶段和裁决。

下文介绍 DSH。DSH 版本为 **0.0.5**，未发布到 registry。仓库公开在 github.com/pamisu/research-os，接口与文件合同都可能改。

## 它想解决什么

模型做研究时会走三条捷径：读个摘要就否掉方向，跑出数字就宣布成立，说完「已修改」就算回应了审稿。
框架把研究决定和证据保存在项目中，方便回查。

- **合同文件**（`plan.md`、`claims/`、`experiments/`、`evidence/`……）带 schema，写之前要先过门禁；
- **门禁是合取式**：材料齐、schema 合法、立题文档与主张已按当前方案重签、对照卡覆盖、审计没有 error，少一条就不许 `/ros-pass`；
- **人类只有两个阶段动作**：`/ros-pass` 放行，`/ros-back <理由>` 回退阶段。段内没有审批卡。
- **方案在任何阶段都能改**：写 `plan.md`，内容变了版本由写入通道加一，不用回退；实验与冻结表保留原版本，不清退。

剩下的都是这件的推论：裁决原话进 `rulings/`，死掉的路线只留一条教训（`lessons/`），
数字进冻结表（`evidence/frozen.yaml`），预注册在结果出现前盖哈希。

## 安装 DSH 插件

在命令中用要安装的提交编号替换 `<commit>`。仓库已经包含构建产物。

```sh
dsh plugin --profile web add "git+https://github.com/pamisu/research-os.git#<commit>"
```

也可以在 DSH 的 **Plugins** 页用「添加插件」把这串 git 地址粘进去。装完重启 `dsh web`，
插件会出现在已装列表里；工作区里有 `.research-os/registry.yaml` 时，左侧栏出现 Research OS 入口。

profile 记的是 `git+https://…#<commit>`，仓库公开，换一台机器不需要凭据就能装回同一份。

`pnpm pack` 出的 tarball 只作备用通道。装它的 profile 记的是本机绝对路径（`file:/…/x.tgz`），
换机器装不了；而且那个文件不能删，profile 里再跑 `pnpm install` 时还要读它。

## 上手

```text
/ros-new 我的课题                      # 确认项目目录
/ros-frame                            # 立题段：调研、缺口、方案、主张
/ros-pass                             # 人看完立题结论，放行
/ros-prove                            # 实证段：预注册、跑、判、冻结数字
/ros-pass
/ros-present                          # 成稿段：大纲、逐节写、评审回应
```

卡住了敲 `/ros-next` 讨论可选方向。想核对文字敲 `/ros-check`。
想看插件自己的状态敲 `/ros-doctor`。

## 命令

[让助手从讨论中整理要求，自己一次确认](docs/codex.md#从讨论到正式决定)。

**先选动作，再说任务。** 普通聊天只用于讨论。想接手就选 `ros-session`，要保存时另选 `ros-save`。在 Codex 技能菜单搜索名称，或输入 `$research-os:ros-session`。DSH 在会话输入 `/ros-session`。忘记名称时用 `ros` 查看分组导航。

| 想做什么 | DSH 命令 | 这一步会做什么 |
|---|---|---|
| 导航或提问 | `/ros` | 空输入显示导航，附上问题只读讨论 |
| 接手与保存 | `/ros-session`、`/ros-save` | 接手时只读，保存只写交接 |
| 立题、实证、成稿 | `/ros-frame`、`/ros-prove`、`/ros-present` | 只执行点名的研究任务 |
| 审查与讨论 | `/ros-review`、`/ros-check`、`/ros-next` | 分别做学术评审、只读文字检查、只读讨论下一步 |
| 研究者要求 | `/ros-rule`、`/ros-add-rule`、`/ros-edit-rule`、`/ros-drop-rule` | 查看、新增、修改、撤回。候选可由 AI 汇总，本人确认后才生效 |
| 阶段 | `/ros-pass`、`/ros-back` | 由本人推进或回退，回退理由只记入阶段事件 |
| 项目列表与选择 | `/ros-project`、`/ros-use` | 列出项目，按名称和目录选择 |
| 新建与接管 | `/ros-new`、`/ros-adopt` | 新建空项目或将已有材料接入工作区 |
| 整理 | `/ros-doctor`、`/ros-rebuild` | 只读体检，或先预览再选择整理范围 |
| 管理 | `/ros-rename`、`/ros-move`、`/ros-remove` | 修改标题、搬迁目录、永久删除项目。先核对当前目录 |
| DSH 工作区 | `/ros-disable`、`/ros-enable` | 暂停或恢复 DSH 工作区的拦截与提示 |

**旧命令迁移。** `/ros-session 记录` 和 `/ros-rule 一句话` 现在只读。请分别改用 `/ros-save` 和 `/ros-add-rule`。查看历史可输入 `/ros-rule 历史`。DSH 旧版 `/ros-project` 带参数写法仍可执行，旧删除命令会直接删除指定目录。日常使用推荐上表的独立入口。

## 仓库结构

```text
src/            共用内核、命令与工具，Codex 和 DSH 的接入代码
codex/          可独立安装的 Codex 插件包
skills/         8 个技能（7 个人可见，ros-rebuild 由 /ros-project 打开）与 27 篇按需参考
cards/          9 张写作卡：每份产物该有哪些节、每节的形状与条数
lexicon/        全局词表，新项目会拷一份到 other/assets/lexicon.yaml
evals/          技能 eval 的 fixture 与协议
scripts/        构建之外的检查：facts、align、style、diagrams、验收
test/           自动化测试，导入 tsc 产物
docs/           架构、框架详解、使用手册、文风、权限模型、暂缓项
build/          从上游 vendored 的客户端构建预设（MIT，见 NOTICE）
lib/            已提交的构建产物，供 DSH 安装和自动化测试使用
```

## 开发与验证

```sh
pnpm install        # 首次开发时安装依赖
pnpm build          # 生成两端的运行文件，同步共用资料
pnpm test           # 导入 lib/types/*
pnpm run eval       # 技能清单与反例
pnpm run accept     # 单入口写通道的验收走查（不起服务器）
pnpm run facts      # 文档引用的每个计数
pnpm run align      # 文档与代码对齐；-- --fix 修表格里的数字
```

改完源码先 `build` 再 `test`：测试导入的是 `lib/types/**`，不编译就测的是上一次的代码。
宿主半的产物只 import Node 内置模块与 `js-yaml`，装进 profile 后不依赖 DSH 的私有包。

## 文档

| 想看什么 | 去哪里 |
|---|---|
| 一张图看懂分层、三段、武装回合、词表 | [docs/architecture.md](docs/architecture.md) |
| 框架详解：不变量、门禁、内核逐个文件、审计 117 条 | [docs/framework.md](docs/framework.md) |
| 装好之后每天按什么顺序点 | [docs/USER-GUIDE.md](docs/USER-GUIDE.md) |
| 写文档与写正文的规则 | [docs/STYLE.md](docs/STYLE.md) |
| 为什么写入只能经框架 | [docs/permission-model.md](docs/permission-model.md) |
| 故意不做的能力 | [docs/DEFERRED.md](docs/DEFERRED.md) |
| 给接手的智能体 | [AGENTS.md](AGENTS.md) |

## 许可

MIT，见 [LICENSE](LICENSE)。`build/` 下的客户端构建预设改自 MIT 许可的上游仓库，见 [NOTICE](NOTICE)。
