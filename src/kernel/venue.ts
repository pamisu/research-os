/**
 * The venue's own length budget.
 *
 * The framework used to invent word counts per section. A paper's length is a
 * property of the venue — thirteen pages at USENIX Security, eight at a
 * workshop, four at a letters journal — so the project states it once, in
 * `paper/venue.yaml`, and the card's share ranges turn into page estimates.
 *
 * The file is optional. A paper may be drafted before a venue is picked, and a
 * draft without a budget is not a defect: without the file the receipt shows
 * shares of the body only, and the audit says nothing about length. What the
 * file buys is the one number the framework cannot invent — the total.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { load } from 'js-yaml'

export interface Venue {
  readonly venue: string
  /** Pages the venue allows for the body, references and appendix excluded. */
  readonly pages: number
  /** Explicit body word count, when the venue or the author states one. */
  readonly bodyWords: number
  readonly wordsPerPage: number
}

export interface VenueLoad {
  readonly spec: Venue | null
  /** Why the file could not be used; `null` when it is absent or fine. */
  readonly error: string | null
}

/** A two-column CS paper runs ~600 words a page; prose-heavy venues differ. */
export const DEFAULT_WORDS_PER_PAGE = 600

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
}

/** Parse `paper/venue.yaml`. Throws on anything the audit would have to guess at. */
export function parseVenue(text: string): Venue {
  const data = load(text)
  if (!isRecord(data)) throw new Error('顶层必须是映射')
  const name = data.venue
  if (typeof name !== 'string' || name.trim() === '') throw new Error('venue 不能为空（写会议或期刊的名字）')
  const pages = positiveInt(data.pages)
  if (pages === null) throw new Error('pages 必须是正整数（正文页数上限，不含参考文献与附录）')
  const wordsPerPage = data.words_per_page === undefined ? DEFAULT_WORDS_PER_PAGE : positiveInt(data.words_per_page)
  if (wordsPerPage === null) throw new Error('words_per_page 必须是正整数')
  const stated = data.body_words === undefined ? undefined : positiveInt(data.body_words)
  if (data.body_words !== undefined && stated === null) throw new Error('body_words 必须是正整数')
  return {
    venue: name.trim(),
    pages,
    bodyWords: stated ?? pages * wordsPerPage,
    wordsPerPage,
  }
}

/** Read the budget, or explain why there is none. Absent is not an error. */
export function loadVenue(root: string): VenueLoad {
  let text: string
  try {
    text = readFileSync(resolve(root, 'paper/venue.yaml'), 'utf8')
  } catch {
    return { spec: null, error: null }
  }
  try {
    return { spec: parseVenue(text), error: null }
  } catch (error) {
    return { spec: null, error: error instanceof Error ? error.message : String(error) }
  }
}
