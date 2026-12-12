# AGENTS.md

给在这个仓库里干活的智能体。人读的说明在 [README.md](README.md)，框架细节在
[docs/framework.md](docs/framework.md)。

## 这是什么

`research-os` 是一个 DeepSeek Harness 插件：把研究工作固定成三段（立题 / 实证 / 成稿），
用合同文件、门禁和只读工作台挡住「读摘要就否方向、跑出数就宣布成立」。仓库根目录就是插件包，
没有 monorepo 层。

## 五条硬规则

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
pnpm build          # tsc 出 lib/types，tsdown 出 lib/index.js 与 lib/client.js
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
src/index.ts              插件装配：路由、12 个工具、提示段、命令包装、两个钩子
src/commands/index.ts     16 条 /ros-* 命令与 permit 生命周期
src/policy/               permit 表；工具 pre-execute 的写门禁
src/kernel/               内核：阶段机、门禁、schema、审计、写作卡、词表、清退、哈希、LaTeX…
src/state.ts              只读投影，界面与工具共用
src/client/               浏览器半：Dock、Panel、Dashboard、story、charts、styles
skills/                   8 个技能（SKILL.md + manifest.yaml + evals/），references/ 是按需加载的流程文档
cards/                    9 张写作卡
lexicon/                  全局词表（项目会拷一份）
evals/fixtures/           五份能过自己门禁的项目，验收与演示都从这里生成
scripts/                  facts、align、style、eval、验收、图表
test/                     282 个用例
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

版本停在 `0.0.x`，未发布到任何 registry；仓库公开在 github.com/pamisu/Research-OS。profile 按**仓库的 git 地址**装，装的是仓库里
提交过的那份构建产物：

```sh
dsh plugin --profile web add "git+https://github.com/pamisu/Research-OS.git#<commit>"
```

改完代码的发布流程：改版本号（`0.0.2`、`0.0.3`…）、`pnpm build`、把 `src/` 与 `lib/` 一起提交
并推送，再在 Plugins 页删掉旧的、装新的（地址带新的 commit），重启 `dsh web`。

profile 记的是 `git+https://…#<commit>`，仓库公开，换一台机器不需要凭据就能装回同一份。
**不要**用 `link:` 指向源码目录，那样 profile 会跟着这个文件夹的路径走。

`pnpm pack` 出的 tarball 只作备用：装它的 profile 记的是本机绝对路径（`file:`），换机器装不了，
而且那个文件不能删，profile 里再跑 `pnpm install` 时还要读它。

## 不做什么

- 不把 `node_modules/`、`*.tgz` 提交进仓库（`lib/` 例外，它是 git 安装读的那份）。
- 不在文档里写死会漂的测量值（行数、条数、字数），除非 `align` 能核对它。
- 不引入新的运行时依赖，除非有说不清就不行的理由；宿主半每多一个 import，安装就多一个坑。
- 不修改已提交的历史来「修干净」；历史的问题是重写，不是 amend。
