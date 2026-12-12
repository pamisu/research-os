/**
 * Tolerant BibTeX reader for the V4 citation audit.
 *
 * It is intentionally not a full BibTeX implementation: it extracts entry keys
 * and the fields the audit needs (DOI / arXiv / title / year), never executes
 * anything, and reports malformed entries as data instead of throwing. Zotero,
 * Better BibTeX and Overleaf exports are the intended producers.
 */
import { sha256Text } from './hash.js';
function cleanValue(raw) {
    return raw
        .replace(/[{}]/g, '')
        .replace(/\\[a-zA-Z]+\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function findClosing(text, openIndex, open, close) {
    let depth = 0;
    let quoted = false;
    for (let index = openIndex; index < text.length; index += 1) {
        const char = text[index];
        if (char === '\\') {
            index += 1;
            continue;
        }
        if (open === '{' && char === '"')
            quoted = !quoted;
        if (quoted)
            continue;
        if (char === open)
            depth += 1;
        else if (char === close) {
            depth -= 1;
            if (depth === 0)
                return index;
        }
    }
    return -1;
}
function parseValue(text, start) {
    let index = start;
    while (index < text.length && /\s/.test(text[index] ?? ''))
        index += 1;
    if (index >= text.length)
        return null;
    const char = text[index];
    if (char === '{') {
        const close = findClosing(text, index, '{', '}');
        if (close < 0)
            return null;
        return { value: text.slice(index + 1, close), end: close + 1 };
    }
    if (char === '"') {
        let cursor = index + 1;
        while (cursor < text.length) {
            if (text[cursor] === '\\') {
                cursor += 2;
                continue;
            }
            if (text[cursor] === '"')
                return { value: text.slice(index + 1, cursor), end: cursor + 1 };
            cursor += 1;
        }
        return null;
    }
    let end = index;
    while (end < text.length && text[end] !== ',' && text[end] !== ')')
        end += 1;
    return { value: text.slice(index, end), end };
}
function parseEntryBody(body, errors, label) {
    const comma = body.indexOf(',');
    if (comma < 0) {
        errors.push(`${label}: 缺少 key 后的逗号`);
        return null;
    }
    const key = body.slice(0, comma).trim();
    if (key === '' || /\s/.test(key)) {
        errors.push(`${label}: 引用 key 为空或含空白`);
        return null;
    }
    const fields = {};
    let index = comma + 1;
    while (index < body.length) {
        while (index < body.length && /[\s,]/.test(body[index] ?? ''))
            index += 1;
        if (index >= body.length)
            break;
        const nameMatch = /^([A-Za-z][A-Za-z0-9_-]*)\s*=\s*/.exec(body.slice(index));
        if (nameMatch === null) {
            errors.push(`${label}: 无法解析字段（位置 ${String(index)}）`);
            break;
        }
        const name = nameMatch[1].toLowerCase();
        const parsed = parseValue(body, index + nameMatch[0].length);
        if (parsed === null) {
            errors.push(`${label}: 字段 ${name} 的值未闭合`);
            break;
        }
        fields[name] = cleanValue(parsed.value);
        index = parsed.end;
    }
    return { key, fields };
}
/** Parse a .bib file into entries; malformed entries are reported, not thrown. */
export function parseBib(text) {
    const entries = new Map();
    const errors = [];
    const source = text.replace(/^\uFEFF/, '');
    let index = 0;
    while (index < source.length) {
        const at = source.indexOf('@', index);
        if (at < 0)
            break;
        const head = /^@([A-Za-z]+)\s*([{(])/.exec(source.slice(at));
        if (head === null) {
            index = at + 1;
            continue;
        }
        const type = head[1].toLowerCase();
        const open = head[2];
        const close = open === '{' ? '}' : ')';
        const openIndex = at + head[0].length - 1;
        if (type === 'comment' || type === 'preamble' || type === 'string') {
            const end = findClosing(source, openIndex, open, close);
            index = end < 0 ? at + 1 : end + 1;
            continue;
        }
        const end = findClosing(source, openIndex, open, close);
        if (end < 0) {
            errors.push(`@${type} 起始于 ${String(at)} 但未闭合`);
            break;
        }
        const body = source.slice(openIndex + 1, end);
        const label = `@${type}@${String(at)}`;
        const parsed = parseEntryBody(body, errors, label);
        if (parsed !== null) {
            if (entries.has(parsed.key))
                errors.push(`${label}: 引用 key 重复：${parsed.key}`);
            else
                entries.set(parsed.key, { key: parsed.key, type, fields: parsed.fields });
        }
        index = end + 1;
    }
    return { entries, errors };
}
/** Remove TeX comments while preserving escaped percent signs. */
export function stripTexComments(tex) {
    return tex
        .split('\n')
        .map((line) => {
        let out = '';
        for (let index = 0; index < line.length; index += 1) {
            const char = line[index];
            if (char === '\\' && line[index + 1] === '%') {
                out += '\\%';
                index += 1;
                continue;
            }
            if (char === '%')
                break;
            out += char;
        }
        return out;
    })
        .join('\n');
}
const CITE_RE = /\\(?!no)cite[a-zA-Z]*\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^}]*)\}/g;
/** Citation keys used by `\cite`, `\citep`, `\citet`, ... (not `\nocite`). */
export function extractCiteKeys(tex) {
    const clean = stripTexComments(tex);
    const keys = [];
    const seen = new Set();
    for (const match of clean.matchAll(CITE_RE)) {
        for (const raw of (match[1] ?? '').split(',')) {
            const key = raw.trim().replace(/^["']|["']$/g, '');
            if (key === '' || key === '*')
                continue;
            if (seen.has(key))
                continue;
            seen.add(key);
            keys.push(key);
        }
    }
    return keys;
}
export function normalizeArxiv(value) {
    const match = value.match(/(\d{4}\.\d{4,5})(?:v\d+)?/i);
    return match === null ? value.trim().toLowerCase() : match[1];
}
export function normalizeDoi(value) {
    return value.trim().toLowerCase()
        .replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
        .replace(/^doi:\s*/, '');
}
/** Index entries by arXiv id and DOI so `arxiv:` / `doi:` refs resolve to a citekey. */
export function bibRefIndex(entries) {
    const byArxiv = new Map();
    const byDoi = new Map();
    for (const entry of entries.values()) {
        const fields = entry.fields;
        const eprint = fields.eprint;
        if (eprint !== undefined && eprint !== '') {
            const id = normalizeArxiv(eprint);
            if (!byArxiv.has(id))
                byArxiv.set(id, entry.key);
        }
        const url = fields.url;
        if (url !== undefined && /arxiv\.org/i.test(url)) {
            const id = normalizeArxiv(url);
            if (!byArxiv.has(id))
                byArxiv.set(id, entry.key);
        }
        const doi = fields.doi;
        if (doi !== undefined && doi !== '') {
            const normalized = normalizeDoi(doi);
            if (!byDoi.has(normalized))
                byDoi.set(normalized, entry.key);
        }
    }
    return { byArxiv, byDoi };
}
/** Resolve `key`, `@key`, `arxiv:...` or `doi:...` against one parsed bibliography. */
export function resolveCiteRef(ref, read) {
    const trimmed = ref.trim();
    if (trimmed === '')
        return { ok: false, kind: 'unknown', reason: '引用为空' };
    if (/^arxiv:/i.test(trimmed)) {
        const id = normalizeArxiv(trimmed.slice(6));
        const key = bibRefIndex(read.entries).byArxiv.get(id);
        return key === undefined
            ? { ok: false, kind: 'arxiv', reason: `arXiv ${id} 不在 references.bib` }
            : { ok: true, kind: 'arxiv', key };
    }
    if (/^doi:/i.test(trimmed)) {
        const doi = normalizeDoi(trimmed.slice(4));
        const key = bibRefIndex(read.entries).byDoi.get(doi);
        return key === undefined
            ? { ok: false, kind: 'doi', reason: `DOI ${doi} 不在 references.bib` }
            : { ok: true, kind: 'doi', key };
    }
    const key = trimmed.replace(/^@/, '');
    if (read.entries.has(key))
        return { ok: true, kind: 'citekey', key };
    return { ok: false, kind: 'unknown', reason: `citekey ${key} 不在 references.bib` };
}
/** A stable short fingerprint for an entry, used in UI issue ids. */
export function entryFingerprint(entry) {
    return sha256Text(`${entry.key}\u0000${entry.fields.doi ?? ''}\u0000${entry.fields.eprint ?? ''}`).slice(0, 12);
}
