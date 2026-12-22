// Map an explicit publication identifier to a single portable text filename.
// Percent encoding keeps distinct DOI suffixes distinct, even with nested slashes.
export function paperKey(ref) {
    const value = ref.trim();
    const id = /^(?:arxiv:\s*)?(\d{4}\.\d{4,5}(?:v\d+)?)(?=$|\s|§)/i.exec(value);
    if (id)
        return id[1];
    const doi = /^(?:doi:\s*|https?:\/\/doi\.org\/)(10\.\d{4,9}\/[^\s§]+)/i.exec(value)?.[1];
    if (doi && doi.isWellFormed())
        return 'doi-' + encodeURIComponent(doi.toLowerCase()).replaceAll('*', '%2A');
    const key = /^@([\w.:+-]+)(?=$|\s|§)/.exec(value)?.[1];
    return key ? 'bib-' + encodeURIComponent(key) : null;
}
export function samePaper(a, b) {
    return (paperKey(a) ?? a.trim().replace(/^@/, '')) === (paperKey(b) ?? b.trim().replace(/^@/, ''))
        || a.trim().replace(/^@/, '') === b.trim().replace(/^@/, '');
}
