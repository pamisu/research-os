import { searchPublications } from '../kernel/publications.js';
const [query, size, ...extra] = process.argv.slice(2);
if (!query?.trim() || extra.length || (size && !/^(?:[1-9]|10)$/.test(size))) {
    console.error('用法：node papers.mjs "公开关键词或论文标题" [返回数 1–10]');
    process.exitCode = 1;
}
else {
    try {
        console.log(JSON.stringify(await searchPublications(query, size ? Number(size) : undefined), null, 2));
    }
    catch (e) {
        console.error(e instanceof Error ? e.message : '检索失败');
        process.exitCode = 1;
    }
}
