# AGENTS.md

给在这个仓库里干活的智能体。人读的说明在 [README.md](README.md)，框架细节在
[docs/framework.md](docs/framework.md)。

## 这是什么

`research-os` 以 Codex 为主要宿主，兼容 DeepSeek Harness（DSH）。两端能独立完成立题、实证和成稿，
共用项目目录、工具、阶段检查和账本。使用方法见[双端说明书](docs/start.md)。

## 开发交接

当前优先让研究者用真实项目走完整个流程。先观察能否从方案、交接和证据复原进展，
再根据实际困难决定改什么。工作台暂缓。整理旧项目时，保留实验原判和研究者决定。
方法表现不佳时，核对实验条件，讲清可能原因、可尝试的改进和能区分这些解释的对照。

Codex 正式操作由会话内的 `research_submit` 和 `research_decide` 接收，DSH 沿用会话命令。
研究者交互仅限 Harness 与会话内。表单不可用、拒绝或取消时停止并报告，禁止调用系统窗口或外部程序收集决定。
两端共用 `registerCommands` 与 `registerResearchTools`。命令行只提供查询和草稿操作。
框架开发和科研分开进行。开发时用临时项目验证，不改真实研究材料。科研会话只使用插件，遇到插件故障保留进度并报告，修复留在本仓库的开发会话。

## 硬规则

**运行边界是 Harness 与当前会话。** 插件仅在宿主内接收正式操作和研究者决定。不得增加独立应用、系统弹窗、外部服务、文件轮询或会话外的确认通道，不读会话日志取代本人输入，不更改宿主权限。实验、编译和只读查询沿用各自工具，不得借此代收决定。修改交互时用临时项目运行 `pnpm run accept-codex-form`，验证真实宿主的送达、拒绝、取消和入账。

1. **合同文件不能手改。** `plan.md`、`claims/`、`experiments/`、`evidence/`、`paper/` 这些只在
   被 `/ros-*` 武装的那一轮里，经 `research_write_artifact` 落盘；写之前过白名单、前置、schema、
   原话保护和记账。绕过写通道改这些文件，等于让记账与内容对不上。
2. **`stage` 是人的。** 智能体不推进、不回退阶段；`research_pass` 与 `research_back` 永远拒绝，
   它们只负责把「去敲 /ros-pass」这句话还给调用者。裁决（`rulings/`）也是人的原话，不代写。
3. **一处定义，两处消费。** 宿主投影 `src/state.ts` 与浏览器类型 `src/client/types.ts` 逐字段对应；
   改字段要两边一起改，`test/wire-drift.test.mjs` 会抓漏。
4. **数字不手写。** 文档里的计数一律来自 `pnpm run facts`；`pnpm run align` 会指出 `docs/architecture.md`
   与 `docs/framework.md` 表格里对不上的数，`pnpm run align -- --fix` 只修表格数字，不修句子。
5. **文风是一等公民。** 面向人的文字按 [docs/STYLE.md](docs/STYLE.md) 写；`pnpm run style <file>`
   能查一部分确定性规则。术语用读过的论文里的词，没有公认中译就写英文原词。

## 动态

```sh
pnpm install        # 开发依赖从 registry 取（@deepseek-ai/* 都是公开包），不需要本机 DSH 路径
pnpm build          # 生成 lib/ 和 Codex 运行文件，复制共用资料
pnpm test           # 导入 lib/types/**：先 build 再 test
pnpm run facts      # 文档引用的所有计数
pnpm run align      # 文档与代码对齐
pnpm run eval       # 技能清单、反例、fixture
pnpm run accept     # 单入口写通道验收（不联网、不起服务器）
```

- 宿主半的产物只能 import Node 内置模块与 `js-yaml`。**不要**从 `@deepseek-ai/*` 做值导入：
  装进 profile 的插件解析不到 DSH 的私有依赖。工具定义用 `src/kernel/tool-def.ts` 的本地
  `defineTool`，类型仍然从 `@deepseek-ai/dsh-tools` 取（`import type`，编译后消失）。
