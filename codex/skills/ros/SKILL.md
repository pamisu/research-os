---
name: ros
description: Research OS 命令导航。查看当前项目、阶段与可用操作，始终只读。
---

插件根目录在本技能目录上两级。/ros 只读查看进展。用 `node "<插件根>/work.mjs" "."` 核对阶段、方案、上次交接和近期实验。若交接已过期，用 --since 和交接时间追查变化。只说明当前项目与阶段、上次进展和影响下一步的变化，给当前阶段的命令、/ros-next 和 /ros-save。不执行建议。附问题时直接回答。没有项目或用户输入 /ros 帮助 时列出分组命令。只用半角斜杠展示指令。

- 科研工作　/ros-frame 立题、/ros-prove 实证、/ros-present 成稿、/ros-review 学术评审、/ros-check 文字检查
- 日常会话　/ros-save 保存交接、/ros-next 讨论下一步
- 研究者要求　/ros-rule 查看、/ros-add-rule 新增、/ros-edit-rule 修改、/ros-drop-rule 撤回
- 阶段　/ros-pass 推进、/ros-back 回退
- 项目　/ros-project 列表、/ros-use 切换、/ros-new 新建、/ros-adopt 接管、/ros-rebuild 整理、/ros-doctor 体检、/ros-rename 改名、/ros-move 搬迁、/ros-remove 删除
