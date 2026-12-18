# Research OS

一个 DeepSeek Harness 插件，把研究工作固定成三段：**立题 `frame` → 实证 `prove` → 成稿 `present`**。
项目文件是唯一真相，会话是唯一写入通道，插件里的工作台是唯一展示通道：文件只在人敲
`/ros-*` 命令打开的那一轮里，经 `research_write_artifact` 落盘；界面只读，不写任何东西。

当前版本 **0.0.3**，未发布到 registry，仓库公开在 github.com/pamisu/research-os，接口与文件合同都可能改。

## 它想解决什么

模型做研究时会走三条捷径：读个摘要就否掉方向，跑出数字就宣布成立，说完「已修改」就算回应了审稿。
这个插件用三样东西挡住它们：

- **合同文件**（`plan.md`、`claims/`、`experiments/`、`evidence/`……）带 schema，写之前要先过门禁；
- **门禁是合取式**：材料齐、schema 合法、立题文档与主张已按当前方案重签、对照卡覆盖、审计没有 error，少一条就不许 `/ros-pass`；
- **人类只有两个阶段动作**：`/ros-pass` 放行，`/ros-back <理由>` 回退阶段。段内没有审批卡。
- **方案在任何阶段都能改**：写 `plan.md`，内容变了版本由写入通道加一，不用回退；实验与冻结表保留原版本，不清退。

剩下的都是这件的推论：裁决原话进 `rulings/`，死掉的路线只留一条教训（`lessons/`），
数字进冻结表（`evidence/frozen.yaml`），预注册在结果出现前盖哈希。

## 安装

仓库根目录就是插件包本身（`package.json` 的 `name` 是 `research-os`）。profile 按**仓库的
git 地址**装，装的是仓库里提交过的那份构建产物，所以改完代码要先 `pnpm build` 再提交：

```sh
pnpm install
pnpm build                      # 产出 lib/index.js 与 lib/client.js（lib/ 已提交进仓库）
git add -A && git commit -m "..." && git push
dsh plugin --profile web add "git+https://github.com/pamisu/research-os.git#<commit>"
```

也可以在 DSH 的 **Plugins** 页用「添加插件」把这串 git 地址粘进去。装完重启 `dsh web`，
插件会出现在已装列表里；工作区里有 `.research-os/registry.yaml` 时，左侧栏出现 Research OS 入口。

profile 记的是 `git+https://…#<commit>`，仓库公开，换一台机器不需要凭据就能装回同一份。
重装前把版本号加一（`0.0.3`…）。

`pnpm pack` 出的 tarball 只作备用通道。装它的 profile 记的是本机绝对路径（`file:/…/x.tgz`），
换机器装不了；而且那个文件不能删，profile 里再跑 `pnpm install` 时还要读它。

## 上手

```text
/ros-project new my-proj projects/my-proj 我的课题   # 建项目，写进工作区注册表
/ros-frame                            # 立题段：调研、缺口、方案、主张
/ros-pass                             # 人看完立题结论，放行
/ros-prove                            # 实证段：预注册、跑、判、冻结数字
/ros-pass
/ros-present                          # 成稿段：大纲、逐节写、评审回应
```

每条命令只做一件事。卡住了敲 `/ros-next`，它读现状给一个下一步；想核对数字和文字敲 `/ros-check`；
想看插件自己的状态敲 `/ros-doctor`。

## 命令

| 命令 | 作用 |
|---|---|
| `/ros` | 打印入口与当前项目 |
| `/ros-frame` | 立题段：调研、缺口、查新、方案与主张 |
| `/ros-prove` | 实证段：预注册、跑、结果、判决、冻结 |
| `/ros-present` | 成稿段：大纲、逐节写、对照、评审回应 |
| `/ros-review` | 跨阶段反方评审：claim–evidence 链、引用、复现 |
| `/ros-session` | 会话交接：写 `handoff.md` 或接手上一轮 |
| `/ros-check` | 人读文字体检：文风、术语、句长，只报告不改 |
| `/ros-pass` | 人的动作：门禁绿了才放行到下一段 |
| `/ros-back` | 人的动作：带理由回退阶段；不改方案版本 |
| `/ros-rule` | 把人的一句话原样记进裁决账 |
| `/ros-project` | 项目：`new` / `adopt` / `rename` / `move` / `rebuild` / `remove` |
| `/ros-next` | 只读推荐：读现状，给一个下一步动作 |
| `/ros-use` | 切换当前项目 |
| `/ros-enable` / `/ros-disable` | 工作区级暂停与恢复 |
| `/ros-doctor` | 只查不改：骨架、旧阶段名与旧账迁移、门禁缺什么、哪些产物待重签、哪些证据基于旧版方案 |

## 仓库结构

```text
src/            宿主插件：路由、工具、命令、策略、内核、浏览器半
skills/         8 个技能（7 个人可见，ros-rebuild 由 /ros-project 打开）与 27 篇按需参考
cards/          9 张写作卡：每份产物该有哪些节、每节的形状与条数
lexicon/        全局词表，新项目会拷一份到 other/assets/lexicon.yaml
evals/          技能 eval 的 fixture 与协议
scripts/        构建之外的检查：facts、align、style、diagrams、验收
test/           283 个测试用例，导入 tsc 产物
docs/           架构、框架详解、使用手册、文风、权限模型、暂缓项
build/          从上游 vendored 的客户端构建预设（MIT，见 NOTICE）
lib/            构建产物（不提交）
```

## 开发与验证

```sh
pnpm build          # tsc 出类型，tsdown 出宿主与浏览器 bundle
pnpm test           # 283 个测试，导入 lib/types/*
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
