/**
 * arXiv search, without a library and without a dependency.
 *
 * The survey stage needs one thing: a list of candidate papers with real ids,
 * so `literature/search-log.yaml` and `references.bib` can name them. That is
 * an Atom feed and a parser small enough to keep here; a full client, a PDF
 * library or a local paper database would be a second source of truth, which is
 * exactly what this project does not want.
 */
const ENDPOINT = 'http://export.arxiv.org/api/query'

export interface ArxivEntry {
  readonly id: string
  readonly title: string
  readonly authors: string[]
  readonly published: string
  readonly summary: string
  readonly categories: string[]
  readonly pdf: string
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
}

function tag(body: string, name: string): string | undefined {
  const match = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(body)
  return match?.[1] === undefined ? undefined : decodeEntities(match[1].trim())
}

/** Parse the Atom feed. Pure, so the tests use a recorded fixture. */
export function parseArxivFeed(xml: string): ArxivEntry[] {
  const entries: ArxivEntry[] = []
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const body = match[1]
    if (body === undefined) continue
    const rawId = tag(body, 'id') ?? ''
    const id = rawId.replace(/^https?:\/\/arxiv\.org\/abs\//, '').replace(/v\d+$/, '')
    const title = (tag(body, 'title') ?? '').replace(/\s+/g, ' ').trim()
    if (id === '' || title === '') continue
    const authors: string[] = []
    for (const author of body.matchAll(/<author>([\s\S]*?)<\/author>/g)) {
      const name = tag(author[1] ?? '', 'name')
      if (name !== undefined) authors.push(name)
    }
    const pdf = /<link[^>]*title="pdf"[^>]*href="([^"]+)"/.exec(body)?.[1]
      ?? /<link[^>]*href="([^"]+)"[^>]*title="pdf"/.exec(body)?.[1]
      ?? `https://arxiv.org/pdf/${id}`
    entries.push({
      id,
      title,
      authors,
      published: (tag(body, 'published') ?? '').slice(0, 10),
      summary: (tag(body, 'summary') ?? '').replace(/\s+/g, ' ').trim(),
      categories: [...body.matchAll(/<category[^>]*term="([^"]+)"/g)]
        .map((item) => item[1] ?? '')
        .filter((item) => item !== ''),
      pdf,
    })
  }
  return entries
}

/** A BibTeX key that stays stable and readable: first author + year + first word. */
export function bibtexKeyOf(entry: ArxivEntry): string {
  const surname = (entry.authors[0] ?? 'anon').split(/\s+/).pop() ?? 'anon'
  const year = entry.published.slice(0, 4) || 'n.d.'
  const word = (entry.title.toLowerCase().match(/[a-z]{3,}/)?.[0]) ?? 'paper'
  return `${surname.toLowerCase().replace(/[^a-z]/g, '')}${year}${word}`.slice(0, 40)
}

/** One BibTeX entry per paper, ready to paste into `paper/references.bib`. */
export function bibtexOf(entry: ArxivEntry): string {
  const key = bibtexKeyOf(entry)
  return [
    `@misc{${key},`,
    `  title = {${entry.title}},`,
    `  author = {${entry.authors.join(' and ')}},`,
    `  year = {${entry.published.slice(0, 4)}},`,
    `  eprint = {${entry.id}},`,
    '  archivePrefix = {arXiv},',
    `  url = {https://arxiv.org/abs/${entry.id}}`,
    '}',
  ].join('\n')
}

export interface ArxivSearchOptions {
  readonly query: string
  readonly maxResults?: number
  readonly sortBy?: 'relevance' | 'submittedDate'
  readonly timeoutMs?: number
}

/**
 * Query the public API. `all:` searches every field; the caller may pass an
 * explicit field prefix (`ti:`, `au:`, `abs:`) and it is preserved.
 */
export async function searchArxiv(options: ArxivSearchOptions): Promise<ArxivEntry[]> {
  const query = options.query.trim()
  if (query === '') throw new Error('query 为空')
  const max = Math.min(20, Math.max(1, options.maxResults ?? 5))
  const search = /^[a-z]{2}:/.test(query) ? query : `all:${query}`
  const url = `${ENDPOINT}?search_query=${encodeURIComponent(search)}`
    + `&start=0&max_results=${String(max)}`
    + `&sortBy=${options.sortBy === 'submittedDate' ? 'submittedDate' : 'relevance'}`
    + '&sortOrder=descending'
  const response = await fetch(url, {
    headers: { accept: 'application/atom+xml', 'user-agent': 'research-os/0.2' },
    signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
  })
  if (!response.ok) throw new Error(`arXiv 返回 ${String(response.status)}`)
  return parseArxivFeed(await response.text())
}
