# 文档地图

仓库里的文档分三类：**活的**（跟代码一起改）、**给人用的**（用的时候才翻）、**故意不做的**。
想知道某份文件该不该读、会不会过期，看这一张表。

## 1. 从这里开始

| 想干什么 | 看哪里 |
|---|---|
| 先知道这是个什么东西、怎么装 | 根目录 [README.md](../README.md) |
| 按任务查找技能和可复制的示例 | [使用手册与技能示例（PDF）](Research-OS-使用手册.pdf) |
| 迁移已有项目，在 Codex 和 DSH 之间切换 | [双端说明书](start.md) |
| 在 Codex 中接手项目、改进方法和正式执行 | [codex.md](codex.md) |
| 一张图看懂分层、三段与门禁、武装回合、词表 | [architecture.md](architecture.md) |
| 从上到下搞懂整个框架：不变量、门禁、内核逐个文件、审计 117 条 | [framework.md](framework.md) |
| 装好之后每天按什么顺序点 | [USER-GUIDE.md](USER-GUIDE.md) |
| 让另一个智能体接着干 | 根目录 [AGENTS.md](../AGENTS.md) |

## 2. 活文档

| 文件 | 讲什么 | 什么时候改 |
|---|---|---|
| [architecture.md](architecture.md) | 四张分层图：插件、门禁、武装回合、三张词表；每层设计理由 | 分层或流程变了 |
| [framework.md](framework.md) | 框架详解：五条不变量、数据契约、三段与门禁合取式、逐层逐文件、扩展与排错、文件索引 | 代码结构变了 |
| [USER-GUIDE.md](USER-GUIDE.md) | 使用手册：安装、命令顺序、界面每一块、卡住先查哪里 | 命令或界面变了 |
| [STYLE.md](STYLE.md) | 写文档与写正文的反模式与正向规则；`scripts/style-check.mjs` 照它检查 | 文风规则变了 |
| [permission-model.md](permission-model.md) | 为什么写入只能经框架：I1–I7 七条不变量与实现位置 | 写通道变了 |
| [DEFERRED.md](DEFERRED.md) | 故意不做的能力、触发条件、将来的落点 | 有人提这个需求时 |

## 3. 图和数

| 东西 | 来源 | 怎么改 |
|---|---|---|
| `diagrams/*.mmd` | mermaid 源，13 张 | 改源，跑 `pnpm run diagrams` |
| `img/framework-*.svg` | 由上一步渲染 | 不手改 |
| `img/architecture-*.svg` | 四张架构图 | 不手改 |
| 文档里的计数 | `pnpm run facts` | 不手改，跑 `pnpm run align -- --fix` |

## 4. 不在这里的东西

- 依赖 `node_modules/` 和本地安装包 `*.tgz` 留在本机。仓库包含安装所需的 `lib/` 和 `codex/`。
- 工作区注册表 `.research-os/`、演示项目 `projects/` `demo/` `human-test-demo/`：
  是本机的开发数据，不是插件的一部分，已在 `.gitignore` 里。
- 会话交接 `handoff.md`：属于某个研究项目，写在各项目根目录，不在插件仓库里。

## 5. 文档怎么保持不掉队

```sh
pnpm run facts              # 文档引用的每个计数
pnpm run align              # 数对不上、链接断了、命令没覆盖，都会列出来
pnpm run align -- --fix     # 只修 framework.md 三张表里的数字单元格
pnpm run style docs/*.md    # 文风体检（一部分确定性规则）
```

`align` 只报告，不改句子：一句过期的话要人来改，一个过期的数不用。
