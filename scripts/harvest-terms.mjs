#!/usr/bin/env node
/**
 * Candidate-term harvester for the survey stage.
 *
 * The term base is supposed to be a whole harvest from the papers actually
 * read, not a selection — and reading 17 full texts by eye loses terms. This
 * script does the mechanical half: it counts English word groups across the
 * paper files in other/files/, filters against a stoplist, and prints a
 * markdown skeleton for the AI and the human to curate (keep, translate,
 * drop; add the source by hand). It proposes; it never writes.
 *
 * Usage: node scripts/harvest-terms.mjs <project-root> [topN]
 */
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const STOP = new Set(('the a an of to in on for and or with by as at from is are was were be been being this that these those we our us they their it its not no yes can could will would shall may might must should also than then more most less least other others some any many few much such only just even still yet into onto over under above below between among amidst during through throughout each every both either neither nor same very using used use uses based bases approach approaches proposed propose novel new paper papers work works working study studies studied present presented presents show shown shows showed shown result results experiment experiments experimental table tables figure figures section sections however although though thus therefore hence moreover furthermore overall conclusion conclusions future related prior previous existing currently recently large small high low across all because but when where which while how what why who whom if so up down out about after before again further once here there does did doing done has have had having per via within without upon arxiv abstract introduction references copyright license journal proceedings conference vol pp url https http doi cannot change code contribution contribution data model models system systems method methods framework framework tool tool'.split(' ')))

/** Collapse agent/agents into one group; keeps the original for display. */
const norm = (word) => (word.length > 3 && /s$/.test(word) && !/ss$/.test(word) ? word.slice(0, -1) : word)

const root = process.argv[2]
if (root === undefined) {
  console.error('用法：node scripts/harvest-terms.mjs <项目根目录> [topN]')
  process.exit(1)
}
const topN = Number(process.argv[3] ?? 120)

const dir = join(root, 'other', 'files')
let files = []
try {
  files = (await readdir(dir)).filter((name) => name.endsWith('.txt')).sort()
} catch {
  console.error(`没有 ${dir}：先下载论文全文到 other/files/`)
  process.exit(1)
}

/** Count 1-3 word groups per file; a term counts once per file it appears in. */
const perFile = new Map()
for (const file of files) {
  const text = await readFile(join(dir, file), 'utf8')
  const words = (text.toLowerCase().match(/[a-z][a-z-]{1,}/g) ?? []).map((word) => (STOP.has(word) ? word : norm(word)))
  const seen = new Set()
  for (let i = 0; i < words.length; i += 1) {
    for (const size of [1, 2, 3]) {
      const group = words.slice(i, i + size)
      if (group.length < size) continue
      if (group.some((word) => STOP.has(word) || word.length < 3)) continue
      seen.add(group.join(' '))
    }
  }
  for (const term of seen) perFile.set(term, (perFile.get(term) ?? 0) + 1)
}

const bySpread = [...perFile.entries()]
  .filter(([term, files_]) => files_ >= 2 || (files_ === 1 && term.includes(' ') && perFile.get(term) === files_))
  .filter(([term]) => term.split(' ').length >= 2 || perFile.get(term) >= Math.max(3, files.length / 3))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .slice(0, topN)

console.log(`# 候选术语（${String(files.length)} 篇全文；按出现篇数排序；机器提取，供人工审定）`)
console.log('')
console.log('| 概念（英文） | 用词 | 一句定义 | 范围 | 来源 |')
console.log('|---|---|---|---|---|')
for (const [term, count] of bySpread) {
  console.log(`| ${term} |  |  | 本项目 | ${String(count)}/${String(files.length)} 篇，补 arXiv 编号 |`)
}
console.log('')
console.log('机器只数了出现篇数；删掉不是术语的行，补中文用词和定义，来源改成具体 arXiv 编号＋位置。')
