---
name: ros-project
description: 用 Research OS 新建项目、接管已有目录、修复结构、检查项目、推进或回退阶段、记录或撤回研究者裁决。在 Codex 内完成。
---

读插件根目录的 OPERATIONS.md（本技能目录上两级）。先区分工作区与项目。新建和接管前核对项目编号、工作区和相对目录，说明原文件怎样保留。接管后用 ros-rebuild 整理材料。已登记项目直接用 doctor。用户问能否推进时先解释缺项，要求执行时用 research_decide 让研究者在会话里选择，原话由本人填写。

回退理由只记入阶段事件。撤回裁决时由研究者选择撤回，分别填写编号和理由。表单返回 decline 或 cancel 时说明未收到决定，项目未变。Windows 上可告知研究者，明确要求“用 Windows 窗口”时可用 research_decide 的 interface=windows。等研究者明确要求后再发起，聊天答复不能替代表单。
