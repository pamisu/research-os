---
name: ros-project
description: 查看工作区的项目列表和管理入口。只读。
---

插件根目录在本技能目录上两级。用 `node "<插件根>/runtime/ros.mjs" "<目录>" projects` 列出项目。目录可为工作区或已登记的项目。按名称和阶段展示，重名时附目录。列出 ros-use、ros-new、ros-adopt、ros-rename、ros-move、ros-rebuild、ros-remove、ros-doctor，等待研究者显式选择。
