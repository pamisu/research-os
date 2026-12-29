---
name: ros-save
description: 保存本轮交接。区分本人确认的要求、已做的选择和未验证的建议。
---

插件根目录在本技能目录上两级。先读 OPERATIONS.md。只读核对阶段、方案、上次交接、原始证据和未决事项。按 cards/handoff.yaml 写 handoff.md，用 research_submit 和 /ros-save 仅提交这一份文件。核对保存结果。若明确只保存普通讨论或使用独立别名，用 work.mjs 的 --save 和接手时返回的版本保存讨论，不提交正式交接。
