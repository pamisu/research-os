---
name: ros-session
description: 从现有 Research OS 项目接手工作、核对交接之后的变化，或在人明确要求时保存讨论，供 DSH 与 Codex 接续。
---

运行 `node "<插件根>/work.mjs" "."`，插件根目录在本技能目录上两级。若用户明确指定项目路径，用该路径替换点号。接手只读。看方案、最近实验、交接与讨论记录是否相互一致。若提示过期，追加 `--note` 查看旧讨论，用 `--since 带时区的时间` 找到导致变化的实验或方案改动。

向用户讲清上次的问题、改变判断的依据、还要做的选择。研究者没选过的建议仍是建议。

插件故障时保留进度并报告，修复留给框架开发会话。不要在科研会话中修改插件或宿主配置。

仅在人要求保存时，将当前讨论的 Markdown 从标准输入交给同一命令，追加 `--save 接手返回的版本`。在 Windows 先设 `$OutputEncoding = [Text.UTF8Encoding]::new($false)`。把重要判断写成连贯段落，附证据位置，旧待办只保留仍有效的。修改冲突时先重读，保留对方的工作。保存后再用 `--note` 核对。原目录的记录是 other/assets/research-discussion.md。独立别名只保存本地讨论。需要写入正式交接 handoff.md 时，按插件根目录 OPERATIONS.md 用 /ros-session 在 Codex 内提交。
