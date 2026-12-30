---
name: ros
description: Research OS 命令导航。查看当前项目、阶段与可用操作，始终只读。
---

插件根目录在本技能目录上两级。运行 `node "<插件根>/work.mjs" "."` 只读查看项目和阶段。没有项目也可展示导航。默认只显示当前项目与阶段、接手、当前阶段任务和保存交接。更新后推荐 `ros-rebuild 适配`。需要选择方向时给 ros-next。仅在用户问全部命令或具体分组时展开下表。建议附可直接发送的例句，不执行。消息开头可用 ros-session、／ros-session，客户端能发送斜杠文本时也可用 /ros-session。

- 科研工作　ros-frame 立题、ros-prove 实证、ros-present 成稿、ros-review 学术评审、ros-check 文字检查
- 日常会话　ros-session 接手、ros-save 保存交接、ros-next 讨论下一步
- 研究者要求　ros-rule 查看、ros-add-rule 新增、ros-edit-rule 修改、ros-drop-rule 撤回
- 阶段　ros-pass 推进、ros-back 回退
- 项目　ros-project 列表、ros-use 切换、ros-new 新建、ros-adopt 接管、ros-rebuild 整理、ros-doctor 体检、ros-rename 改名、ros-move 搬迁、ros-remove 删除
