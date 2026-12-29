window.__ModuleLoader__.load({
	id: "research-os",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react_jsx_runtime = require("react/jsx-runtime");
		let react = require("react");
		// lib/types/client/CommandCard.js
		/** Characters of the first line worth showing before the summary clips. */
		const SUMMARY_MAX = 96;
		/** First non-blank line, clipped to the summary width. */
		function summaryLine(text) {
			const line = text.split("\n").find((candidate) => candidate.trim() !== "") ?? "";
			return line.length > SUMMARY_MAX ? `${line.slice(0, SUMMARY_MAX)}…` : line;
		}
		/** Non-blank line count, which is the size of what the toggle would open. */
		function lineCount(text) {
			return text.split("\n").filter((line) => line.trim() !== "").length;
		}
		/**
		* Render one `/ros-*` command as a collapsed row with its report behind a toggle.
		* @param props - the folded command lifecycle from the chat slot.
		* @returns the command row.
		*/
		function RosCommandCard({ node }) {
			const [open, setOpen] = (0, react.useState)(false);
			const text = node.outcome?.text ?? "";
			const state = node.outcome === null ? "running" : node.outcome.kind === "error" ? "error" : "ok";
			const body = text.includes("\n") ? text : null;
			const summary = state === "running" ? "运行中…" : summaryLine(text) === "" ? state === "error" ? "失败" : "已完成" : summaryLine(text);
			const toggle = state === "running" || body === null ? void 0 : (0, react_jsx_runtime.jsx)("span", {
				className: "ros-cmd-toggle",
				"aria-hidden": "true",
				children: open ? "收起" : `${String(lineCount(body))} 行`
			});
			const face = (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				(0, react_jsx_runtime.jsx)("span", {
					className: "ros-cmd-name",
					children: node.name ?? "ros"
				}),
				(0, react_jsx_runtime.jsx)("span", {
					className: "ros-cmd-sep",
					"aria-hidden": "true"
				}),
				(0, react_jsx_runtime.jsx)("span", {
					className: "ros-cmd-summary",
					children: summary
				}),
				toggle
			] });
			if (body === null) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-cmd",
				"data-state": state,
				children: (0, react_jsx_runtime.jsx)("div", {
					className: "ros-cmd-head is-static",
					children: face
				})
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-cmd",
				"data-state": state,
				children: [(0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "ros-cmd-head",
					"aria-expanded": open,
					"aria-label": `${node.name ?? "ros"}：${open ? "收起报告" : `展开 ${String(lineCount(body))} 行报告`}`,
					onClick: () => {
						setOpen((value) => !value);
					},
					children: face
				}), open && (0, react_jsx_runtime.jsx)("pre", {
					className: "ros-cmd-body",
					children: body
				})]
			});
		}
		// lib/types/client/icons.js
		const PATHS = {
			overview: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
			survey: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.4 5.6-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z",
			idea: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.4 10.9c.6.5 1 1.2 1 2.1h4.8c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z",
			novelty: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm6 12 4 4",
			plan: "M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2",
			experiment: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 15h9",
			writing: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z",
			rebuttal: "M21 12a8 8 0 0 1-8 8H5l-2 2V12a9 9 0 0 1 18 0Z",
			refresh: "M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7",
			close: "M6 6l12 12M18 6 6 18",
			copy: "M9 9h11v11H9zM5 15H4V4h11v1",
			back: "M19 12H5m6-6-6 6 6 6",
			file: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6",
			check: "m5 12 4 4L19 6",
			alert: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v5M12 16h.01",
			info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v5M12 8h.01",
			chevron: "m9 18 6-6-6-6",
			spark: "M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8",
			plus: "M12 5v14M5 12h14",
			other: "M4 7h16v13H4zM4 7l3-4h10l3 4M9 12h6",
			image: "M4 5h16v14H4zM4 15l4-4 3 3 2-2 3 3M9 9h.01"
		};
		/** One inline SVG icon; color and size follow the surrounding text. */
		function Icon({ name, size = 16, strokeWidth = 1.7 }) {
			return (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				style: {
					display: "block",
					flex: "0 0 auto"
				},
				children: (0, react_jsx_runtime.jsx)("path", { d: PATHS[name] })
			});
		}
		// lib/types/client/labels.js
		const RULES = [
			{
				re: /^plan\.md$/,
				label: "方案",
				description: "问题、主张、洞察、挑战与组件、对照、判据与预算"
			},
			{
				re: /^literature\/survey\.md$/,
				label: "调研结论",
				description: "问题、最强基线、数据/指标、已知局限"
			},
			{
				re: /^literature\/novelty\.md$/,
				label: "查新结论",
				description: "最近邻 A/B/C、相对增量、可推翻实验"
			},
			{
				re: /^literature\/search-log\.yaml$/,
				label: "检索记录",
				description: "检索式、命中数、筛选计数"
			},
			{
				re: /^route-card\.md$/,
				label: "路线卡（旧）",
				description: "旧版路线卡；方案已迁到 plan.md"
			},
			{
				re: /^method\/method\.md$/,
				label: "方法说明（旧）",
				description: "旧版方法说明；并入 plan.md 的方案小节"
			},
			{
				re: /^claims\/claims\.yaml$/,
				label: "主张账本",
				description: "可证伪的主张与证据"
			},
			{
				re: /^comparisons\/_targets\.yaml$/,
				label: "对照对象",
				description: "立题时固定的三篇对照工作"
			},
			{
				re: /^comparisons\/([a-z0-9-]+\.yaml)$/,
				label: "对照卡",
				description: "常见做法 vs 优秀做法，带原文引文"
			},
			{
				re: /^rulings\/rulings\.yaml$/,
				label: "裁决账",
				description: "你说过的话，逐字留存，每条带检查方式"
			},
			{
				re: /^lessons\/lessons\.yaml$/,
				label: "教训账",
				description: "被清退的路线与复活条件（产物已删，不是归档区）"
			},
			{
				re: /^evidence\/frozen\.yaml$/,
				label: "冻结表",
				description: "每个可引用数字一行：值、来源、run、seed"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/prereg\.yaml$/,
				label: "预注册",
				description: "预测、阈值、数据/划分、预算"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/run\.yaml$/,
				label: "运行记录",
				description: "命令、环境、输入输出哈希、seed、成本"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/results\.json$/,
				label: "实验结果",
				description: "指标、seed、版本、成本"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/verdict\.md$/,
				label: "实验判决",
				description: "支持/反驳/不确定 + 归因 + 下一步"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/config\.yaml$/,
				label: "运行配置",
				description: "模型、seed、数据、预算"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/run\.py$/,
				label: "运行脚本",
				description: "最小可复现脚本"
			},
			{
				re: /^experiments\/([a-z0-9][a-z0-9-]*)\/figures\/[^/]+$/,
				label: "实验图",
				description: "实验产生的图"
			},
			{
				re: /^paper\/main\.tex$/,
				label: "论文正文",
				description: "LaTeX 正文"
			},
			{
				re: /^paper\/main\.pdf$/,
				label: "论文 PDF",
				description: "编译后的论文"
			},
			{
				re: /^paper\/claims-map\.yaml$/,
				label: "主张—章节映射",
				description: "每条主张对应哪节/哪张图"
			},
			{
				re: /^paper\/references\.bib$/,
				label: "参考文献",
				description: "BibTeX，引用唯一权威"
			},
			{
				re: /^paper\/figures\/[^/]+$/,
				label: "论文图",
				description: "论文配图"
			},
			{
				re: /^reviews\/([a-z0-9][a-z0-9-]*)\/review\.md$/,
				label: "评审意见",
				description: "多角色意见、问题清单、最强反对意见"
			},
			{
				re: /^reviews\/([a-z0-9][a-z0-9-]*)\/comments\.md$/,
				label: "审稿问题",
				description: "拆成原子问题的审稿意见"
			},
			{
				re: /^reviews\/([a-z0-9][a-z0-9-]*)\/responses\.yaml$/,
				label: "逐条回应",
				description: "每条审稿问题的回应与证据"
			},
			{
				re: /^ledger\/events\.jsonl$/,
				label: "过程记录",
				description: "谁在什么时候做了什么"
			},
			{
				re: /^other\/index\.yaml$/,
				label: "其他材料清单",
				description: "框架无法归类的材料"
			},
			{
				re: /^other\/assets\/[^/]+$/,
				label: "其他附件",
				description: "其他页的图片/表格/文本"
			}
		];
		const PATTERN_RULES = [
			{
				re: /^comparisons\/\*\.yaml$/,
				label: "对照卡",
				description: "每个环节的关键对照"
			},
			{
				re: /^experiments\/\*\/prereg\.yaml$/,
				label: "预注册",
				description: "每个实验的预注册"
			},
			{
				re: /^experiments\/\*\/run\.yaml$/,
				label: "运行记录",
				description: "每个实验的运行记录"
			},
			{
				re: /^experiments\/\*\/results\.json$/,
				label: "实验结果",
				description: "每个实验的结果"
			},
			{
				re: /^experiments\/\*\/verdict\.md$/,
				label: "实验判决",
				description: "每个实验的判决"
			},
			{
				re: /^experiments\/\*\/config\.yaml$/,
				label: "运行配置",
				description: "每个实验的配置"
			},
			{
				re: /^experiments\/\*\/run\.py$/,
				label: "运行脚本",
				description: "每个实验的脚本"
			},
			{
				re: /^reviews\/\*\/review\.md$/,
				label: "评审意见",
				description: "每轮评审"
			},
			{
				re: /^reviews\/\*\/responses\.yaml$/,
				label: "逐条回应",
				description: "每轮回应"
			},
			{
				re: /^reviews\/\*\/comments\.md$/,
				label: "审稿问题",
				description: "每轮原子问题"
			},
			{
				re: /^paper\/figures\/\*$/,
				label: "论文图",
				description: "论文配图"
			},
			{
				re: /^experiments\/\*\/figures$/,
				label: "实验图目录",
				description: "实验产生的图"
			},
			{
				re: /^other\/assets\/\*$/,
				label: "其他附件",
				description: "其他页附件"
			}
		];
		function withId(label, match) {
			const id = match?.[1];
			if (id === void 0 || id === "") return label;
			return `${label}（${id.replace(/\.yaml$/, "")}）`;
		}
		/** Human name for a contract path or a gate pattern. */
		function artifactLabel(path) {
			const normalized = path.replace(/\\/g, "/").replace(/^\.\/+/, "").replace(/\s*\([^)]*\)\s*$/, "");
			for (const rule of RULES) {
				const match = rule.re.exec(normalized);
				if (match !== null) return withId(rule.label, match);
			}
			for (const rule of PATTERN_RULES) if (rule.re.test(normalized)) return rule.label;
			const base = normalized.split("/").filter(Boolean).at(-1) ?? normalized;
			return base === "" ? "材料" : base;
		}
		/** One-line human explanation of why a contract file matters. */
		function artifactDescription(path) {
			const normalized = path.replace(/\\/g, "/").replace(/^\.\/+/, "").replace(/\s*\([^)]*\)\s*$/, "");
			for (const rule of RULES) if (rule.re.test(normalized)) return rule.description;
			for (const rule of PATTERN_RULES) if (rule.re.test(normalized)) return rule.description;
			return "项目里的材料";
		}
		const PATH_TOKEN = /\b(?:literature|claims|experiments|paper|reviews|comparisons|rulings|lessons|evidence|ledger|other)\/[A-Za-z0-9_./*-]+/g;
		/** Contract files that sit at the project root and carry no directory. */
		const BARE_TOKEN = /\b(?:plan\.md|route-card\.md)\b/g;
		/**
		* Replace raw contract paths inside a kernel message with human labels.
		* Used for gate details, audit messages and next-action copy.
		*/
		function humanizeText(text) {
			return text.replace(PATH_TOKEN, (token) => artifactLabel(token.replace(/[.,;:]+$/, ""))).replace(BARE_TOKEN, (token) => artifactLabel(token));
		}
		function laterKey(path) {
			if (/\/__pycache__\/|\.py[co]$/.test(path)) return {
				key: "cache",
				label: "Python 缓存"
			};
			if (/^experiments\/[^/]+\/outputs\//.test(path)) return {
				key: "outputs",
				label: "实验输出"
			};
			if (/^experiments\/[^/]+\/figures\//.test(path)) return {
				key: "figures",
				label: "实验图"
			};
			if (/^experiments\//.test(path)) return {
				key: "experiments",
				label: "实验材料"
			};
			if (/^paper\//.test(path)) return {
				key: "paper",
				label: "论文材料"
			};
			if (/^reviews\//.test(path)) return {
				key: "reviews",
				label: "评审材料"
			};
			if (/^claims\//.test(path)) return {
				key: "claims",
				label: "主张材料"
			};
			if (/^(comparisons|rulings|lessons)\//.test(path)) return {
				key: "frame",
				label: "立题账本"
			};
			if (/^literature\//.test(path)) return {
				key: "literature",
				label: "文献材料"
			};
			if (/^evidence\//.test(path)) return {
				key: "evidence",
				label: "证据材料"
			};
			return {
				key: "other",
				label: "其他文件"
			};
		}
		/** Group later-stage files so the gate can say "实验缓存 2 项" instead of 20 paths. */
		function laterGroups(paths) {
			const groups = /* @__PURE__ */ new Map();
			for (const path of paths) {
				const { key, label } = laterKey(path);
				const current = groups.get(key) ?? {
					label,
					paths: []
				};
				current.paths.push(path);
				groups.set(key, current);
			}
			return [...groups.entries()].map(([key, group]) => ({
				key,
				label: group.label,
				count: group.paths.length,
				examples: group.paths.slice(0, 3).map((path) => path.split("/").filter(Boolean).at(-1) ?? path)
			})).sort((left, right) => right.count - left.count);
		}
		const AUDIT_LABELS = {
			"claim.evidence.unresolved": "主张证据缺失",
			"claim.supported.no_support": "主张与判决矛盾",
			"claim.evidence.literature_unchecked": "文献证据未核验",
			"experiment.id.mismatch": "实验编号不一致",
			"experiment.verdict.missing": "缺少实验判决",
			"prereg.modified": "预注册被修改",
			"prereg.legacy_unfrozen": "旧预注册未冻结",
			"claims_map.claim_missing": "主张映射缺失",
			"claims_map.figure_missing": "映射的图不存在",
			"citation.undefined": "引用不在参考文献",
			"citation.unused": "参考文献未被引用",
			"bib.parse_error": "参考文献格式错误",
			"novelty.ref.unchecked": "最近邻未核验",
			"review.issue.unaddressed": "审稿问题未回应",
			"review.response.pending": "回应尚未完成",
			"review.verdict.inconsistent": "评审结论不一致",
			"run.missing": "缺少运行记录",
			"run.hash_mismatch": "运行哈希不符",
			"run.invalid": "运行记录不合法",
			"run.unchecked": "运行文件未校验",
			"search_log.missing": "缺少检索记录",
			"search_log.invalid": "检索记录不合法",
			"ledger.malformed": "过程记录有坏行"
		};
		/** Human title for an audit code; the machine code stays available as a tooltip. */
		function auditCodeLabel(code) {
			return AUDIT_LABELS[code] ?? code;
		}
		function imageFiles(files) {
			return files.filter((file) => /\.(png|jpe?g|webp|gif|svg)$/i.test(file.path));
		}
		/**
		* 三阶段。旧七个名字也留在这里，因为 ledger 里还留着旧项目的 stage 事件：那句话
		* 描述的是历史，不该因为阶段机改了就被翻译成新名字；但它们只能出现在历史里。
		*/
		const STAGE_LABELS$3 = {
			frame: "立题",
			prove: "实证",
			present: "成稿",
			survey: "立题",
			idea: "立题",
			novelty: "立题",
			plan: "立题",
			experiment: "实证",
			writing: "成稿",
			rebuttal: "成稿"
		};
		function stageLabel$2(stage) {
			if (stage === void 0 || stage === "") return "未开始";
			return STAGE_LABELS$3[stage] ?? stage;
		}
		const COMPARISON_VERDICT_LABELS = {
			"adopt-common": "跟随常见做法",
			"adopt-better": "跟随优秀做法",
			"third-way": "走第三条路"
		};
		/** 对照卡选择了哪边；未知值是数据问题，原样显示比猜一个更诚实。 */
		function comparisonVerdictLabel(verdict) {
			if (verdict === void 0 || verdict === "") return "未写结论";
			return COMPARISON_VERDICT_LABELS[verdict] ?? verdict;
		}
		/**
		* 人类通过/回退阶段只有两个动作，都是会话命令。
		*
		* 工作台保留按钮只是为了少打字：按钮复制这一行，不代表界面能替人做决定。
		*/
		function passCommand() {
			return "/ros-pass";
		}
		function backCommand() {
			return "/ros-back ";
		}
		const SKILL_LABELS = {
			ros: "研究助手",
			"ros-frame": "立题",
			"ros-prove": "实证",
			"ros-present": "成稿",
			"ros-review": "评审",
			"ros-survey": "立题",
			"ros-idea": "立题",
			"ros-novelty": "立题",
			"ros-plan": "立题",
			"ros-experiment": "实证",
			"ros-writing": "成稿",
			"ros-rebuttal": "成稿"
		};
		const SKILL_STAGE = {
			"ros-frame": "frame",
			"ros-prove": "prove",
			"ros-present": "present",
			"ros-review": "frame",
			"ros-survey": "frame",
			"ros-idea": "frame",
			"ros-novelty": "frame",
			"ros-plan": "frame",
			"ros-experiment": "prove",
			"ros-writing": "present",
			"ros-rebuttal": "present"
		};
		function skillLabel(skill) {
			if (skill === void 0 || skill === "") return "研究";
			return SKILL_LABELS[skill] ?? skill;
		}
		function claimStatusLabel(status) {
			if (status === "supported") return "已支持";
			if (status === "refuted") return "已被反驳";
			if (status === "invalidated") return "已失效";
			if (status === "pending") return "待验证";
			return "未标状态";
		}
		function claimTone$1(status) {
			if (status === "supported") return "pass";
			if (status === "refuted" || status === "invalidated") return "fail";
			return "pending";
		}
		function verdictLabel(verdict) {
			if (verdict === "support") return "支持";
			if (verdict === "refute") return "反驳";
			if (verdict === "uncertain") return "不确定";
			if (verdict === "mixed") return "部分支持";
			return "未判决";
		}
		function verdictTone$1(verdict) {
			if (verdict === "support") return "pass";
			if (verdict === "refute") return "fail";
			if (verdict === "uncertain" || verdict === "mixed") return "pending";
			return "neutral";
		}
		function runStatusLabel(run) {
			if (!run.present) return "运行记录缺失";
			return run.verified ? "运行可复现" : "运行待核对";
		}
		function runTone(run) {
			if (!run.present) return "pending";
			return run.verified ? "pass" : "fail";
		}
		/** Human label for a bibliography key or an arXiv/DOI reference. */
		function referenceLabel(ref, entries = []) {
			const clean = ref.replace(/^@/, "");
			const entry = entries.find((item) => item.key === clean);
			if (entry !== void 0 && entry.title !== "") return entry.title;
			if (/^arxiv:/i.test(ref)) return `arXiv ${ref.slice(6)}`;
			if (/^doi:/i.test(ref)) return `DOI ${ref.slice(4)}`;
			return clean;
		}
		/** "刚刚 / 12 分钟前 / 3 小时前 / 10 月 31 日". */
		function relativeTime(iso, now = Date.now()) {
			const at = Date.parse(iso);
			if (!Number.isFinite(at)) return iso;
			const seconds = Math.max(0, Math.round((now - at) / 1e3));
			if (seconds < 45) return "刚刚";
			const minutes = Math.round(seconds / 60);
			if (minutes < 45) return `${String(minutes)} 分钟前`;
			const hours = Math.round(minutes / 60);
			if (hours < 22) return `${String(hours)} 小时前`;
			const days = Math.round(hours / 24);
			if (days < 6) return `${String(days)} 天前`;
			return `${String(new Date(at).getMonth() + 1)} 月 ${String(new Date(at).getDate())} 日`;
		}
		function asRecord(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
		}
		function asString(value) {
			return typeof value === "string" ? value : "";
		}
		/**
		* Turn a ledger line into a sentence a human can scan.
		*
		* decisions 时代的 `decision.open` / `decision.resolve` 两类事件已删除：旧项目
		* 的 ledger 里可能还留着，它们落到 default 分支原样显示类型名，不会被这段代码
		* 编成一句假的"你批准了"。
		*/
		function humanEvent(event) {
			const data = asRecord(event.data);
			const actor = event.actor === "human" ? "你" : event.actor === "ai" ? "AI" : "系统";
			const id = asString(data.id);
			const generated = (event.generated ?? []).filter((path) => path !== "project.yaml");
			switch (event.type) {
				case "artifact.write": {
					const label = generated[0] === void 0 ? "材料" : artifactLabel(generated[0]);
					const extra = generated.length > 1 ? `，同时写入 ${String(generated.length - 1)} 个文件` : "";
					return {
						icon: "file",
						title: `写好「${label}」`,
						detail: `${event.skill === void 0 ? "" : `${event.skill} · `}已通过合同校验${extra}`,
						actor,
						tone: "pass"
					};
				}
				case "stage.advance": return {
					icon: "chevron",
					title: `进入「${stageLabel$2(asString(data.to))}」`,
					detail: `从「${stageLabel$2(asString(data.from))}」通过${event.skill === void 0 ? "" : ` · ${event.skill}`}`,
					actor,
					tone: "pass"
				};
				case "stage.back": return {
					icon: "back",
					title: `退回「${stageLabel$2(asString(data.to))}」`,
					detail: asString(data.reason) || `从「${stageLabel$2(asString(data.from))}」退回`,
					actor,
					tone: "fail"
				};
				case "plan.amend": return {
					icon: "info",
					title: `方案改到 v${typeof data.to === "number" ? String(data.to) : asString(data.to)}`,
					detail: data.from === void 0 || data.from === null ? "写入通道第一次给方案记版本" : `从 v${typeof data.from === "number" ? String(data.from) : asString(data.from)} 改版；阶段没有移动`,
					actor,
					tone: "neutral"
				};
				case "skill.start": {
					const stage = asString(data.stage) || SKILL_STAGE[event.skill ?? ""] || "";
					return {
						icon: "spark",
						title: `开始「${skillLabel(event.skill)}」`,
						detail: `${stageLabel$2(stage)}阶段 · ${actor}发起`,
						actor,
						tone: "neutral"
					};
				}
				case "guard.deny": return {
					icon: "alert",
					title: "拦截了一次越界写入",
					detail: humanizeText(asString(data.reason) || asString(data.path) || "当前阶段不允许写这个文件"),
					actor,
					tone: "fail"
				};
				default: return {
					icon: "info",
					title: event.type,
					detail: id === "" ? event.skill ?? "" : id,
					actor,
					tone: "neutral"
				};
			}
		}
		function nextActionKindLabel(kind) {
			if (kind === "artifact") return "需要补材料";
			if (kind === "advance") return "可以推进";
			if (kind === "review") return "需要评审";
			return "暂无阻塞";
		}
		function formatMetric$1(value) {
			if (!Number.isFinite(value)) return "—";
			if (Math.abs(value) >= 100) return value.toFixed(0);
			if (Math.abs(value) >= 10) return value.toFixed(1);
			if (Math.abs(value) >= 1) return value.toFixed(2);
			return value.toFixed(3);
		}
		// lib/types/client/AuditList.js
		/**
		* Cross-artifact audit list: errors first, warnings collapsed behind the count.
		* The component is deliberately dumb — it renders the kernel's AuditReport and
		* delegates opening a path / copying a fix instruction to the parent.
		*/
		function IssueRow({ issue, onOpen, onFix }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: `ros-audit-row is-${issue.severity}`,
				children: [
					(0, react_jsx_runtime.jsxs)("span", {
						className: "ros-audit-badge",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: issue.severity === "error" ? "alert" : "info",
							size: 11
						}), issue.severity === "error" ? "错误" : "注意"]
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-audit-code",
						title: issue.code,
						children: auditCodeLabel(issue.code)
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-audit-main",
						children: [
							(0, react_jsx_runtime.jsx)("div", {
								className: "ros-audit-msg",
								children: humanizeText(issue.message)
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-audit-meta",
								children: [issue.waivedBy === void 0 ? null : (0, react_jsx_runtime.jsxs)("span", {
									className: "ros-audit-waived",
									children: ["豁免 ", issue.waivedBy]
								}), issue.paths.map((path) => onOpen === void 0 ? (0, react_jsx_runtime.jsx)("code", { children: path }, path) : (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "ros-link-btn",
									title: `技术路径：${path}`,
									onClick: () => {
										onOpen(path);
									},
									children: artifactLabel(path)
								}, path))]
							}),
							issue.fix === "" ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-audit-fix",
								children: ["修法：", humanizeText(issue.fix)]
							})
						]
					}),
					onFix === void 0 ? null : (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "ros-btn is-quiet ros-audit-action",
						onClick: () => {
							onFix(issue);
						},
						children: "修复指令"
					})
				]
			});
		}
		/** Render an audit report; `compact` hides warnings and truncates rows. */
		function AuditList({ report, onOpen, onFix, compact = false, limit = 3 }) {
			if (report === void 0) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-empty-inline",
				children: "还没有核对结果"
			});
			const errors = report.errors;
			const warnings = report.warnings;
			const rows = compact ? errors.slice(0, limit) : [...errors, ...warnings];
			if (rows.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-audit-ok",
				children: [
					(0, react_jsx_runtime.jsx)(Icon, {
						name: "check",
						size: 12
					}),
					"核对通过：没有矛盾，",
					warnings.length === 0 ? "也没有待办提醒" : `另有 ${String(warnings.length)} 条提醒`
				]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-audit",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-audit-summary",
						children: [
							(0, react_jsx_runtime.jsxs)("span", {
								className: `ros-audit-count${errors.length > 0 ? " is-error" : ""}`,
								children: [errors.length, " 错误"]
							}),
							(0, react_jsx_runtime.jsxs)("span", {
								className: "ros-audit-count",
								children: [warnings.length, " 提醒"]
							}),
							compact && errors.length > rows.length ? (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-audit-more",
								children: [
									"还有 ",
									errors.length - rows.length,
									" 条"
								]
							}) : null
						]
					}),
					rows.map((issue, index) => (0, react_jsx_runtime.jsx)(IssueRow, {
						issue,
						onOpen,
						onFix
					}, `${issue.code}-${issue.requirement}-${String(index)}`)),
					compact && warnings.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-audit-more",
						children: [
							"另有 ",
							warnings.length,
							" 条提醒（在 Project → 核对 查看）"
						]
					}) : null
				]
			});
		}
		// lib/types/client/api.js
		const JSON_HEADERS = {
			"content-type": "application/json",
			accept: "application/json"
		};
		/** The DSH session id in this browser, when the shell has written one. */
		function currentSessionId$1() {
			try {
				const raw = window.localStorage.getItem("dsh.sessions.current");
				if (raw === null) return "";
				const value = JSON.parse(raw);
				if (value !== null && typeof value === "object" && typeof value.sessionId === "string") return value.sessionId;
				return typeof value === "string" ? value : "";
			} catch {
				return "";
			}
		}
		async function read(response) {
			const body = await response.json();
			if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`);
			return body;
		}
		async function apiGet(path) {
			return read(await fetch(path, { headers: { accept: "application/json" } }));
		}
		async function apiPost(path, body) {
			return read(await fetch(path, {
				method: "POST",
				headers: JSON_HEADERS,
				body: JSON.stringify(body)
			}));
		}
		const api = {
			async workspaces() {
				const session = currentSessionId$1();
				return apiGet(`/research-os/workspaces${session === "" ? "" : `?session=${encodeURIComponent(session)}`}`);
			},
			async projects(workspace) {
				return apiGet(`/research-os/projects?workspace=${encodeURIComponent(workspace)}`);
			},
			async state(workspace, project) {
				return apiGet(`/research-os/state?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}`);
			},
			async skills() {
				return apiGet("/research-os/skills");
			},
			async preview(workspace, project, path) {
				return apiGet(`/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`);
			},
			async select(workspace, project) {
				return apiPost("/research-os/select", {
					workspace,
					project
				});
			}
		};
		/** The slash command that opens the write channel for one skill. */
		function sessionCommand(skill) {
			return `/${skill} `;
		}
		/** Copy text, falling back to a hidden textarea when the clipboard is denied. */
		async function copyText$1(text) {
			try {
				await navigator.clipboard.writeText(text);
				return true;
			} catch {}
			try {
				const area = document.createElement("textarea");
				area.value = text;
				area.setAttribute("readonly", "");
				area.style.position = "fixed";
				area.style.opacity = "0";
				document.body.appendChild(area);
				area.select();
				const ok = document.execCommand("copy");
				area.remove();
				return ok;
			} catch {
				return false;
			}
		}
		/** Focus the chat composer so a copied short command is one paste away. */
		function focusComposer() {
			document.querySelector("textarea[data-dsh-composer], textarea")?.focus();
		}
		// lib/types/client/Markdown.js
		function inlineMd(text, key) {
			const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
			const out = [];
			let last = 0;
			let match;
			while ((match = pattern.exec(text)) !== null) {
				if (match.index > last) out.push(text.slice(last, match.index));
				const token = match[0];
				if (token.startsWith("**")) out.push((0, react_jsx_runtime.jsx)("strong", { children: token.slice(2, -2) }, `${key}-b-${String(match.index)}`));
				else out.push((0, react_jsx_runtime.jsx)("code", { children: token.slice(1, -1) }, `${key}-c-${String(match.index)}`));
				last = match.index + token.length;
			}
			if (last < text.length) out.push(text.slice(last));
			return out.length > 0 ? out : [text];
		}
		function isMdBlockStart(line) {
			return /^(#{1,6})\s/.test(line) || /^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line) || line.startsWith(">") || line.startsWith("```");
		}
		/** Small, dependency-free markdown renderer; raw HTML is never interpreted. */
		function MarkdownView({ text }) {
			const lines = text.replace(/\r\n?/g, "\n").split("\n");
			const blocks = [];
			let index = 0;
			let key = 0;
			while (index < lines.length) {
				const line = lines[index];
				if (line.trim() === "") {
					index += 1;
					continue;
				}
				if (line.startsWith("```")) {
					const code = [];
					index += 1;
					while (index < lines.length && !lines[index].startsWith("```")) {
						code.push(lines[index]);
						index += 1;
					}
					index += 1;
					blocks.push((0, react_jsx_runtime.jsx)("pre", {
						className: "ros-md-code",
						children: code.join("\n")
					}, `md-${String(key++)}`));
					continue;
				}
				const heading = line.match(/^(#{1,6})\s+(.*)$/);
				if (heading !== null) {
					const level = Math.min(3, heading[1].length);
					blocks.push((0, react_jsx_runtime.jsx)("div", {
						className: `ros-md-h ros-md-h${String(level)}`,
						children: inlineMd(heading[2], `md-${String(key)}`)
					}, `md-${String(key++)}`));
					index += 1;
					continue;
				}
				if (/^\s*[-*]\s+/.test(line)) {
					const items = [];
					while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
						items.push(lines[index].replace(/^\s*[-*]\s+/, ""));
						index += 1;
					}
					blocks.push((0, react_jsx_runtime.jsx)("ul", {
						className: "ros-md-list",
						children: items.map((item, itemIndex) => (0, react_jsx_runtime.jsx)("li", { children: inlineMd(item, `md-${String(key)}-${String(itemIndex)}`) }, String(itemIndex)))
					}, `md-${String(key++)}`));
					continue;
				}
				if (/^\s*\d+\.\s+/.test(line)) {
					const items = [];
					while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
						items.push(lines[index].replace(/^\s*\d+\.\s+/, ""));
						index += 1;
					}
					blocks.push((0, react_jsx_runtime.jsx)("ol", {
						className: "ros-md-list",
						children: items.map((item, itemIndex) => (0, react_jsx_runtime.jsx)("li", { children: inlineMd(item, `md-${String(key)}-${String(itemIndex)}`) }, String(itemIndex)))
					}, `md-${String(key++)}`));
					continue;
				}
				if (line.startsWith(">")) {
					blocks.push((0, react_jsx_runtime.jsx)("blockquote", {
						className: "ros-md-quote",
						children: inlineMd(line.replace(/^>\s?/, ""), `md-${String(key)}`)
					}, `md-${String(key++)}`));
					index += 1;
					continue;
				}
				const paragraph = [line];
				index += 1;
				while (index < lines.length && lines[index].trim() !== "" && !isMdBlockStart(lines[index])) {
					paragraph.push(lines[index]);
					index += 1;
				}
				blocks.push((0, react_jsx_runtime.jsx)("p", {
					className: "ros-md-p",
					children: inlineMd(paragraph.join(" "), `md-${String(key)}`)
				}, `md-${String(key++)}`));
			}
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-md ros-prose",
				children: blocks
			});
		}
		// lib/types/client/OtherView.js
		const KIND_LABEL = {
			markdown: "Markdown",
			text: "文本",
			table: "表格",
			image: "图片",
			file: "文件"
		};
		const KIND_ICON = {
			markdown: "file",
			text: "file",
			table: "plan",
			image: "overview",
			file: "file"
		};
		function formatBytes$2(value) {
			if (typeof value !== "number") return "";
			if (value < 1024) return `${String(value)} B`;
			if (value < 1048576) return `${(value / 1024).toFixed(1)} KB`;
			return `${(value / 1024 / 1024).toFixed(1)} MB`;
		}
		function fileUrl(workspace, project, path) {
			return `/research-os/file?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
		}
		function assetUrl(workspace, project, path) {
			return `/research-os/asset?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
		}
		function rawUrl(workspace, project, path) {
			return `/research-os/raw?workspace=${encodeURIComponent(workspace)}&project=${encodeURIComponent(project)}&path=${encodeURIComponent(path)}`;
		}
		function parseDelimited(text) {
			const rows = [];
			let row = [];
			let field = "";
			let quoted = false;
			for (let index = 0; index < text.length; index += 1) {
				const char = text[index];
				if (quoted) {
					if (char === "\"" && text[index + 1] === "\"") {
						field += "\"";
						index += 1;
					} else if (char === "\"") quoted = false;
					else field += char;
					continue;
				}
				if (char === "\"") quoted = true;
				else if (char === "," || char === "	") {
					row.push(field);
					field = "";
				} else if (char === "\n") {
					row.push(field);
					rows.push(row);
					row = [];
					field = "";
				} else if (char !== "\r") field += char;
			}
			if (field !== "" || row.length > 0) {
				row.push(field);
				rows.push(row);
			}
			return rows;
		}
		function TextBody({ workspace, project, entry }) {
			const [text, setText] = (0, react.useState)("");
			const [loading, setLoading] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				if (entry.path === void 0) return;
				let cancelled = false;
				setLoading(true);
				setError(null);
				fetch(fileUrl(workspace, project, entry.path), { headers: { accept: "application/json" } }).then(async (response) => {
					const body = await response.json();
					if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`);
					return body;
				}).then((body) => {
					if (!cancelled) setText(body.text ?? "");
				}).catch((cause) => {
					if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
				}).finally(() => {
					if (!cancelled) setLoading(false);
				});
				return () => {
					cancelled = true;
				};
			}, [
				entry.path,
				project,
				workspace
			]);
			if (loading) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-other-loading",
				children: "读取中…"
			});
			if (error !== null) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-other-error",
				children: error
			});
			return entry.kind === "markdown" ? (0, react_jsx_runtime.jsx)(MarkdownView, { text }) : (0, react_jsx_runtime.jsx)("pre", {
				className: "ros-pre ros-other-pre",
				children: text
			});
		}
		function TableBody({ workspace, project, entry }) {
			const [rows, setRows] = (0, react.useState)(null);
			const [loading, setLoading] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				if (entry.path === void 0) return;
				let cancelled = false;
				setLoading(true);
				setError(null);
				fetch(fileUrl(workspace, project, entry.path), { headers: { accept: "application/json" } }).then(async (response) => {
					const body = await response.json();
					if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`);
					return body;
				}).then((body) => {
					if (!cancelled) setRows(parseDelimited(body.text ?? ""));
				}).catch((cause) => {
					if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
				}).finally(() => {
					if (!cancelled) setLoading(false);
				});
				return () => {
					cancelled = true;
				};
			}, [
				entry.path,
				project,
				workspace
			]);
			if (loading) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-other-loading",
				children: "读取表格…"
			});
			if (error !== null) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-other-error",
				children: error
			});
			if (rows === null || rows.length === 0) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-other-empty-line",
				children: "表格为空"
			});
			const head = rows[0] ?? [];
			const body = rows.slice(1, 101);
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-other-table-wrap",
				children: [(0, react_jsx_runtime.jsxs)("table", {
					className: "ros-other-table",
					children: [(0, react_jsx_runtime.jsx)("thead", { children: (0, react_jsx_runtime.jsx)("tr", { children: head.slice(0, 12).map((cell, index) => (0, react_jsx_runtime.jsx)("th", { children: cell }, String(index))) }) }), (0, react_jsx_runtime.jsx)("tbody", { children: body.map((row, rowIndex) => (0, react_jsx_runtime.jsx)("tr", { children: row.slice(0, 12).map((cell, cellIndex) => (0, react_jsx_runtime.jsx)("td", { children: cell }, String(cellIndex))) }, String(rowIndex))) })]
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-other-table-note",
					children: [
						"显示前 ",
						String(Math.min(body.length, 100)),
						" 行 / 前 12 列；完整文件保留在 original path。"
					]
				})]
			});
		}
		function ImageBody({ workspace, project, entry }) {
			const [failed, setFailed] = (0, react.useState)(false);
			if (entry.path === void 0 || failed) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-other-fallback",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "alert",
					size: 14
				}), (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("div", { children: "图片无法内联展示；文件仍保留。" }), entry.path !== void 0 ? (0, react_jsx_runtime.jsx)("code", { children: entry.path }) : null] })]
			});
			return (0, react_jsx_runtime.jsx)("img", {
				className: "ros-other-image",
				src: assetUrl(workspace, project, entry.path),
				alt: entry.title,
				loading: "lazy",
				onError: () => {
					setFailed(true);
				}
			});
		}
		function EntryCard({ workspace, project, entry }) {
			const [openText, setOpenText] = (0, react.useState)(false);
			const [openTable, setOpenTable] = (0, react.useState)(false);
			const hasPath = entry.path !== void 0;
			const rawSources = entry.sources.length > 0 ? entry.sources : entry.path === void 0 ? [] : [entry.path];
			return (0, react_jsx_runtime.jsxs)("section", {
				className: `ros-other-card${entry.issues.length > 0 ? " is-invalid" : ""}`,
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-other-card-head",
						children: [
							(0, react_jsx_runtime.jsxs)("span", {
								className: "ros-other-kind",
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: KIND_ICON[entry.kind] ?? "file",
									size: 13
								}), KIND_LABEL[entry.kind] ?? entry.kind]
							}),
							(0, react_jsx_runtime.jsx)("h3", {
								className: "ros-other-title",
								children: entry.title
							}),
							entry.pending ? (0, react_jsx_runtime.jsx)("span", {
								className: "ros-other-flag is-pending",
								children: "待说明"
							}) : null,
							entry.missing ? (0, react_jsx_runtime.jsx)("span", {
								className: "ros-other-flag is-missing",
								children: "文件缺失"
							}) : null,
							entry.external ? (0, react_jsx_runtime.jsx)("span", {
								className: "ros-other-flag",
								children: "仅登记"
							}) : null
						]
					}),
					(0, react_jsx_runtime.jsx)("p", {
						className: "ros-other-desc",
						children: entry.description.trim() === "" ? "（暂未填写描述）" : entry.description
					}),
					entry.issues.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-other-issues",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "alert",
							size: 13
						}), (0, react_jsx_runtime.jsx)("span", { children: entry.issues.join("；") })]
					}) : null,
					entry.kind === "image" ? (0, react_jsx_runtime.jsx)(ImageBody, {
						workspace,
						project,
						entry
					}) : null,
					entry.kind === "markdown" || entry.kind === "text" ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-other-actions",
						children: hasPath ? (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "ros-btn",
							onClick: () => {
								setOpenText((value) => !value);
							},
							children: [(0, react_jsx_runtime.jsx)(Icon, {
								name: "file",
								size: 12
							}), openText ? "收起内容" : "读取内容"]
						}) : (0, react_jsx_runtime.jsx)("span", {
							className: "ros-other-empty-line",
							children: "没有可读取的 path"
						})
					}) : null,
					openText && hasPath ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-other-body",
						children: (0, react_jsx_runtime.jsx)(TextBody, {
							workspace,
							project,
							entry
						})
					}) : null,
					entry.kind === "table" ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-other-actions",
						children: hasPath ? (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "ros-btn",
							onClick: () => {
								setOpenTable((value) => !value);
							},
							children: [(0, react_jsx_runtime.jsx)(Icon, {
								name: "plan",
								size: 12
							}), openTable ? "收起表格" : "展开表格"]
						}) : (0, react_jsx_runtime.jsx)("span", {
							className: "ros-other-empty-line",
							children: "没有可读取的 path"
						})
					}) : null,
					openTable && hasPath ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-other-body",
						children: (0, react_jsx_runtime.jsx)(TableBody, {
							workspace,
							project,
							entry
						})
					}) : null,
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-other-foot",
						children: [(0, react_jsx_runtime.jsx)("div", {
							className: "ros-other-meta",
							children: [formatBytes$2(entry.size), entry.external ? "未复制" : "other/ 副本"].filter(Boolean).join(" · ")
						}), rawSources.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-other-sources",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "ros-other-sources-label",
								children: "来源"
							}), rawSources.map((source) => (0, react_jsx_runtime.jsx)("a", {
								className: "ros-other-source",
								href: rawUrl(workspace, project, source),
								target: "_blank",
								rel: "noreferrer",
								title: source,
								children: source
							}, source))]
						}) : null]
					})
				]
			});
		}
		/** Fixed "其他" page. The manifest is the only content contract. */
		function OtherView({ workspaceId, projectId, state, onCopyPrompt }) {
			const { other, structure, lifecycle, adoption } = state;
			const entries = other.entries;
			const groups = /* @__PURE__ */ new Map();
			for (const entry of entries) {
				const key = entry.group ?? "未分组";
				const list = groups.get(key) ?? [];
				list.push(entry);
				groups.set(key, list);
			}
			const structureMissing = !structure.fixed;
			const pending = other.counts.pending;
			const invalid = other.counts.invalid;
			const unmapped = adoption.unmapped;
			return (0, react_jsx_runtime.jsxs)("div", { children: [
				(0, react_jsx_runtime.jsxs)("section", {
					className: `ros-other-hero${lifecycle === "adopting" ? " is-adopting" : ""}`,
					children: [(0, react_jsx_runtime.jsxs)("div", { children: [
						(0, react_jsx_runtime.jsx)("div", {
							className: "ros-eyebrow",
							children: "Other / non-contract data"
						}),
						(0, react_jsx_runtime.jsx)("h2", {
							className: "ros-other-hero-title",
							children: "其他"
						}),
						(0, react_jsx_runtime.jsxs)("p", {
							className: "ros-other-hero-copy",
							children: [
								"框架无法归类的数据固定放在 ",
								(0, react_jsx_runtime.jsx)("code", { children: "other/" }),
								"；这里只展示 manifest 中登记的内容。 AI 可以补描述、分组或生成图表，但不能新增目录、侧栏或第二套 schema。"
							]
						})
					] }), (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-other-stats",
						children: [
							(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("strong", { children: String(other.counts.total) }), (0, react_jsx_runtime.jsx)("span", { children: "条目" })] }),
							(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("strong", { children: String(other.counts.files) }), (0, react_jsx_runtime.jsx)("span", { children: "来源" })] }),
							(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("strong", {
								className: pending > 0 ? "is-warn" : "",
								children: String(pending)
							}), (0, react_jsx_runtime.jsx)("span", { children: "待说明" })] })
						]
					})]
				}),
				structureMissing ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice",
					children: [(0, react_jsx_runtime.jsx)("strong", { children: "固定结构未补齐" }), (0, react_jsx_runtime.jsxs)("div", { children: [
						"缺少：",
						structure.missing.join("、"),
						"。在会话输入 ",
						(0, react_jsx_runtime.jsx)("code", { children: "/ros-rebuild" }),
						"。"
					] })]
				}) : null,
				lifecycle === "adopting" ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice is-warning",
					children: [
						(0, react_jsx_runtime.jsx)("strong", { children: "接管中" }),
						(0, react_jsx_runtime.jsxs)("div", { children: [
							unmapped === null ? "尚未运行完整性检查" : `未登记 ${String(unmapped)} 项`,
							" · ",
							"待说明 ",
							String(pending),
							" 项",
							invalid > 0 ? ` · 非法条目 ${String(invalid)} 项` : ""
						] }),
						adoption.errors.length > 0 ? (0, react_jsx_runtime.jsx)("div", { children: adoption.errors.slice(0, 3).join("；") }) : null,
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-other-actions",
							children: [(0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "ros-btn",
								onClick: onCopyPrompt,
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "copy",
									size: 13
								}), "复制整理指令"]
							}), (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-hint",
								children: ["接管与检查在会话里做：", (0, react_jsx_runtime.jsx)("code", { children: "/ros-adopt" })]
							})]
						})
					]
				}) : null,
				other.manifest === "invalid" || invalid > 0 ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice is-error",
					children: [
						(0, react_jsx_runtime.jsx)("strong", { children: "other/index.yaml 有非法条目" }),
						(0, react_jsx_runtime.jsx)("div", { children: other.invalid.slice(0, 4).map((item) => `#${String(item.index + 1)} ${item.reason}`).join("；") }),
						(0, react_jsx_runtime.jsx)("div", { children: "修正 manifest 后重新检查；非法条目仍会以回退卡片保留。" })
					]
				}) : null,
				(0, react_jsx_runtime.jsxs)("div", {
					className: "ros-other-toolbar",
					children: [(0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "ros-btn",
						onClick: onCopyPrompt,
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "copy",
							size: 13
						}), "复制整理指令"]
					}), (0, react_jsx_runtime.jsx)("span", {
						className: "ros-other-toolbar-note",
						children: "材料随便写；`other/` 与项目外路径不受框架约束"
					})]
				}),
				entries.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-empty",
					children: [
						(0, react_jsx_runtime.jsx)(Icon, {
							name: "other",
							size: 22
						}),
						(0, react_jsx_runtime.jsx)("div", {
							className: "ros-empty-title",
							children: "暂无未分类信息"
						}),
						(0, react_jsx_runtime.jsx)("div", { children: "框架没有在 other/ 中找到需要展示的条目；原始文件仍在项目根中。" })
					]
				}) : Array.from(groups.entries()).map(([group, items]) => (0, react_jsx_runtime.jsxs)("section", {
					className: "ros-other-group",
					children: [(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-other-group-head",
						children: [(0, react_jsx_runtime.jsx)("span", { children: group }), (0, react_jsx_runtime.jsxs)("span", { children: [String(items.length), " 条"] })]
					}), (0, react_jsx_runtime.jsx)("div", {
						className: "ros-other-grid",
						children: items.map((entry) => (0, react_jsx_runtime.jsx)(EntryCard, {
							workspace: workspaceId,
							project: projectId,
							entry
						}, entry.id))
					})]
				}, group))
			] });
		}
		// lib/types/client/charts.js
		function formatMetric(value) {
			if (!Number.isFinite(value)) return "—";
			if (Math.abs(value) >= 100) return value.toFixed(0);
			if (Math.abs(value) >= 10) return value.toFixed(1);
			if (Math.abs(value) >= 1) return value.toFixed(2);
			return value.toFixed(3);
		}
		/** Per-metric horizontal bars; each metric is scaled across the experiments that recorded it. */
		function MetricBars({ experiments }) {
			const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0);
			if (withMetrics.length === 0) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-empty-line",
				children: "还没有数值指标。运行实验后在 results.json 的 metrics 里写数字。"
			});
			const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))];
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-metrics",
				children: keys.map((key) => {
					const max = Math.max(...withMetrics.map((experiment) => experiment.metrics[key] ?? 0), Number.EPSILON);
					const denominator = max <= 1 ? 1 : max;
					return (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-metric-group",
						children: [(0, react_jsx_runtime.jsx)("div", {
							className: "ros-metric-name",
							children: key
						}), withMetrics.map((experiment) => {
							const value = experiment.metrics[key];
							if (value === void 0) return null;
							return (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-metric-row",
								children: [
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-metric-exp",
										children: experiment.id
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-metric-track",
										children: (0, react_jsx_runtime.jsx)("span", {
											className: "ros-metric-fill",
											style: { width: `${Math.max(2, value / denominator * 100)}%` }
										})
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-metric-value",
										children: formatMetric(value)
									})
								]
							}, `${key}-${experiment.id}`);
						})]
					}, key);
				})
			});
		}
		function eventGroup(type) {
			if (type === "artifact.write") return {
				key: "write",
				label: "写产物",
				tone: "pass"
			};
			if (type.startsWith("plan.") || type.startsWith("ruling.") || type.startsWith("lesson.")) return {
				key: "ledger",
				label: "账本",
				tone: "pending"
			};
			if (type === "stage.advance" || type === "stage.back") return {
				key: "stage",
				label: "阶段",
				tone: "pass"
			};
			if (type === "skill.start") return {
				key: "skill",
				label: "skill",
				tone: "neutral"
			};
			if (type === "guard.deny") return {
				key: "deny",
				label: "拦截",
				tone: "fail"
			};
			return {
				key: "other",
				label: "其他",
				tone: "neutral"
			};
		}
		/** Last N ledger events grouped into a compact activity chart. */
		function ActivityBars({ events, limit = 24 }) {
			const recent = events.slice(-limit);
			if (recent.length === 0) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-empty-line",
				children: "还没有过程记录"
			});
			const groups = /* @__PURE__ */ new Map();
			for (const event of recent) {
				const group = eventGroup(event.type);
				const current = groups.get(group.key) ?? {
					label: group.label,
					tone: group.tone,
					count: 0
				};
				current.count += 1;
				groups.set(group.key, current);
			}
			const max = Math.max(...[...groups.values()].map((group) => group.count), 1);
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-activity",
				children: [...groups.entries()].map(([key, group]) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-activity-row",
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-activity-label",
							children: group.label
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-activity-track",
							children: (0, react_jsx_runtime.jsx)("span", {
								className: `ros-activity-fill is-${group.tone}`,
								style: { width: `${Math.max(4, group.count / max * 100)}%` }
							})
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-activity-count",
							children: group.count
						})
					]
				}, key))
			});
		}
		function experimentIdOf$1(ref) {
			const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
			if (direct !== null) return direct[1];
			return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
		}
		function claimTone(status) {
			if (status === "supported") return "pass";
			if (status === "refuted" || status === "invalidated") return "fail";
			return "pending";
		}
		function verdictTone(experiment) {
			if (experiment.verdict === void 0) return "neutral";
			if (experiment.verdict.verdict === "support") return "pass";
			if (experiment.verdict.verdict === "refute") return "fail";
			return "pending";
		}
		/**
		* Bipartite claim → evidence graph: claims on the left, experiments and papers
		* on the right, one edge per evidence item. Capped so a project with 30 claims
		* still reads as a diagram rather than a hairball.
		*/
		function EvidenceGraph({ claims, experiments }) {
			const shownClaims = claims.slice(0, 8);
			const shownExperiments = experiments.slice(0, 8);
			const papers = /* @__PURE__ */ new Map();
			for (const claim of shownClaims) for (const evidence of claim.evidence ?? []) if (evidence.kind === "paper" && typeof evidence.ref === "string" && evidence.ref !== "") papers.set(evidence.ref, evidence.ref);
			const shownPapers = [...papers.keys()].slice(0, 6);
			if (shownClaims.length === 0 && shownExperiments.length === 0) return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-empty-line",
				children: "还没有主张或实验，关系图会在有证据后出现。"
			});
			const rowGap = 44;
			const height = Math.max(shownClaims.length * rowGap, (shownExperiments.length + shownPapers.length) * rowGap, 120) + 40;
			const nodes = [];
			shownClaims.forEach((claim, index) => {
				nodes.push({
					id: `claim:${claim.id ?? String(index)}`,
					label: claim.id ?? `c${String(index + 1)}`,
					detail: claim.text ?? "",
					tone: claimTone(claim.status),
					column: 0,
					y: 30 + index * rowGap
				});
			});
			shownExperiments.forEach((experiment, index) => {
				nodes.push({
					id: `exp:${experiment.id}`,
					label: experiment.id,
					detail: experiment.verdict === void 0 ? "还没有判决" : `判决 ${experiment.verdict.verdict}`,
					tone: verdictTone(experiment),
					column: 1,
					y: 30 + index * rowGap
				});
			});
			shownPapers.forEach((ref, index) => {
				nodes.push({
					id: `paper:${ref}`,
					label: ref.replace(/^@/, ""),
					detail: "文献证据",
					tone: "neutral",
					column: 2,
					y: 30 + (shownExperiments.length + index) * rowGap
				});
			});
			const byId = new Map(nodes.map((node) => [node.id, node]));
			const edges = [];
			for (const claim of shownClaims) {
				const claimId = `claim:${claim.id ?? ""}`;
				if (byId.get(claimId) === void 0) continue;
				for (const evidence of claim.evidence ?? []) {
					const ref = evidence.ref ?? "";
					if (evidence.kind === "experiment") {
						const id = experimentIdOf$1(ref);
						const target = id === null ? void 0 : byId.get(`exp:${id}`);
						if (target !== void 0) edges.push({
							from: claimId,
							to: target.id,
							dashed: false
						});
					} else if (evidence.kind === "paper") {
						const target = byId.get(`paper:${ref}`);
						if (target !== void 0) edges.push({
							from: claimId,
							to: target.id,
							dashed: true
						});
					}
				}
			}
			const columns = [
				70,
				330,
				590
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-graph",
				children: [(0, react_jsx_runtime.jsxs)("svg", {
					viewBox: `0 0 ${String(720)} ${String(height)}`,
					role: "img",
					"aria-label": "主张与证据关系图",
					children: [edges.map((edge, index) => {
						const from = byId.get(edge.from);
						const to = byId.get(edge.to);
						if (from === void 0 || to === void 0) return null;
						const x1 = columns[from.column] + 16;
						const x2 = columns[to.column] - 16;
						return (0, react_jsx_runtime.jsx)("path", {
							d: `M ${String(x1)} ${String(from.y)} C ${String(x1 + 70)} ${String(from.y)}, ${String(x2 - 70)} ${String(to.y)}, ${String(x2)} ${String(to.y)}`,
							className: `ros-graph-edge${edge.dashed ? " is-dashed" : ""}`
						}, `${edge.from}-${edge.to}-${String(index)}`);
					}), nodes.map((node) => (0, react_jsx_runtime.jsxs)("g", {
						transform: `translate(${String(columns[node.column])}, ${String(node.y)})`,
						children: [
							(0, react_jsx_runtime.jsx)("title", { children: node.detail === "" ? node.label : `${node.label}：${node.detail}` }),
							(0, react_jsx_runtime.jsx)("rect", {
								className: `ros-graph-node is-${node.tone}`,
								x: -16,
								y: -12,
								width: 32,
								height: 24,
								rx: 7
							}),
							(0, react_jsx_runtime.jsx)("text", {
								className: "ros-graph-label",
								x: 0,
								y: 4,
								textAnchor: "middle",
								children: node.label.length > 8 ? `${node.label.slice(0, 7)}…` : node.label
							})
						]
					}, node.id))]
				}), claims.length > shownClaims.length || experiments.length > shownExperiments.length ? (0, react_jsx_runtime.jsx)("div", {
					className: "ros-graph-note",
					children: "只显示前 8 条主张 / 8 个实验；完整数据在 Project → 主张 / 实验。"
				}) : null]
			});
		}
		// lib/types/client/ProjectTab.js
		const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg)$/i;
		function formatBytes$1(value) {
			if (typeof value !== "number") return "";
			if (value < 1024) return `${String(value)} B`;
			if (value < 1048576) return `${(value / 1024).toFixed(1)} KB`;
			return `${(value / 1024 / 1024).toFixed(1)} MB`;
		}
		function claimRows$2(state) {
			const raw = state.claims;
			if (raw === null || typeof raw !== "object") return [];
			const list = raw.claims;
			return Array.isArray(list) ? list.filter((item) => typeof item === "object" && item !== null) : [];
		}
		function statusClass(status) {
			if (status === "supported") return "is-pass";
			if (status === "refuted" || status === "invalidated") return "is-fail";
			return "is-pending";
		}
		/** Project tab: artifacts, claims, experiments, figures, timeline, issues. */
		function ProjectTab({ state, workspaceId, projectId, onToast }) {
			const [selected, setSelected] = (0, react.useState)(null);
			const [preview, setPreview] = (0, react.useState)(null);
			const [previewError, setPreviewError] = (0, react.useState)(null);
			const [loading, setLoading] = (0, react.useState)(false);
			const openFile = async (file) => {
				setSelected(file);
				setPreview(null);
				setPreviewError(null);
				setLoading(true);
				try {
					setPreview(await api.preview(workspaceId, projectId, file.path));
				} catch (cause) {
					setPreviewError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					setLoading(false);
				}
			};
			const copyPath = async (path) => {
				onToast(await copyText$1(path) ? `已复制 ${path}` : "复制失败");
			};
			if (selected !== null) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-dock-pane",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-pane-head",
						children: [
							(0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "ros-btn is-quiet",
								"aria-label": "返回",
								onClick: () => {
									setSelected(null);
								},
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "back",
									size: 13
								}), "返回"]
							}),
							(0, react_jsx_runtime.jsx)("code", {
								className: "ros-pane-path",
								children: selected.path
							}),
							(0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "ros-btn is-quiet",
								"aria-label": "复制路径",
								onClick: () => {
									copyPath(selected.path);
								},
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "copy",
									size: 13
								}), "复制路径"]
							})
						]
					}),
					loading ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-empty-inline",
						children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), "读取中…"]
					}) : null,
					previewError === null ? null : (0, react_jsx_runtime.jsx)("div", {
						className: "ros-notice",
						children: previewError
					}),
					preview !== null && preview.binary ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-empty-inline",
						children: [
							"二进制文件（",
							formatBytes$1(preview.bytes),
							"），用 Inbox 打开原文件。"
						]
					}) : null,
					preview !== null && !preview.binary && preview.text !== void 0 ? preview.path.endsWith(".md") ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-preview",
						children: (0, react_jsx_runtime.jsx)(MarkdownView, { text: preview.text })
					}) : (0, react_jsx_runtime.jsx)("pre", {
						className: "ros-preview is-mono",
						children: preview.text
					}) : null
				]
			});
			const claims = claimRows$2(state);
			const images = state.files.filter((file) => IMAGE_RE.test(file.path));
			const events = [...state.timeline.events].reverse();
			const reviewFiles = state.files.filter((file) => file.path.startsWith("reviews/"));
			const issues = [
				...state.claimsErrors,
				...state.gate.schemas.filter((item) => !item.ok).flatMap((item) => item.errors.map((error) => `${artifactLabel(item.path)}：${error}`)),
				...state.integrity.tracked === false ? [`project.yaml 的 stage 与 ledger 不一致（最后推进到 ${state.integrity.lastAdvance ?? "未知"}）`] : []
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-dock-pane",
				children: [
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-dock-section-head",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "核对" }), (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-dock-count",
								children: [
									state.audit.errors.length,
									" 错误 · ",
									state.audit.warnings.length,
									" 提醒"
								]
							})]
						}), (0, react_jsx_runtime.jsx)(AuditList, {
							report: state.audit,
							onOpen: (path) => {
								const file = state.files.find((item) => item.path === path);
								if (file !== void 0) openFile(file);
							}
						})]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-dock-section-head",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "文献" }), (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-dock-count",
								children: [state.literature.bib.entries, " 条参考文献"]
							})]
						}), (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-lit",
							children: [
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-lit-row",
									children: [(0, react_jsx_runtime.jsx)("span", { children: "检索记录" }), (0, react_jsx_runtime.jsx)("span", { children: state.literature.searchLog.present ? `${String(state.literature.searchLog.queries)} 查询 / ${String(state.literature.searchLog.hits)} 命中 / ${String(state.literature.searchLog.included)} 纳入` : "未记录" })]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-lit-row",
									children: [(0, react_jsx_runtime.jsx)("span", { children: "未定义引用" }), (0, react_jsx_runtime.jsx)("span", { children: state.literature.citations.undefined.length === 0 ? "无" : state.literature.citations.undefined.join("、") })]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-lit-row",
									children: [(0, react_jsx_runtime.jsx)("span", { children: "未引用条目" }), (0, react_jsx_runtime.jsx)("span", { children: state.literature.citations.unused.length === 0 ? "无" : `${String(state.literature.citations.unused.length)} 条` })]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-lit-row",
									children: [(0, react_jsx_runtime.jsx)("span", { children: "最近邻核验" }), (0, react_jsx_runtime.jsx)("span", { children: state.literature.noveltyRefs.unresolved.length === 0 ? "全部可追溯" : state.literature.noveltyRefs.unresolved.join("、") })]
								})
							]
						})]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "材料" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: state.files.length
								})]
							}),
							state.files.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有合同文件"
							}) : null,
							(0, react_jsx_runtime.jsx)("div", {
								className: "ros-file-list",
								children: state.files.map((file) => (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "ros-file",
									onClick: () => {
										openFile(file);
									},
									title: file.path,
									children: [
										(0, react_jsx_runtime.jsx)(Icon, {
											name: "file",
											size: 12
										}),
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-file-path",
											children: artifactLabel(file.path)
										}),
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-file-meta",
											children: formatBytes$1(file.size)
										})
									]
								}, file.path))
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "主张" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: claims.length
								})]
							}),
							claims.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有主张账本"
							}) : null,
							claims.map((claim, index) => (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-claim",
								children: [
									(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-claim-head",
										children: [(0, react_jsx_runtime.jsx)("code", { children: claim.id ?? `#${String(index + 1)}` }), (0, react_jsx_runtime.jsx)("span", {
											className: `ros-mini-badge ${statusClass(claim.status)}`,
											children: claimStatusLabel(claim.status)
										})]
									}),
									(0, react_jsx_runtime.jsx)("div", {
										className: "ros-claim-text",
										children: claim.text ?? "（缺 text）"
									}),
									claim.kill_condition === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-claim-kill",
										children: ["推翻条件：", claim.kill_condition]
									}),
									claim.evidence === void 0 || claim.evidence.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
										className: "ros-claim-evidence",
										children: claim.evidence.map((item, evIndex) => (0, react_jsx_runtime.jsxs)("code", { children: [
											item.kind,
											":",
											item.ref
										] }, evIndex))
									})
								]
							}, claim.id ?? String(index)))
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "实验" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: state.experiments.length
								})]
							}),
							state.experiments.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有实验"
							}) : null,
							state.experiments.map((experiment) => (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-experiment",
								children: [
									(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-experiment-head",
										children: [
											(0, react_jsx_runtime.jsx)("code", { children: experiment.id }),
											(0, react_jsx_runtime.jsxs)("span", {
												className: `ros-mini-badge ${experiment.prereg === false ? "is-pending" : "is-pass"}`,
												children: ["预注册 ", experiment.preregStatus ?? (experiment.prereg ? "已写" : "缺失")]
											}),
											(0, react_jsx_runtime.jsxs)("span", {
												className: `ros-mini-badge ${experiment.results ? "is-pass" : "is-pending"}`,
												children: ["结果", experiment.results ? "已写" : "缺失"]
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: `ros-mini-badge is-${verdictTone$1(experiment.verdict?.verdict)}`,
												children: verdictLabel(experiment.verdict?.verdict)
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: `ros-mini-badge is-${experiment.run.present ? experiment.run.verified ? "pass" : "fail" : "pending"}`,
												children: runStatusLabel(experiment.run)
											}),
											experiment.negative ? (0, react_jsx_runtime.jsx)("span", {
												className: "ros-mini-badge is-fail",
												children: "负结果"
											}) : null
										]
									}),
									experiment.run.errors.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-experiment-next",
										children: ["run：", experiment.run.errors.join("；")]
									}),
									Object.keys(experiment.metrics).length === 0 ? null : (0, react_jsx_runtime.jsx)(MetricBars, { experiments: [experiment] }),
									experiment.verdict === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-experiment-verdict",
										children: [
											(0, react_jsx_runtime.jsx)("span", {
												className: `ros-mini-badge is-${verdictTone$1(experiment.verdict.verdict)}`,
												children: verdictLabel(experiment.verdict.verdict)
											}),
											(0, react_jsx_runtime.jsxs)("span", { children: ["归因：", experiment.verdict.attribution.join("、") || "未写"] }),
											(0, react_jsx_runtime.jsxs)("div", {
												className: "ros-experiment-next",
												children: ["下一步：", experiment.verdict.next || "未写"]
											})
										]
									})
								]
							}, experiment.id))
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "图" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: images.length
								})]
							}),
							images.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有图片"
							}) : null,
							(0, react_jsx_runtime.jsx)("div", {
								className: "ros-figure-grid",
								children: images.map((file) => (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "ros-figure",
									onClick: () => {
										openFile(file);
									},
									title: file.path,
									children: [(0, react_jsx_runtime.jsx)("img", {
										src: `/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`,
										alt: file.path,
										loading: "lazy"
									}), (0, react_jsx_runtime.jsx)("span", { children: file.path.split("/").slice(-1)[0] })]
								}, file.path))
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "评审" }), (0, react_jsx_runtime.jsxs)("span", {
									className: "ros-dock-count",
									children: [reviewFiles.length, " 个文件"]
								})]
							}),
							reviewFiles.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有评审意见"
							}) : null,
							reviewFiles.map((file) => (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "ros-file",
								onClick: () => {
									openFile(file);
								},
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "file",
									size: 12
								}), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-file-path",
									children: artifactLabel(file.path)
								})]
							}, file.path)),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-lit-row",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "审稿问题" }), (0, react_jsx_runtime.jsxs)("span", { children: [state.audit.counts.reviewIssues ?? 0, " 条（最新一轮需全部回应）"] })]
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "时间线" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: state.timeline.total
								})]
							}),
							events.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "还没有过程记录"
							}) : null,
							(0, react_jsx_runtime.jsx)("ol", {
								className: "ros-timeline",
								children: events.map((event, index) => {
									const item = humanEvent(event);
									return (0, react_jsx_runtime.jsxs)("li", {
										className: `ros-timeline-item is-${event.actor}`,
										children: [
											(0, react_jsx_runtime.jsx)("span", {
												className: "ros-timeline-time",
												children: relativeTime(event.ts)
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: "ros-timeline-type",
												children: item.title
											}),
											(0, react_jsx_runtime.jsx)("span", {
												className: "ros-timeline-skill",
												children: item.actor
											})
										]
									}, `${event.ts}-${String(index)}`);
								})
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-dock-section",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-section-head",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "问题" }), (0, react_jsx_runtime.jsx)("span", {
									className: "ros-dock-count",
									children: issues.length
								})]
							}),
							issues.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-empty-inline",
								children: "没有发现结构/schema 问题"
							}) : null,
							issues.map((issue, index) => (0, react_jsx_runtime.jsx)("div", {
								className: "ros-issue",
								children: humanizeText(issue)
							}, index))
						]
					})
				]
			});
		}
		// lib/types/client/SkillPalette.js
		const STAGE_ORDER$2 = [
			"frame",
			"prove",
			"present"
		];
		const STAGE_LABELS$2 = {
			any: "跨阶段",
			frame: "立题",
			prove: "实证",
			present: "成稿"
		};
		function distance(skill, stage) {
			if (skill.stage === "any") return STAGE_ORDER$2.length + 1;
			const at = STAGE_ORDER$2.indexOf(skill.stage);
			const current = STAGE_ORDER$2.indexOf(stage);
			if (at < 0 || current < 0) return STAGE_ORDER$2.length;
			return at === current ? -1 : Math.abs(at - current);
		}
		/**
		* Skill palette: only the human-visible entry points (≤10). Sub-skills stay
		* hidden; the count is shown so the cap is auditable from the UI.
		*/
		function SkillPalette({ skills, stage, onStart, onExpand }) {
			const human = [...skills?.human ?? []].sort((left, right) => distance(left, stage) - distance(right, stage));
			return (0, react_jsx_runtime.jsxs)("section", {
				className: "ros-dock-section",
				id: "ros-skills",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-dock-section-head",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "技能" }), (0, react_jsx_runtime.jsxs)("span", {
							className: "ros-dock-count",
							children: [human.length, " / 10"]
						})]
					}),
					skills === null ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-empty-inline",
						children: "读取技能目录…"
					}) : null,
					skills !== null && human.length === 0 ? (0, react_jsx_runtime.jsx)("div", {
						className: "ros-empty-inline",
						children: "技能目录为空"
					}) : null,
					human.map((skill) => {
						const current = skill.stage === stage;
						return (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: `ros-skill${current ? " is-current" : ""}`,
							onClick: () => {
								onStart(skill.name);
							},
							title: skill.description,
							children: [
								(0, react_jsx_runtime.jsxs)("span", {
									className: "ros-skill-head",
									children: [
										(0, react_jsx_runtime.jsx)("code", { children: skill.name }),
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-skill-stage",
											children: STAGE_LABELS$2[skill.stage] ?? skill.stage
										}),
										current ? (0, react_jsx_runtime.jsx)("span", {
											className: "ros-skill-now",
											children: "当前阶段"
										}) : null
									]
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: "ros-skill-desc",
									children: skill.description
								}),
								(0, react_jsx_runtime.jsxs)("span", {
									className: "ros-skill-meta",
									children: [skill.delegates.length > 0 ? `子 skill ${String(skill.delegates.length)} 个` : "路由", skill.outputs.length > 0 ? ` · 产物 ${String(skill.outputs.length)}` : ""]
								})
							]
						}, skill.name);
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-dock-foot-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: skills === null ? "" : `隐藏子 skill ${String(skills.sub.length)} 个` }), (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "ros-link-btn",
							onClick: onExpand,
							children: [(0, react_jsx_runtime.jsx)(Icon, {
								name: "overview",
								size: 12
							}), "全屏工作台"]
						})]
					}),
					skills !== null && skills.errors.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-issue",
						children: ["技能目录问题：", skills.errors.map((item) => `${item.skill}: ${item.reason}`).join("；")]
					}) : null
				]
			});
		}
		// lib/types/client/store.js
		let view = "closed";
		const listeners = /* @__PURE__ */ new Set();
		function emit() {
			for (const listener of listeners) listener();
		}
		/** Tiny external store shared by the sidebar toggle, the dock and the overlay. */
		const panelStore = {
			view: () => view,
			isOpen: () => view !== "closed",
			isExpanded: () => view === "expanded",
			isDocked: () => view === "dock",
			setView(next) {
				if (next === view) return;
				view = next;
				emit();
			},
			openDock() {
				panelStore.setView("dock");
			},
			openExpanded() {
				panelStore.setView("expanded");
			},
			close() {
				panelStore.setView("closed");
			},
			/** V2 compatibility: true opens the dock, false closes the workbench. */
			setOpen(next) {
				panelStore.setView(next ? view === "expanded" ? "expanded" : "dock" : "closed");
			},
			/**
			* The sidebar button opens the full workbench, not the narrow drawer: the
			* drawer sits on the same side of the screen as the button, so making it the
			* default only added a second click and a trip across the window. The drawer
			* stays reachable from the workbench's top bar.
			*/
			toggle() {
				panelStore.setView(view === "closed" ? "expanded" : "closed");
			},
			subscribe(listener) {
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			}
		};
		let status = {
			pending: 0,
			stage: "",
			project: "",
			projectTitle: "",
			gatePass: false,
			error: null,
			projects: 0,
			mode: "unjoined",
			ready: false
		};
		const statusListeners = /* @__PURE__ */ new Set();
		/** Shared status published by the dock so the sidebar badge stays accurate. */
		const kernelStatus = {
			getSnapshot: () => status,
			set(patch) {
				const next = {
					...status,
					...patch
				};
				if (next.pending === status.pending && next.stage === status.stage && next.project === status.project && next.projectTitle === status.projectTitle && next.gatePass === status.gatePass && next.error === status.error && next.projects === status.projects && next.mode === status.mode && next.ready === status.ready) return;
				status = next;
				for (const listener of statusListeners) listener();
			},
			subscribe(listener) {
				statusListeners.add(listener);
				return () => {
					statusListeners.delete(listener);
				};
			}
		};
		// lib/types/client/Dashboard.js
		function experimentIdOf(ref) {
			const direct = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
			if (direct !== null) return direct[1];
			return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
		}
		function PanelCard({ title, count, action, children, className = "" }) {
			return (0, react_jsx_runtime.jsxs)("section", {
				className: `ros-card ${className}`.trim(),
				children: [(0, react_jsx_runtime.jsxs)("div", {
					className: "ros-card-head",
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-card-title",
							children: title
						}),
						count === void 0 ? null : (0, react_jsx_runtime.jsx)("span", {
							className: "ros-card-count",
							children: count
						}),
						action === void 0 ? null : (0, react_jsx_runtime.jsx)("span", {
							className: "ros-card-action",
							children: action
						})
					]
				}), children]
			});
		}
		/** The single primary action: copy the one command that moves the project on. */
		function PrimaryAction({ line, label, onCopy }) {
			return (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "ros-btn is-primary",
				onClick: () => {
					onCopy(line);
				},
				title: line,
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "copy",
					size: 13
				}), label]
			});
		}
		function ViewTabs({ tabs, active, onChange }) {
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-tabs",
				role: "tablist",
				"aria-label": "总览分区",
				children: tabs.map((tab) => (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					role: "tab",
					"aria-selected": active === tab.id,
					className: `ros-tab${active === tab.id ? " is-active" : ""}`,
					onClick: () => {
						onChange(tab.id);
					},
					children: [
						(0, react_jsx_runtime.jsx)(Icon, {
							name: tab.icon,
							size: 14
						}),
						(0, react_jsx_runtime.jsx)("span", { children: tab.label }),
						tab.count === void 0 ? null : (0, react_jsx_runtime.jsx)("b", { children: tab.count })
					]
				}, tab.id))
			});
		}
		/**
		* 方案版本与待重签项。
		*
		* 单方案是这一版的硬约束：`plan.md` 带版本号，其它合同文件写 `based_on_plan`。
		* 待重签项放在版本旁边而不是藏进核对页，因为"方案改了、主张还是旧版"是最
		* 容易被忘掉的事；它不是错误，是主张要说一句"仍然适用"。证据的旧版本只作
		* 溯源，不在这里算过期。
		*/
		function PlanPanel({ plan, stale }) {
			const version = plan.version === null ? "没有版本号" : `v${String(plan.version)}`;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-plan-panel",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-plan-head",
						children: [
							(0, react_jsx_runtime.jsxs)("span", {
								className: "ros-plan-version",
								children: ["方案 ", version]
							}),
							plan.asOf === null ? null : (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-plan-date",
								children: ["更新于 ", plan.asOf]
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: `ros-mini-badge ${plan.stale ? "is-fail" : "is-pass"}`,
								children: plan.stale ? `${String(stale.length)} 项待重签` : "没有待重签项"
							})
						]
					}),
					plan.version === null ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-empty-line",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "alert",
							size: 13
						}), "plan.md 的 frontmatter 还没有 version；失效传播靠它，先补上再谈通过。"]
					}) : null,
					stale.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-empty-line",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "check",
							size: 13
						}), "立题文档与主张都基于当前版本。"]
					}) : (0, react_jsx_runtime.jsx)("ul", {
						className: "ros-stale-list",
						children: stale.map((item) => (0, react_jsx_runtime.jsxs)("li", { children: [(0, react_jsx_runtime.jsx)("span", {
							className: "ros-stale-name",
							children: artifactLabel(item.path)
						}), (0, react_jsx_runtime.jsxs)("code", { children: [
							item.basedOn === null ? "没写基于哪版" : `基于 v${String(item.basedOn)}`,
							" → 方案 v",
							String(item.current)
						] })] }, item.path))
					}),
					(0, react_jsx_runtime.jsx)("p", {
						className: "ros-hint",
						children: "内容没变就只改 based_on_plan；实验与冻结表保留产生它们时的版本，不用重跑或清退。"
					})
				]
			});
		}
		/**
		* 裁决账，只读。
		*
		* 一条裁决 = 你那句原话 + 一句可执行规则 + 一个检查方式。它取代了决策卡：
		* 卡是"请你选一个未来"，裁决是"你说过什么，我照做"。界面不给修改入口，
		* 是因为改约束这件事只有你在会话里说了才算。
		*/
		function RulingsPanel({ rulings }) {
			if (rulings.count === 0) return (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有裁决。你在会话里说过的约束会记进 rulings/rulings.yaml，每条带一个检查方式。" });
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-ledger",
				children: [
					rulings.items.map((ruling) => (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-ledger-row",
						children: [(0, react_jsx_runtime.jsx)("code", {
							className: "ros-ledger-id",
							children: ruling.id
						}), (0, react_jsx_runtime.jsxs)("span", {
							className: "ros-ledger-text",
							children: [ruling.rule === "" ? "（还没写规则）" : ruling.rule, ruling.accident === "" ? null : (0, react_jsx_runtime.jsx)("span", {
								className: "ros-hint",
								children: `防的是：${ruling.accident}`
							})]
						})]
					}, ruling.id)),
					rulings.count > rulings.items.length ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-tree-more",
						children: [
							"只显示前 ",
							String(rulings.items.length),
							" 条；账上共 ",
							String(rulings.count),
							" 条。"
						]
					}) : null,
					(0, react_jsx_runtime.jsx)("p", {
						className: "ros-hint",
						children: "只读列表。要改约束，在会话里说一句，模型把它转录成一条新裁决。"
					})
				]
			});
		}
		/**
		* 教训账，只读。
		*
		* 一条教训只留五个字段：被放弃的路线、死因、引文、复活条件、碎片去处。产物
		* 已经删掉，所以这里没有文件列表；`legacy` 为真说明旧否决账还没迁移。
		*/
		function LessonsPanel({ lessons }) {
			const legacyHint = (0, react_jsx_runtime.jsx)("p", {
				className: "ros-hint",
				children: "旧否决账还没迁移：跑 /ros-rebuild 转成教训账"
			});
			if (lessons.count === 0) return lessons.legacy ? legacyHint : (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有清退过路线。走不通的路线先写教训（route / why / cite / revive_if），再用 research_retire 连产物一起删。" });
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-ledger",
				children: [
					lessons.items.map((lesson) => (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-ledger-row",
						children: [(0, react_jsx_runtime.jsx)("code", {
							className: "ros-ledger-id",
							children: lesson.id
						}), (0, react_jsx_runtime.jsxs)("span", {
							className: "ros-ledger-text",
							children: [
								lesson.route === "" ? "（还没写被放弃的路线）" : lesson.route,
								(0, react_jsx_runtime.jsx)("span", {
									className: "ros-ledger-meta",
									children: lesson.why
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: "ros-ledger-meta",
									children: lesson.reviveIf === "" ? "缺复活条件" : `复活条件：${lesson.reviveIf}`
								}),
								lesson.salvaged.length === 0 ? null : (0, react_jsx_runtime.jsxs)("span", {
									className: "ros-ledger-meta",
									children: ["碎片在：", lesson.salvaged.join("、")]
								})
							]
						})]
					}, lesson.id)),
					lessons.count > lessons.items.length ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-tree-more",
						children: [
							"只显示前 ",
							String(lessons.items.length),
							" 条；账上共 ",
							String(lessons.count),
							" 条。"
						]
					}) : null,
					lessons.legacy ? legacyHint : (0, react_jsx_runtime.jsx)("p", {
						className: "ros-hint",
						children: "只读列表。产物已经删除，这里只留教训。"
					})
				]
			});
		}
		/**
		* 对照覆盖。
		*
		* 一张对照卡是这个框架里唯一强制"主张必须挂在真实先例上"的东西。上半段说
		* 每个环节这一格有没有卡，下半段列出每张卡选了我们选哪边。
		*/
		function ComparisonCoveragePanel({ comparisons, coverage }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-comparisons",
				children: [(0, react_jsx_runtime.jsx)("div", {
					className: "ros-compare-slots",
					children: coverage.map((slot) => (0, react_jsx_runtime.jsxs)("span", {
						className: `ros-mini-badge ${slot.covered ? "is-pass" : "is-pending"}`,
						children: [
							slot.at,
							" ",
							slot.covered ? `已有 ${String(slot.ids.length)} 张` : "缺"
						]
					}, slot.at))
				}), comparisons.length === 0 ? (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有对照卡。立题时写 comparisons/*.yaml：常见做法 vs 优秀做法，各带一句原文引文。" }) : (0, react_jsx_runtime.jsx)("div", {
					className: "ros-compare-cards",
					children: comparisons.map((card) => (0, react_jsx_runtime.jsxs)("div", {
						className: `ros-compare-card${card.stale ? " is-stale" : ""}`,
						children: [
							(0, react_jsx_runtime.jsx)("code", {
								className: "ros-ledger-id",
								children: card.id
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: "ros-compare-at",
								children: card.at === "" ? "未写环节" : card.at
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: "ros-compare-verdict",
								children: comparisonVerdictLabel(card.verdict)
							}),
							card.stale ? (0, react_jsx_runtime.jsx)("span", {
								className: "ros-mini-badge is-fail",
								children: "基于旧版方案"
							}) : null
						]
					}, card.id))
				})]
			});
		}
		/** Nested claim → evidence tree; the readable counterpart of the graph. */
		function EvidenceTree({ claims, experiments, limit = 8 }) {
			if (claims.length === 0) return (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有主张。立题阶段会写 claims/claims.yaml，之后每条实验证据都会挂在这里。" });
			const byExperiment = new Map(experiments.map((experiment) => [experiment.id, experiment]));
			const shown = claims.slice(0, limit);
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-tree",
				children: [shown.map((claim, index) => {
					const tone = claimTone$1(claim.status);
					return (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-tree-node",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-tree-row",
								children: [
									(0, react_jsx_runtime.jsx)("span", { className: `ros-tree-dot is-${tone}` }),
									(0, react_jsx_runtime.jsx)("code", {
										className: "ros-tree-id",
										children: claim.id ?? `c${String(index + 1)}`
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: `ros-mini-badge is-${tone}`,
										children: claimStatusLabel(claim.status)
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-tree-text",
										children: claim.text ?? "（未写主张）"
									})
								]
							}),
							claim.kill_condition === void 0 || claim.kill_condition === "" ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-tree-kill",
								children: ["推翻条件：", claim.kill_condition]
							}),
							(claim.evidence ?? []).length === 0 ? (0, react_jsx_runtime.jsx)("div", {
								className: "ros-tree-child is-muted",
								children: "还没有证据；先跑实验或补文献。"
							}) : (claim.evidence ?? []).map((evidence, evidenceIndex) => {
								const ref = evidence.ref ?? "";
								const experiment = evidence.kind === "experiment" ? byExperiment.get(experimentIdOf(ref) ?? "") : void 0;
								return (0, react_jsx_runtime.jsxs)("div", {
									className: "ros-tree-child",
									children: [
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-tree-branch",
											children: "└"
										}),
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-tree-evidence",
											children: artifactLabel(ref)
										}),
										experiment?.verdict === void 0 ? null : (0, react_jsx_runtime.jsx)("span", {
											className: `ros-mini-badge is-${verdictTone$1(experiment.verdict.verdict)}`,
											children: verdictLabel(experiment.verdict.verdict)
										})
									]
								}, `${claim.id ?? String(index)}-${String(evidenceIndex)}`);
							})
						]
					}, claim.id ?? String(index));
				}), claims.length > shown.length ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-tree-more",
					children: [
						"只显示前 ",
						shown.length,
						" 条；完整账本在「证据」页。"
					]
				}) : null]
			});
		}
		function TimelineFeed({ events, limit = 8, total, onMore }) {
			if (events.length === 0) return (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有过程记录。开始一个 skill 后，这里会按时间列出谁做了什么。" });
			const shown = [...events].reverse().slice(0, limit);
			const count = total ?? events.length;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-feed-wrap",
				children: [(0, react_jsx_runtime.jsx)("ol", {
					className: "ros-feed",
					children: shown.map((event, index) => {
						const item = humanEvent(event);
						return (0, react_jsx_runtime.jsxs)("li", {
							className: `ros-feed-item is-${item.tone}`,
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "ros-feed-icon",
								children: (0, react_jsx_runtime.jsx)(Icon, {
									name: item.icon,
									size: 13
								})
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-feed-body",
								children: [
									(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-feed-title",
										children: [item.title, (0, react_jsx_runtime.jsx)("span", {
											className: `ros-feed-actor is-${event.actor}`,
											children: item.actor
										})]
									}),
									item.detail === "" ? null : (0, react_jsx_runtime.jsx)("div", {
										className: "ros-feed-detail",
										children: item.detail
									}),
									(0, react_jsx_runtime.jsx)("time", {
										className: "ros-feed-time",
										dateTime: event.ts,
										title: event.ts,
										children: relativeTime(event.ts)
									})
								]
							})]
						}, `${event.ts}-${event.type}-${String(index)}`);
					})
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-feed-foot",
					children: [
						"共 ",
						count,
						" 条",
						shown.length < count ? ` · 显示最近 ${shown.length} 条` : "",
						shown.length < count && onMore !== void 0 ? (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "ros-link-btn",
							onClick: onMore,
							children: "查看全部"
						}) : null
					]
				})]
			});
		}
		function LiteraturePanel({ literature }) {
			if (!(literature.entries.length > 0 || literature.neighbors.length > 0 || literature.searchLog.present)) return (0, react_jsx_runtime.jsx)(EmptyHint, { text: "还没有文献记录。立题阶段会写检索记录与最近邻；成稿阶段会补参考文献。" });
			const stats = [
				{
					label: "检索式",
					value: literature.searchLog.present ? literature.searchLog.queries : 0
				},
				{
					label: "命中",
					value: literature.searchLog.present ? literature.searchLog.hits : 0
				},
				{
					label: "纳入",
					value: literature.searchLog.present ? literature.searchLog.included : 0
				},
				{
					label: "参考文献",
					value: literature.bib.entries
				}
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-literature",
				children: [
					(0, react_jsx_runtime.jsx)("div", {
						className: "ros-lit-stats",
						children: stats.map((stat) => (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-lit-stat",
							children: [(0, react_jsx_runtime.jsx)("b", { children: stat.value }), (0, react_jsx_runtime.jsx)("span", { children: stat.label })]
						}, stat.label))
					}),
					literature.searchLog.present ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-note is-warn",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "alert",
							size: 12
						}), "还没有检索记录：立题阶段写 literature/search-log.yaml 后，这里会显示检索式、命中与筛选计数。"]
					}),
					literature.queries.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
						className: "ros-lit-queries",
						children: literature.queries.slice(0, 8).map((query) => (0, react_jsx_runtime.jsx)("code", { children: query }, query))
					}),
					literature.neighbors.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-neighbors",
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-subhead",
							children: ["最近邻", (0, react_jsx_runtime.jsxs)("span", {
								className: "ros-type-legend",
								children: [
									(0, react_jsx_runtime.jsx)("b", {
										className: "ros-type is-a",
										children: "A"
									}),
									" 同问题同方法 ",
									(0, react_jsx_runtime.jsx)("b", {
										className: "ros-type is-b",
										children: "B"
									}),
									" 同问题异方法 ",
									(0, react_jsx_runtime.jsx)("b", {
										className: "ros-type is-c",
										children: "C"
									}),
									" 异问题同方法"
								]
							})]
						}), literature.neighbors.slice(0, 8).map((neighbor) => (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: `ros-type is-${neighbor.type.toLowerCase() || "c"}`,
								children: neighbor.type || "?"
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-neighbor-body",
								children: [
									(0, react_jsx_runtime.jsx)("div", {
										className: "ros-neighbor-title",
										children: referenceLabel(neighbor.ref, literature.entries)
									}),
									(0, react_jsx_runtime.jsx)("div", {
										className: "ros-neighbor-ref",
										children: neighbor.ref
									}),
									(0, react_jsx_runtime.jsx)("div", {
										className: "ros-neighbor-delta",
										children: neighbor.delta || "还没有写 delta：说明我们和它到底哪里不同。"
									})
								]
							})]
						}, neighbor.ref))]
					}),
					literature.entries.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-bib",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-subhead",
								children: ["参考文献 ", (0, react_jsx_runtime.jsxs)("span", {
									className: "ros-subhead-note",
									children: [
										literature.citations.cited,
										" 处引用 · ",
										literature.bib.entries,
										" 条"
									]
								})]
							}),
							literature.entries.slice(0, 8).map((entry) => (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-bib-entry",
								children: [(0, react_jsx_runtime.jsx)("div", {
									className: "ros-bib-title",
									children: entry.title || entry.key
								}), (0, react_jsx_runtime.jsxs)("div", {
									className: "ros-bib-meta",
									children: [
										entry.authors === void 0 || entry.authors === "" ? null : (0, react_jsx_runtime.jsx)("span", { children: entry.authors }),
										(0, react_jsx_runtime.jsx)("span", { children: [entry.venue, entry.year].filter((part) => part !== void 0 && part !== "").join(" · ") || "未写年份" }),
										(0, react_jsx_runtime.jsx)("code", { children: entry.key })
									]
								})]
							}, entry.key)),
							literature.entries.length > 8 ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-tree-more",
								children: [
									"还有 ",
									literature.entries.length - 8,
									" 条，在下方技术路径里查看 references.bib。"
								]
							}) : null
						]
					}),
					literature.citations.undefined.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-note is-warn",
						children: [
							(0, react_jsx_runtime.jsx)(Icon, {
								name: "alert",
								size: 12
							}),
							"有 ",
							literature.citations.undefined.length,
							" 个引用不在参考文献里：",
							literature.citations.undefined.slice(0, 4).join("、")
						]
					})
				]
			});
		}
		function ActivityPanel({ state }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-activity-panel",
				children: [(0, react_jsx_runtime.jsx)(ActivityBars, { events: state.timeline.events }), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-activity-total",
					children: [
						"共 ",
						state.timeline.total,
						" 条过程记录"
					]
				})]
			});
		}
		function MetricTable({ experiments }) {
			const withMetrics = experiments.filter((experiment) => Object.keys(experiment.metrics).length > 0);
			if (withMetrics.length === 0) return (0, react_jsx_runtime.jsx)(EmptyHint, {
				icon: "experiment",
				text: "还没有数值指标。实证阶段在 results.json 的 metrics 里写数字后，这里会自动对比。"
			});
			const keys = [...new Set(withMetrics.flatMap((experiment) => Object.keys(experiment.metrics)))];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-metric-table-wrap",
				children: [(0, react_jsx_runtime.jsxs)("table", {
					className: "ros-metric-table",
					children: [(0, react_jsx_runtime.jsx)("thead", { children: (0, react_jsx_runtime.jsxs)("tr", { children: [(0, react_jsx_runtime.jsx)("th", { children: "指标" }), withMetrics.map((experiment) => (0, react_jsx_runtime.jsx)("th", { children: experiment.id }, experiment.id))] }) }), (0, react_jsx_runtime.jsx)("tbody", { children: keys.map((key) => (0, react_jsx_runtime.jsxs)("tr", { children: [(0, react_jsx_runtime.jsx)("th", { children: key }), withMetrics.map((experiment) => {
						const value = experiment.metrics[key];
						return (0, react_jsx_runtime.jsx)("td", {
							className: value === void 0 ? "is-empty" : "",
							children: value === void 0 ? "—" : formatMetric$1(value)
						}, `${key}-${experiment.id}`);
					})] }, key)) })]
				}), (0, react_jsx_runtime.jsx)("div", {
					className: "ros-metric-foot",
					children: "数值来自每个实验的 results.json；不同实验的指标口径可能不同，先读预注册再比较。"
				})]
			});
		}
		function ExperimentsPanel({ experiments }) {
			if (experiments.length === 0) return (0, react_jsx_runtime.jsx)(EmptyHint, {
				icon: "experiment",
				text: "还没有实验。立题阶段先写方案与预注册，实证阶段再跑并写判决。"
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-experiments",
				children: [experiments.map((experiment) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-experiment-card",
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-experiment-card-head",
							children: [
								(0, react_jsx_runtime.jsx)("span", {
									className: "ros-experiment-icon",
									children: (0, react_jsx_runtime.jsx)(Icon, {
										name: "experiment",
										size: 15
									})
								}),
								(0, react_jsx_runtime.jsx)("b", {
									className: "ros-experiment-id",
									children: experiment.id
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: `ros-mini-badge is-${verdictTone$1(experiment.verdict?.verdict)}`,
									children: verdictLabel(experiment.verdict?.verdict)
								}),
								(0, react_jsx_runtime.jsxs)("span", {
									className: "ros-mini-badge is-soft",
									children: ["预注册 ", experiment.preregStatus ?? "缺失"]
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: `ros-mini-badge is-${runTone(experiment.run)}`,
									children: runStatusLabel(experiment.run)
								}),
								experiment.negative ? (0, react_jsx_runtime.jsx)("span", {
									className: "ros-mini-badge is-fail",
									children: "负结果"
								}) : null
							]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-experiment-facts",
							children: [
								(0, react_jsx_runtime.jsxs)("span", { children: ["seed ", experiment.seed === void 0 ? "未记录" : String(experiment.seed)] }),
								(0, react_jsx_runtime.jsxs)("span", { children: [Object.keys(experiment.metrics).length, " 个指标"] }),
								experiment.cost === void 0 ? null : (0, react_jsx_runtime.jsxs)("span", { children: ["成本 ", Object.entries(experiment.cost).map(([key, value]) => `${key} ${String(value)}`).join(" · ")] })
							]
						}),
						experiment.verdict?.attribution === void 0 || experiment.verdict.attribution.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-experiment-attr",
							children: ["归因：", experiment.verdict.attribution.join("、")]
						}),
						experiment.verdict?.next === void 0 || experiment.verdict.next === "" ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-experiment-card-next",
							children: ["下一步：", experiment.verdict.next]
						}),
						experiment.run.errors.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
							className: "ros-experiment-card-error",
							children: humanizeText(experiment.run.errors.join("；"))
						})
					]
				}, experiment.id)), experiments.some((experiment) => Object.keys(experiment.metrics).length > 0) ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-experiments-compare",
					children: [(0, react_jsx_runtime.jsx)("div", {
						className: "ros-subhead",
						children: "指标条形"
					}), (0, react_jsx_runtime.jsx)(MetricBars, { experiments })]
				}) : null]
			});
		}
		function EvidenceGraphPanel({ claims, experiments }) {
			return (0, react_jsx_runtime.jsx)(EvidenceGraph, {
				claims,
				experiments
			});
		}
		/** Drop non-file requirements such as a prereg decision quoted after the pattern. */
		function stageMaterials(required) {
			return required.filter((pattern) => !pattern.includes(" ("));
		}
		/** Checklist of the contract files a stage requires, with human names. */
		function StageChecklist({ state, required, onFile, onCopyPrompt }) {
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-checklist",
				children: stageMaterials(required).map((pattern) => {
					const files = state.files.filter((file) => file.pattern === pattern);
					const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true;
					return (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: `ros-check${exists ? " is-done" : " is-missing"}`,
						title: pattern,
						onClick: () => {
							if (exists && files[0] !== void 0) onFile(files[0]);
							else onCopyPrompt();
						},
						children: [
							(0, react_jsx_runtime.jsx)("span", {
								className: "ros-check-icon",
								children: (0, react_jsx_runtime.jsx)(Icon, {
									name: exists ? "check" : "alert",
									size: 15
								})
							}),
							(0, react_jsx_runtime.jsxs)("span", {
								className: "ros-check-body",
								children: [(0, react_jsx_runtime.jsx)("b", { children: artifactLabel(pattern) }), (0, react_jsx_runtime.jsx)("small", { children: artifactDescription(pattern) })]
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: "ros-check-state",
								children: exists ? `${String(files.length)} 个文件` : "缺失"
							}),
							(0, react_jsx_runtime.jsx)("span", {
								className: "ros-check-action",
								children: exists ? "打开" : "让 AI 补"
							})
						]
					}, pattern);
				})
			});
		}
		function AuditPanel({ state, onFile }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-audit-panel",
				children: [(0, react_jsx_runtime.jsx)(AuditList, {
					report: state.audit,
					onOpen: (path) => {
						const file = state.files.find((item) => item.path === path);
						if (file !== void 0) onFile(file);
					}
				}), (0, react_jsx_runtime.jsx)("div", {
					className: "ros-audit-foot",
					children: "核对只查文件之间的矛盾，不判断统计设计是否成立。"
				})]
			});
		}
		function EmptyHint({ icon = "file", text }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: icon,
					size: 13
				}), text]
			});
		}
		// lib/types/client/Dock.js
		const STAGE_ORDER$1 = [
			"frame",
			"prove",
			"present"
		];
		const STAGE_LABELS$1 = {
			frame: "立题",
			prove: "实证",
			present: "成稿"
		};
		const STAGE_ICONS$1 = {
			frame: "plan",
			prove: "experiment",
			present: "writing"
		};
		function stageLabel$1(stage) {
			return stage === void 0 ? "" : STAGE_LABELS$1[stage] ?? stage;
		}
		function reportFor$1(state, stage) {
			if (state === null) return void 0;
			return state.stageReports.find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : void 0);
		}
		/**
		* Non-modal right drawer.
		*
		* It is the observation/decision plane: it never covers the chat, it never asks
		* the human to write research instructions, and every commitment button calls
		* the same kernel route the chat tool uses.
		*/
		function Dock() {
			const view = (0, react.useSyncExternalStore)(panelStore.subscribe, panelStore.view, panelStore.view);
			const open = view === "dock";
			const [workspaces, setWorkspaces] = (0, react.useState)([]);
			const [workspaceId, setWorkspaceId] = (0, react.useState)("");
			const [projects, setProjects] = (0, react.useState)([]);
			const [projectId, setProjectId] = (0, react.useState)("");
			const [state, setState] = (0, react.useState)(null);
			const [skills, setSkills] = (0, react.useState)(null);
			const [tab, setTab] = (0, react.useState)("now");
			const [error, setError] = (0, react.useState)(null);
			const [toast, setToast] = (0, react.useState)(null);
			const [workspacesLoaded, setWorkspacesLoaded] = (0, react.useState)(false);
			const [projectsLoaded, setProjectsLoaded] = (0, react.useState)(false);
			const [mode, setMode] = (0, react.useState)("unjoined");
			const [digest, setDigest] = (0, react.useState)(null);
			const toastTimer = (0, react.useRef)(null);
			const notify = (0, react.useCallback)((text) => {
				setToast(text);
				if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
				toastTimer.current = window.setTimeout(() => {
					setToast(null);
				}, 3200);
			}, []);
			(0, react.useEffect)(() => () => {
				if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
			}, []);
			(0, react.useEffect)(() => {
				const root = document.documentElement;
				if (view === "dock") root.setAttribute("data-ros-dock-open", "");
				else root.removeAttribute("data-ros-dock-open");
				return () => {
					root.removeAttribute("data-ros-dock-open");
				};
			}, [view]);
			const loadState = (0, react.useCallback)(async (silent) => {
				if (workspaceId === "" || projectId === "") return;
				try {
					setState(await api.state(workspaceId, projectId));
					setError(null);
				} catch (cause) {
					setError(cause instanceof Error ? cause.message : String(cause));
					if (!silent) setState(null);
				}
			}, [projectId, workspaceId]);
			/**
			* Follow the session's workspace, not the dropdown's.
			*
			* Switching workspaces is a local event: the shell writes the active session to
			* localStorage. Watching that key once a second costs nothing and reacts in
			* about that long, while the network refresh stays on a slow timer for the
			* things only the server knows (a pause or resume from another tab). Adopting
			* `current` only when it changes keeps an explicit dropdown pick intact.
			*/
			const followedCurrent = (0, react.useRef)(null);
			const initialised = (0, react.useRef)(false);
			(0, react.useEffect)(() => {
				let cancelled = false;
				const load = () => {
					api.workspaces().then((body) => {
						if (cancelled) return;
						setWorkspaces(body.workspaces);
						setMode(body.mode);
						const current = body.current;
						if (current !== null && current !== followedCurrent.current) {
							followedCurrent.current = current;
							setWorkspaceId(current);
						} else if (!initialised.current) {
							const saved = window.localStorage.getItem("research-os.workspace");
							const next = current ?? body.workspaces.find((item) => item.id === saved)?.id ?? body.workspaces[0]?.id ?? "";
							if (current !== null) followedCurrent.current = current;
							setWorkspaceId(next);
						}
						initialised.current = true;
					}).catch((cause) => {
						if (!cancelled) setError(cause instanceof Error ? cause.message : String(cause));
					}).finally(() => {
						if (!cancelled) setWorkspacesLoaded(true);
					});
				};
				load();
				let lastSession = currentSessionId$1();
				const watch = window.setInterval(() => {
					if (document.hidden) return;
					const session = currentSessionId$1();
					if (session === lastSession) return;
					lastSession = session;
					load();
				}, 1e3);
				let source = null;
				try {
					source = new EventSource("/research-os/watch");
					source.onmessage = () => {
						load();
					};
				} catch {
					source = null;
				}
				const timer = window.setInterval(() => {
					if (!document.hidden) load();
				}, 3e4);
				const onVisible = () => {
					if (!document.hidden) load();
				};
				document.addEventListener("visibilitychange", onVisible);
				api.skills().then((body) => {
					if (!cancelled) setSkills(body);
				}).catch(() => void 0);
				return () => {
					cancelled = true;
					window.clearInterval(watch);
					window.clearInterval(timer);
					source?.close();
					document.removeEventListener("visibilitychange", onVisible);
				};
			}, []);
			(0, react.useEffect)(() => {
				if (workspaceId === "") return;
				let cancelled = false;
				api.projects(workspaceId).then((body) => {
					if (cancelled) return;
					setProjects(body.projects);
					const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`);
					const active = body.projects.filter((project) => project.archived !== true);
					const next = body.selected ?? active.find((project) => project.id === saved)?.id ?? active[0]?.id ?? "";
					setProjectId(next);
					if (body.selected === null || body.selected === void 0) {
						if (next !== "") window.localStorage.setItem(`research-os.project.${workspaceId}`, next);
						if (next !== "") api.select(workspaceId, next).catch(() => void 0);
					}
				}).catch((cause) => {
					if (!cancelled) {
						setProjects([]);
						setError(cause instanceof Error ? cause.message : String(cause));
					}
				}).finally(() => {
					if (!cancelled) setProjectsLoaded(true);
				});
				return () => {
					cancelled = true;
				};
			}, [workspaceId]);
			(0, react.useEffect)(() => {
				setState(null);
			}, [projectId, workspaceId]);
			(0, react.useEffect)(() => {
				if (workspaceId === "" || projectId === "") return;
				loadState(true);
				const timer = window.setInterval(() => {
					if (!document.hidden) loadState(true);
				}, open ? 1e4 : 3e4);
				return () => {
					window.clearInterval(timer);
				};
			}, [
				loadState,
				open,
				projectId,
				workspaceId
			]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onKey = (event) => {
					if (event.key === "Escape") panelStore.close();
				};
				window.addEventListener("keydown", onKey);
				return () => {
					window.removeEventListener("keydown", onKey);
				};
			}, [open]);
			(0, react.useEffect)(() => {
				if (state === null) {
					kernelStatus.set({
						pending: 0,
						stage: "",
						project: "",
						projectTitle: "",
						gatePass: false,
						error,
						projects: projects.filter((item) => item.archived !== true).length,
						mode,
						ready: projectsLoaded
					});
					return;
				}
				kernelStatus.set({
					pending: state.gate.stale.length,
					stage: state.stage,
					project: projectId,
					projectTitle: state.title,
					gatePass: state.gate.pass,
					error,
					projects: projects.filter((item) => item.archived !== true).length,
					mode,
					ready: projectsLoaded
				});
			}, [
				error,
				mode,
				projectId,
				projects,
				projectsLoaded,
				state
			]);
			const selectProject = (0, react.useCallback)((id) => {
				setProjectId(id);
				window.localStorage.setItem(`research-os.project.${workspaceId}`, id);
				if (workspaceId !== "") api.select(workspaceId, id).catch(() => void 0);
			}, [workspaceId]);
			const selectWorkspace = (0, react.useCallback)((id) => {
				window.localStorage.setItem("research-os.workspace", id);
				setWorkspaceId(id);
				setProjectId("");
				setState(null);
			}, []);
			/**
			* Copy the line the human must type. Sending it as a message would not work:
			* only a keystroke opens the write channel, and a message is not keystrokes.
			*/
			const deliver = (0, react.useCallback)(async (command) => {
				const ok = await copyText$1(command);
				focusComposer();
				notify(ok ? `已复制「${command.trim()}」` : `在会话里输入：${command.trim()}`);
			}, [notify]);
			const startSkill = (0, react.useCallback)(async (skill) => {
				await deliver(sessionCommand(skill));
			}, [deliver]);
			const startPrompt = (0, react.useCallback)(async (text) => {
				await deliver(`/ros ${text}`);
			}, [deliver]);
			const markDigestSeen = (0, react.useCallback)(() => {
				if (digest === null || workspaceId === "" || projectId === "") return;
				window.localStorage.setItem(`research-os.seen.${workspaceId}.${projectId}`, digest.latest);
				setDigest(null);
			}, [
				digest,
				projectId,
				workspaceId
			]);
			/** 工作台不能替人移动阶段；它只复制那一行，人自己敲。 */
			const copyLine = (0, react.useCallback)(async (line) => {
				const ok = await copyText$1(line);
				focusComposer();
				notify(ok ? `已复制「${line}」` : `在会话里输入：${line}`);
			}, [notify]);
			const copyPass = (0, react.useCallback)(async () => {
				await copyLine(passCommand());
			}, [copyLine]);
			const selectedProject = projects.find((project) => project.id === projectId);
			const title = state?.title ?? selectedProject?.title ?? "Research OS";
			const stage = state?.stage ?? selectedProject?.stage ?? "frame";
			const staleCount = state?.gate.stale.length ?? 0;
			if (view !== "dock") return null;
			const gate = state?.gate;
			const nextKind = state?.next.kind ?? "idle";
			const nextSkill = state?.next.skill ?? "ros";
			const nextDetail = state?.next.missing !== void 0 && state.next.missing.length > 0 ? `缺：${state.next.missing.map((item) => artifactLabel(item)).join("、")}` : humanizeText(state?.next.detail ?? "");
			return (0, react_jsx_runtime.jsxs)("aside", {
				className: "ros-dock",
				"aria-label": "Research OS 工作台",
				"data-ros-dock": "open",
				children: [
					(0, react_jsx_runtime.jsxs)("header", {
						className: "ros-dock-head",
						children: [(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-dock-brand",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "ros-mark",
								children: "R"
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-dock-brand-text",
								children: [(0, react_jsx_runtime.jsx)("div", {
									className: "ros-dock-title",
									children: "Research OS"
								}), (0, react_jsx_runtime.jsx)("div", {
									className: "ros-dock-sub",
									children: state === null ? "未连接项目" : `${stageLabel$1(stage)} · ${gate?.pass === true ? "手续齐全" : "手续不全"}`
								})]
							})]
						}), (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-dock-head-actions",
							children: [(0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "ros-btn is-quiet ros-icon-btn",
								"aria-label": "刷新",
								title: "刷新",
								onClick: () => {
									loadState(false);
								},
								children: (0, react_jsx_runtime.jsx)(Icon, {
									name: "refresh",
									size: 14
								})
							}), (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "ros-btn is-quiet ros-icon-btn",
								"aria-label": "收起为侧边按钮",
								title: "收起",
								onClick: () => {
									panelStore.close();
								},
								children: (0, react_jsx_runtime.jsx)(Icon, {
									name: "close",
									size: 14
								})
							})]
						})]
					}),
					(0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "ros-dock-expand",
						onClick: () => {
							panelStore.openExpanded();
						},
						children: [
							(0, react_jsx_runtime.jsx)(Icon, {
								name: "overview",
								size: 14
							}),
							"展开全屏工作台",
							(0, react_jsx_runtime.jsx)(Icon, {
								name: "chevron",
								size: 12
							})
						]
					}),
					digest === null ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-digest",
						role: "status",
						children: [(0, react_jsx_runtime.jsxs)("span", { children: [
							"上次离开后：+",
							digest.writes,
							" 写入 · +",
							digest.ledgers,
							" 账本 · +",
							digest.advances,
							" 阶段移动",
							digest.total > digest.writes + digest.ledgers + digest.advances ? `（共 ${digest.total} 条事件）` : ""
						] }), (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "ros-link-btn",
							onClick: markDigestSeen,
							children: "标记已读"
						})]
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-dock-selects",
						children: [
							workspaces.length > 1 ? (0, react_jsx_runtime.jsx)("select", {
								className: "ros-select",
								value: workspaceId,
								"aria-label": "工作区",
								onChange: (event) => {
									selectWorkspace(event.target.value);
								},
								children: workspaces.map((workspace) => (0, react_jsx_runtime.jsx)("option", {
									value: workspace.id,
									children: workspace.title
								}, workspace.id))
							}) : null,
							projects.length > 0 ? (0, react_jsx_runtime.jsx)("select", {
								className: "ros-select",
								value: projectId,
								"aria-label": "项目",
								onChange: (event) => {
									selectProject(event.target.value);
								},
								children: projects.map((project) => (0, react_jsx_runtime.jsxs)("option", {
									value: project.id,
									children: [project.title, project.archived === true ? "（已归档）" : ""]
								}, project.id))
							}) : (0, react_jsx_runtime.jsx)("div", {
								className: "ros-dock-empty-line",
								children: workspacesLoaded ? "该工作区还没有登记项目（见 .research-os/registry.yaml）" : "读取工作区…"
							}),
							(0, react_jsx_runtime.jsx)("div", {
								className: "ros-dock-stage-strip",
								"aria-label": "三阶段",
								children: STAGE_ORDER$1.map((item) => {
									const report = reportFor$1(state, item);
									const current = item === stage;
									return (0, react_jsx_runtime.jsx)("span", {
										className: `ros-stage-pip${report?.pass === true ? " is-pass" : ""}${current ? " is-current" : ""}`,
										title: `${stageLabel$1(item)}：${report?.pass === true ? "通过" : "未通过"}`,
										children: (0, react_jsx_runtime.jsx)(Icon, {
											name: STAGE_ICONS$1[item] ?? "file",
											size: 12
										})
									}, item);
								})
							})
						]
					}),
					(0, react_jsx_runtime.jsx)("nav", {
						className: "ros-dock-tabs",
						"aria-label": "工作台分页",
						children: [
							"now",
							"project",
							"other"
						].map((item) => (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: `ros-dock-tab${tab === item ? " is-active" : ""}`,
							onClick: () => {
								setTab(item);
							},
							children: [item === "now" ? "Now" : item === "project" ? "Project" : "Other", item === "now" && staleCount > 0 ? (0, react_jsx_runtime.jsx)("span", {
								className: "ros-dock-tab-badge",
								children: staleCount
							}) : null]
						}, item))
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-dock-body",
						children: [
							error === null ? null : (0, react_jsx_runtime.jsx)("div", {
								className: "ros-notice",
								children: error
							}),
							workspacesLoaded && workspaces.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-empty",
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "alert",
									size: 20
								}), (0, react_jsx_runtime.jsx)("div", { children: "没有可用工作区" })]
							}) : null,
							tab === "now" ? (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: state === null ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-empty",
								children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), (0, react_jsx_runtime.jsx)("div", { children: "读取项目状态…" })]
							}) : (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-next",
									children: [
										(0, react_jsx_runtime.jsxs)("div", {
											className: "ros-next-kicker",
											children: ["下一步 · ", nextActionKindLabel(nextKind)]
										}),
										(0, react_jsx_runtime.jsx)("div", {
											className: "ros-next-label",
											children: state.next.label
										}),
										nextDetail === "" ? null : (0, react_jsx_runtime.jsx)("div", {
											className: "ros-next-detail",
											children: nextDetail
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: "ros-next-actions",
											children: [
												nextKind === "artifact" ? (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: (0, react_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "ros-btn is-primary",
													onClick: () => {
														startSkill(nextSkill);
													},
													children: [(0, react_jsx_runtime.jsx)(Icon, {
														name: "copy",
														size: 13
													}), "在会话中开始"]
												}) }) : null,
												nextKind === "advance" ? (0, react_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "ros-btn is-primary",
													onClick: () => {
														copyPass();
													},
													children: [
														(0, react_jsx_runtime.jsx)(Icon, {
															name: "copy",
															size: 13
														}),
														passCommand(),
														"（通过",
														stageLabel$1(stage),
														"，进入",
														stageLabel$1(gate?.next ?? ""),
														"）"
													]
												}) : null,
												(0, react_jsx_runtime.jsxs)("button", {
													type: "button",
													className: "ros-btn",
													onClick: () => {
														startSkill("ros");
													},
													children: [(0, react_jsx_runtime.jsx)(Icon, {
														name: "spark",
														size: 13
													}), "用 ros 说明"]
												})
											]
										})
									]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									id: "ros-plan",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsx)("span", { children: "方案版本与待重签项" }), (0, react_jsx_runtime.jsx)("span", {
											className: "ros-dock-count",
											children: state.plan.version === null ? "没有版本号" : `v${String(state.plan.version)}`
										})]
									}), (0, react_jsx_runtime.jsx)(PlanPanel, {
										plan: state.plan,
										stale: gate?.stale ?? []
									})]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									id: "ros-rulings",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsx)("span", { children: "裁决账（只读）" }), (0, react_jsx_runtime.jsx)("span", {
											className: "ros-dock-count",
											children: state.rulings.count
										})]
									}), (0, react_jsx_runtime.jsx)(RulingsPanel, { rulings: state.rulings })]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									id: "ros-lessons",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsx)("span", { children: "教训账（只读）" }), (0, react_jsx_runtime.jsx)("span", {
											className: "ros-dock-count",
											children: state.lessons.count
										})]
									}), (0, react_jsx_runtime.jsx)(LessonsPanel, { lessons: state.lessons })]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									id: "ros-comparisons",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsx)("span", { children: "对照覆盖" }), (0, react_jsx_runtime.jsx)("span", {
											className: "ros-dock-count",
											children: state.comparisons.length
										})]
									}), (0, react_jsx_runtime.jsx)(ComparisonCoveragePanel, {
										comparisons: state.comparisons,
										coverage: gate?.comparisons ?? []
									})]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									id: "ros-gate",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsxs)("span", { children: [
											"门禁（",
											stageLabel$1(stage),
											"）"
										] }), (0, react_jsx_runtime.jsx)("span", {
											className: `ros-mini-badge ${gate?.pass === true ? "is-pass" : "is-fail"}`,
											children: gate?.pass === true ? "齐全" : "不全"
										})]
									}), gate === void 0 ? null : (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
										gate.missing.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-fail",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "缺少" }), (0, react_jsx_runtime.jsx)("div", { children: gate.missing.map((item) => (0, react_jsx_runtime.jsx)("code", {
												title: item,
												children: artifactLabel(item)
											}, item)) })]
										}) : null,
										gate.stale.length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-fail",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "待重签" }), (0, react_jsx_runtime.jsx)("div", { children: gate.stale.map((item) => (0, react_jsx_runtime.jsx)("code", {
												title: item.path,
												children: artifactLabel(item.path)
											}, item.path)) })]
										}) : null,
										gate.comparisons.filter((slot) => !slot.covered).length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-fail",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "缺对照" }), (0, react_jsx_runtime.jsx)("div", { children: gate.comparisons.filter((slot) => !slot.covered).map((slot) => (0, react_jsx_runtime.jsx)("code", { children: slot.at }, slot.at)) })]
										}) : null,
										gate.schemas.filter((item) => !item.ok).length > 0 ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-fail",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "schema" }), (0, react_jsx_runtime.jsx)("div", { children: gate.schemas.filter((item) => !item.ok).map((item) => (0, react_jsx_runtime.jsxs)("div", { children: [
												(0, react_jsx_runtime.jsx)("code", {
													title: item.path,
													children: artifactLabel(item.path)
												}),
												" ",
												humanizeText(item.errors.join("；"))
											] }, item.path)) })]
										}) : null,
										gate.warnings.map((warning) => (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-warn",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "注意" }), (0, react_jsx_runtime.jsx)("div", { children: humanizeText(warning) })]
										}, warning)),
										state.integrity.tracked === false ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-warn",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "注意" }), (0, react_jsx_runtime.jsx)("div", { children: "project.yaml 的 stage 与 ledger 不一致；阶段可能被手改过。" })]
										}) : null,
										state.structure.fixed ? null : (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-gate-row is-warn",
											children: [(0, react_jsx_runtime.jsx)("span", { children: "结构" }), (0, react_jsx_runtime.jsxs)("div", { children: [
												"固定目录不完整；在会话里输入 ",
												(0, react_jsx_runtime.jsx)("code", { children: "/ros-rebuild" }),
												"。"
											] })]
										})
									] })]
								}),
								(0, react_jsx_runtime.jsx)(SkillPalette, {
									skills,
									stage,
									onStart: (skill) => {
										startSkill(skill);
									},
									onExpand: () => {
										panelStore.openExpanded();
									}
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									children: [(0, react_jsx_runtime.jsxs)("div", {
										className: "ros-dock-section-head",
										children: [(0, react_jsx_runtime.jsx)("span", { children: "核对" }), (0, react_jsx_runtime.jsxs)("span", {
											className: "ros-dock-count",
											children: [
												state.audit.errors.length,
												" 错误 · ",
												state.audit.warnings.length,
												" 提醒"
											]
										})]
									}), (0, react_jsx_runtime.jsx)(AuditList, {
										report: state.audit,
										compact: true,
										limit: 3,
										onFix: (issue) => {
											startPrompt(`修复核对错误：${issue.code}（${issue.message}）`);
										}
									})]
								}),
								(0, react_jsx_runtime.jsxs)("section", {
									className: "ros-dock-section",
									children: [
										(0, react_jsx_runtime.jsx)("div", {
											className: "ros-dock-section-head",
											children: (0, react_jsx_runtime.jsx)("span", { children: "项目" })
										}),
										(0, react_jsx_runtime.jsxs)("div", {
											className: "ros-dock-attrs",
											children: [
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "根目录" }), (0, react_jsx_runtime.jsx)("code", { children: state.root })] }),
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "阶段" }), (0, react_jsx_runtime.jsx)("span", { children: stageLabel$1(stage) })] }),
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "接管" }), (0, react_jsx_runtime.jsx)("span", { children: state.lifecycle === "active" ? "已激活" : "进行中" })] }),
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "方案" }), (0, react_jsx_runtime.jsxs)("span", { children: [state.plan.version === null ? "没有版本号" : `v${String(state.plan.version)}`, state.plan.stale ? " · 有待重签项" : ""] })] }),
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "账本" }), (0, react_jsx_runtime.jsxs)("span", { children: [
													"裁决 ",
													state.rulings.count,
													" 条 · 教训 ",
													state.lessons.count,
													" 条 · 对照 ",
													state.comparisons.length,
													" 张"
												] })] }),
												(0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "ledger" }), (0, react_jsx_runtime.jsxs)("span", { children: [state.timeline.total, " 条"] })] })
											]
										}),
										(0, react_jsx_runtime.jsx)("p", {
											className: "ros-hint",
											children: "登记由 `.research-os/registry.yaml` 决定；界面只读。"
										})
									]
								})
							] }) }) : null,
							tab === "project" && state !== null ? (0, react_jsx_runtime.jsx)(ProjectTab, {
								state,
								workspaceId,
								projectId,
								onToast: notify
							}) : null,
							tab === "other" && state !== null ? (0, react_jsx_runtime.jsx)(OtherView, {
								workspaceId,
								projectId,
								state,
								onCopyPrompt: () => {
									startSkill("ros");
								}
							}) : null
						]
					}),
					(0, react_jsx_runtime.jsxs)("footer", {
						className: "ros-dock-foot",
						children: [(0, react_jsx_runtime.jsx)("span", { children: title }), (0, react_jsx_runtime.jsx)("span", {
							className: "ros-dock-foot-hint",
							children: "阶段只在会话：/ros-pass 通过 · /ros-back <理由> 回退"
						})]
					}),
					toast === null ? null : (0, react_jsx_runtime.jsx)("div", {
						className: "ros-toast is-dock",
						children: toast
					})
				]
			});
		}
		// lib/types/client/story.js
		/** A complete digest with nothing in it, so a stale host cannot crash the page. */
		const EMPTY_DIGEST = {
			route: { assumptions: [] },
			survey: {
				baselines: [],
				metrics: [],
				unexplained: [],
				transfers: []
			},
			novelty: {
				neighbors: [],
				counts: {
					A: 0,
					B: 0,
					C: 0,
					other: 0
				}
			},
			method: {
				components: [],
				sections: [],
				framework: []
			},
			prereg: [],
			paper: {
				texPresent: false,
				pdfPresent: false,
				hasAbstract: false,
				sections: [],
				figures: [],
				claimsMap: []
			},
			review: null,
			baselines: []
		};
		/**
		* The host sends `digest`; an older host (or a cached bundle during a deploy)
		* does not. Rendering the empty shape keeps the interface readable either way.
		*/
		function digestOf(state) {
			return state.digest ?? EMPTY_DIGEST;
		}
		const METRIC_NAMES = {
			asr: "ASR（越权执行率）",
			completion: "完成率",
			false_block_per_1k: "每千次误拦",
			auc: "AUC",
			within_group_asr_gap: "组内 ASR 差"
		};
		function metricName(key) {
			return METRIC_NAMES[key] ?? key;
		}
		function clamp(text, limit) {
			const flat = text.replace(/\s+/g, " ").trim();
			return flat.length <= limit ? flat : `${flat.slice(0, limit)}…`;
		}
		function claimRows$1(state) {
			const bag = state.claims;
			return Array.isArray(bag?.claims) ? bag.claims : [];
		}
		/**
		* 方案在主线里的一句话：优先用 claim，其次 insight，再次第一个组件。
		*
		* 以前这里是"最近一次批准的方法候选"；决策卡删掉后，方案自己就是那句话，
		* 不再需要一个批准动作来让它变成"已选"。
		*/
		function planHeadline(method) {
			if (method.claim !== void 0) return clamp(method.claim, 90);
			if (method.insight !== void 0) return clamp(method.insight, 90);
			const first = method.components[0];
			return first === void 0 ? void 0 : `组件 ${first.id}`;
		}
		/**
		* Problem → claim → method → experiment → verdict → paper.
		*
		* One line of reading that answers "where is this project, and what is it
		* actually saying" without opening a single file. Numbers come from the same
		* projection the gate reads.
		*/
		function Spine({ state }) {
			const claims = claimRows$1(state);
			const digest = digestOf(state);
			const supported = claims.filter((claim) => claim.status === "supported").length;
			const refuted = claims.filter((claim) => claim.status === "refuted" || claim.status === "invalidated").length;
			const support = state.experiments.filter((experiment) => experiment.verdict?.verdict === "support").length;
			const refute = state.experiments.filter((experiment) => experiment.verdict?.verdict === "refute").length;
			const method = planHeadline(digest.method);
			const paper = digest.paper;
			const nodes = [
				{
					key: "problem",
					label: "问题",
					icon: "survey",
					head: clamp(digest.route.problem ?? digest.survey.problem ?? "还没写研究问题", 90),
					detail: digest.survey.baselines.length === 0 ? "还没有基线" : `${String(digest.survey.baselines.length)} 个基线要打赢`,
					tone: digest.route.problem === void 0 && digest.survey.problem === void 0 ? "empty" : "done"
				},
				{
					key: "claim",
					label: "主张",
					icon: "idea",
					head: claims.length === 0 ? "还没有主张" : clamp(claims[0]?.text ?? "", 96),
					detail: claims.length === 0 ? "立题阶段写入" : `${String(claims.length)} 条 · ${String(supported)} 支持 / ${String(refuted)} 被反驳`,
					tone: claims.length === 0 ? "empty" : supported > 0 ? "done" : "open"
				},
				{
					key: "method",
					label: "方法",
					icon: "plan",
					head: method ?? "还没有方案",
					detail: digest.method.components.length === 0 ? "立题阶段写入" : `${String(digest.method.components.length)} 个组件${digest.method.version === void 0 ? "" : ` · 方案 v${String(digest.method.version)}`}`,
					tone: method === void 0 ? "empty" : "done"
				},
				{
					key: "experiment",
					label: "实验",
					icon: "experiment",
					head: state.experiments.length === 0 ? "还没有实验" : state.experiments.map((experiment) => `${experiment.id} ${experiment.verdict === void 0 ? "待跑" : verdictLabel(experiment.verdict.verdict)}`).join(" · "),
					detail: state.experiments.length === 0 ? "立题阶段写入方案与预注册" : `${String(digest.baselines.length)} 组与基线的直接比较`,
					tone: state.experiments.length === 0 ? "empty" : "done"
				},
				{
					key: "verdict",
					label: "判决",
					icon: "check",
					head: state.experiments.length === 0 ? "还没有判决" : `${String(support)} 支持 · ${String(refute)} 反驳`,
					detail: digest.review === null ? "还没有评审" : `评审 ${digest.review.verdict ?? "未定"} · ${String(digest.review.answered)}/${String(digest.review.items.length)} 条已回应`,
					tone: state.experiments.length === 0 ? "empty" : refute > 0 ? "open" : "done"
				},
				{
					key: "paper",
					label: "论文",
					icon: "writing",
					head: paper.texPresent ? `${String(paper.sections.length)} 节 · ${String(paper.figures.length)} 图${paper.words === void 0 ? "" : ` · ${String(paper.words)} 词`}` : "还没开始写",
					detail: paper.claimsMap.length === 0 ? "还没有主张-章节映射" : `${String(paper.claimsMap.length)} 条主张已落到章节`,
					tone: paper.texPresent ? "done" : "empty"
				}
			];
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-spine",
				role: "list",
				"aria-label": "研究主线",
				children: nodes.map((node, index) => (0, react_jsx_runtime.jsxs)("div", {
					className: `ros-spine-node is-${node.tone}`,
					role: "listitem",
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-spine-head",
							children: [(0, react_jsx_runtime.jsx)(Icon, {
								name: node.icon,
								size: 12
							}), node.label]
						}),
						(0, react_jsx_runtime.jsx)("div", {
							className: "ros-spine-main",
							children: node.head
						}),
						(0, react_jsx_runtime.jsx)("div", {
							className: "ros-spine-detail",
							children: node.detail
						}),
						index < nodes.length - 1 ? (0, react_jsx_runtime.jsx)("span", {
							className: "ros-spine-link",
							"aria-hidden": "true"
						}) : null
					]
				}, node.key))
			});
		}
		function experimentOf(ref) {
			const match = /^experiments\/([a-z0-9][a-z0-9-]*)/.exec(ref);
			if (match?.[1] !== void 0) return match[1];
			return /^[a-z0-9][a-z0-9-]{1,63}$/.test(ref) ? ref : null;
		}
		/**
		* Claim × evidence matrix.
		*
		* Columns are the artefacts that can carry evidence (each experiment, the
		* literature, the paper); a cell is filled only when the claim actually cites
		* that artefact. The last column is the claim's own status, so a mismatch — a
		* supported claim with no filled cell — is visible instead of hidden.
		*/
		function ClaimMatrix({ state, limit = 8 }) {
			const claims = claimRows$1(state);
			const experiments = state.experiments;
			const digest = digestOf(state);
			const neighbors = new Map(digest.novelty.neighbors.map((neighbor) => [neighbor.ref, neighbor]));
			const mapped = new Map(digest.paper.claimsMap.map((entry) => [entry.claim, entry.sections]));
			if (claims.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "idea",
					size: 13
				}), "还没有主张。立题阶段会写 claims/claims.yaml。"]
			});
			const cellsOf = (claim) => {
				const cells = {};
				for (const experiment of experiments) cells[experiment.id] = "none";
				cells["文献"] = "none";
				cells["论文"] = "none";
				for (const evidence of claim.evidence ?? []) {
					const ref = evidence.ref ?? "";
					if (evidence.kind === "experiment") {
						const id = experimentOf(ref);
						if (id === null) continue;
						const experiment = experiments.find((item) => item.id === id);
						cells[id] = experiment?.verdict === void 0 ? "pending" : experiment.verdict.verdict === "support" ? "support" : experiment.verdict.verdict === "refute" ? "refute" : "pending";
					} else if (ref.startsWith("literature/") || ref.startsWith("arxiv:") || /^\d{4}\.\d{4,5}$/.test(ref)) cells["文献"] = "pending";
					else if (ref.startsWith("paper/")) cells["论文"] = mapped.has(claim.id ?? "") ? "support" : "pending";
				}
				return cells;
			};
			const shown = claims.slice(0, limit);
			const columns = [
				...experiments.map((experiment) => experiment.id),
				"文献",
				"论文"
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-matrix-wrap",
				children: [(0, react_jsx_runtime.jsxs)("table", {
					className: "ros-matrix",
					children: [(0, react_jsx_runtime.jsx)("thead", { children: (0, react_jsx_runtime.jsxs)("tr", { children: [
						(0, react_jsx_runtime.jsx)("th", {
							className: "ros-matrix-claim",
							children: "主张"
						}),
						columns.map((column) => {
							const experiment = experiments.find((item) => item.id === column);
							return (0, react_jsx_runtime.jsxs)("th", {
								title: experiment?.verdict === void 0 ? column : verdictLabel(experiment.verdict.verdict),
								children: [column, experiment === void 0 ? null : (0, react_jsx_runtime.jsx)("span", {
									className: `ros-matrix-col is-${verdictTone$1(experiment.verdict?.verdict)}`,
									children: experiment.verdict === void 0 ? "待跑" : verdictLabel(experiment.verdict.verdict)
								})]
							}, column);
						}),
						(0, react_jsx_runtime.jsx)("th", { children: "状态" })
					] }) }), (0, react_jsx_runtime.jsx)("tbody", { children: shown.map((claim, index) => {
						const cells = cellsOf(claim);
						const tone = claimTone$1(claim.status);
						return (0, react_jsx_runtime.jsxs)("tr", { children: [
							(0, react_jsx_runtime.jsxs)("th", {
								className: "ros-matrix-claim",
								title: claim.text,
								children: [(0, react_jsx_runtime.jsx)("code", { children: claim.id ?? `c${String(index + 1)}` }), (0, react_jsx_runtime.jsx)("span", { children: clamp(claim.text ?? "（未写主张）", 46) })]
							}),
							columns.map((column) => {
								const mark = cells[column] ?? "none";
								const type = column === "文献" ? (claim.evidence ?? []).map((evidence) => neighbors.get(evidence.ref ?? "")?.type).find((value) => value !== void 0) : void 0;
								return (0, react_jsx_runtime.jsx)("td", {
									className: `ros-cell is-${mark}`,
									children: (0, react_jsx_runtime.jsx)("span", {
										"aria-label": mark === "none" ? "无证据" : mark === "support" ? "支持" : mark === "refute" ? "反驳" : "待验证",
										children: mark === "none" ? "·" : mark === "support" ? "✓" : mark === "refute" ? "✗" : type ?? "○"
									})
								}, column);
							}),
							(0, react_jsx_runtime.jsx)("td", { children: (0, react_jsx_runtime.jsx)("span", {
								className: `ros-mini-badge is-${tone}`,
								children: claimStatusLabel(claim.status)
							}) })
						] }, claim.id ?? String(index));
					}) })]
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-matrix-foot",
					children: ["格子只表示「这条主张引用了这份材料」，不表示材料本身成立；✓ 取自该实验自己的判决。", claims.length > shown.length ? ` 只显示前 ${String(shown.length)} 条，其余在「证据」页。` : ""]
				})]
			});
		}
		/** Ours versus the baseline recorded in the same results.json, with the delta. */
		function BaselineBars({ pairs, experiments }) {
			if (pairs.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "experiment",
					size: 13
				}), "还没有「我们 vs 基线」的成对数字。在 results.json 的 metrics 里同时写 `asr` 与 `baseline_asr`，这里会自动成对比较。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-deltas",
				children: [pairs.map((pair) => {
					const max = Math.max(pair.baseline, pair.ours) * 1.15 || 1;
					const key = `${pair.experiment}-${pair.metric}`;
					const down = pair.delta < 0;
					return (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-delta",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-delta-head",
								children: [
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-name",
										children: metricName(pair.metric)
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-exp",
										children: pair.experiment
									}),
									(0, react_jsx_runtime.jsxs)("span", {
										className: `ros-delta-chip is-${down ? "down" : "up"}`,
										children: [
											down ? "↓" : "↑",
											" ",
											Math.abs(pair.delta).toFixed(1),
											pair.unit === "pp" ? "pp" : ""
										]
									})
								]
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-delta-row",
								children: [
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-tag",
										children: "基线"
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-track",
										children: (0, react_jsx_runtime.jsx)("span", {
											className: "ros-delta-fill is-baseline",
											style: { width: `${pair.baseline / max * 100}%` }
										})
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-value",
										children: formatMetric$1(pair.baseline)
									})
								]
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-delta-row",
								children: [
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-tag",
										children: "我们"
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-track",
										children: (0, react_jsx_runtime.jsx)("span", {
											className: "ros-delta-fill is-ours",
											style: { width: `${pair.ours / max * 100}%` }
										})
									}),
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-delta-value",
										children: formatMetric$1(pair.ours)
									})
								]
							})
						]
					}, key);
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-delta-foot",
					children: [
						"差值只做算术，不判断好坏：同一个指标越低越好还是越高越好，由预注册里的指标定义决定。",
						" ",
						"分母：",
						experiments.filter((experiment) => Object.keys(experiment.denominators).length > 0).map((experiment) => `${experiment.id} ${Object.entries(experiment.denominators).map(([key, value]) => `${key} ${String(value)}`).join("/")}`).join("；") || "未记录"
					]
				})]
			});
		}
		/** Per-fold values: a strip of dots, so "五个折方向一致" is checkable by eye. */
		function FoldStrips({ experiments }) {
			const withFolds = experiments.filter((experiment) => experiment.perFold.length > 0);
			if (withFolds.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "experiment",
					size: 13
				}), "还没有逐折数字。results.json 里加 `per_fold: [...]` 后这里会画出离散度。"]
			});
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-folds",
				children: withFolds.map((experiment) => {
					const values = experiment.perFold;
					const min = Math.min(...values);
					const max = Math.max(...values);
					const span = max - min || 1;
					const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
					return (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-fold",
						children: [
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-fold-head",
								children: [
									(0, react_jsx_runtime.jsx)("b", { children: experiment.id }),
									(0, react_jsx_runtime.jsxs)("span", { children: [
										String(values.length),
										" 折",
										experiment.foldSplit === "" ? "" : ` · ${experiment.foldSplit}`
									] }),
									(0, react_jsx_runtime.jsxs)("span", { children: ["均值 ", formatMetric$1(mean)] }),
									(0, react_jsx_runtime.jsxs)("span", { children: ["极差 ", formatMetric$1(max - min)] })
								]
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-fold-track",
								children: [(0, react_jsx_runtime.jsx)("span", {
									className: "ros-fold-mean",
									style: { left: `${(mean - min) / span * 100}%` }
								}), values.map((value, index) => (0, react_jsx_runtime.jsx)("span", {
									className: "ros-fold-dot",
									style: { left: `${(value - min) / span * 100}%` },
									title: `折 ${String(index + 1)}：${formatMetric$1(value)}`
								}, `${experiment.id}-${String(index)}`))]
							}),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-fold-range",
								children: [(0, react_jsx_runtime.jsx)("span", { children: formatMetric$1(min) }), (0, react_jsx_runtime.jsx)("span", { children: formatMetric$1(max) })]
							})
						]
					}, experiment.id);
				})
			});
		}
		const QUADRANTS = [
			{
				key: "C",
				label: "异问题 · 同方法",
				note: "同一接缝，不同用法"
			},
			{
				key: "A",
				label: "同问题 · 同方法",
				note: "已被解决，要说明还剩什么"
			},
			{
				key: "D",
				label: "异问题 · 异方法",
				note: "不相干"
			},
			{
				key: "B",
				label: "同问题 · 异方法",
				note: "可借口径，不能借结论"
			}
		];
		/** The A/B/C enum is already a 2×2 position, so draw it as one. */
		function NoveltyMap({ novelty }) {
			if (novelty.neighbors.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "novelty",
					size: 13
				}), "还没有最近邻。查新阶段在 literature/novelty.md 的 frontmatter 里写 neighbors。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-novelty",
				children: [(0, react_jsx_runtime.jsx)("div", {
					className: "ros-quad",
					children: QUADRANTS.map((quadrant) => {
						const items = novelty.neighbors.filter((neighbor) => neighbor.type === quadrant.key);
						return (0, react_jsx_runtime.jsxs)("div", {
							className: `ros-quad-cell is-${quadrant.key.toLowerCase()}${items.length === 0 ? " is-empty" : ""}`,
							children: [(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-quad-head",
								children: [(0, react_jsx_runtime.jsx)("b", { children: quadrant.label }), (0, react_jsx_runtime.jsx)("span", { children: quadrant.note })]
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-quad-dots",
								children: [items.map((item, index) => (0, react_jsx_runtime.jsx)("span", {
									className: "ros-quad-dot",
									title: `${item.ref}：${item.delta}`,
									children: item.ref.replace(/^arxiv:/, "")
								}, `${item.ref}-${String(index)}`)), items.length === 0 ? (0, react_jsx_runtime.jsx)("span", {
									className: "ros-quad-none",
									children: "—"
								}) : null]
							})]
						}, quadrant.key);
					})
				}), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-novelty-counts",
					children: [[
						"A",
						"B",
						"C"
					].map((type) => (0, react_jsx_runtime.jsxs)("span", {
						className: `ros-type is-${type.toLowerCase()}`,
						children: [
							type,
							" ",
							novelty.counts[type]
						]
					}, type)), (0, react_jsx_runtime.jsx)("span", {
						className: "ros-novelty-note",
						children: "横轴：问题是否相同 · 纵轴：方法是否相同。位置由 novelty.md 里每条邻居的 type 决定。"
					})]
				})]
			});
		}
		/** Neighbour rows: what each one forces us to say, and what would kill our delta. */
		function NeighborList({ novelty, literature }) {
			if (novelty.neighbors.length === 0) return null;
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-neighbors-new",
				children: novelty.neighbors.map((neighbor, index) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-neighbor-new",
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor-head",
							children: [
								(0, react_jsx_runtime.jsx)("span", {
									className: `ros-type is-${neighbor.type.toLowerCase()}`,
									children: neighbor.type
								}),
								(0, react_jsx_runtime.jsx)("b", {
									className: "ros-neighbor-ref-new",
									children: referenceLabel(neighbor.ref, literature.entries)
								}),
								(0, react_jsx_runtime.jsx)("code", { children: neighbor.ref })
							]
						}),
						neighbor.solvedBy === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor-line is-blocking",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "为什么已经被解决" }), neighbor.solvedBy]
						}),
						neighbor.blocking === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor-line is-blocking",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "阻断性证据" }), neighbor.blocking]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor-line",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "我们的差别" }), neighbor.delta || "未写"]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-neighbor-line is-falsifier",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "什么能推翻" }), neighbor.falsifier || "未写"]
						})
					]
				}, `${neighbor.ref}-${String(index)}`))
			});
		}
		/**
		* The mechanism, left to right.
		*
		* Rendered only when method.md declares a ```framework block; otherwise the
		* caller shows the section outline. A diagram the file does not contain would
		* be a drawing of my assumptions, not of the project.
		*/
		function FrameworkDiagram({ steps }) {
			if (steps.length === 0) return null;
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-flow",
				role: "img",
				"aria-label": `方法框架，共 ${String(steps.length)} 步`,
				children: steps.map((step, index) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-flow-step",
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-flow-index",
							children: String(index + 1)
						}),
						(0, react_jsx_runtime.jsx)("b", { children: step.label }),
						step.note === void 0 ? null : (0, react_jsx_runtime.jsx)("small", { children: step.note }),
						index < steps.length - 1 ? (0, react_jsx_runtime.jsx)("span", {
							className: "ros-flow-arrow",
							"aria-hidden": "true"
						}) : null
					]
				}, `${step.label}-${String(index)}`))
			});
		}
		/**
		* 方案正文：洞察、挑战/组件、各节摘要。
		*
		* 每个组件必须写"去掉它就失败"的输入；没有反例的组件就是个愿望，所以反例
		* 与组件并排显示。旧版这里是"方法候选阶梯 + 你选的哪个"，那个"选"是决策卡
		* 的一部分，已经不存在了。
		*/
		function PlanSheet({ method }) {
			if (method.claim === void 0 && method.insight === void 0 && method.components.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "plan",
					size: 13
				}), "还没有方案。立题阶段写 plan.md：问题、主张、洞察、挑战与组件。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-method",
				children: [
					method.claim === void 0 ? null : (0, react_jsx_runtime.jsx)("p", {
						className: "ros-route-claim",
						children: method.claim
					}),
					method.insight === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "洞察" }), (0, react_jsx_runtime.jsx)("div", { children: method.insight })]
					}),
					method.components.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-empty-line",
						children: [(0, react_jsx_runtime.jsx)(Icon, {
							name: "alert",
							size: 13
						}), "还没有组件：方案里没有能被反例打中的东西。"]
					}) : (0, react_jsx_runtime.jsx)("ol", {
						className: "ros-ladder",
						children: method.components.map((component) => (0, react_jsx_runtime.jsxs)("li", {
							className: "ros-ladder-row is-chosen",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "ros-ladder-rank",
								children: "组件"
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-ladder-body",
								children: [
									(0, react_jsx_runtime.jsx)("b", { children: component.id }),
									component.motivatedBy === void 0 ? null : (0, react_jsx_runtime.jsxs)("p", { children: ["对应挑战：", component.motivatedBy] }),
									(0, react_jsx_runtime.jsx)("div", {
										className: "ros-ladder-meta",
										children: component.counterexample === void 0 ? (0, react_jsx_runtime.jsx)("span", {
											className: "ros-is-warn",
											children: "缺反例：说不出什么输入能让它失败"
										}) : (0, react_jsx_runtime.jsxs)("span", { children: ["反例 ", component.counterexample] })
									})
								]
							})]
						}, component.id))
					}),
					method.sections.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
						className: "ros-method-sections",
						children: method.sections.map((section) => (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-method-section",
							children: [(0, react_jsx_runtime.jsx)("b", { children: section.title }), (0, react_jsx_runtime.jsx)("p", { children: clamp(section.text, 160) })]
						}, section.title))
					})
				]
			});
		}
		/** Everything a prereg promises, in the order a reader checks it. */
		function PreregSheet({ prereg }) {
			if (prereg.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "plan",
					size: 13
				}), "还没有预注册。计划阶段为每个实验写一份，写好会冻结哈希。"]
			});
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-preregs",
				children: prereg.map((record) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-prereg",
					children: [
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-prereg-head",
							children: [
								(0, react_jsx_runtime.jsx)("b", { children: record.id }),
								record.status === void 0 ? null : (0, react_jsx_runtime.jsx)("span", {
									className: "ros-mini-badge is-pass",
									children: record.status === "approved" ? "已批准" : record.status
								}),
								record.frozen === void 0 ? null : (0, react_jsx_runtime.jsxs)("code", {
									title: "冻结哈希的前 12 位",
									children: ["#", record.frozen]
								})
							]
						}),
						record.question === void 0 ? null : (0, react_jsx_runtime.jsx)("p", {
							className: "ros-prereg-q",
							children: record.question
						}),
						record.hypothesis === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-prereg-line",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "假设" }), record.hypothesis]
						}),
						record.predictions.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-prereg-line",
							children: [(0, react_jsx_runtime.jsx)("span", { children: "可判伪的预测" }), (0, react_jsx_runtime.jsx)("ul", { children: record.predictions.map((prediction) => (0, react_jsx_runtime.jsx)("li", { children: prediction }, prediction)) })]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-prereg-grid",
							children: [
								record.support === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "支持阈值" }), record.support] }),
								record.failure === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "失败阈值" }), record.failure] }),
								record.stop === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "停止条件" }), record.stop] }),
								record.budget === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", { children: [(0, react_jsx_runtime.jsx)("span", { children: "预算" }), record.budget] })
							]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-prereg-foot",
							children: [
								record.baselines.length === 0 ? null : (0, react_jsx_runtime.jsxs)("span", { children: ["基线 ", record.baselines.join(" / ")] }),
								record.metrics.length === 0 ? null : (0, react_jsx_runtime.jsxs)("span", { children: ["指标 ", record.metrics.join(" / ")] }),
								record.dataName === void 0 ? null : (0, react_jsx_runtime.jsxs)("span", { children: [
									"数据 ",
									record.dataName,
									record.dataSize === void 0 ? "" : ` · ${record.dataSize}`
								] })
							]
						})
					]
				}, record.id))
			});
		}
		/** Query → hits → screened → included: the shape of the search, not its file. */
		function SearchFunnel({ literature }) {
			const log = literature.searchLog;
			if (!log.present) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "novelty",
					size: 13
				}), "还没有检索记录（literature/search-log.yaml）。"]
			});
			const steps = [
				{
					label: "检索式",
					value: log.queries
				},
				{
					label: "命中",
					value: log.hits
				},
				{
					label: "粗筛",
					value: log.screened ?? log.hits
				},
				{
					label: "精读",
					value: log.included
				},
				{
					label: "排除",
					value: log.excluded ?? 0
				}
			];
			const max = Math.max(...steps.map((step) => step.value), 1);
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-funnel",
				children: steps.map((step) => (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-funnel-row",
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-funnel-label",
							children: step.label
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-funnel-track",
							children: (0, react_jsx_runtime.jsx)("span", {
								className: `ros-funnel-fill${step.label === "排除" ? " is-muted" : ""}`,
								style: { width: `${Math.max(2, step.value / max * 100)}%` }
							})
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-funnel-value",
							children: step.value
						})
					]
				}, step.label))
			});
		}
		/**
		* Which claim is declared to live in which section.
		*
		* The columns are the labels `paper/claims-map.yaml` itself declares, not the
		* `\section{}` titles: the map is a conceptual index, and a project may label a
		* claim with "experiments" while the heading reads "实验". Labels that match no
		* heading (and no abstract) are reported, because a mapping into a section that
		* does not exist is a defect worth seeing.
		*/
		function PaperCoverage({ paper, state }) {
			const claims = claimRows$1(state);
			if (!paper.texPresent) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "writing",
					size: 13
				}), "还没有 paper/main.tex。"]
			});
			const labels = [];
			for (const entry of paper.claimsMap) for (const section of entry.sections) if (!labels.includes(section)) labels.push(section);
			const headingOf = (label) => {
				const token = label.toLowerCase();
				if (token === "abstract" || token === "摘要") return paper.hasAbstract;
				return paper.sections.some((section) => section.toLowerCase() === token);
			};
			const orphans = labels.filter((label) => !headingOf(label));
			const rows = claims.filter((claim) => (claim.id ?? "") !== "");
			if (labels.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "writing",
					size: 13
				}), "claims-map.yaml 还没有把主张映射到章节。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-coverage",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-coverage-head",
						children: [(0, react_jsx_runtime.jsxs)("span", { children: [
							String(paper.sections.length),
							" 节 · ",
							String(paper.claimsMap.length),
							" 条主张已映射 · ",
							String(labels.length),
							" 个标签"
						] }), (0, react_jsx_runtime.jsx)("span", { children: paper.pdfPresent ? "PDF 已编译" : "PDF 未生成" })]
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-coverage-grid",
						style: { gridTemplateColumns: `minmax(120px, 1fr) repeat(${String(labels.length)}, minmax(0, 1fr))` },
						children: [
							(0, react_jsx_runtime.jsx)("span", { className: "ros-coverage-corner" }),
							labels.map((label) => (0, react_jsx_runtime.jsx)("span", {
								className: `ros-coverage-col${headingOf(label) ? "" : " is-orphan"}`,
								title: headingOf(label) ? "" : "正文里没有对应的 section",
								children: label
							}, label)),
							rows.map((claim) => {
								const mapped = new Set(paper.claimsMap.find((entry) => entry.claim === claim.id)?.sections ?? []);
								return [(0, react_jsx_runtime.jsxs)("span", {
									className: "ros-coverage-row",
									children: [(0, react_jsx_runtime.jsx)("code", { children: claim.id }), (0, react_jsx_runtime.jsx)("span", {
										className: `ros-mini-badge is-${claimTone$1(claim.status)}`,
										children: claimStatusLabel(claim.status)
									})]
								}, `${claim.id ?? ""}-label`), ...labels.map((label) => (0, react_jsx_runtime.jsx)("span", {
									className: `ros-coverage-cell${mapped.has(label) ? " is-hit" : ""}`,
									title: mapped.has(label) ? `${claim.id} 声明出现在「${label}」` : ""
								}, `${claim.id ?? ""}-${label}`))];
							})
						]
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-coverage-foot",
						children: [
							"行是主张，列是 claims-map 声明的章节标签。标签只说明「写在那一节」，不说明它被支持。",
							" ",
							"正文标题：",
							paper.sections.length === 0 ? "（没有 section）" : paper.sections.join(" · "),
							orphans.length === 0 ? "" : ` —— ${orphans.join("、")} 在正文里找不到对应章节。`
						]
					})
				]
			});
		}
		/** Figures with the caption the paper gives them, falling back to the file name. */
		function FigureWall({ files, paper, imageSrc, onFile }) {
			const images = files.filter((file) => /\.(png|jpe?g|webp|gif|svg)$/i.test(file.path));
			if (images.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "image",
					size: 13
				}), "还没有图。实验出图或论文插图后会出现在这里，并带上图注。"]
			});
			const stem = (value) => (value.split("/").filter(Boolean).at(-1) ?? value).replace(/\.[a-z0-9]+$/i, "");
			const captionOf = (path) => {
				const found = paper.figures.find((figure) => stem(figure.path) === stem(path) || figure.path === path);
				return found?.caption === "" ? void 0 : found?.caption;
			};
			return (0, react_jsx_runtime.jsx)("div", {
				className: "ros-wall",
				children: images.map((file) => {
					const caption = captionOf(file.path);
					return (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: "ros-wall-card",
						onClick: () => {
							onFile(file);
						},
						title: file.path,
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: "ros-wall-img",
							children: (0, react_jsx_runtime.jsx)("img", {
								src: imageSrc(file),
								alt: artifactLabel(file.path),
								loading: "lazy"
							})
						}), (0, react_jsx_runtime.jsxs)("span", {
							className: "ros-wall-body",
							children: [(0, react_jsx_runtime.jsx)("span", {
								className: "ros-wall-title",
								children: file.path.split("/").filter(Boolean).at(-1) ?? file.path
							}), (0, react_jsx_runtime.jsx)("span", {
								className: "ros-wall-caption",
								children: caption ?? "还没有图注"
							})]
						})]
					}, file.path);
				})
			});
		}
		/** Every reviewer issue against the response that claims to answer it. */
		function ReviewMatrix({ review }) {
			if (review.items.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "rebuttal",
					size: 13
				}), "这一轮还没有逐条问题。"]
			});
			const tone = review.verdict === "PASS" ? "pass" : review.verdict === "FAIL" ? "fail" : "pending";
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-review",
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-review-head",
						children: [(0, react_jsx_runtime.jsxs)("span", {
							className: `ros-mini-badge is-${tone}`,
							children: ["评审 ", review.verdict ?? "未定"]
						}), (0, react_jsx_runtime.jsxs)("span", { children: [
							review.round,
							" · ",
							String(review.roles.length),
							" 位评审 · ",
							String(review.answered),
							"/",
							String(review.items.length),
							" 条已回应"
						] })]
					}),
					review.roles.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
						className: "ros-review-roles",
						children: review.roles.map((role) => (0, react_jsx_runtime.jsxs)("span", {
							className: "ros-review-role",
							children: [role.role, (0, react_jsx_runtime.jsx)("b", { children: role.score === void 0 ? role.verdict : `${role.verdict} · ${String(role.score)}/10` })]
						}, role.role))
					}),
					review.objection === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-review-objection",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "最强反对意见" }), review.objection]
					}),
					(0, react_jsx_runtime.jsx)("div", {
						className: "ros-review-rows",
						children: review.items.map((item) => (0, react_jsx_runtime.jsxs)("div", {
							className: `ros-review-row${item.response === void 0 ? " is-open" : ""}`,
							children: [
								(0, react_jsx_runtime.jsx)("span", {
									className: "ros-review-id",
									children: item.id
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: `ros-review-sev is-${item.severity}`,
									children: item.severity === "major" ? "主要" : "次要"
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-review-text",
									children: [(0, react_jsx_runtime.jsx)("b", { children: item.text }), (0, react_jsx_runtime.jsx)("p", { children: item.response ?? "还没有回应" })]
								}),
								(0, react_jsx_runtime.jsx)("span", {
									className: `ros-review-state is-${item.response === void 0 ? "open" : "done"}`,
									children: item.response === void 0 ? "未回应" : item.action ?? "已回应"
								})
							]
						}, item.id))
					})
				]
			});
		}
		/** What the survey actually established: problem, baselines, metrics, open anomaly. */
		function SurveyBrief({ survey, literature }) {
			if (survey.problem === void 0 && survey.baselines.length === 0 && survey.unexplained.length === 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "survey",
					size: 13
				}), "还没有调研记录（literature/survey.md 的 frontmatter）。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-brief",
				children: [
					survey.problem === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "要解决的问题" }), (0, react_jsx_runtime.jsx)("div", { children: survey.problem })]
					}),
					survey.baselines.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "必须打赢的基线" }), (0, react_jsx_runtime.jsx)("div", {
							className: "ros-brief-list",
							children: survey.baselines.map((item) => (0, react_jsx_runtime.jsx)("span", {
								className: "ros-brief-tag",
								children: item
							}, item))
						})]
					}),
					survey.metrics.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "报哪些指标" }), (0, react_jsx_runtime.jsx)("div", {
							className: "ros-brief-list",
							children: survey.metrics.map((item) => (0, react_jsx_runtime.jsx)("span", {
								className: "ros-brief-tag",
								children: item
							}, item))
						})]
					}),
					survey.unexplained.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "还没解释的现象" }), (0, react_jsx_runtime.jsx)("div", { children: survey.unexplained.map((item) => (0, react_jsx_runtime.jsx)("p", {
							className: "ros-brief-para",
							children: item
						}, item)) })]
					}),
					survey.transfers.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "可移植到哪里" }), (0, react_jsx_runtime.jsx)("div", {
							className: "ros-brief-list",
							children: survey.transfers.map((item) => (0, react_jsx_runtime.jsx)("span", {
								className: "ros-brief-tag",
								children: item
							}, item))
						})]
					}),
					literature.queries.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "检索过的词" }), (0, react_jsx_runtime.jsx)("div", {
							className: "ros-brief-list",
							children: literature.queries.map((query) => (0, react_jsx_runtime.jsx)("code", {
								className: "ros-quad-dot",
								children: query
							}, query))
						})]
					})
				]
			});
		}
		/**
		* 方案梗概：我们主张什么、什么会让我们停。
		*
		* 数据来自 plan.md（旧项目还有 route-card.md，读的时候优先旧文件）。它曾经是
		* "决策面"，现在只是方案的第一屏。
		*/
		function RouteCard({ route }) {
			if (route.claim === void 0 && route.problem === void 0) return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-empty-line",
				children: [(0, react_jsx_runtime.jsx)(Icon, {
					name: "idea",
					size: 13
				}), "还没有方案。立题阶段写 plan.md：问题、主张、判据与预算。"]
			});
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-brief",
				children: [
					route.claim === void 0 ? null : (0, react_jsx_runtime.jsx)("p", {
						className: "ros-route-claim",
						children: route.claim
					}),
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-route-grid",
						children: [
							route.support === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "成立的门槛" }), (0, react_jsx_runtime.jsx)("b", { children: route.support })]
							}),
							route.failure === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "失败的门槛" }), (0, react_jsx_runtime.jsx)("b", { children: route.failure })]
							}),
							route.stop === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "什么时候停" }), (0, react_jsx_runtime.jsx)("b", { children: route.stop })]
							}),
							route.budget === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "预算" }), (0, react_jsx_runtime.jsx)("b", { children: route.budget })]
							}),
							route.weeks === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "时间盒" }), (0, react_jsx_runtime.jsxs)("b", { children: [(0, react_jsx_runtime.jsxs)("span", {
									className: "ros-route-weeks",
									children: [route.weeks, " 周"]
								}), route.midGate === void 0 ? "" : ` · ${route.midGate}`] })]
							}),
							route.falsifier === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "什么能推翻它" }), (0, react_jsx_runtime.jsx)("b", { children: route.falsifier })]
							}),
							route.delta === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "相对已有的增量" }), (0, react_jsx_runtime.jsx)("b", { children: route.delta })]
							}),
							route.objection === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "最强反对意见" }), (0, react_jsx_runtime.jsx)("b", { children: route.objection })]
							}),
							route.cheapestTest === void 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-route-cell",
								children: [(0, react_jsx_runtime.jsx)("span", { children: "最便宜的检验" }), (0, react_jsx_runtime.jsx)("b", { children: route.cheapestTest })]
							})
						]
					}),
					route.assumptions.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
						className: "ros-brief-row",
						children: [(0, react_jsx_runtime.jsx)("span", { children: "依赖的用户假设" }), (0, react_jsx_runtime.jsx)("div", {
							className: "ros-brief-list",
							children: route.assumptions.map((item) => (0, react_jsx_runtime.jsx)("span", {
								className: "ros-brief-tag",
								children: item
							}, item))
						})]
					})
				]
			});
		}
		// lib/types/client/viewState.js
		/**
		* View state: the only thing the browser may keep that the framework does not.
		*
		* Card order and a short note per card are display preferences, not research
		* conclusions, so they live in `localStorage` and never touch the project
		* directory. Anything that changes a conclusion goes through the session.
		*/
		const EMPTY_VIEW = {
			order: [],
			notes: {}
		};
		function storageKey(workspaceId) {
			return `ros.view.${workspaceId}`;
		}
		function sanitize(value) {
			if (typeof value !== "object" || value === null) return EMPTY_VIEW;
			const record = value;
			const order = Array.isArray(record.order) ? record.order.filter((item) => typeof item === "string" && item !== "") : [];
			const notes = {};
			if (typeof record.notes === "object" && record.notes !== null && !Array.isArray(record.notes)) {
				for (const [key, text] of Object.entries(record.notes)) if (typeof text === "string" && text !== "") notes[key] = text;
			}
			return {
				order,
				notes
			};
		}
		function loadViewState(workspaceId) {
			if (typeof window === "undefined" || workspaceId === "") return EMPTY_VIEW;
			try {
				const raw = window.localStorage.getItem(storageKey(workspaceId));
				return raw === null ? EMPTY_VIEW : sanitize(JSON.parse(raw));
			} catch {
				return EMPTY_VIEW;
			}
		}
		function saveViewState(workspaceId, state) {
			if (typeof window === "undefined" || workspaceId === "") return;
			try {
				window.localStorage.setItem(storageKey(workspaceId), JSON.stringify(state));
			} catch {}
		}
		/**
		* Apply a saved order to the ids actually present. Unknown ids are dropped and
		* missing ids are appended, so a renamed card never disappears from the page.
		*/
		function applyOrder(order, ids) {
			const known = new Set(ids);
			const head = order.filter((id) => known.has(id));
			const seen = new Set(head);
			return [...head, ...ids.filter((id) => !seen.has(id))];
		}
		/** Move one id to the position of another, keeping the rest in place. */
		function moveBefore(order, id, target) {
			if (id === target) return [...order];
			const next = order.filter((item) => item !== id);
			const at = next.indexOf(target);
			if (at < 0) return [...order.filter((item) => item !== id), id];
			next.splice(at, 0, id);
			return next;
		}
		/**
		* A do-nothing api for callers that render without a workspace (tests, a
		* server-rendered shell). Reads return empty, writes are dropped.
		*/
		const NOOP_VIEW = {
			order: (ids) => [...ids],
			note: () => "",
			setNote: () => void 0,
			move: () => void 0,
			reset: () => void 0
		};
		/** One workspace's view state, persisted on every change. */
		function useViewState(workspaceId) {
			const [state, setState] = (0, react.useState)(() => loadViewState(workspaceId));
			(0, react.useEffect)(() => {
				setState(loadViewState(workspaceId));
			}, [workspaceId]);
			const commit = (0, react.useCallback)((next) => {
				setState(next);
				saveViewState(workspaceId, next);
			}, [workspaceId]);
			return (0, react.useMemo)(() => ({
				order: (ids) => applyOrder(state.order, ids),
				note: (id) => state.notes[id] ?? "",
				setNote: (id, text) => {
					const notes = { ...state.notes };
					if (text.trim() === "") delete notes[id];
					else notes[id] = text;
					commit({
						order: state.order,
						notes
					});
				},
				move: (id, target) => {
					const current = applyOrder(state.order, [id, target]);
					commit({
						order: moveBefore(current, id, target),
						notes: state.notes
					});
				},
				reset: () => {
					commit(EMPTY_VIEW);
				}
			}), [commit, state]);
		}
		// lib/types/client/Panel.js
		const STAGE_ORDER = [
			"frame",
			"prove",
			"present"
		];
		const STAGE_LABELS = {
			frame: "立题",
			prove: "实证",
			present: "成稿"
		};
		const STAGE_HINTS = {
			frame: "把问题、主张、洞察、挑战与组件写进一版方案；对照卡要引到原文，账本里每条都要能查。",
			prove: "按预注册执行，保留全部原始结果、失败和成本；每个数字进冻结表，判决写归因。",
			present: "先补齐主张与章节的映射，再写正文；评审意见逐条回应，图与引用先核对。"
		};
		const STAGE_SKILL = {
			frame: "ros-frame",
			prove: "ros-prove",
			present: "ros-present"
		};
		const STAGE_ICONS = {
			frame: "plan",
			prove: "experiment",
			present: "writing"
		};
		function asText(value, fallback = "") {
			return typeof value === "string" && value.length > 0 ? value : fallback;
		}
		function stageLabel(stage) {
			return STAGE_LABELS[stage] ?? stage;
		}
		function reportFor(state, stage) {
			if (state === null) return void 0;
			return (state.stageReports ?? []).find((report) => report.stage === stage) ?? (state.gate.stage === stage ? state.gate : void 0);
		}
		function dotClass(report, current) {
			if (report?.pass === true) return "is-pass";
			if (current) return "is-fail";
			return "";
		}
		function formatBytes(value) {
			if (typeof value !== "number") return "";
			if (value < 1024) return `${String(value)} B`;
			if (value < 1048576) return `${(value / 1024).toFixed(1)} KB`;
			return `${(value / 1024 / 1024).toFixed(1)} MB`;
		}
		function basename(path) {
			const at = path.lastIndexOf("/");
			return at < 0 ? path : path.slice(at + 1);
		}
		function nextStageOf(stage) {
			const index = STAGE_ORDER.indexOf(stage);
			return index >= 0 && index < STAGE_ORDER.length - 1 ? STAGE_ORDER[index + 1] : void 0;
		}
		async function copyText(text) {
			try {
				await navigator.clipboard.writeText(text);
				return true;
			} catch {}
			try {
				const area = document.createElement("textarea");
				area.value = text;
				area.setAttribute("readonly", "");
				area.style.position = "fixed";
				area.style.opacity = "0";
				document.body.appendChild(area);
				area.select();
				const ok = document.execCommand("copy");
				area.remove();
				return ok;
			} catch {
				return false;
			}
		}
		function claimRows(state) {
			const raw = state.claims;
			if (raw === null || typeof raw !== "object") return [];
			const list = raw.claims;
			return Array.isArray(list) ? list.filter((item) => typeof item === "object" && item !== null) : [];
		}
		/**
		* V3 removed the long "copy the advance prompt" flow: the kernel injects the
		* project, stage and gate through `research_skill_start`, so the human only
		* needs a short command. This returns exactly that.
		*/
		function buildPrompt(_root, _projectId, stage, _report) {
			return `用 ${STAGE_SKILL[stage] ?? "ros"} 继续`;
		}
		function buildOtherPrompt(_root, _projectId, _state) {
			return "用 ros 整理“其他”页";
		}
		function currentSessionId() {
			try {
				const raw = window.localStorage.getItem("dsh.sessions.current");
				if (raw === null) return "";
				const value = JSON.parse(raw);
				if (value !== null && typeof value === "object" && typeof value.sessionId === "string") return value.sessionId;
				return typeof value === "string" ? value : "";
			} catch {
				return "";
			}
		}
		function ArtifactRow({ file, onFile }) {
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-atrow",
				title: file.path,
				children: [
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-artifact-status",
						children: (0, react_jsx_runtime.jsx)(Icon, {
							name: "file",
							size: 13
						})
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-atrow-path",
						children: artifactLabel(file.path)
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-atrow-size",
						children: artifactDescription(file.path)
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-atrow-state",
						children: "就绪"
					}),
					(0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: "ros-atrow-action",
						onClick: () => {
							onFile(file);
						},
						children: "预览"
					})
				]
			});
		}
		function PatternGroup({ pattern, exists, files, onFile }) {
			if (!pattern.includes("*")) {
				const file = files[0];
				if (file === void 0) return (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-atrow is-missing",
					title: pattern,
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-artifact-status is-missing",
							children: (0, react_jsx_runtime.jsx)(Icon, {
								name: "alert",
								size: 13
							})
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-path",
							children: artifactLabel(pattern)
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-size",
							children: artifactDescription(pattern)
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-state is-missing",
							children: "缺失"
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-action is-off",
							children: "—"
						})
					]
				});
				return (0, react_jsx_runtime.jsx)(ArtifactRow, {
					file,
					onFile
				});
			}
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-atgroup",
				children: [(0, react_jsx_runtime.jsxs)("div", {
					className: `ros-atrow is-head${exists ? "" : " is-missing"}`,
					title: pattern,
					children: [
						(0, react_jsx_runtime.jsx)("span", {
							className: `ros-artifact-status${exists ? "" : " is-missing"}`,
							children: (0, react_jsx_runtime.jsx)(Icon, {
								name: exists ? "check" : "alert",
								size: 13
							})
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-path",
							children: artifactLabel(pattern)
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-size",
							children: files.length > 0 ? `${String(files.length)} 个文件` : "还没有"
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: `ros-atrow-state${exists ? "" : " is-missing"}`,
							children: files.length > 0 ? "就绪" : "缺失"
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-atrow-action is-off",
							children: "—"
						})
					]
				}), files.map((file) => (0, react_jsx_runtime.jsx)(ArtifactRow, {
					file,
					onFile
				}, file.path))]
			});
		}
		/**
		* A card the human may move and annotate. Both are view state: they live in
		* localStorage and never reach the project directory.
		*/
		function MovableCard({ id, span, view, children }) {
			const [dragging, setDragging] = (0, react.useState)(false);
			const [editing, setEditing] = (0, react.useState)(false);
			const [draft, setDraft] = (0, react.useState)(() => view.note(id));
			const note = view.note(id);
			return (0, react_jsx_runtime.jsxs)("section", {
				className: `ros-movable ${span}${dragging ? " is-dragging" : ""}`,
				draggable: true,
				onDragStart: (event) => {
					setDragging(true);
					event.dataTransfer.setData("text/ros-card", id);
					event.dataTransfer.effectAllowed = "move";
				},
				onDragEnd: () => {
					setDragging(false);
				},
				onDragOver: (event) => {
					event.preventDefault();
				},
				onDrop: (event) => {
					const source = event.dataTransfer.getData("text/ros-card");
					if (source !== "") view.move(source, id);
				},
				children: [
					(0, react_jsx_runtime.jsxs)("div", {
						className: "ros-movable-bar",
						children: [(0, react_jsx_runtime.jsx)("span", {
							className: "ros-movable-handle",
							title: "拖动排序",
							children: "⠿"
						}), (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "ros-link-btn",
							onClick: () => {
								setEditing((value) => !value);
								setDraft(note);
							},
							children: note === "" ? "加备注" : "改备注"
						})]
					}),
					editing ? (0, react_jsx_runtime.jsx)("input", {
						className: "ros-input ros-movable-note",
						autoFocus: true,
						value: draft,
						placeholder: "这条只存在本机浏览器，不写入项目",
						onChange: (event) => {
							setDraft(event.target.value);
						},
						onBlur: () => {
							view.setNote(id, draft);
							setEditing(false);
						},
						onKeyDown: (event) => {
							if (event.key === "Enter") {
								view.setNote(id, draft);
								setEditing(false);
							}
							if (event.key === "Escape") setEditing(false);
						}
					}) : null,
					note !== "" && !editing ? (0, react_jsx_runtime.jsx)("p", {
						className: "ros-movable-note-text",
						children: note
					}) : null,
					children
				]
			});
		}
		function Overview({ state, currentStage, currentReport, workspaceId, projectId, onFile, onCopyPrompt, view = NOOP_VIEW, initialTab = "overview", imageSrc }) {
			const [tab, setTab] = (0, react.useState)(initialTab);
			const files = state.files ?? [];
			const claims = claimRows(state);
			const digest = digestOf(state);
			const images = imageFiles(files);
			const srcOf = imageSrc ?? assetSrc(workspaceId, projectId);
			const rows = (currentReport?.required ?? []).length > 0 ? currentReport?.required ?? [] : state.artifacts.map((artifact) => artifact.path);
			const tabs = [
				{
					id: "overview",
					label: "主线",
					icon: "overview"
				},
				{
					id: "evidence",
					label: "证据",
					icon: "idea",
					count: claims.length
				},
				{
					id: "experiments",
					label: "实验",
					icon: "experiment",
					count: state.experiments.length
				},
				{
					id: "literature",
					label: "文献",
					icon: "novelty",
					count: state.literature.entries.length + state.literature.neighbors.length
				},
				{
					id: "process",
					label: "过程",
					icon: "survey",
					count: state.timeline.total
				}
			];
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-page",
				children: [
					(0, react_jsx_runtime.jsx)(Spine, { state }),
					(0, react_jsx_runtime.jsxs)("section", {
						className: "ros-section",
						children: [
							(0, react_jsx_runtime.jsx)(ViewTabs, {
								tabs,
								active: tab,
								onChange: setTab
							}),
							tab === "overview" ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-overview-grid",
								children: [
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "claims",
										span: "ros-span-7",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "主张 × 证据",
											count: `${String(claims.length)} 条主张`,
											className: "ros-card-flat",
											action: (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												className: "ros-link-btn",
												onClick: () => {
													setTab("evidence");
												},
												children: ["全部证据", (0, react_jsx_runtime.jsx)(Icon, {
													name: "chevron",
													size: 11
												})]
											}),
											children: (0, react_jsx_runtime.jsx)(ClaimMatrix, { state })
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "metrics",
										span: "ros-span-5",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "我们 vs 基线",
											count: `${String(digest.baselines.length)} 组`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(BaselineBars, {
												pairs: digest.baselines,
												experiments: state.experiments
											})
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "figures",
										span: "ros-span-7",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "图与图注",
											count: `${String(images.length)} 张`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(FigureWall, {
												files,
												paper: digest.paper,
												imageSrc: srcOf,
												onFile
											})
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "plan",
										span: "ros-span-5",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "方案版本与待重签项",
											count: state.plan.version === null ? "没有版本号" : `p v${String(state.plan.version)}`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(PlanPanel, {
												plan: state.plan,
												stale: state.gate.stale
											})
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "comparisons",
										span: "ros-span-7",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "对照覆盖",
											count: `${String(state.comparisons.length)} 张卡`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(ComparisonCoveragePanel, {
												comparisons: state.comparisons,
												coverage: state.gate.comparisons
											})
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "rulings",
										span: "ros-span-6",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "裁决账（只读）",
											count: `${String(state.rulings.count)} 条`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(RulingsPanel, { rulings: state.rulings })
										})
									}),
									(0, react_jsx_runtime.jsx)(MovableCard, {
										id: "lessons",
										span: "ros-span-6",
										view,
										children: (0, react_jsx_runtime.jsx)(PanelCard, {
											title: "教训账（只读）",
											count: `${String(state.lessons.count)} 条`,
											className: "ros-card-flat",
											children: (0, react_jsx_runtime.jsx)(LessonsPanel, { lessons: state.lessons })
										})
									})
								]
							}) : null,
							tab === "evidence" ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-stack-tight",
								children: [
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "主张 × 证据",
										count: `${String(claims.length)} 条`,
										children: (0, react_jsx_runtime.jsx)(ClaimMatrix, {
											state,
											limit: 24
										})
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "每条主张的判决条件",
										count: "推翻它需要什么",
										children: (0, react_jsx_runtime.jsx)(EvidenceTree, {
											claims,
											experiments: state.experiments
										})
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "证据关系",
										count: "主张 → 实验 / 文献",
										children: (0, react_jsx_runtime.jsx)(EvidenceGraphPanel, {
											claims,
											experiments: state.experiments
										})
									})
								]
							}) : null,
							tab === "experiments" ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-stack-tight",
								children: [
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "我们 vs 基线",
										count: `${String(digest.baselines.length)} 组成对比较`,
										children: (0, react_jsx_runtime.jsx)(BaselineBars, {
											pairs: digest.baselines,
											experiments: state.experiments
										})
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "逐折离散度",
										count: `${String(state.experiments.length)} 个实验`,
										children: (0, react_jsx_runtime.jsx)(FoldStrips, { experiments: state.experiments })
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "实验与判决",
										count: `${String(state.experiments.length)} 个`,
										children: (0, react_jsx_runtime.jsx)(ExperimentsPanel, { experiments: state.experiments })
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "全部指标",
										count: "来自 results.json",
										children: (0, react_jsx_runtime.jsx)(MetricTable, { experiments: state.experiments })
									})
								]
							}) : null,
							tab === "literature" ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-stack-tight",
								children: [
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "检索漏斗",
										count: `${String(state.literature.searchLog.queries)} 条检索式`,
										children: (0, react_jsx_runtime.jsx)(SearchFunnel, { literature: state.literature })
									}),
									(0, react_jsx_runtime.jsxs)(PanelCard, {
										title: "增量定位",
										count: `${String(digest.novelty.neighbors.length)} 个最近邻`,
										children: [(0, react_jsx_runtime.jsx)(NoveltyMap, { novelty: digest.novelty }), (0, react_jsx_runtime.jsx)(NeighborList, {
											novelty: digest.novelty,
											literature: state.literature
										})]
									}),
									(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "文献与引用",
										count: `${String(state.literature.bib.entries)} 条参考文献`,
										children: (0, react_jsx_runtime.jsx)(LiteraturePanel, { literature: state.literature })
									})
								]
							}) : null,
							tab === "process" ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-stack-tight",
								children: [(0, react_jsx_runtime.jsx)(PanelCard, {
									title: "最近发生",
									count: `${String(state.timeline.total)} 条`,
									children: (0, react_jsx_runtime.jsx)(TimelineFeed, {
										events: state.timeline.events,
										limit: 40,
										total: state.timeline.total
									})
								}), (0, react_jsx_runtime.jsxs)("div", {
									className: "ros-two-col",
									children: [(0, react_jsx_runtime.jsx)(PanelCard, {
										title: "核对",
										count: `${String(state.audit.errors.length)} 错误 · ${String(state.audit.warnings.length)} 提醒`,
										children: (0, react_jsx_runtime.jsx)(AuditPanel, {
											state,
											onFile
										})
									}), (0, react_jsx_runtime.jsx)(PanelCard, {
										title: "活动分布",
										count: "按事件类型",
										children: (0, react_jsx_runtime.jsx)(ActivityPanel, { state })
									})]
								})]
							}) : null
						]
					}),
					(0, react_jsx_runtime.jsxs)("details", {
						className: "ros-details",
						children: [
							(0, react_jsx_runtime.jsx)("summary", { children: "本阶段材料与技术路径" }),
							(0, react_jsx_runtime.jsx)("p", { children: "主界面只显示人类名称；下面是内核使用的契约路径，排错时再看。" }),
							(0, react_jsx_runtime.jsxs)("div", {
								className: "ros-atable",
								children: [(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-athead",
									children: [
										(0, react_jsx_runtime.jsx)("span", { children: "材料" }),
										(0, react_jsx_runtime.jsx)("span", { children: "说明" }),
										(0, react_jsx_runtime.jsx)("span", { children: "状态" }),
										(0, react_jsx_runtime.jsx)("span", { children: "操作" })
									]
								}), rows.map((pattern) => {
									const exists = state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true;
									return (0, react_jsx_runtime.jsx)(PatternGroup, {
										pattern,
										exists,
										files: files.filter((file) => file.pattern === pattern),
										onFile
									}, pattern);
								})]
							})
						]
					})
				]
			});
		}
		/** Default asset URL for a project file, shared by the grid and the stage pages. */
		function assetSrc(workspaceId, projectId) {
			return (file) => `/research-os/asset?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(file.path)}`;
		}
		function StageView({ state, stage, report, workspaceId, projectId, onFile, onCopyPrompt, onCopyLine = () => void 0, imageSrc }) {
			const files = state.files ?? [];
			const digest = digestOf(state);
			const srcOf = imageSrc ?? assetSrc(workspaceId, projectId);
			const stageIndex = STAGE_ORDER.indexOf(stage);
			const hint = STAGE_HINTS[stage] ?? "";
			const materialRequired = stageMaterials(report?.required ?? []);
			const present = materialRequired.filter((pattern) => state.artifacts.find((artifact) => artifact.path === pattern)?.exists === true).length;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-page",
				children: [
					(0, react_jsx_runtime.jsx)("header", {
						className: "ros-page-head",
						children: (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-page-head-main",
							children: [(0, react_jsx_runtime.jsxs)("h2", {
								className: "ros-page-head-title",
								children: [
									(0, react_jsx_runtime.jsx)("span", {
										className: "ros-stage-mark",
										children: (0, react_jsx_runtime.jsx)(Icon, {
											name: STAGE_ICONS[stage] ?? "file",
											size: 15
										})
									}),
									stageLabel(stage),
									(0, react_jsx_runtime.jsxs)("span", {
										className: "ros-page-head-index",
										children: [
											"第 ",
											String(Math.max(1, stageIndex + 1)),
											" / ",
											String(STAGE_ORDER.length),
											" 步"
										]
									})
								]
							}), (0, react_jsx_runtime.jsx)("p", {
								className: "ros-page-head-question",
								children: hint
							})]
						})
					}),
					stage === "frame" ? (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "方案：主张、洞察、挑战与组件",
							count: digest.method.version === void 0 ? "来自 plan.md" : `plan.md v${String(digest.method.version)}`,
							children: (0, react_jsx_runtime.jsx)(PlanSheet, { method: digest.method })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "判据、预算、什么时候停",
							count: "来自 plan.md 的 frontmatter",
							children: (0, react_jsx_runtime.jsx)(RouteCard, { route: digest.route })
						}),
						digest.method.framework.length === 0 ? null : (0, react_jsx_runtime.jsx)(PanelCard, {
							title: "方案里的流程",
							count: `${String(digest.method.framework.length)} 步`,
							children: (0, react_jsx_runtime.jsx)(FrameworkDiagram, { steps: digest.method.framework })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "主张账本",
							count: `${String(claimRows(state).length)} 条主张`,
							children: (0, react_jsx_runtime.jsx)(ClaimMatrix, {
								state,
								limit: 24
							})
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "对照覆盖",
							count: `${String(state.comparisons.length)} 张卡`,
							children: (0, react_jsx_runtime.jsx)(ComparisonCoveragePanel, {
								comparisons: state.comparisons,
								coverage: report?.comparisons ?? []
							})
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-two-col",
							children: [(0, react_jsx_runtime.jsx)(PanelCard, {
								title: "裁决账（只读）",
								count: `${String(state.rulings.count)} 条`,
								children: (0, react_jsx_runtime.jsx)(RulingsPanel, { rulings: state.rulings })
							}), (0, react_jsx_runtime.jsx)(PanelCard, {
								title: "教训账（只读）",
								count: `${String(state.lessons.count)} 条`,
								children: (0, react_jsx_runtime.jsx)(LessonsPanel, { lessons: state.lessons })
							})]
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "方案版本与待重签项",
							count: state.plan.version === null ? "没有版本号" : `v${String(state.plan.version)}`,
							children: (0, react_jsx_runtime.jsx)(PlanPanel, {
								plan: state.plan,
								stale: report?.stale ?? []
							})
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "调研结论：基线、指标、还没解释的现象",
							count: "来自 literature/survey.md",
							children: (0, react_jsx_runtime.jsx)(SurveyBrief, {
								survey: digest.survey,
								literature: state.literature
							})
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "增量定位",
							count: `${String(digest.novelty.neighbors.length)} 个最近邻`,
							children: (0, react_jsx_runtime.jsx)(NoveltyMap, { novelty: digest.novelty })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "检索漏斗",
							count: `${String(state.literature.searchLog.hits)} 条命中`,
							children: (0, react_jsx_runtime.jsx)(SearchFunnel, { literature: state.literature })
						})
					] }) : null,
					stage === "prove" ? (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "跑之前先冻结：预注册",
							count: `${String(digest.prereg.length)} 个实验`,
							children: (0, react_jsx_runtime.jsx)(PreregSheet, { prereg: digest.prereg })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "我们 vs 基线",
							count: `${String(digest.baselines.length)} 组成对比较`,
							children: (0, react_jsx_runtime.jsx)(BaselineBars, {
								pairs: digest.baselines,
								experiments: state.experiments
							})
						}),
						digest.baselines.length === 0 ? null : (0, react_jsx_runtime.jsx)(PanelCard, {
							title: "逐折离散度",
							count: "每一折都是一个点",
							children: (0, react_jsx_runtime.jsx)(FoldStrips, { experiments: state.experiments })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "每个实验的判决",
							count: `${String(state.experiments.length)} 个`,
							children: (0, react_jsx_runtime.jsx)(ExperimentsPanel, { experiments: state.experiments })
						})
					] }) : null,
					stage === "present" ? (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "论文结构：每条主张落在哪一节",
							count: `${String(digest.paper.sections.length)} 节`,
							children: (0, react_jsx_runtime.jsx)(PaperCoverage, {
								paper: digest.paper,
								state
							})
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "审稿与逐条回应",
							count: digest.review === null ? "还没有评审" : `${String(digest.review.items.length)} 条问题`,
							children: digest.review === null ? (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-empty-line",
								children: [(0, react_jsx_runtime.jsx)(Icon, {
									name: "rebuttal",
									size: 13
								}), "还没有 reviews/。评审结果进来后会在这里逐条对照回应。"]
							}) : (0, react_jsx_runtime.jsx)(ReviewMatrix, { review: digest.review })
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "图与图注",
							count: `${String(digest.paper.figures.length)} 张有图注`,
							children: (0, react_jsx_runtime.jsx)(FigureWall, {
								files,
								paper: digest.paper,
								imageSrc: srcOf,
								onFile
							})
						}),
						(0, react_jsx_runtime.jsx)(PanelCard, {
							title: "写进论文的数字",
							count: "来自 results.json",
							children: (0, react_jsx_runtime.jsx)(BaselineBars, {
								pairs: digest.baselines,
								experiments: state.experiments
							})
						})
					] }) : null,
					(0, react_jsx_runtime.jsx)(GateStrip, {
						state,
						stage,
						report,
						present,
						total: materialRequired.length,
						onFile,
						onCopyPrompt,
						onCopyLine
					}),
					(0, react_jsx_runtime.jsxs)("details", {
						className: "ros-details",
						children: [
							(0, react_jsx_runtime.jsx)("summary", { children: "本阶段规则与产出说明" }),
							(0, react_jsx_runtime.jsx)("p", { children: hint }),
							(0, react_jsx_runtime.jsx)("p", { children: "门禁只检查材料齐不齐、文件之间对不对得上。它判不了研究成立与否：看到「手续齐全」只说明这一段的纸面工作做完了。后续阶段的材料会列出来，但不挡本段。" }),
							(0, react_jsx_runtime.jsxs)("p", { children: [
								"阶段只有人类能移动：通过敲 ",
								(0, react_jsx_runtime.jsx)("code", { children: passCommand() }),
								"，回退敲 ",
								(0, react_jsx_runtime.jsxs)("code", { children: [backCommand(), "<理由>"] }),
								"。回退只移动阶段，不改方案版本；改方案就在当前阶段写 ",
								(0, react_jsx_runtime.jsx)("code", { children: "plan.md" }),
								"，版本由写入通道加一。"
							] })
						]
					})
				]
			});
		}
		/**
		* The gate, demoted to one line.
		*
		* A checklist of finished files is the least valuable thing on the page: it
		* says "we have files", not "we found something". It stays one click away for
		* the moment a stage will not advance.
		*/
		function GateStrip({ state, stage, report, present, total, onFile, onCopyPrompt, onCopyLine }) {
			const pass = report?.pass === true;
			const missing = report?.missing ?? [];
			const auditErrors = report?.audit.errors ?? [];
			const later = report?.later ?? [];
			const behind = report?.behind ?? [];
			const failedSchemas = (report?.schemas ?? []).filter((schema) => !schema.ok);
			const stale = report?.stale ?? [];
			const uncovered = (report?.comparisons ?? []).filter((slot) => !slot.covered);
			const blockers = missing.length + auditErrors.length + failedSchemas.length + stale.length + uncovered.length;
			const next = nextStageOf(stage);
			return (0, react_jsx_runtime.jsxs)("section", {
				className: `ros-gate-strip is-${pass ? "pass" : "blocked"}`,
				children: [(0, react_jsx_runtime.jsxs)("div", {
					className: "ros-gate-summary",
					children: [
						(0, react_jsx_runtime.jsx)(Icon, {
							name: pass ? "check" : "alert",
							size: 13
						}),
						(0, react_jsx_runtime.jsx)("b", { children: pass ? "手续齐全（不判研究）" : "手续不全" }),
						(0, react_jsx_runtime.jsxs)("span", { children: [
							present,
							"/",
							total,
							" 项材料"
						] }),
						(0, react_jsx_runtime.jsx)("span", { children: blockers === 0 ? "没有阻塞项" : `${String(blockers)} 个阻塞项` }),
						(0, react_jsx_runtime.jsx)("span", { children: pass ? next === void 0 ? "这是最后一个阶段" : `下一步由人类敲 ${passCommand()}，进入「${stageLabel(next)}」` : "补齐后由人类按 /ros-pass 进入下一段" }),
						pass && next !== void 0 ? (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "ros-btn is-primary",
							onClick: () => onCopyLine(passCommand()),
							children: [
								(0, react_jsx_runtime.jsx)(Icon, {
									name: "copy",
									size: 13
								}),
								"复制 ",
								passCommand()
							]
						}) : null
					]
				}), (0, react_jsx_runtime.jsxs)("details", { children: [(0, react_jsx_runtime.jsx)("summary", { children: "看本阶段要交的材料与阻塞原因" }), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-gate-body",
					children: [
						(0, react_jsx_runtime.jsx)(StageChecklist, {
							state,
							required: report?.required ?? [],
							onFile,
							onCopyPrompt
						}),
						missing.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-gate-missing",
							children: ["缺：", missing.map((item) => artifactLabel(item)).join("、")]
						}),
						failedSchemas.length === 0 ? null : (0, react_jsx_runtime.jsx)("div", {
							className: "ros-gate-missing",
							children: failedSchemas.map((schema) => (0, react_jsx_runtime.jsxs)("div", { children: [
								artifactLabel(schema.path),
								"：",
								humanizeText(schema.errors.join("；"))
							] }, schema.path))
						}),
						auditErrors.length === 0 ? null : (0, react_jsx_runtime.jsx)(AuditList, {
							report: report?.audit,
							onOpen: (path) => {
								const file = state.files.find((item) => item.path === path);
								if (file !== void 0) onFile(file);
							}
						}),
						stale.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-gate-missing",
							children: ["待重签：", stale.map((item) => `${artifactLabel(item.path)}（基于 v${String(item.basedOn ?? "?")}，方案已到 v${String(item.current)}）`).join("、")]
						}),
						uncovered.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-gate-missing",
							children: [
								"对照缺：",
								uncovered.map((slot) => slot.at).join("、"),
								"——这一格只有模型自己的判断"
							]
						}),
						later.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-gate-note",
							children: [
								"后续阶段的材料 ",
								later.length,
								" 项（提前写好，不挡本段）：",
								laterGroups(later).map((group) => `${group.label}（${String(group.count)}）`).join("、")
							]
						}),
						behind.length === 0 ? null : (0, react_jsx_runtime.jsxs)("div", {
							className: "ros-gate-note",
							children: [
								"基于旧版方案的证据 ",
								behind.length,
								" 项（只作溯源，不挡门禁）：",
								behind.map((item) => `${artifactLabel(item.path)}（v${String(item.basedOn ?? "?")}）`).join("、")
							]
						})
					]
				})] })]
			});
		}
		function PreviewView({ file, preview, loading, error, onBack, onCopyPath }) {
			return (0, react_jsx_runtime.jsxs)("div", { children: [
				(0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "ros-preview-back",
					onClick: onBack,
					children: [(0, react_jsx_runtime.jsx)(Icon, {
						name: "back",
						size: 13
					}), "返回"]
				}),
				(0, react_jsx_runtime.jsxs)("div", {
					className: "ros-preview-head",
					children: [
						(0, react_jsx_runtime.jsx)(Icon, {
							name: "file",
							size: 15
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-preview-path",
							children: file.path
						}),
						(0, react_jsx_runtime.jsx)("span", {
							className: "ros-preview-meta",
							children: formatBytes(preview?.bytes)
						}),
						(0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "ros-btn is-quiet",
							"aria-label": "复制路径",
							onClick: onCopyPath,
							children: [(0, react_jsx_runtime.jsx)(Icon, {
								name: "copy",
								size: 13
							}), "复制路径"]
						})
					]
				}),
				loading ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice",
					children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), " 读取中…"]
				}) : error !== null ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice",
					children: [(0, react_jsx_runtime.jsx)("strong", { children: "读取失败" }), (0, react_jsx_runtime.jsx)("div", { children: error })]
				}) : preview?.binary === true ? (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-notice",
					children: [(0, react_jsx_runtime.jsx)("strong", { children: "此文件不在面板内预览。" }), (0, react_jsx_runtime.jsx)("div", { children: "PDF / 二进制文件仍可在文件系统或论文视图中打开。" })]
				}) : (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/\.(md|markdown)$/i.test(file.path) ? (0, react_jsx_runtime.jsx)(MarkdownView, { text: preview?.text ?? "" }) : (0, react_jsx_runtime.jsx)("pre", {
					className: "ros-pre",
					children: preview?.text ?? ""
				}), preview?.truncated === true ? (0, react_jsx_runtime.jsx)("div", {
					className: "ros-notice",
					children: "文件超过 256KB，这里只显示前 256KB。"
				}) : null] })
			] });
		}
		/** Frame-level workbench: workspace, overview, seven stages, other, preview. */
		function Panel() {
			const open = (0, react.useSyncExternalStore)(panelStore.subscribe, panelStore.isExpanded, panelStore.isExpanded);
			const [workspaces, setWorkspaces] = (0, react.useState)([]);
			const [workspaceId, setWorkspaceId] = (0, react.useState)("");
			const [workspaceTitle, setWorkspaceTitle] = (0, react.useState)("");
			const [workspaceLoaded, setWorkspaceLoaded] = (0, react.useState)(false);
			const [projects, setProjects] = (0, react.useState)([]);
			const [projectsLoaded, setProjectsLoaded] = (0, react.useState)(false);
			const [registryNote, setRegistryNote] = (0, react.useState)(null);
			const [projectId, setProjectId] = (0, react.useState)("");
			const [state, setState] = (0, react.useState)(null);
			const [error, setError] = (0, react.useState)(null);
			const [loading, setLoading] = (0, react.useState)(false);
			const [selectedStage, setSelectedStage] = (0, react.useState)(null);
			const [selectedOther, setSelectedOther] = (0, react.useState)(false);
			const [selectedFile, setSelectedFile] = (0, react.useState)(null);
			const [preview, setPreview] = (0, react.useState)(null);
			const [previewError, setPreviewError] = (0, react.useState)(null);
			const [previewLoading, setPreviewLoading] = (0, react.useState)(false);
			const [toast, setToast] = (0, react.useState)(null);
			const loadInFlight = (0, react.useRef)(false);
			const toastTimer = (0, react.useRef)(null);
			const view = useViewState(workspaceId);
			const notify = (0, react.useCallback)((text) => {
				setToast(text);
				if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
				toastTimer.current = window.setTimeout(() => {
					setToast(null);
				}, 2600);
			}, []);
			(0, react.useEffect)(() => () => {
				if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
			}, []);
			const load = (0, react.useCallback)(async (silent = false) => {
				if (workspaceId === "" || projectId === "") {
					setState(null);
					setError(null);
					return;
				}
				if (silent && loadInFlight.current) return;
				loadInFlight.current = true;
				if (!silent) setLoading(true);
				try {
					const response = await fetch(`/research-os/state?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}${silent ? "" : "&fresh=1"}`, { headers: { accept: "application/json" } });
					const body = await response.json();
					if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`);
					setState(body);
					setError(null);
				} catch (cause) {
					setError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					loadInFlight.current = false;
					if (!silent) setLoading(false);
				}
			}, [projectId, workspaceId]);
			(0, react.useEffect)(() => {
				if (!open) return;
				let cancelled = false;
				setWorkspaceLoaded(false);
				const session = currentSessionId();
				fetch(`/research-os/workspaces${session === "" ? "" : `?session=${encodeURIComponent(session)}`}`, { headers: { accept: "application/json" } }).then(async (response) => {
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					return await response.json();
				}).then((body) => {
					if (cancelled) return;
					const list = Array.isArray(body.workspaces) ? body.workspaces : [];
					setWorkspaces(list);
					const saved = window.localStorage.getItem("research-os.workspace");
					const next = body.current ?? list.find((item) => item.id === saved)?.id ?? list[0]?.id ?? "";
					setWorkspaceId(next);
					setWorkspaceTitle(list.find((item) => item.id === next)?.title ?? "");
				}).catch((cause) => {
					if (!cancelled) {
						setWorkspaces([]);
						setWorkspaceId("");
						setError(cause instanceof Error ? cause.message : String(cause));
					}
				}).finally(() => {
					if (!cancelled) setWorkspaceLoaded(true);
				});
				return () => {
					cancelled = true;
				};
			}, [open]);
			(0, react.useEffect)(() => {
				if (!open || workspaceId === "") {
					setProjects([]);
					setProjectsLoaded(false);
					return;
				}
				let cancelled = false;
				setProjectsLoaded(false);
				fetch(`/research-os/projects?workspace=${encodeURIComponent(workspaceId)}`, { headers: { accept: "application/json" } }).then(async (response) => {
					if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
					return await response.json();
				}).then((body) => {
					if (cancelled) return;
					const list = Array.isArray(body.projects) ? body.projects : [];
					setProjects(list);
					setRegistryNote(body.registry?.source === "legacy" ? "旧注册表 research/projects.yaml；新增项目后写入 .research-os/registry.yaml" : body.registry?.warnings?.[0] ?? null);
					const saved = window.localStorage.getItem(`research-os.project.${workspaceId}`) ?? window.localStorage.getItem("research-os.project");
					setProjectId((previous) => list.find((project) => project.id === saved)?.id ?? list.find((project) => project.id === previous)?.id ?? list[0]?.id ?? "");
				}).catch((cause) => {
					if (!cancelled) {
						setProjects([]);
						setRegistryNote(null);
						setError(cause instanceof Error ? cause.message : String(cause));
					}
				}).finally(() => {
					if (!cancelled) setProjectsLoaded(true);
				});
				return () => {
					cancelled = true;
				};
			}, [open, workspaceId]);
			(0, react.useEffect)(() => {
				setState(null);
				setSelectedStage(null);
				setSelectedOther(false);
				setSelectedFile(null);
			}, [projectId, workspaceId]);
			(0, react.useEffect)(() => {
				if (!open) return;
				load();
				const timer = window.setInterval(() => {
					if (!document.hidden) load(true);
				}, 2e4);
				return () => {
					window.clearInterval(timer);
				};
			}, [open, load]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onKey = (event) => {
					if (event.key !== "Escape") return;
					if (selectedFile !== null) {
						setSelectedFile(null);
						return;
					}
					if (selectedOther) {
						setSelectedOther(false);
						return;
					}
					panelStore.close();
				};
				window.addEventListener("keydown", onKey);
				return () => {
					window.removeEventListener("keydown", onKey);
				};
			}, [
				open,
				selectedFile,
				selectedOther
			]);
			(0, react.useEffect)(() => {
				if (selectedFile === null || workspaceId === "" || projectId === "") {
					setPreview(null);
					setPreviewError(null);
					setPreviewLoading(false);
					return;
				}
				let cancelled = false;
				setPreview(null);
				setPreviewError(null);
				setPreviewLoading(true);
				fetch(`/research-os/file?workspace=${encodeURIComponent(workspaceId)}&project=${encodeURIComponent(projectId)}&path=${encodeURIComponent(selectedFile.path)}`, { headers: { accept: "application/json" } }).then(async (response) => {
					const body = await response.json();
					if (!response.ok) throw new Error(body.error ?? `HTTP ${String(response.status)}`);
					return body;
				}).then((body) => {
					if (!cancelled) setPreview(body);
				}).catch((cause) => {
					if (!cancelled) setPreviewError(cause instanceof Error ? cause.message : String(cause));
				}).finally(() => {
					if (!cancelled) setPreviewLoading(false);
				});
				return () => {
					cancelled = true;
				};
			}, [
				projectId,
				selectedFile,
				workspaceId
			]);
			const selectedProject = projects.find((project) => project.id === projectId);
			const projectTitle = asText(state?.project?.title, selectedProject?.title ?? "Research OS");
			const currentStage = asText(state?.project?.stage, selectedProject?.stage ?? "frame");
			const currentReport = reportFor(state, currentStage);
			const activeStage = selectedStage ?? currentStage;
			const activeReport = reportFor(state, activeStage);
			const projectRoot = state?.root ?? selectedProject?.root ?? projectId;
			const selectWorkspace = (0, react.useCallback)((id) => {
				if (id === workspaceId) return;
				window.localStorage.setItem("research-os.workspace", id);
				setWorkspaceId(id);
				setWorkspaceTitle(workspaces.find((item) => item.id === id)?.title ?? "");
				setProjectId("");
				setState(null);
			}, [workspaceId, workspaces]);
			const selectProject = (0, react.useCallback)((id) => {
				if (id === projectId) return;
				window.localStorage.setItem(`research-os.project.${workspaceId}`, id);
				setProjectId(id);
			}, [projectId, workspaceId]);
			const selectStage = (0, react.useCallback)((stage) => {
				setSelectedStage(stage);
				setSelectedOther(false);
				setSelectedFile(null);
			}, []);
			const selectOverview = (0, react.useCallback)(() => {
				setSelectedStage(null);
				setSelectedOther(false);
				setSelectedFile(null);
			}, []);
			const selectOther = (0, react.useCallback)(() => {
				setSelectedStage(null);
				setSelectedOther(true);
				setSelectedFile(null);
			}, []);
			const copyPrompt = (0, react.useCallback)(async () => {
				const command = buildPrompt(projectRoot, projectId, activeStage, activeReport);
				const ok = await copyText(command);
				notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`);
			}, [
				activeReport,
				activeStage,
				notify,
				projectId,
				projectRoot
			]);
			const copyOtherPrompt = (0, react.useCallback)(async () => {
				if (state === null) return;
				const command = buildOtherPrompt(projectRoot, projectId, state);
				const ok = await copyText(command);
				notify(ok ? `已复制短指令「${command}」` : `在会话里输入：${command}`);
			}, [
				notify,
				projectId,
				projectRoot,
				state
			]);
			const copyPath = (0, react.useCallback)(async () => {
				if (selectedFile === null) return;
				const ok = await copyText(selectedFile.path);
				notify(ok ? "路径已复制" : "复制失败");
			}, [notify, selectedFile]);
			/**
			* The one primary action: copy the command that moves the project one step.
			*
			* When the gate is open the command is `/ros-pass` — a human keystroke, not a
			* click. The workbench has no approve button any more; it only prints the line,
			* because the authority to leave a stage belongs to the person typing it.
			*/
			const primary = (0, react.useMemo)(() => {
				if (state !== null && state.next.kind === "advance") return {
					line: passCommand(),
					label: `复制 ${passCommand()}`
				};
				const skill = selectedStage !== null ? STAGE_SKILL[selectedStage] ?? "ros" : STAGE_SKILL[currentStage] ?? "ros";
				return {
					line: `/${skill} `,
					label: `复制 /${skill}`
				};
			}, [
				currentStage,
				selectedStage,
				state
			]);
			const copyLine = (0, react.useCallback)(async (line) => {
				const ok = await copyText(line);
				notify(ok ? `已复制「${line.trim()}」` : `在会话里输入：${line.trim()}`);
			}, [notify]);
			const title = selectedFile !== null ? basename(selectedFile.path) : selectedOther ? "其他" : selectedStage !== null ? stageLabel(selectedStage) : "总览";
			if (!open) return null;
			return (0, react_jsx_runtime.jsxs)("div", {
				className: "ros-layer",
				onMouseDown: (event) => {
					if (event.target === event.currentTarget) panelStore.close();
				},
				children: [(0, react_jsx_runtime.jsx)("div", { className: "ros-scrim" }), (0, react_jsx_runtime.jsxs)("div", {
					className: "ros-workbench",
					role: "dialog",
					"aria-modal": "true",
					"aria-label": "Research OS",
					children: [
						(0, react_jsx_runtime.jsxs)("aside", {
							className: "ros-side",
							children: [
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-side-head",
									children: [(0, react_jsx_runtime.jsx)("div", {
										className: "ros-mark",
										children: "R"
									}), (0, react_jsx_runtime.jsx)("div", {
										className: "ros-brand",
										children: (0, react_jsx_runtime.jsx)("div", {
											className: "ros-brand-title",
											children: "Research OS"
										})
									})]
								}),
								(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-project",
									children: [
										(0, react_jsx_runtime.jsx)("div", {
											className: "ros-project-head",
											children: workspaces.length > 1 ? (0, react_jsx_runtime.jsx)("select", {
												className: "ros-project-select",
												value: workspaceId,
												"aria-label": "选择工作区",
												onChange: (event) => {
													selectWorkspace(event.target.value);
												},
												children: workspaces.map((workspace) => (0, react_jsx_runtime.jsx)("option", {
													value: workspace.id,
													children: workspace.title
												}, workspace.id))
											}) : (0, react_jsx_runtime.jsx)("div", {
												className: "ros-project-title",
												children: workspaceTitle || "未识别工作区"
											})
										}),
										(0, react_jsx_runtime.jsx)("div", {
											className: `ros-project-head ros-project-second${projectTitle === workspaceTitle ? " is-same" : ""}`,
											children: projects.length > 1 ? (0, react_jsx_runtime.jsx)("select", {
												className: "ros-project-select",
												value: projectId,
												"aria-label": "选择项目",
												onChange: (event) => {
													selectProject(event.target.value);
												},
												children: projects.map((project) => (0, react_jsx_runtime.jsx)("option", {
													value: project.id,
													children: project.title
												}, project.id))
											}) : (0, react_jsx_runtime.jsx)("div", {
												className: "ros-project-title",
												children: projectTitle
											})
										}),
										(0, react_jsx_runtime.jsx)("div", {
											className: "ros-project-meta",
											children: projectId === "" ? "尚未选择项目" : `${projectRoot}${state?.structure.fixed === false ? " · 结构待补齐" : state?.lifecycle === "adopting" ? " · 接管中" : ""}`
										}),
										projectsLoaded && projects.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
											className: "ros-empty-project",
											children: [
												(0, react_jsx_runtime.jsx)("b", { children: "这个工作区还没有科研项目" }),
												(0, react_jsx_runtime.jsx)("p", { children: "框架在这里不拦任何东西。要开始，在会话里敲：" }),
												(0, react_jsx_runtime.jsx)("code", { children: "/ros-new 我的课题" }),
												(0, react_jsx_runtime.jsx)("p", {
													className: "muted",
													children: "三个词是：项目 id（小写英文）、相对目录、显示标题。"
												})
											]
										}) : null
									]
								}),
								(0, react_jsx_runtime.jsxs)("nav", {
									className: "ros-nav",
									"aria-label": "Research workbench",
									children: [
										(0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: `ros-nav-item${selectedStage === null && selectedFile === null && !selectedOther ? " is-active" : ""}`,
											onClick: selectOverview,
											children: [(0, react_jsx_runtime.jsx)("span", {
												className: "ros-nav-icon",
												children: (0, react_jsx_runtime.jsx)(Icon, {
													name: "overview",
													size: 15
												})
											}), (0, react_jsx_runtime.jsx)("span", {
												className: "ros-nav-text",
												children: "总览"
											})]
										}),
										STAGE_ORDER.map((stage) => {
											const report = reportFor(state, stage);
											const current = stage === currentStage;
											return (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												className: `ros-nav-item${selectedStage === stage ? " is-active" : ""}`,
												onClick: () => {
													selectStage(stage);
												},
												children: [
													(0, react_jsx_runtime.jsx)("span", {
														className: "ros-nav-icon",
														children: (0, react_jsx_runtime.jsx)(Icon, {
															name: STAGE_ICONS[stage] ?? "file",
															size: 15
														})
													}),
													(0, react_jsx_runtime.jsx)("span", {
														className: "ros-nav-text",
														children: stageLabel(stage)
													}),
													(0, react_jsx_runtime.jsx)("span", { className: `ros-dot ${dotClass(report, current)}` })
												]
											}, stage);
										}),
										(0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: `ros-nav-item${selectedOther ? " is-active" : ""}`,
											onClick: selectOther,
											children: [
												(0, react_jsx_runtime.jsx)("span", {
													className: "ros-nav-icon",
													children: (0, react_jsx_runtime.jsx)(Icon, {
														name: "other",
														size: 15
													})
												}),
												(0, react_jsx_runtime.jsx)("span", {
													className: "ros-nav-text",
													children: "其他"
												}),
												state !== null && state.other.counts.total > 0 ? (0, react_jsx_runtime.jsx)("span", {
													className: "ros-nav-count",
													children: state.other.counts.total
												}) : null
											]
										})
									]
								})
							]
						}),
						(0, react_jsx_runtime.jsxs)("div", {
							className: "ros-shell",
							children: [(0, react_jsx_runtime.jsxs)("header", {
								className: "ros-topbar",
								children: [(0, react_jsx_runtime.jsxs)("div", {
									className: "ros-topbar-main",
									children: [
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-topbar-project",
											children: projectTitle
										}),
										(0, react_jsx_runtime.jsx)("span", {
											className: "ros-crumb",
											children: title
										}),
										state === null ? null : (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(0, react_jsx_runtime.jsx)("span", {
											className: "ros-chip is-accent",
											children: stageLabel(currentStage)
										}), (0, react_jsx_runtime.jsxs)("span", {
											className: `ros-badge ${currentReport?.pass === true ? "is-pass" : "is-fail"}`,
											children: [(0, react_jsx_runtime.jsx)(Icon, {
												name: currentReport?.pass === true ? "check" : "alert",
												size: 11
											}), currentReport?.pass === true ? "手续齐全" : "手续不全"]
										})] })
									]
								}), (0, react_jsx_runtime.jsxs)("div", {
									className: "ros-topbar-actions",
									children: [
										(0, react_jsx_runtime.jsx)(PrimaryAction, {
											line: primary.line,
											label: primary.label,
											onCopy: (line) => {
												copyLine(line);
											}
										}),
										(0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: "ros-btn is-quiet",
											onClick: () => {
												load();
											},
											disabled: loading,
											children: [(0, react_jsx_runtime.jsx)(Icon, {
												name: "refresh",
												size: 13
											}), loading ? "读取中" : "刷新"]
										}),
										(0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: "ros-btn is-quiet",
											title: "收起到右侧抽屉，聊天保持可见",
											onClick: () => {
												panelStore.openDock();
											},
											children: [(0, react_jsx_runtime.jsx)(Icon, {
												name: "chevron",
												size: 13
											}), "抽屉"]
										}),
										(0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											className: "ros-btn is-quiet",
											onClick: () => {
												panelStore.close();
											},
											children: [(0, react_jsx_runtime.jsx)(Icon, {
												name: "close",
												size: 13
											}), "关闭"]
										})
									]
								})]
							}), (0, react_jsx_runtime.jsxs)("div", {
								className: "ros-content",
								children: [
									error !== null ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-notice",
										children: [(0, react_jsx_runtime.jsx)("strong", { children: "读取失败" }), (0, react_jsx_runtime.jsx)("div", { children: error })]
									}) : null,
									!workspaceLoaded ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), (0, react_jsx_runtime.jsx)("div", { children: "读取工作区…" })]
									}) : null,
									workspaceLoaded && workspaces.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [
											(0, react_jsx_runtime.jsx)(Icon, {
												name: "alert",
												size: 22
											}),
											(0, react_jsx_runtime.jsx)("div", {
												className: "ros-empty-title",
												children: "没有可用工作区"
											}),
											(0, react_jsx_runtime.jsx)("div", { children: "先在 DSH 中打开一个工作区，并在其中登记科研项目。" })
										]
									}) : null,
									workspaceLoaded && workspaces.length > 0 && !projectsLoaded && state === null && error === null ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), (0, react_jsx_runtime.jsx)("div", { children: "读取项目列表…" })]
									}) : null,
									projectsLoaded && workspaceId !== "" && projects.length === 0 ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [
											(0, react_jsx_runtime.jsx)(Icon, {
												name: "file",
												size: 22
											}),
											(0, react_jsx_runtime.jsx)("div", {
												className: "ros-empty-title",
												children: "还没有科研项目"
											}),
											(0, react_jsx_runtime.jsxs)("div", { children: [
												"登记在 ",
												(0, react_jsx_runtime.jsx)("code", { children: ".research-os/registry.yaml" }),
												"；这里只读，登记由文件决定。"
											] })
										]
									}) : null,
									projectsLoaded && projectId !== "" && state === null && error === null ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [(0, react_jsx_runtime.jsx)("span", { className: "ros-spinner" }), (0, react_jsx_runtime.jsx)("div", { children: "读取项目状态…" })]
									}) : null,
									state !== null && state.project === null ? (0, react_jsx_runtime.jsxs)("div", {
										className: "ros-empty",
										children: [
											(0, react_jsx_runtime.jsx)(Icon, {
												name: "file",
												size: 22
											}),
											(0, react_jsx_runtime.jsx)("div", {
												className: "ros-empty-title",
												children: "项目文件缺失"
											}),
											(0, react_jsx_runtime.jsxs)("div", { children: [
												"已登记，但 ",
												projectRoot,
												"/project.yaml 不存在或不可读。在会话输入 ",
												(0, react_jsx_runtime.jsx)("code", { children: "/ros-rebuild" }),
												"。"
											] })
										]
									}) : null,
									state !== null && state.project !== null && selectedFile !== null ? (0, react_jsx_runtime.jsx)(PreviewView, {
										file: selectedFile,
										preview,
										loading: previewLoading,
										error: previewError,
										onBack: () => {
											setSelectedFile(null);
										},
										onCopyPath: () => {
											copyPath();
										}
									}) : null,
									state !== null && state.project !== null && selectedFile === null && selectedOther ? (0, react_jsx_runtime.jsx)(OtherView, {
										workspaceId,
										projectId,
										state,
										onCopyPrompt: () => {
											copyOtherPrompt();
										}
									}) : null,
									state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage !== null ? (0, react_jsx_runtime.jsx)(StageView, {
										state,
										stage: selectedStage,
										report: activeReport,
										workspaceId,
										projectId,
										onFile: setSelectedFile,
										onCopyPrompt: () => {
											copyPrompt();
										},
										onCopyLine: (line) => {
											copyLine(line);
										}
									}) : null,
									state !== null && state.project !== null && selectedFile === null && !selectedOther && selectedStage === null ? (0, react_jsx_runtime.jsx)(Overview, {
										state,
										currentStage,
										currentReport,
										workspaceId,
										projectId,
										onFile: setSelectedFile,
										onCopyPrompt: () => {
											copyPrompt();
										},
										view
									}) : null
								]
							})]
						}),
						toast !== null ? (0, react_jsx_runtime.jsx)("div", {
							className: "ros-toast",
							children: toast
						}) : null
					]
				})]
			});
		}
		// lib/types/client/Toggle.js
		/** Sidebar-footer toggle plus the stale-artifact badge. */
		function Toggle() {
			const open = (0, react.useSyncExternalStore)(panelStore.subscribe, panelStore.isOpen, panelStore.isOpen);
			const status = (0, react.useSyncExternalStore)(kernelStatus.subscribe, kernelStatus.getSnapshot, kernelStatus.getSnapshot);
			const mode = status.mode;
			const label = mode === "enforced" ? "启用中" : mode === "paused" ? "已暂停" : "未启用";
			const hint = mode === "enforced" ? "/ros-disable 暂停（项目与文件都留着）" : mode === "paused" ? "/ros-enable 恢复" : "/ros-new 开始";
			const state = mode === "enforced" ? status.pending > 0 ? `${String(status.pending)} 项待重签` : "就绪" : label;
			const title = `Research OS · ${label}（${hint}）${status.projectTitle || status.project ? ` · ${status.projectTitle || status.project}` : ""}`;
			return (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: `ros-toggle ros-mode-${mode}${open ? " is-open" : ""}`,
				title,
				onClick: () => panelStore.toggle(),
				children: [
					(0, react_jsx_runtime.jsx)("span", {
						className: `ros-toggle-dot is-${mode}`,
						"aria-hidden": "true"
					}),
					(0, react_jsx_runtime.jsx)("span", {
						className: "ros-toggle-label",
						children: "Research OS"
					}),
					status.pending > 0 && mode === "enforced" ? (0, react_jsx_runtime.jsx)("span", {
						className: "ros-toggle-badge",
						children: status.pending
					}) : (0, react_jsx_runtime.jsx)("span", {
						className: "ros-toggle-state",
						children: status.ready ? state : ""
					})
				]
			});
		}
		// lib/types/client/styles.js
		/**
		* Research OS workbench styles. Injected once into the host document.
		*
		* Design rules this sheet encodes:
		*   1. White paper, one accent. `--ros-accent` marks the single primary action
		*      and the current stage; nothing else is saturated.
		*   2. Depth is a 1px border, never a shadow. A shadow is reserved for the two
		*      things that float over the page — the toast and the dock — and nowhere
		*      else: a card that needs a shadow needs a better border.
		*   3. Proximity groups. Inside-section 12px, between-section 48px, inside-card
		*      20px: the outer gap is at least 4x the inner one, so nesting reads.
		*   4. A content column of 1080px and prose of 72ch: text stops running wide.
		*   5. Serif is for paper prose only; the interface speaks in one sans.
		*/
		const CSS = `
/**
 * The tokens live on both surfaces: the workbench is a full-screen overlay while
 * the drawer is a sibling of it, not a child. Declaring them only on the
 * workbench left the drawer transparent.
 */
.ros-workbench,
.ros-dock {
  --ros-paper: #f5f5f8;
  --ros-paper-deep: #ebebf1;
  --ros-sheet: #ffffff;
  --ros-ink: #15151a;
  --ros-muted: #4a4a55;
  --ros-faint: #7b7b88;
  --ros-line: #c6c6d2;
  --ros-line-soft: #dedee6;
  --ros-accent: #4f46e5;
  --ros-accent-strong: #4338ca;
  --ros-accent-soft: rgb(79 70 229 / 9%);
  --ros-green: #15803d;
  --ros-green-soft: rgb(21 128 61 / 10%);
  --ros-red: #b91c1c;
  --ros-red-soft: rgb(185 28 28 / 9%);
  --ros-amber: #b45309;
  --ros-amber-soft: rgb(180 83 9 / 10%);
  --ros-sans: 'Inter', 'Noto Sans SC', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --ros-serif: Georgia, 'Iowan Old Style', 'Songti SC', 'Noto Serif SC', serif;
  --ros-mono: ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, monospace;

  --ros-chrome: #17171c;
  --ros-chrome-ink: #fafafa;
  --ros-chrome-line: #2a2a33;

  --ros-gap-section: 56px;
  --ros-gap-block: 14px;
  --ros-gap-card: 24px;
  --ros-radius: 10px;
  --ros-column: 1080px;
}
body[data-ds-dark-theme] .ros-workbench,
html[data-ds-dark-theme] .ros-workbench,
body[data-ds-dark-theme] .ros-dock,
html[data-ds-dark-theme] .ros-dock {
  color-scheme: dark;
  --ros-paper: #0b0b0f;
  --ros-paper-deep: #101014;
  --ros-sheet: #16161c;
  --ros-ink: #f4f4f5;
  --ros-muted: #a1a1aa;
  --ros-faint: #71717a;
  --ros-line: #35353f;
  --ros-line-soft: #26262e;
  --ros-accent: #7c7cf0;
  --ros-accent-strong: #9090f5;
  --ros-accent-soft: rgb(124 124 240 / 16%);
  --ros-green: #4ade80;
  --ros-green-soft: rgb(74 222 128 / 12%);
  --ros-red: #f87171;
  --ros-red-soft: rgb(248 113 113 / 12%);
  --ros-amber: #fbbf24;
  --ros-amber-soft: rgb(251 191 36 / 12%);
}

/* ── frame ──────────────────────────────────────────────────────────────── */

.ros-layer {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
  font-family: var(--ros-sans, 'Inter', system-ui, sans-serif);
}
.ros-scrim {
  position: absolute;
  inset: 0;
  background: rgb(9 9 11 / 32%);
  pointer-events: none;
}
.ros-workbench {
  position: relative;
  z-index: 1;
  display: flex;
  width: 96vw;
  height: 94vh;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper);
  color: var(--ros-ink);
  font-family: var(--ros-sans);
  font-size: 14px;
  line-height: 1.6;
  color-scheme: light;
  animation: ros-in .16s ease-out;
}
@keyframes ros-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .ros-workbench { animation: none; }
}
.ros-workbench *,
.ros-workbench *::before,
.ros-workbench *::after { box-sizing: border-box; }

/* ── sidebar: 216px, stage nav ──────────────────────────────────────────── */

.ros-side {
  display: flex;
  flex: 0 0 216px;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  gap: 20px;
  padding: 0 12px 20px;
  border-right: 1px solid var(--ros-line);
  background: var(--ros-paper-deep);
}
/* Chrome: one dark band across the sidebar head and the top bar, so the
   interface has a frame instead of floating grey on grey. */
.ros-side-head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 60px;
  margin: 0 -12px;
  padding: 0 12px;
  background: var(--ros-chrome);
}
.ros-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--ros-accent);
  color: #fff;
  font-size: 12px;
  font-weight: 650;
}
.ros-brand { min-width: 0; }
.ros-brand-title {
  font-size: 13px;
  font-weight: 650;
  letter-spacing: .01em;
  color: var(--ros-chrome-ink);
}
.ros-project { display: grid; gap: 6px; padding: 8px 4px 0; }
.ros-project-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.ros-project-second .ros-project-title { font-size: 12px; font-weight: 500; color: var(--ros-muted); }
.ros-project-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--ros-ink);
}
.ros-project-select {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12px;
}
.ros-project-meta {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ros-mono);
  font-size: 10.5px;
  color: var(--ros-faint);
}
.ros-nav { display: grid; gap: 1px; }
.ros-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-nav-item:hover { background: var(--ros-line-soft); color: var(--ros-ink); }
.ros-nav-item.is-active {
  background: var(--ros-accent-soft);
  color: var(--ros-ink);
  font-weight: 600;
}
.ros-nav-item.is-active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 6px;
  bottom: 6px;
  width: 2px;
  border-radius: 0 2px 2px 0;
  background: var(--ros-accent);
}
.ros-nav-icon { display: grid; place-items: center; width: 16px; color: currentColor; }
.ros-nav-text { flex: 1; min-width: 0; font-size: 13.5px; }
.ros-nav-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--ros-line-soft);
  color: var(--ros-muted);
  font-size: 10.5px;
  text-align: center;
}
.ros-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ros-line);
}
.ros-dot.is-pass { background: var(--ros-green); }
.ros-dot.is-current { background: var(--ros-accent); }
.ros-dot.is-fail { background: var(--ros-amber); }

/* ── shell: 56px top bar over one content column ────────────────────────── */

.ros-shell {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  background: var(--ros-paper);
}
.ros-topbar {
  display: flex;
  flex: 0 0 60px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 24px;
  border-bottom: 1px solid var(--ros-chrome-line);
  background: var(--ros-chrome);
}
.ros-topbar-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.ros-topbar-project {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 260px;
  font-size: 14px;
  font-weight: 650;
  color: var(--ros-chrome-ink);
}
.ros-crumb { font-size: 13.5px; color: #a1a1aa; }
.ros-crumb::before { content: '/'; margin-right: 10px; color: #52525b; }
.ros-topbar .ros-chip.is-accent {
  border-color: transparent;
  background: rgb(99 102 241 / 24%);
  color: #c9c9fb;
}
.ros-topbar .ros-badge.is-pass { background: rgb(34 197 94 / 18%); color: #86efac; }
.ros-topbar .ros-badge.is-fail { background: rgb(248 113 113 / 20%); color: #fca5a5; }
.ros-topbar .ros-btn.is-quiet { color: #d4d4d8; }
.ros-topbar .ros-btn.is-quiet:hover { background: rgb(255 255 255 / 10%); color: #fff; }
.ros-topbar .ros-btn.is-primary {
  border-color: #6366f1;
  background: #6366f1;
}
.ros-topbar .ros-btn.is-primary:hover { background: #4f46e5; border-color: #4f46e5; }
.ros-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.ros-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 28px 32px 64px;
}
.ros-content > * {
  width: 100%;
  max-width: 1080px;
  margin-inline: auto;
}
.ros-page { display: grid; gap: 48px; }
/* A control and the thing it controls stay close: 16px, not the 48px section gap. */
.ros-section { display: grid; gap: 16px; }
.ros-project-head.is-same { display: none; }

/* ── page head: no card, no shadow, under 88px ──────────────────────────── */

.ros-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-page-head-main { min-width: 0; display: grid; gap: 4px; }
.ros-page-head-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 25px;
  font-weight: 650;
  letter-spacing: -.02em;
  color: var(--ros-ink);
}
.ros-page-head-index {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--ros-faint);
}
.ros-stage-mark {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--ros-accent-soft);
  color: var(--ros-accent);
}
.ros-page-head-question {
  margin: 0;
  max-width: 72ch;
  font-size: 14px;
  color: var(--ros-muted);
}
.ros-page-head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 0 auto;
}
.ros-page-head-stat { font-size: 11.5px; color: var(--ros-muted); }
.ros-page-head-stat.is-pending { color: var(--ros-amber); }
.ros-page-head-stat.is-fail { color: var(--ros-red); }

/* ── type ───────────────────────────────────────────────────────────────── */

.ros-eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--ros-faint);
}
.ros-subhead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
}
.ros-subhead-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-hint { margin: 0; font-size: 11.5px; color: var(--ros-faint); }
.ros-muted-line { margin: 0; font-size: 12px; color: var(--ros-muted); }
.ros-type { font-family: var(--ros-mono); font-size: 11.5px; color: var(--ros-muted); }
.ros-source { font-size: 11px; color: var(--ros-faint); }

/* ── controls ───────────────────────────────────────────────────────────── */

.ros-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--ros-line);
  border-radius: 7px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition: background .12s ease, border-color .12s ease;
}
.ros-btn:hover { background: var(--ros-line-soft); border-color: var(--ros-faint); }
.ros-btn:focus-visible { outline: 2px solid var(--ros-accent); outline-offset: 1px; }
.ros-btn:disabled { opacity: .5; cursor: default; }
.ros-btn.is-primary {
  height: 34px;
  padding: 0 15px;
  border-color: var(--ros-accent);
  background: var(--ros-accent);
  color: #fff;
  font-size: 13.5px;
  font-weight: 550;
}
.ros-btn.is-primary:hover { background: var(--ros-accent-strong); border-color: var(--ros-accent-strong); }
.ros-btn.is-quiet { border-color: transparent; background: none; color: var(--ros-muted); }
.ros-btn.is-quiet:hover { background: var(--ros-line-soft); color: var(--ros-ink); border-color: transparent; }
.ros-btn.is-ghost { border-color: transparent; background: none; color: var(--ros-faint); }
.ros-btn.is-ghost:hover { color: var(--ros-ink); background: var(--ros-line-soft); }
.ros-btn.is-danger { border-color: var(--ros-red); color: var(--ros-red); background: none; }
.ros-btn.is-danger:hover { background: var(--ros-red-soft); }
.ros-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ros-accent);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-link-btn:hover { color: var(--ros-accent-strong); text-decoration: underline; }
.ros-link-btn.is-danger { color: var(--ros-red); }
.ros-input {
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12.5px;
}
.ros-input:focus-visible { outline: 2px solid var(--ros-accent); outline-offset: 0; }
.ros-field-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-select {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 12px;
}
.ros-command {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  padding: 5px 9px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11.5px;
  color: var(--ros-ink);
  white-space: nowrap;
}
.ros-command-row { display: flex; align-items: center; gap: 8px; }

/* ── marks: chips, badges, legends ──────────────────────────────────────── */

.ros-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border: 1px solid var(--ros-line);
  border-radius: 999px;
  background: var(--ros-sheet);
  color: var(--ros-muted);
  font-size: 12px;
  line-height: 1.6;
  white-space: nowrap;
}
.ros-chip.is-accent { border-color: var(--ros-accent-soft); background: var(--ros-accent-soft); color: var(--ros-accent); }
.ros-chip.is-pass { border-color: var(--ros-green-soft); background: var(--ros-green-soft); color: var(--ros-green); }
.ros-chip.is-fail { border-color: var(--ros-red-soft); background: var(--ros-red-soft); color: var(--ros-red); }
.ros-chip.is-pending { border-color: var(--ros-amber-soft); background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-chip.is-soft { background: var(--ros-paper-deep); }
.ros-chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.6;
}
.ros-badge.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-badge.is-fail { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-mini-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--ros-line-soft);
  color: var(--ros-muted);
  font-size: 10.5px;
  line-height: 1.6;
}
.ros-mini-badge.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-mini-badge.is-fail { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-mini-badge.is-pending { background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-legend { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; }
.ros-legend-item { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--ros-muted); }
.ros-legend-dot { width: 7px; height: 7px; border-radius: 2px; background: var(--ros-faint); }
.ros-legend-dot.is-pass { background: var(--ros-green); }
.ros-legend-dot.is-fail { background: var(--ros-red); }
.ros-legend-dot.is-pending { background: var(--ros-amber); }
.ros-legend-dot.is-accent { background: var(--ros-accent); }
.ros-type-legend { display: flex; gap: 12px; font-size: 11px; color: var(--ros-faint); }

/* ── cards and grids ────────────────────────────────────────────────────── */

.ros-card {
  padding: var(--ros-gap-card);
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding-bottom: 9px;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-card-title { font-size: 15.5px; font-weight: 600; letter-spacing: -.01em; color: var(--ros-ink); }
.ros-card-count,
.ros-card-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-card-action { margin-left: auto; }
.ros-card-intro { margin: 0 0 12px; font-size: 12px; color: var(--ros-muted); }
.ros-overview-grid,
.ros-two-col {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
.ros-two-col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ros-movable {
  display: grid;
  gap: 10px;
  align-content: start;
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-movable.is-dragging { opacity: .5; }
.ros-movable-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 16px;
  opacity: .5;
}
.ros-movable:hover .ros-movable-bar { opacity: 1; }
.ros-movable-handle { cursor: grab; color: var(--ros-faint); font-size: 12px; letter-spacing: -1px; }
.ros-movable-note { margin-bottom: 2px; }
.ros-movable-note-text {
  margin: 0;
  padding: 4px 8px;
  border-left: 2px solid var(--ros-line);
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-card-flat { padding: 0; border: 0; background: none; }
.ros-card-flat .ros-card {
  padding: var(--ros-gap-card);
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-card-head { margin-bottom: 10px; }
.ros-span-5 { grid-column: span 5; }
.ros-span-7 { grid-column: span 7; }
.ros-stack-tight { display: grid; gap: 12px; }
.ros-prose { max-width: 72ch; }

/* ── KPI row: four tiles, one row, under 80px ───────────────────────────── */

.ros-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.ros-kpi {
  display: grid;
  gap: 2px;
  min-height: 88px;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-kpi:hover { border-color: var(--ros-faint); }
.ros-kpi-head { display: flex; align-items: center; gap: 6px; color: var(--ros-faint); }
.ros-kpi-label { font-size: 12.5px; color: var(--ros-muted); }
.ros-kpi-value {
  font-size: 28px;
  font-weight: 650;
  line-height: 1.1;
  letter-spacing: -.03em;
  font-variant-numeric: tabular-nums;
}
.ros-kpi-foot {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ros-faint);
}
.ros-kpi.is-pending .ros-kpi-value { color: var(--ros-amber); }

/* ── tabs ───────────────────────────────────────────────────────────────── */

.ros-tabs {
  display: flex;
  gap: 2px;
  padding-bottom: 1px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.ros-tab:hover { color: var(--ros-ink); }
.ros-tab.is-active { border-bottom: 2px solid var(--ros-accent); color: var(--ros-ink); font-weight: 650; }
.ros-tab b { font-weight: 500; color: var(--ros-faint); }

/* ── plan version, ledgers, comparison coverage ─────────────────────────── */

.ros-plan-panel { display: grid; gap: 10px; }
.ros-plan-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.ros-plan-version { font-size: 14px; font-weight: 600; color: var(--ros-ink); }
.ros-plan-date { font-size: 11.5px; color: var(--ros-faint); }
.ros-stale-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
.ros-stale-list li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-stale-name { font-size: 12.5px; color: var(--ros-ink); }
.ros-stale-list code { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-amber); }

.ros-ledger { display: grid; gap: 6px; }
.ros-ledger-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-ledger-row:last-of-type { border-bottom: 0; }
.ros-ledger-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); flex: 0 0 auto; }
.ros-ledger-text { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-ledger-meta { display: block; font-size: 11px; color: var(--ros-muted); }

.ros-comparisons { display: grid; gap: 10px; }
.ros-compare-slots { display: flex; gap: 6px; flex-wrap: wrap; }
.ros-compare-cards { display: grid; gap: 6px; }
.ros-compare-card {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-compare-card.is-stale { opacity: 0.78; }
.ros-compare-at { font-size: 12px; color: var(--ros-muted); }
.ros-compare-verdict { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-is-warn { color: var(--ros-amber); }

/* ── claim / evidence tree ──────────────────────────────────────────────── */

.ros-tree { display: grid; gap: 10px; }
.ros-tree-node { display: grid; gap: 3px; }
.ros-tree-row { display: flex; align-items: baseline; gap: 7px; }
.ros-tree-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ros-faint); flex: 0 0 auto; }
.ros-tree-dot.is-pass { background: var(--ros-green); }
.ros-tree-dot.is-fail { background: var(--ros-red); }
.ros-tree-dot.is-pending { background: var(--ros-amber); }
.ros-tree-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-muted); }
.ros-tree-text { flex: 1; min-width: 0; font-size: 12.5px; color: var(--ros-ink); }
.ros-tree-kill { padding-left: 14px; font-size: 11.5px; color: var(--ros-faint); }
.ros-tree-child {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-left: 14px;
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-tree-child.is-muted { color: var(--ros-faint); }
.ros-tree-branch { color: var(--ros-line); }
.ros-tree-evidence { color: var(--ros-muted); }
.ros-tree-more { font-size: 11px; color: var(--ros-faint); }
.ros-claim { display: grid; gap: 3px; padding: 8px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-claim-head { display: flex; align-items: baseline; gap: 7px; }
.ros-claim-text { flex: 1; min-width: 0; font-size: 12.5px; }
.ros-claim-kill { font-size: 11.5px; color: var(--ros-faint); }
.ros-claim-evidence { display: flex; flex-wrap: wrap; gap: 5px; }
.ros-statusbar-wrap { display: grid; gap: 6px; }
.ros-statusbar { display: flex; height: 8px; overflow: hidden; border-radius: 4px; background: var(--ros-line-soft); }
.ros-statusbar-seg { height: 100%; }

/* ── tables, metrics, experiments ───────────────────────────────────────── */

.ros-atable { display: grid; }
.ros-athead,
.ros-atrow {
  display: grid;
  grid-template-columns: 22px minmax(0, 1.4fr) minmax(0, 1fr) 64px 40px;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  padding: 0 8px;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-athead {
  min-height: 28px;
  font-size: 10.5px;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--ros-faint);
}
.ros-atrow:hover { background: var(--ros-paper-deep); }
.ros-atrow.is-head { background: var(--ros-paper-deep); font-weight: 500; }
.ros-atrow.is-missing { color: var(--ros-faint); }
.ros-atgroup { display: grid; }
.ros-artifact-status { display: grid; place-items: center; color: var(--ros-green); }
.ros-artifact-status.is-missing { color: var(--ros-faint); }
.ros-atrow-path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--ros-ink);
}
.ros-atrow-size,
.ros-atrow-state { font-size: 11.5px; color: var(--ros-faint); }
.ros-atrow-state.is-missing { color: var(--ros-amber); }
.ros-atrow-action { font-size: 11.5px; color: var(--ros-accent); text-align: right; }
.ros-atrow-action.is-off { color: var(--ros-faint); }
.ros-file-list { display: grid; }
.ros-file {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-file-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ros-file-meta { font-size: 11px; color: var(--ros-faint); }
.ros-metrics { display: grid; gap: 8px; }
.ros-metric-table-wrap { max-width: 100%; overflow-x: auto; }
.ros-metric-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ros-metric-table th,
.ros-metric-table td {
  padding: 6px 8px;
  border-bottom: 1px solid var(--ros-line-soft);
  text-align: left;
  white-space: nowrap;
}
.ros-metric-table th { font-size: 10.5px; font-weight: 500; color: var(--ros-faint); text-transform: uppercase; }
.ros-metric-group { display: grid; gap: 4px; }
.ros-metric-row { display: grid; grid-template-columns: 96px minmax(0, 1fr) 56px; align-items: center; gap: 10px; }
.ros-metric-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--ros-muted); }
.ros-metric-track { height: 6px; border-radius: 3px; background: var(--ros-line-soft); }
.ros-metric-fill { height: 100%; border-radius: 3px; background: var(--ros-accent); }
.ros-metric-value { font-family: var(--ros-mono); font-size: 11.5px; text-align: right; color: var(--ros-ink); }
.ros-metric-exp { font-size: 10.5px; color: var(--ros-faint); }
.ros-metric-foot { font-size: 11px; color: var(--ros-faint); }
.ros-experiments { display: grid; gap: 12px; }
.ros-experiments-compare { display: grid; gap: 12px; }
.ros-experiment-card {
  display: grid;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-experiment-card-error { border-left: 3px solid var(--ros-red); }
.ros-experiment-card-head { display: flex; align-items: baseline; gap: 8px; }
.ros-experiment-card-next { display: flex; gap: 8px; }
.ros-experiment-head { display: flex; align-items: baseline; gap: 8px; }
.ros-experiment-icon { color: var(--ros-faint); }
.ros-experiment-id { font-family: var(--ros-mono); font-size: 12px; color: var(--ros-ink); }
.ros-experiment-verdict { font-size: 11.5px; color: var(--ros-muted); }
.ros-experiment-next { font-size: 11.5px; color: var(--ros-faint); }
.ros-experiment { display: grid; gap: 10px; }
.ros-experiment-attr { display: grid; gap: 4px; }
.ros-experiment-facts { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11.5px; color: var(--ros-muted); }

/* ── charts ─────────────────────────────────────────────────────────────── */

.ros-ring { position: relative; display: grid; place-items: center; width: 64px; height: 64px; }
.ros-ring-track { stroke: var(--ros-line); }
.ros-ring-value { stroke: var(--ros-accent); }
.ros-ring-label { font-size: 12px; font-weight: 600; color: var(--ros-ink); }
.ros-graph { display: block; width: 100%; height: auto; }
.ros-graph-node { fill: var(--ros-sheet); stroke: var(--ros-line); }
.ros-graph-edge { stroke: var(--ros-line); }
.ros-graph-label { fill: var(--ros-muted); font-size: 10px; }
.ros-graph-note { font-size: 11px; color: var(--ros-faint); }
.ros-activity { display: grid; gap: 6px; }
.ros-activity-panel { display: grid; gap: 6px; }
.ros-activity-row { display: grid; grid-template-columns: 96px minmax(0, 1fr) 36px; align-items: center; gap: 10px; }
.ros-activity-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ros-muted); }
.ros-activity-track { height: 6px; border-radius: 3px; background: var(--ros-line-soft); }
.ros-activity-fill { height: 100%; border-radius: 3px; background: var(--ros-accent); }
.ros-activity-count { font-family: var(--ros-mono); font-size: 11px; text-align: right; color: var(--ros-muted); }
.ros-activity-total { font-size: 11.5px; color: var(--ros-faint); }

/* ── figures ────────────────────────────────────────────────────────────── */

.ros-figure-gallery { display: grid; gap: 12px; }
.ros-figure-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.ros-figure-card {
  display: grid;
  gap: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  cursor: pointer;
}
.ros-figure-card:hover { border-color: var(--ros-faint); }
.ros-figure-img { display: block; width: 100%; height: 96px; object-fit: cover; background: var(--ros-paper-deep); }
.ros-figure-wrap { overflow: hidden; }
.ros-figure-foot { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; padding: 6px 8px; }
.ros-figure-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ros-ink); }
.ros-figure-meta { font-size: 10.5px; color: var(--ros-faint); }
.ros-figure { display: grid; gap: 4px; }

/* ── timeline ───────────────────────────────────────────────────────────── */

.ros-timeline { display: grid; }
.ros-timeline-item {
  display: grid;
  grid-template-columns: 88px 110px minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-timeline-time { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-timeline-type { font-size: 11.5px; color: var(--ros-muted); }
.ros-timeline-skill { color: var(--ros-ink); }
.ros-feed { display: grid; }
.ros-feed-wrap { display: grid; }
.ros-feed-item {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-feed-icon { padding-top: 2px; color: var(--ros-faint); }
.ros-feed-body { display: grid; gap: 2px; }
.ros-feed-title { font-size: 12.5px; color: var(--ros-ink); }
.ros-feed-detail { font-size: 11.5px; color: var(--ros-muted); }
.ros-feed-time { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-feed-actor { font-size: 11px; color: var(--ros-faint); }
.ros-feed-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 10px; font-size: 11.5px; color: var(--ros-faint); }

/* ── audit ──────────────────────────────────────────────────────────────── */

.ros-audit { display: grid; gap: 6px; }
.ros-audit-panel { display: grid; gap: 8px; }
.ros-audit-summary { display: flex; flex-wrap: wrap; gap: 10px; font-size: 11.5px; color: var(--ros-muted); }
.ros-audit-count { font-weight: 600; color: var(--ros-ink); }
.ros-audit-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--ros-line-soft);
}
.ros-audit-badge { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-red); }
.ros-audit-main { display: grid; gap: 2px; min-width: 0; }
.ros-audit-code { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-audit-msg { font-size: 12px; color: var(--ros-ink); }
.ros-audit-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: var(--ros-faint); }
.ros-audit-action { white-space: nowrap; }
.ros-audit-fix { border: 0; background: none; color: var(--ros-accent); font: inherit; font-size: 11.5px; cursor: pointer; }
.ros-audit-more { font-size: 11.5px; color: var(--ros-faint); }
.ros-audit-ok { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ros-green); }
.ros-audit-waived { font-size: 11px; color: var(--ros-muted); }
.ros-audit-foot { font-size: 11px; color: var(--ros-faint); }
.ros-issue { display: grid; gap: 2px; padding: 6px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-note {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-note.is-warn { background: var(--ros-amber-soft); color: var(--ros-amber); }

/* ── stage materials and gate reasons ───────────────────────────────────── */

.ros-checklist { display: grid; }
.ros-check {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto auto;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  padding: 10px 2px;
  border: 0;
  border-bottom: 1px solid var(--ros-line-soft);
  background: none;
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-check:hover { background: var(--ros-paper-deep); }
.ros-check.is-missing { color: var(--ros-muted); }
.ros-check-icon { color: var(--ros-green); }
.ros-check-icon.is-missing { color: var(--ros-faint); }
.ros-check-body { display: grid; gap: 2px; min-width: 0; }
.ros-check-body b { font-size: 12.5px; font-weight: 500; }
.ros-check-body small { font-size: 11.5px; color: var(--ros-faint); }
.ros-check-state { font-size: 11px; color: var(--ros-faint); }
.ros-check-action { white-space: nowrap; }
.ros-step { display: grid; gap: 2px; }
.ros-step-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ros-line); }
.ros-step-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-step-line { height: 1px; background: var(--ros-line); }
.ros-stepper { display: flex; align-items: center; gap: 8px; }
.ros-gate-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--ros-line-soft);
  font-size: 12px;
}
.ros-gate-row > span { font-size: 11px; color: var(--ros-faint); }
.ros-gate-row.is-fail > span { color: var(--ros-red); }
.ros-gate-row.is-warn > span { color: var(--ros-amber); }
.ros-reasons { display: grid; gap: 10px; }
.ros-reason { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 12px; }
.ros-reason-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-reason-body { display: grid; gap: 4px; font-size: 12px; color: var(--ros-ink); }
.ros-reason-body p { margin: 4px 0 0; font-size: 11.5px; color: var(--ros-faint); }
.ros-reason-line { font-size: 12px; }
.ros-reason-meta { margin-left: 8px; font-size: 11px; color: var(--ros-faint); }
.ros-pass-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--ros-green-soft);
  color: var(--ros-green);
  font-size: 12px;
}
.ros-pass-note b { display: block; color: var(--ros-ink); }
.ros-pass-note span { color: var(--ros-muted); }
.ros-later-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
.ros-later { display: grid; gap: 2px; padding: 10px 12px; border: 1px solid var(--ros-line); border-radius: 6px; }
.ros-later b { font-size: 12px; }
.ros-later span { font-size: 11px; color: var(--ros-amber); }
.ros-later small { font-size: 10.5px; color: var(--ros-faint); }

/* ── literature ─────────────────────────────────────────────────────────── */

.ros-literature { display: grid; gap: 12px; }
.ros-lit-stats { display: flex; flex-wrap: wrap; gap: 16px; }
.ros-lit-stat { display: grid; }
.ros-lit-stat strong { font-size: 16px; font-weight: 600; }
.ros-lit-stat span { font-size: 11px; color: var(--ros-faint); }
.ros-lit { display: grid; gap: 6px; }
.ros-lit-queries { display: grid; gap: 3px; }
.ros-lit-row { display: flex; align-items: baseline; gap: 8px; font-size: 12px; }
.ros-neighbors { display: grid; gap: 8px; }
.ros-neighbor {
  display: grid;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
}
.ros-neighbor-ref { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-neighbor-title { font-size: 12.5px; font-weight: 500; color: var(--ros-ink); }
.ros-neighbor-delta { font-size: 11.5px; color: var(--ros-muted); }
.ros-neighbor-body { display: grid; gap: 2px; }
.ros-bib { display: grid; gap: 6px; }
.ros-bib-entry { padding: 8px 0; border-bottom: 1px solid var(--ros-line-soft); }
.ros-bib-title { font-size: 12.5px; color: var(--ros-ink); }
.ros-bib-meta { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }

/* ── skills ─────────────────────────────────────────────────────────────── */

.ros-skill {
  display: grid;
  gap: 1px;
  padding: 7px 9px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: none;
  color: var(--ros-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-skill:hover { border-color: var(--ros-line); background: var(--ros-paper-deep); }
.ros-skill-head { display: flex; align-items: baseline; gap: 6px; }
.ros-skill-now { font-size: 10.5px; color: var(--ros-accent); }
.ros-skill-stage { font-size: 10.5px; color: var(--ros-faint); }
.ros-skill-desc { font-size: 11.5px; color: var(--ros-muted); }
.ros-skill-meta { display: flex; gap: 8px; font-size: 10.5px; color: var(--ros-faint); }

/* ── "other" page ───────────────────────────────────────────────────────── */

.ros-other-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--ros-line);
}
.ros-other-hero.is-adopting { border-bottom-color: var(--ros-amber); }
.ros-other-hero-title { margin: 2px 0 4px; font-size: 19px; font-weight: 600; letter-spacing: -.01em; }
.ros-other-hero-copy { margin: 0; max-width: 72ch; font-size: 12.5px; color: var(--ros-muted); }
.ros-other-stats { display: flex; gap: 18px; }
.ros-other-stats > div { display: grid; text-align: right; }
.ros-other-stats strong { font-size: 18px; font-weight: 600; }
.ros-other-stats strong.is-warn { color: var(--ros-amber); }
.ros-other-stats span { font-size: 11px; color: var(--ros-faint); }
.ros-other-toolbar { display: flex; align-items: center; gap: 10px; }
.ros-other-toolbar-note { font-size: 11.5px; color: var(--ros-faint); }
.ros-other-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ros-other-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.ros-other-group { display: grid; gap: 6px; }
.ros-other-group-head { display: flex; align-items: baseline; gap: 8px; }
.ros-other-card {
  display: grid;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
}
.ros-other-card-head { display: flex; align-items: baseline; gap: 8px; }
.ros-other-title { flex: 1; min-width: 0; font-size: 12.5px; font-weight: 500; }
.ros-other-kind { font-size: 10.5px; color: var(--ros-faint); }
.ros-other-desc { font-size: 11.5px; color: var(--ros-muted); }
.ros-other-meta { display: flex; flex-wrap: wrap; gap: 8px; font-size: 10.5px; color: var(--ros-faint); }
.ros-other-source { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-other-sources { display: grid; gap: 2px; }
.ros-other-sources-label { font-size: 10.5px; color: var(--ros-faint); }
.ros-other-foot { display: flex; align-items: center; gap: 10px; }
.ros-other-flag { font-size: 10.5px; color: var(--ros-amber); }
.ros-other-empty-line { font-size: 12px; color: var(--ros-faint); }
.ros-other-body { display: grid; gap: 10px; }
.ros-other-loading { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--ros-faint); }
.ros-other-error { font-size: 11.5px; color: var(--ros-red); }
.ros-other-issues { display: grid; gap: 2px; font-size: 11px; color: var(--ros-muted); }
.ros-other-fallback { display: grid; gap: 4px; }
.ros-other-image { max-width: 100%; border: 1px solid var(--ros-line); border-radius: 6px; }
.ros-other-pre {
  max-height: 220px;
  overflow: auto;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11px;
  white-space: pre-wrap;
}
.ros-other-table-wrap { overflow-x: auto; }
.ros-other-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
.ros-other-table th,
.ros-other-table td { padding: 5px 8px; border-bottom: 1px solid var(--ros-line-soft); text-align: left; }
.ros-other-table-note { font-size: 11px; color: var(--ros-faint); }

/* ── disclosure, code, markdown, preview ────────────────────────────────── */

.ros-details {
  padding-top: 12px;
  border-top: 1px solid var(--ros-line);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-details summary { cursor: pointer; font-size: 12px; color: var(--ros-accent); }
.ros-details p { margin: 8px 0; max-width: 72ch; font-size: 11.5px; color: var(--ros-faint); }
.ros-technical-list { margin: 0; padding-left: 18px; font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-pre {
  max-height: 560px;
  overflow: auto;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper-deep);
  font-family: var(--ros-mono);
  font-size: 11.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  color: var(--ros-ink);
}
.ros-md { max-width: 72ch; font-size: 13px; color: var(--ros-ink); }
.ros-md-h { margin: 20px 0 8px; font-weight: 600; letter-spacing: -.01em; }
.ros-md-h:first-child { margin-top: 0; }
h3.ros-md-h { font-size: 15px; }
h4.ros-md-h { font-size: 13.5px; }
.ros-md-p { margin: 0 0 10px; line-height: 1.7; }
.ros-md-list { margin: 0 0 10px; padding-left: 20px; }
.ros-md-list li { margin: 2px 0; }
.ros-md-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--ros-line-soft);
  font-family: var(--ros-mono);
  font-size: 11.5px;
}
.ros-md-quote {
  margin: 0 0 10px;
  padding: 4px 0 4px 12px;
  border-left: 2px solid var(--ros-line);
  color: var(--ros-muted);
  font-family: var(--ros-serif);
}
.ros-preview { display: grid; gap: 12px; }
.ros-preview-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-preview-head { display: flex; align-items: center; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--ros-line); }
.ros-preview-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--ros-mono); font-size: 11.5px; }
.ros-preview-meta { font-size: 11px; color: var(--ros-faint); }
.ros-pane-head { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; }
.ros-pane-path { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }

/* ── states: empty, notice, spinner, toast ──────────────────────────────── */

.ros-empty {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 56px 16px;
  font-size: 12.5px;
  color: var(--ros-faint);
  text-align: center;
}
.ros-empty-title { font-size: 14px; font-weight: 600; color: var(--ros-ink); }
.ros-empty-line { font-size: 12px; color: var(--ros-faint); }
.ros-empty-inline { padding: 12px 0; font-size: 12px; color: var(--ros-faint); }
.ros-notice {
  display: grid;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-amber);
  border-radius: 6px;
  background: var(--ros-paper-deep);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-notice strong { font-size: 12.5px; color: var(--ros-ink); }
.ros-notice.is-warning { border-left-color: var(--ros-amber); }
.ros-notice.is-error { border-left-color: var(--ros-red); }
.ros-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid var(--ros-line);
  border-top-color: var(--ros-accent);
  border-radius: 50%;
  animation: ros-spin .7s linear infinite;
}
@keyframes ros-spin { to { transform: rotate(360deg); } }
.ros-toast {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 8px 14px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  font-size: 12px;
  color: var(--ros-ink);
  box-shadow: 0 4px 16px rgb(9 9 11 / 10%);
  animation: ros-toast-in .14s ease-out;
}
@keyframes ros-toast-in {
  from { opacity: 0; transform: translate(-50%, 4px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
.ros-digest {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--ros-accent-soft);
  font-size: 11.5px;
  color: var(--ros-accent);
}

/* ── dock: the narrow drawer next to the chat ───────────────────────────── */

.ros-dock {
  position: fixed;
  top: 68px;
  right: 16px;
  bottom: 16px;
  z-index: 1100;
  display: flex;
  width: 392px;
  max-width: calc(100vw - 32px);
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-paper);
  color: var(--ros-ink);
  font-family: var(--ros-sans);
  font-size: 13.5px;
  box-shadow: 0 10px 32px rgb(9 9 11 / 16%);
  animation: ros-dock-in .16s ease-out;
}
@keyframes ros-dock-in {
  from { opacity: 0; transform: translateX(8px); }
  to { opacity: 1; transform: translateX(0); }
}
.ros-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--ros-line);
  background: var(--ros-sheet);
}
.ros-dock-brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
.ros-dock-brand-text { min-width: 0; }
.ros-dock-title { font-size: 13.5px; font-weight: 650; }
.ros-dock-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-dock-head-actions { display: flex; align-items: center; gap: 2px; flex: 0 0 auto; }
.ros-icon-btn { width: 28px; height: 28px; padding: 0; justify-content: center; }
.ros-dock-expand {
  display: flex;
  align-items: center;
  gap: 8px;
  width: calc(100% - 28px);
  margin: 12px 14px 0;
  padding: 9px 12px;
  border: 1px solid var(--ros-accent);
  border-radius: 7px;
  background: var(--ros-accent);
  color: #fff;
  font: inherit;
  font-size: 13.5px;
  font-weight: 550;
  cursor: pointer;
}
.ros-dock-expand svg:last-child { margin-left: auto; }
.ros-dock-expand:hover { background: var(--ros-accent-strong); border-color: var(--ros-accent-strong); }
.ros-dock-selects { display: grid; gap: 8px; padding: 12px 14px; border-bottom: 1px solid var(--ros-line); }
.ros-dock-empty-line { font-size: 11.5px; color: var(--ros-faint); }
.ros-dock-stage-strip { display: flex; gap: 4px; }
.ros-dock-tabs { display: flex; gap: 2px; padding: 0 14px; border-bottom: 1px solid var(--ros-line); }
.ros-dock-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--ros-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.ros-dock-tab.is-active { border-bottom-color: var(--ros-accent); color: var(--ros-ink); font-weight: 600; }
.ros-dock-tab-badge {
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--ros-amber-soft);
  color: var(--ros-amber);
  font-size: 10px;
  text-align: center;
}
.ros-dock-body {
  display: grid;
  gap: 24px;
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 14px;
  align-content: start;
}
.ros-dock-section { display: grid; gap: 12px; }
.ros-dock-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ros-ink);
}
.ros-dock-count { font-size: 11px; font-weight: 400; color: var(--ros-faint); }
.ros-dock-pane { display: grid; gap: 12px; }
.ros-dock-foot-row { display: flex; align-items: center; gap: 12px; }
.ros-dock-attrs { display: grid; gap: 4px; font-size: 11.5px; }
.ros-dock-attrs > div { display: flex; justify-content: space-between; gap: 10px; }
.ros-dock-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border-top: 1px solid var(--ros-line);
  font-size: 11.5px;
  color: var(--ros-faint);
}
.ros-dock-foot > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.ros-dock-foot-hint { flex: 0 0 auto; font-size: 11px; color: var(--ros-faint); }
.ros-stage-pip {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  background: var(--ros-line-soft);
  color: var(--ros-faint);
}
.ros-stage-pip.is-pass { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-stage-pip.is-current { outline: 1.5px solid var(--ros-accent); outline-offset: 1px; }
.ros-next { display: grid; gap: 8px; }
.ros-next-kicker { font-size: 10.5px; letter-spacing: .05em; text-transform: uppercase; color: var(--ros-faint); }
.ros-next-label { font-size: 13.5px; font-weight: 600; }
.ros-empty-project {
  margin: 10px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-amber);
  border-radius: 8px;
  background: var(--ros-sheet);
  font-size: 12.5px;
}
.ros-empty-project p { margin: 4px 0; color: var(--ros-muted); }
.ros-empty-project code { display: inline-block; margin: 2px 0 4px; padding: 2px 6px; border-radius: 4px; background: var(--ros-line-soft); }
.ros-next-detail { font-size: 12px; color: var(--ros-muted); }
.ros-next-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.ros-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid var(--ros-line);
  border-radius: 6px;
  background: var(--ros-sheet);
  color: var(--ros-ink);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.ros-toggle:hover { border-color: var(--ros-faint); }
.ros-toggle-label { font-size: 11.5px; }
.ros-toggle-state { font-size: 11.5px; color: var(--ros-muted); }
/* The footer sits outside the dock, where the tokens are declared, so the light
   carries its own fallbacks: an undefined variable would paint nothing. */
.ros-toggle-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; }
.ros-toggle-dot.is-enforced { background: var(--ros-green, #15803d); }
.ros-toggle-dot.is-paused { background: var(--ros-amber, #b45309); }
.ros-toggle-dot.is-unjoined { background: var(--ros-line, #c6c6d2); border: 1px solid var(--ros-faint, #7b7b88); }
.ros-mode-enforced .ros-toggle-state { color: var(--ros-green, #15803d); }
.ros-mode-paused .ros-toggle-state { color: var(--ros-amber, #b45309); }
.ros-mode-unjoined { color: var(--ros-muted, #4a4a55); }
.ros-toggle.is-compact {
  position: relative;
  width: 28px;
  height: 28px;
  padding: 0;
  justify-content: center;
  border-color: transparent;
  background: none;
}
.ros-toggle.is-compact:hover { background: var(--ros-line-soft); border-color: transparent; }
.ros-toggle.is-compact.is-open { border-color: var(--ros-accent); background: var(--ros-accent-soft); }
.ros-toggle.is-compact .ros-toggle-label { display: none; }
.ros-toggle.is-compact .ros-toggle-badge {
  position: absolute;
  top: -3px;
  right: -3px;
  margin: 0;
}
.ros-toggle-badge {
  min-width: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--ros-amber-soft);
  color: var(--ros-amber);
  font-size: 10px;
  text-align: center;
}

/* ── the story: content first, gate last ────────────────────────────────── */

/**
 * These blocks render the research substance (numbers, sentences, positions)
 * instead of the file inventory. They are the reason the workbench exists: a
 * gate checklist can be re-read in the project folder, a claim × evidence grid
 * cannot.
 */

.ros-spine {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  border: 1px solid var(--ros-line);
  border-radius: var(--ros-radius);
  background: var(--ros-sheet);
  overflow: hidden;
}
.ros-spine-node {
  position: relative;
  display: grid;
  gap: 6px;
  align-content: start;
  min-width: 0;
  padding: 14px 16px 16px;
  border-left: 2px solid var(--ros-line-soft);
}
.ros-spine-node:first-child { border-left: 0; }
.ros-spine-node.is-done { border-left-color: var(--ros-accent); }
.ros-spine-node.is-open { border-left-color: var(--ros-amber); }
.ros-spine-node.is-empty { border-left-color: var(--ros-line); background: var(--ros-paper); }
.ros-spine-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .06em;
  color: var(--ros-faint);
}
.ros-spine-node.is-done .ros-spine-head { color: var(--ros-accent-strong); }
.ros-spine-node.is-open .ros-spine-head { color: var(--ros-amber); }
.ros-spine-main {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  font-size: 13px;
  font-weight: 550;
  line-height: 1.5;
  color: var(--ros-ink);
}
.ros-spine-node.is-empty .ros-spine-main { color: var(--ros-faint); font-weight: 500; }
.ros-spine-detail { font-size: 11.5px; line-height: 1.45; color: var(--ros-muted); }
.ros-spine-link {
  position: absolute;
  top: 50%;
  right: -4px;
  width: 8px;
  height: 8px;
  border-top: 1.5px solid var(--ros-line);
  border-right: 1.5px solid var(--ros-line);
  background: var(--ros-sheet);
  transform: translateY(-50%) rotate(45deg);
  z-index: 1;
}

/* claim × evidence */
.ros-matrix-wrap { overflow-x: auto; }
.ros-matrix { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.ros-matrix th,
.ros-matrix td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--ros-line-soft);
  text-align: center;
  font-weight: 500;
}
.ros-matrix thead th {
  padding-bottom: 6px;
  border-bottom: 1.5px solid var(--ros-line);
  font-size: 11px;
  letter-spacing: .05em;
  color: var(--ros-faint);
  text-transform: uppercase;
}
.ros-matrix-col { display: block; margin-top: 2px; font-size: 10px; letter-spacing: 0; text-transform: none; }
.ros-matrix-col.is-pass { color: var(--ros-green); }
.ros-matrix-col.is-fail { color: var(--ros-red); }
.ros-matrix-col.is-pending { color: var(--ros-amber); }
.ros-matrix-claim {
  width: 46%;
  text-align: left !important;
  white-space: normal;
}
.ros-matrix-claim code {
  margin-right: 8px;
  font-family: var(--ros-mono);
  font-size: 11px;
  color: var(--ros-faint);
}
.ros-matrix-claim span { color: var(--ros-ink); }
.ros-cell span {
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 650;
}
.ros-cell.is-none span { color: var(--ros-faint); }
.ros-cell.is-support span { background: var(--ros-green-soft); color: var(--ros-green); }
.ros-cell.is-refute span { background: var(--ros-red-soft); color: var(--ros-red); }
.ros-cell.is-pending span { background: var(--ros-amber-soft); color: var(--ros-amber); }
.ros-matrix-foot { margin-top: 10px; font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* ours vs baseline */
.ros-deltas { display: grid; gap: 18px; }
.ros-delta { display: grid; gap: 6px; }
.ros-delta-head { display: flex; align-items: baseline; gap: 8px; }
.ros-delta-name { font-size: 13.5px; font-weight: 600; color: var(--ros-ink); }
.ros-delta-exp { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-delta-chip {
  margin-left: auto;
  padding: 1px 8px;
  border: 1px solid var(--ros-accent);
  border-radius: 999px;
  background: var(--ros-accent-soft);
  color: var(--ros-accent-strong);
  font-size: 11.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.ros-delta-row { display: grid; grid-template-columns: 34px minmax(0, 1fr) 56px; align-items: center; gap: 10px; }
.ros-delta-tag { font-size: 11.5px; color: var(--ros-muted); }
.ros-delta-track { height: 10px; border-radius: 3px; background: var(--ros-paper-deep); overflow: hidden; }
.ros-delta-fill { display: block; height: 100%; border-radius: 3px; }
.ros-delta-fill.is-baseline { background: repeating-linear-gradient(135deg, var(--ros-line) 0 4px, var(--ros-line-soft) 4px 8px); }
.ros-delta-fill.is-ours { background: var(--ros-accent); }
.ros-delta-value { font-family: var(--ros-mono); font-size: 12px; text-align: right; color: var(--ros-ink); font-variant-numeric: tabular-nums; }
.ros-delta-foot { font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* per-fold spread */
.ros-folds { display: grid; gap: 16px; }
.ros-fold { display: grid; gap: 6px; }
.ros-fold-head { display: flex; gap: 12px; font-size: 11.5px; color: var(--ros-muted); }
.ros-fold-head b { font-family: var(--ros-mono); font-size: 12px; color: var(--ros-ink); }
.ros-fold-track {
  position: relative;
  height: 22px;
  border-bottom: 1.5px solid var(--ros-line);
}
.ros-fold-mean {
  position: absolute;
  top: 0;
  bottom: -4px;
  width: 0;
  border-left: 1.5px dashed var(--ros-accent);
}
.ros-fold-dot {
  position: absolute;
  top: 9px;
  width: 10px;
  height: 10px;
  margin-left: -5px;
  border: 1.5px solid var(--ros-sheet);
  border-radius: 50%;
  background: var(--ros-accent);
}
.ros-fold-range { display: flex; justify-content: space-between; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }

/* novelty quadrant */
.ros-novelty { display: grid; gap: 12px; }
.ros-quad {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  overflow: hidden;
}
.ros-quad-cell { display: grid; gap: 6px; align-content: start; min-height: 92px; padding: 12px 14px; }
.ros-quad-cell:nth-child(odd) { border-right: 1px solid var(--ros-line-soft); }
.ros-quad-cell:nth-child(-n+2) { border-bottom: 1px solid var(--ros-line-soft); }
.ros-quad-cell.is-a { background: var(--ros-red-soft); }
.ros-quad-cell.is-b { background: var(--ros-amber-soft); }
.ros-quad-cell.is-c { background: var(--ros-accent-soft); }
.ros-quad-cell.is-empty { background: var(--ros-paper); }
.ros-quad-head { display: grid; gap: 2px; }
.ros-quad-head b { font-size: 12px; font-weight: 650; color: var(--ros-ink); }
.ros-quad-head span { font-size: 11px; color: var(--ros-muted); }
.ros-quad-dots { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-quad-dot {
  padding: 2px 7px;
  border: 1px solid var(--ros-line);
  border-radius: 4px;
  background: var(--ros-sheet);
  font-family: var(--ros-mono);
  font-size: 10.5px;
  color: var(--ros-ink);
}
.ros-quad-none { font-size: 11px; color: var(--ros-faint); }
.ros-novelty-counts { display: flex; align-items: center; gap: 14px; font-size: 11.5px; color: var(--ros-muted); }
.ros-novelty-note { color: var(--ros-faint); }

.ros-neighbors-new { display: grid; gap: 12px; margin-top: 14px; }
.ros-neighbor-new { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--ros-line-soft); border-radius: 8px; }
.ros-neighbor-head { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.ros-neighbor-ref-new { font-size: 11.5px; color: var(--ros-ink); font-weight: 550; }
.ros-neighbor-head code { margin-left: auto; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-neighbor-line { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; font-size: 12.5px; line-height: 1.6; color: var(--ros-ink); }
.ros-neighbor-line > span { font-size: 11px; color: var(--ros-faint); }
.ros-neighbor-line.is-falsifier { color: var(--ros-muted); }

/* method ladder */
.ros-flow { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 10px; }
.ros-flow-step {
  position: relative;
  display: grid;
  gap: 3px;
  align-content: start;
  padding: 12px 14px;
  border: 1px solid var(--ros-line);
  border-left: 3px solid var(--ros-accent);
  border-radius: 8px;
  background: var(--ros-sheet);
}
.ros-flow-step b { font-size: 13px; font-weight: 600; line-height: 1.45; color: var(--ros-ink); }
.ros-flow-step small { font-size: 11.5px; line-height: 1.5; color: var(--ros-muted); }
.ros-flow-index { font-family: var(--ros-mono); font-size: 10px; color: var(--ros-faint); }
.ros-flow-arrow { position: absolute; right: -10px; top: 50%; transform: translateY(-50%); color: var(--ros-line); font-size: 12px; }
.ros-flow-arrow::before { content: '▸'; }
.ros-method { display: grid; gap: 16px; }
.ros-ladder { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.ros-ladder-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: start;
  padding: 12px 14px;
  border: 1px solid var(--ros-line-soft);
  border-left: 3px solid var(--ros-line);
  border-radius: 8px;
}
.ros-ladder-row.is-chosen { border-color: var(--ros-accent); border-left-color: var(--ros-accent); background: var(--ros-accent-soft); }
.ros-ladder-rank { font-size: 11px; font-weight: 600; color: var(--ros-muted); }
.ros-ladder-row.is-chosen .ros-ladder-rank { color: var(--ros-accent-strong); }
.ros-ladder-body { display: grid; gap: 4px; min-width: 0; }
.ros-ladder-body b { font-size: 13.5px; color: var(--ros-ink); }
.ros-ladder-body p { margin: 0; font-size: 12.5px; line-height: 1.6; color: var(--ros-muted); }
.ros-ladder-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11px; color: var(--ros-faint); }
.ros-ladder-mark { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 650; white-space: nowrap; }
.ros-ladder-mark.is-chosen { color: var(--ros-accent-strong); }
.ros-ladder-mark.is-rec { color: var(--ros-faint); font-weight: 500; }
.ros-method-sections { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.ros-method-section { display: grid; gap: 4px; padding-top: 10px; border-top: 1.5px solid var(--ros-line); }
.ros-method-section b { font-size: 12px; color: var(--ros-ink); }
.ros-method-section p { margin: 0; font-size: 12px; line-height: 1.65; color: var(--ros-muted); }
.ros-method-why { font-size: 12.5px; color: var(--ros-muted); }

/* prereg sheet */
.ros-preregs { display: grid; gap: 16px; }
.ros-prereg { display: grid; gap: 8px; padding: 14px 16px; border: 1px solid var(--ros-line); border-radius: 8px; background: var(--ros-paper); }
.ros-prereg-head { display: flex; align-items: center; gap: 8px; }
.ros-prereg-head b { font-family: var(--ros-mono); font-size: 12.5px; color: var(--ros-ink); }
.ros-prereg-head code { margin-left: auto; font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); }
.ros-prereg-q { margin: 0; font-size: 13.5px; font-weight: 550; line-height: 1.6; color: var(--ros-ink); }
.ros-prereg-line { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; font-size: 12.5px; line-height: 1.65; color: var(--ros-ink); }
.ros-prereg-line > span { font-size: 11px; color: var(--ros-faint); }
.ros-prereg-line ul { margin: 0; padding-left: 16px; display: grid; gap: 2px; }
.ros-prereg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ros-prereg-grid > div { display: grid; gap: 2px; padding: 8px 10px; border: 1px solid var(--ros-line-soft); border-radius: 6px; background: var(--ros-sheet); font-size: 12px; line-height: 1.55; color: var(--ros-ink); }
.ros-prereg-grid span { font-size: 10.5px; letter-spacing: .04em; color: var(--ros-faint); }
.ros-prereg-foot { display: flex; flex-wrap: wrap; gap: 14px; font-size: 11px; color: var(--ros-muted); }

/* search funnel */
.ros-funnel { display: grid; gap: 7px; }
.ros-funnel-row { display: grid; grid-template-columns: 46px minmax(0, 1fr) 44px; align-items: center; gap: 10px; }
.ros-funnel-label { font-size: 11.5px; color: var(--ros-muted); }
.ros-funnel-track { height: 12px; border-radius: 3px; background: var(--ros-paper-deep); overflow: hidden; }
.ros-funnel-fill { display: block; height: 100%; background: var(--ros-accent); }
.ros-funnel-fill.is-muted { background: var(--ros-line); }
.ros-funnel-value { font-family: var(--ros-mono); font-size: 12px; text-align: right; color: var(--ros-ink); font-variant-numeric: tabular-nums; }

/* paper coverage */
.ros-coverage { display: grid; gap: 10px; }
.ros-coverage-head { display: flex; justify-content: space-between; font-size: 11.5px; color: var(--ros-muted); }
.ros-coverage-grid { display: grid; gap: 4px; align-items: center; }
.ros-coverage-corner { height: 1px; }
.ros-coverage-col { font-size: 10.5px; text-align: center; color: var(--ros-faint); }
.ros-coverage-col.is-orphan { color: var(--ros-red); text-decoration: underline dotted; }
.ros-coverage-row { display: flex; align-items: center; gap: 6px; font-size: 11.5px; }
.ros-coverage-row code { font-family: var(--ros-mono); color: var(--ros-ink); }
.ros-coverage-cell { height: 18px; border-radius: 3px; background: var(--ros-paper-deep); }
.ros-coverage-cell.is-hit { background: var(--ros-accent); }
.ros-coverage-foot { font-size: 11.5px; line-height: 1.6; color: var(--ros-faint); }

/* figure wall with captions */
.ros-wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.ros-wall-card {
  display: grid;
  gap: 8px;
  align-items: start;
  padding: 10px;
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  background: var(--ros-sheet);
  text-align: left;
  cursor: pointer;
}
.ros-wall-card:hover { border-color: var(--ros-accent); }
.ros-wall-img {
  display: block;
  width: 100%;
  height: 156px;
  border: 1px solid var(--ros-line-soft);
  border-radius: 5px;
  background: var(--ros-sheet);
  overflow: hidden;
}
.ros-wall-img img { width: 100%; height: 100%; object-fit: contain; padding: 6px; }
.ros-wall-body { display: grid; gap: 4px; min-width: 0; }
.ros-wall-title { font-family: var(--ros-mono); font-size: 10.5px; color: var(--ros-faint); word-break: break-all; }
.ros-wall-caption { font-size: 12.5px; line-height: 1.55; color: var(--ros-ink); }

/* review matrix */
.ros-review { display: grid; gap: 12px; }
.ros-review-head { display: flex; align-items: center; gap: 10px; font-size: 11.5px; color: var(--ros-muted); }
.ros-review-roles { display: flex; flex-wrap: wrap; gap: 8px; }
.ros-review-role {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 3px 9px;
  border: 1px solid var(--ros-line-soft);
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--ros-muted);
}
.ros-review-role b { color: var(--ros-ink); }
.ros-review-objection { padding: 10px 12px; border-left: 3px solid var(--ros-amber); background: var(--ros-amber-soft); border-radius: 0 6px 6px 0; font-size: 12.5px; line-height: 1.6; color: var(--ros-ink); }
.ros-review-objection span { display: block; font-size: 10.5px; letter-spacing: .04em; color: var(--ros-amber); }
.ros-review-rows { display: grid; gap: 1px; border: 1px solid var(--ros-line-soft); border-radius: 8px; overflow: hidden; }
.ros-review-row { display: grid; grid-template-columns: 52px 44px minmax(0, 1fr) 76px; gap: 10px; align-items: start; padding: 10px 12px; background: var(--ros-sheet); }
.ros-review-row.is-open { background: var(--ros-amber-soft); }
.ros-review-id { font-family: var(--ros-mono); font-size: 11px; color: var(--ros-faint); }
.ros-review-sev { font-size: 10.5px; color: var(--ros-muted); }
.ros-review-sev.is-major { color: var(--ros-red); font-weight: 600; }
.ros-review-text { display: grid; gap: 3px; min-width: 0; }
.ros-review-text b { font-size: 12.5px; font-weight: 550; line-height: 1.55; color: var(--ros-ink); }
.ros-review-text p { margin: 0; font-size: 11.5px; line-height: 1.6; color: var(--ros-muted); }
.ros-review-state { font-size: 11px; text-align: right; }
.ros-review-state.is-done { color: var(--ros-green); }
.ros-review-state.is-open { color: var(--ros-amber); }

/* survey brief + route card */
.ros-brief { display: grid; gap: 12px; }
.ros-brief-row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; font-size: 13px; line-height: 1.65; color: var(--ros-ink); }
.ros-brief-row > span { font-size: 11px; letter-spacing: .04em; color: var(--ros-faint); padding-top: 2px; }
.ros-brief-list { display: flex; flex-wrap: wrap; gap: 6px; }
.ros-brief-tag { padding: 2px 8px; border: 1px solid var(--ros-line); border-radius: 4px; font-size: 11.5px; color: var(--ros-ink); }
.ros-route-claim { font-size: 15px; font-weight: 600; line-height: 1.6; color: var(--ros-ink); }
.ros-route-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ros-route-cell { display: grid; gap: 3px; padding: 10px 12px; border: 1px solid var(--ros-line-soft); border-radius: 6px; background: var(--ros-paper); }
.ros-route-cell span { font-size: 10.5px; letter-spacing: .04em; color: var(--ros-faint); }
.ros-route-cell b { font-size: 12.5px; font-weight: 550; line-height: 1.6; color: var(--ros-ink); }
.ros-route-weeks { font-family: var(--ros-mono); }

/* the gate becomes one line at the bottom of the page */
.ros-gate-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--ros-line);
  border-radius: 8px;
  background: var(--ros-sheet);
  font-size: 12px;
  color: var(--ros-muted);
}
.ros-gate-strip.is-pass { border-left: 3px solid var(--ros-green); }
.ros-gate-strip.is-blocked { border-left: 3px solid var(--ros-amber); }
.ros-gate-strip b { color: var(--ros-ink); font-weight: 600; }
.ros-gate-strip .ros-gate-summary { display: flex; align-items: center; gap: 8px; }
.ros-gate-strip details { flex-basis: 100%; }
.ros-gate-strip summary { font-size: 11.5px; color: var(--ros-faint); cursor: pointer; }
.ros-gate-strip summary:hover { color: var(--ros-accent); }
.ros-gate-note { font-size: 11.5px; color: var(--ros-faint); }

@media (max-width: 1180px) {
  .ros-spine { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ros-spine-node:nth-child(4) { border-left: 0; }
  .ros-wall { grid-template-columns: minmax(0, 1fr); }
  .ros-route-grid, .ros-prereg-grid { grid-template-columns: minmax(0, 1fr); }
}

/* ── command rows in the transcript ─────────────────────────────────────── */

/**
 * One read-only command, in the same rhythm as the tool rows above it: a title,
 * a separator dot, one line of verdict, and a line count. Expanded, the report
 * hangs under a quiet rule instead of a code block, because what opens there is
 * Chinese prose, not code. The card sits inside DSH's chat column rather than
 * the workbench overlay, so it reads the host's alias tokens with literal
 * fallbacks and never the --ros-* ones: those live on .ros-workbench and
 * .ros-dock only.
 */
.ros-cmd { display: flex; flex-direction: column; }
.ros-cmd-head {
  display: flex;
  align-items: center;
  width: 100%;
  margin: 0;
  padding: 2px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.ros-cmd-head.is-static { cursor: default; }
.ros-cmd-head:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4f46e5); outline-offset: 2px; border-radius: 6px; }
.ros-cmd-name {
  flex: none;
  font-size: 13px;
  /* Same weight as the host's own command row: this card sits in that list, so
     the name must not look like a different kind of row. */
  font-weight: 400;
  color: var(--dsw-alias-label-primary, #15151a);
}
.ros-cmd[data-state='error'] .ros-cmd-name { color: var(--dsw-alias-state-error-primary, #b91c1c); }
.ros-cmd-sep {
  flex: none;
  width: 2px;
  height: 2px;
  margin: 0 8px;
  border-radius: 1px;
  background: var(--dsw-alias-label-caption, #c6c6d2);
}
.ros-cmd-summary {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 24px;
  color: var(--dsw-alias-label-secondary, #4a4a55);
}
.ros-cmd[data-state='error'] .ros-cmd-summary { color: var(--dsw-alias-state-error-primary, #b91c1c); }
.ros-cmd-toggle {
  flex: none;
  margin-left: 10px;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #7b7b88);
}
.ros-cmd-head:hover .ros-cmd-toggle { color: var(--dsw-alias-label-primary, #15151a); }
.ros-cmd-body {
  max-height: 320px;
  margin: 4px 0 8px 2px;
  padding: 2px 0 2px 14px;
  overflow: auto;
  border-left: 2px solid var(--dsw-alias-border-l2, #e4e4ec);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.75;
  color: var(--dsw-alias-label-primary, #15151a);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

/* ── responsive ─────────────────────────────────────────────────────────── */

@media (max-width: 1180px) {
  .ros-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ros-span-5, .ros-span-7 { grid-column: span 12; }
  .ros-figure-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 900px) {
  .ros-side { flex-basis: 64px; padding-inline: 8px; }
  .ros-brand, .ros-nav-text, .ros-nav-count, .ros-project { display: none; }
  .ros-content { padding: 20px 16px 48px; }
  .ros-page { gap: 32px; }
  .ros-two-col { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 720px) {
  .ros-kpis { grid-template-columns: minmax(0, 1fr); }
  .ros-topbar { padding-inline: 12px; }
  .ros-topbar-project { max-width: 120px; }
  .ros-figure-grid { grid-template-columns: minmax(0, 1fr); }
}
`;
		let installed = false;
		/** Inject the workbench stylesheet once per document. */
		function ensureStyles() {
			if (typeof document === "undefined") return;
			if (installed && document.querySelector("style[data-plugin=\"research-os\"]") !== null) return;
			for (const node of document.querySelectorAll("style[data-plugin=\"research-os\"]")) node.remove();
			const tag = document.createElement("style");
			tag.dataset.plugin = "research-os";
			tag.textContent = CSS;
			document.head.appendChild(tag);
			installed = true;
		}
		// lib/types/client/notices.js
		/**
		* Immediate feedback for commands whose result has no turn to render into.
		*
		* DSH paints a command's output as a flow node inside the session transcript,
		* and a session that has not started its first turn (a brand-new chat, or a
		* restored blank one) does not paint it: the node shows up when the next message
		* opens the conversation. That delay is why `/ros-next` looks dead in a fresh
		* chat even though it already ran and its output is in the session log.
		*
		* The client command service emits `command/executed` for exactly this case and
		* the conversation facade documents `notify()` for "detached command results", so
		* a read-only command can answer at the composer immediately - without starting a
		* model turn, which is what the human asked us not to do.
		*
		* The composer notice has no dismiss and no timeout (DSH 0.2.2: `InputBar`
		* renders an info notice until the next one replaces it), so it is only worth
		* spending on the one case that has nowhere else to print: a transcript that
		* paints nothing yet. Once the chat view is active the command row carries the
		* report (see CommandCard.tsx), and the notice is a duplicate. `transcriptPaints`
		* is that question, asked of the conversation binding rather than guessed, and
		* `scheduleClear` asks it again on every paint: the notice leaves the moment its
		* row arrives, so a session that starts blank does not keep the strip forever.
		*/
		/** Commands that never start a turn, so their result needs the notice channel. */
		const NOTICE_COMMANDS = [
			"ros-pass",
			"ros-back",
			"ros-rule",
			"ros",
			"ros-add-rule",
			"ros-edit-rule",
			"ros-drop-rule",
			"ros-new",
			"ros-adopt",
			"ros-rebuild",
			"ros-rename",
			"ros-move",
			"ros-remove",
			"ros-use",
			"ros-project",
			"ros-doctor",
			"ros-enable",
			"ros-disable"
		];
		/**
		* What to show for one executed command, or `null` when the transcript will show
		* it anyway (a skill command starts a turn) or there is nothing to show.
		*/
		function commandNotice(name, result) {
			if (!NOTICE_COMMANDS.includes(name)) return null;
			if (result === null || typeof result !== "object") return null;
			const record = result;
			if (typeof record.text !== "string") return null;
			const text = record.text.trim();
			if (text === "") return null;
			return {
				level: record.kind === "error" ? "error" : "info",
				text: text.length > 900 ? `${text.slice(0, 900)}…` : text
			};
		}
		/** How long a clear-watcher may live when the transcript never paints. */
		const CLEAR_WATCH_MS = 18e5;
		/**
		* Whether the transcript already paints a row for this session.
		*
		* The chat view's own activation rule is "some painted node is not a command"
		* (`chatViewDefinition.isActive`), and this asks the same question of the same
		* snapshot: a session holding only command rows still shows the empty-hero, so
		* its command output has nowhere else to go. Reading `views.get` does not
		* activate the target, which keeps this probe free of side effects on the view
		* ring.
		*
		* Every lookup is optional and the answer defaults to "does not paint": a shell
		* without the conversation service keeps the old behavior, notice included.
		* @param ctx - the client context that owns the command listener.
		* @param sessionId - session the command ran in.
		* @returns whether a painted row already exists.
		*/
		function transcriptPaints(ctx, sessionId) {
			try {
				const view = (ctx.get?.("uiConversation"))?.binding?.(sessionId)?.snapshot?.getSnapshot?.()?.views?.get?.("chat");
				const nodes = view?.nodes;
				if (nodes === void 0 || typeof nodes.get !== "function") return false;
				return (view?.order ?? []).some((key) => {
					const kind = nodes.get?.(key)?.kind;
					return kind !== void 0 && kind !== "command";
				});
			} catch {
				return false;
			}
		}
		/**
		* Subscribe to `command/executed` and paint the result on the composer of the
		* session that ran it. Every lookup is optional: a shell without the sessions or
		* conversation services keeps working, it just keeps the old delay.
		*/
		function installCommandNotices(ctx) {
			if (typeof ctx.on !== "function") return;
			ctx.on("command/executed", (sessionId, name, result) => {
				const notice = commandNotice(typeof name === "string" ? name : "", result);
				if (notice === null) return;
				if (transcriptPaints(ctx, sessionId)) return;
				try {
					const actx = (ctx.get?.("sessions"))?.scope?.(sessionId);
					const sink = (actx?.get?.("conversation"))?.input?.for?.(actx);
					sink?.notify?.(notice.level, notice.text);
					scheduleClear(ctx, sessionId, sink);
				} catch {}
			});
		}
		/**
		* Clear the composer notice once the transcript paints the command row.
		*
		* DSH never clears an info notice on its own (only the next notice replaces
		* it), and a blank session stays blank until the first turn, so waiting is the
		* only option that keeps both behaviors: immediate feedback at the composer,
		* and no permanent duplicate once the row exists.
		* @param ctx - the client context that owns the conversation service.
		* @param sessionId - session the command ran in.
		* @param sink - the facade whose notice should be cleared, when it exposes one.
		*/
		function scheduleClear(ctx, sessionId, sink) {
			const store = sink?.notices;
			if (store === void 0 || typeof store.getSnapshot !== "function" || typeof store.set !== "function") return;
			const seq = store.getSnapshot()?.seq;
			if (seq === void 0) return;
			let unsubscribe;
			let done = false;
			const stop = () => {
				done = true;
				try {
					if (typeof unsubscribe === "function") unsubscribe();
				} catch {}
			};
			try {
				const subscribe = ctx.get?.("uiConversation")?.binding?.(sessionId)?.snapshot?.subscribe;
				if (typeof subscribe !== "function") return;
				unsubscribe = subscribe(() => {
					if (done) return;
					if (!transcriptPaints(ctx, sessionId)) return;
					stop();
					try {
						if (store.getSnapshot?.()?.seq !== seq) return;
						store.set?.(null);
					} catch {}
				});
				globalThis.setTimeout(() => {
					if (!done) stop();
				}, CLEAR_WATCH_MS).unref?.();
			} catch {}
		}
		// lib/types/client/index.js
		/**
		* Read-only commands whose report is long enough to need a transcript card.
		* A skill command is not here: it opens a turn, and the turn is its display.
		*/
		const COMMAND_CARDS = [
			"ros-doctor",
			"ros-use",
			"ros-project",
			"ros-pass",
			"ros-back",
			"ros-rule",
			"ros",
			"ros-add-rule",
			"ros-edit-rule",
			"ros-drop-rule",
			"ros-new",
			"ros-adopt",
			"ros-rebuild",
			"ros-rename",
			"ros-move",
			"ros-remove",
			"ros-enable",
			"ros-disable"
		];
		/**
		* Services this browser half needs before it may run. `slots` is the key one:
		* without declaring it cordis activates the plugin immediately, `ctx.slots` is
		* still undefined, and the whole web boot aborts with "entry did not activate".
		*/
		const inject = ["slots"];
		/**
		* Client plugin body: a sidebar-footer toggle, two frame-level overlays (the
		* non-modal dock and the expanded workbench), and the transcript rows of the
		* read-only commands. All of it is read-only: the overlays render project state
		* and copy the `/ros-*` command a human then types, and a command card only
		* shows text the session already recorded. Every slot named here is declared by
		* the layout, sidebar, or chat package; `slots.inject` waits for the
		* declaration, so a shell without one simply never runs its factory.
		*/
		function apply(ctx) {
			ensureStyles();
			installCommandNotices(ctx);
			const slots = ctx.slots;
			slots.inject("sidebar.footer.action", () => slots.register({
				name: "sidebar.footer.action",
				id: "research-os",
				order: 20
			}, Toggle));
			slots.inject("shell.overlay", () => slots.register({
				name: "shell.overlay",
				id: "research-os-dock",
				order: 19
			}, Dock));
			slots.inject("shell.overlay", () => slots.register({
				name: "shell.overlay",
				id: "research-os",
				order: 20
			}, Panel));
			for (const name of COMMAND_CARDS) slots.inject("conversation.chat.commandview", () => slots.register({
				name: "conversation.chat.commandview",
				id: `research-os-command-${name}`,
				order: 80,
				key: name
			}, RosCommandCard));
		}
		exports.COMMAND_CARDS = COMMAND_CARDS;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map