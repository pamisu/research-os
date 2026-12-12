import { jsx as _jsx } from "react/jsx-runtime";
function inlineMd(text, key) {
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    const out = [];
    let last = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
        if (match.index > last)
            out.push(text.slice(last, match.index));
        const token = match[0];
        if (token.startsWith('**'))
            out.push(_jsx("strong", { children: token.slice(2, -2) }, `${key}-b-${String(match.index)}`));
        else
            out.push(_jsx("code", { children: token.slice(1, -1) }, `${key}-c-${String(match.index)}`));
        last = match.index + token.length;
    }
    if (last < text.length)
        out.push(text.slice(last));
    return out.length > 0 ? out : [text];
}
function isMdBlockStart(line) {
    return /^(#{1,6})\s/.test(line) || /^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line) || line.startsWith('>') || line.startsWith('```');
}
/** Small, dependency-free markdown renderer; raw HTML is never interpreted. */
export function MarkdownView({ text }) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let index = 0;
    let key = 0;
    while (index < lines.length) {
        const line = lines[index];
        if (line.trim() === '') {
            index += 1;
            continue;
        }
        if (line.startsWith('```')) {
            const code = [];
            index += 1;
            while (index < lines.length && !lines[index].startsWith('```')) {
                code.push(lines[index]);
                index += 1;
            }
            index += 1;
            blocks.push(_jsx("pre", { className: "ros-md-code", children: code.join('\n') }, `md-${String(key++)}`));
            continue;
        }
        const heading = line.match(/^(#{1,6})\s+(.*)$/);
        if (heading !== null) {
            const level = Math.min(3, heading[1].length);
            blocks.push(_jsx("div", { className: `ros-md-h ros-md-h${String(level)}`, children: inlineMd(heading[2], `md-${String(key)}`) }, `md-${String(key++)}`));
            index += 1;
            continue;
        }
        if (/^\s*[-*]\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
                items.push(lines[index].replace(/^\s*[-*]\s+/, ''));
                index += 1;
            }
            blocks.push(_jsx("ul", { className: "ros-md-list", children: items.map((item, itemIndex) => _jsx("li", { children: inlineMd(item, `md-${String(key)}-${String(itemIndex)}`) }, String(itemIndex))) }, `md-${String(key++)}`));
            continue;
        }
        if (/^\s*\d+\.\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
                items.push(lines[index].replace(/^\s*\d+\.\s+/, ''));
                index += 1;
            }
            blocks.push(_jsx("ol", { className: "ros-md-list", children: items.map((item, itemIndex) => _jsx("li", { children: inlineMd(item, `md-${String(key)}-${String(itemIndex)}`) }, String(itemIndex))) }, `md-${String(key++)}`));
            continue;
        }
        if (line.startsWith('>')) {
            blocks.push(_jsx("blockquote", { className: "ros-md-quote", children: inlineMd(line.replace(/^>\s?/, ''), `md-${String(key)}`) }, `md-${String(key++)}`));
            index += 1;
            continue;
        }
        const paragraph = [line];
        index += 1;
        while (index < lines.length && lines[index].trim() !== '' && !isMdBlockStart(lines[index])) {
            paragraph.push(lines[index]);
            index += 1;
        }
        blocks.push(_jsx("p", { className: "ros-md-p", children: inlineMd(paragraph.join(' '), `md-${String(key)}`) }, `md-${String(key++)}`));
    }
    return _jsx("div", { className: "ros-md ros-prose", children: blocks });
}
