---
name: ros-use
description: 按项目名称在本次 Codex 会话中选择工作对象。
---

插件根目录在本技能目录上两级。用 `node "<插件根>/runtime/ros.mjs" "<目录>" projects` 列出工作区项目。让研究者按名称选择，重名时按目录区分。用 work.mjs 只读核对项目路径并复述。后续显式任务使用这条绝对路径，不改变 DSH 的选择或全局配置。