- 浏览器半必须导出 `inject = ['slots']`，缺了它 cordis 会在 renderer 注册前激活插件，web 启动失败。
- `lib/` 是构建产物，但它提交进仓库（profile 按 git 地址装，装的时候不构建，直接读这份）；
  `package.json` 的 `files` 决定装进 profile 的内容
  （`lib/`、`cordis.patch.yml`、`skills/`、`cards/`、`lexicon/`）。

## 结构

```text
src/index.ts              DSH 插件装配与两端共用的工具
src/commands/index.ts     /ros-* 命令与 permit 生命周期
src/codex/                项目读取、会话确认和正式执行
codex/                    Codex 插件包，含独立技能、运行文件和构建时复制的共用资料
.agents/plugins/          Codex 本地插件市场入口
src/policy/               permit 表；工具 pre-execute 的写门禁
src/kernel/               内核：阶段机、门禁、schema、审计、写作卡、词表、清退、哈希、LaTeX…
src/state.ts              只读投影，界面与工具共用
src/client/               浏览器半：Dock、Panel、Dashboard、story、charts、styles
skills/                   DSH 技能与评测，references/ 是共用流程文档
cards/                    写作卡
lexicon/                  全局词表（项目会拷一份）
evals/fixtures/           各阶段的项目样例，包含检查通过和未通过的情况
scripts/                  facts、align、style、eval、验收、图表
test/                     两端及内核的回归测试
docs/                     架构、框架详解、使用手册、文风、权限模型、暂缓项
```

## 常见改动怎么落

- **加一条命令**：`src/commands/index.ts` 注册命令与 permit，`src/skills/registry.ts` 的目录里
  加对应技能，`skills/ros-*/` 写 `SKILL.md` 与两份 eval；`README.md` 的命令表与
  `docs/architecture.md` 的计数一起改，然后 `pnpm run align`。
- **加一条审计规则**：`src/kernel/audit.ts` 用 `makeIssue('<族>.<规则>')`；规则 id 会进
  `pnpm run facts` 的计数，文档里的数字跟着变。
- **改合同字段**：`src/kernel/schemas.ts` 加 schema，`test/constraints.test.mjs` 加正反例，
  `docs/framework.md` 的字段表与卡表一起对齐。
- **改界面**：`src/client/` 与 `src/state.ts`、`src/kernel/digest.ts` 三处一起看；
  工作台只读，不许加写路由。
- **改工作区规则**：`.research-os/registry.yaml` 是工作区自己的文件，智能体不改它；
  项目的增删改走 `/ros-project`，那是人的动作。

## 发布

日常提交、重装和文档整理沿用现有版本。准备发版时按改动影响决定版本号，小修优先使用补丁版本。
Codex 版本见 `codex/.codex-plugin/plugin.json`，DSH 版本见 `package.json`。修改共用资料时编辑
`cards/`、`lexicon/` 与 `skills/references/`，运行构建后将更新的副本随 `codex/` 一起提交。

DSH profile 按公开仓库的 Git 地址安装，读取已提交的构建产物。

```sh
dsh plugin --profile web add "git+https://github.com/pamisu/research-os.git#<commit>"
```

改完代码先构建和测试，再将源码和构建产物一起提交。更新已安装的 DSH 插件时，
使用新提交的地址，结束手头工作后重启 `dsh web`。

profile 记的是 `git+https://…#<commit>`，仓库公开，换一台机器不需要凭据就能装回同一份。
**不要**用 `link:` 指向源码目录，那样 profile 会跟着这个文件夹的路径走。

`pnpm pack` 出的 tarball 只作备用：装它的 profile 记的是本机绝对路径（`file:`），换机器装不了，
而且那个文件不能删，profile 里再跑 `pnpm install` 时还要读它。

## 不做什么

- 不把 `node_modules/`、`*.tgz` 提交进仓库（`lib/` 例外，它是 git 安装读的那份）。
- 不在文档里写死会漂的测量值（行数、条数、字数），除非 `align` 能核对它。
- 不引入新的运行时依赖，除非有说不清就不行的理由；宿主半每多一个 import，安装就多一个坑。
- 不修改已提交的历史来「修干净」；历史的问题是重写，不是 amend。
