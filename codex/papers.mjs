// lib/types/kernel/publications.js
const clean = (s) => typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 480) : "";
const link = (s) => clean(s).startsWith("https://") ? clean(s) : null;
async function searchPublications(query, count = 5, request = fetch) {
	const q = query.trim();
	if (!q || q.length > 400) throw Error("请提供简短的公开检索词或论文题名");
	const rows = Number.isInteger(count) ? Math.max(1, Math.min(10, count)) : 5;
	const failures = [];
	for (const service of ["OpenAlex", "Crossref"]) {
		const oa = service === "OpenAlex";
		const url = new URL(oa ? "https://api.openalex.org/works" : "https://api.crossref.org/works");
		url.searchParams.set(oa ? "search" : "query.title", q);
		url.searchParams.set(oa ? "per_page" : "rows", String(rows));
		url.searchParams.set("filter", oa ? "primary_location.source.type:conference|journal" : "type:proceedings-article,type:journal-article");
		url.searchParams.set("select", oa ? "title,authorships,publication_year,primary_location,doi,id,is_retracted" : "title,DOI,container-title,author,published,type,URL");
		try {
			const response = await request(url, {
				redirect: "error",
				signal: AbortSignal.timeout(12e3)
			});
			if (!response.ok) throw Error(String(response.status));
			const data = await response.json();
			const candidates = (oa ? data.results : data.message.items).slice(0, rows).map((item) => {
				const loc = item.primary_location;
				const authors = oa ? item.authorships : item.author;
				const doi = clean(item.doi ?? item.DOI).replace(/^https?:\/\/doi\.org\//i, "");
				return {
					title: clean(oa ? item.title : item.title?.[0]),
					authors: Array.isArray(authors) ? authors.slice(0, 3).map((a) => clean(oa ? a.author?.display_name : [a.given, a.family].join(" "))) : [],
					venue: clean(oa ? loc?.source?.display_name : item["container-title"]?.[0]),
					year: (oa ? item.publication_year : item.published?.["date-parts"]?.[0]?.[0]) ?? null,
					doi: /^10\.48550\/arxiv\./i.test(doi) ? null : doi || null,
					preprintDoi: /^10\.48550\/arxiv\./i.test(doi) ? doi : null,
					record: link(loc?.landing_page_url) ?? link(item.URL) ?? link(item.id),
					pdf: link(loc?.pdf_url),
					retracted: item.is_retracted ?? null
				};
			}).filter((p) => p.title);
			if (candidates.length) return {
				service,
				failures,
				candidates,
				next: "按题名和作者核对会议或期刊原页。阅读全文后检查方法、结果表和局限，再判断能否直接比较。"
			};
			failures.push(service + " 没有返回候选");
		} catch (e) {
			failures.push(service + " 查询失败 " + (e instanceof Error && /^\d{3}$/.test(e.message) ? e.message : ""));
		}
	}
	return {
		failures,
		candidates: [],
		next: "改查会议论文集或期刊官网。检索失败时，发表状态和方法重合程度仍待核实。"
	};
}
// lib/types/codex/papers.js
const [query, size, ...extra] = process.argv.slice(2);
if (!query?.trim() || extra.length || size && !/^(?:[1-9]|10)$/.test(size)) {
	console.error("用法：node papers.mjs \"公开关键词或论文标题\" [返回数 1–10]");
	process.exitCode = 1;
} else try {
	console.log(JSON.stringify(await searchPublications(query, size ? Number(size) : void 0), null, 2));
} catch (e) {
	console.error(e instanceof Error ? e.message : "检索失败");
	process.exitCode = 1;
}
export {};
