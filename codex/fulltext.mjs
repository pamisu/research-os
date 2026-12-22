// Read a public paper in memory. Never accept local files, redirects or PDF URLs from project metadata.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const trusted = [
  /^https:\/\/aclanthology\.org\/[\w.-]+\.pdf$/,
  /^https:\/\/www\.usenix\.org\/system\/files\/[\w./-]+\.pdf$/,
  /^https:\/\/proceedings\.mlr\.press\/v\d+\/[\w/-]+\.pdf$/,
  /^https:\/\/raw\.githubusercontent\.com\/mlresearch\/v\d+\/main\/assets\/[\w-]+\/[\w-]+\.pdf$/,
  /^https:\/\/arxiv\.org\/pdf\/\d{4}\.\d{4,5}(?:v\d+)?(?:\.pdf)?$/,
]
const [url, page = '1', mode, ...extra] = process.argv.slice(2)
const readLimit = 24 * 1024 * 1024
try {
  if (extra.length || mode && mode !== '--ubuntu' || !/^[1-9]\d{0,3}$/.test(page)) throw Error('用法：node fulltext.mjs PDF网址 [起始页] [--ubuntu]')
  if (!trusted.some(re => re.test(url)) || url.includes('..')) throw Error('请用宿主浏览器核对出版页和全文。此工具只读指定公开论文站点。')
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(25000) })
  if (!res.ok || !res.body) throw Error('下载失败 HTTP ' + res.status)
  const parts = []
  let length = 0
  for await (const bytes of res.body) {
    length += bytes.length
    if (length > readLimit) throw Error('文件过大，请用宿主阅读')
    parts.push(bytes)
  }
  const data = Buffer.concat(parts)
  if (!data.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw Error('未收到 PDF')
  const ubuntu = mode === '--ubuntu' && process.platform === 'win32'
  const args = ubuntu ? ['-d', 'Ubuntu', '--', 'pdftotext'] : []
  const result = spawnSync(ubuntu ? 'wsl.exe' : 'pdftotext', [...args, '-layout', '-enc', 'UTF-8', '-', '-'],
    { input: data, encoding: 'utf8', timeout: 30000, maxBuffer: 12 * 1024 * 1024, windowsHide: true })
  if (result.status !== 0) throw Error('未能提取正文。检查 pdftotext，或改用宿主的 PDF 阅读功能。')
  const pages = result.stdout.replace(/\f\s*$/, '').split('\f')
  const start = Number(page) - 1
  if (start >= pages.length) throw Error('起始页超出全文')
  const content = []
  let chars = 0
  for (let i = start; i < pages.length && chars < 18000; i++) {
    const text = pages[i].trimEnd()
    if (text.length > 40000) throw Error('单页文字过多，请用宿主查看原页')
    chars += text.length
    content.push({ page: i + 1, text: text || null })
  }
  console.log(JSON.stringify({ url, sha256: createHash('sha256').update(data).digest('hex'),
    totalPages: pages.length, nextPage: start + content.length < pages.length ? start + content.length + 1 : null,
    content }))
} catch (e) {
  console.error(e.message + ' 其他公开版本也不可用时，向研究者说明要核对的结果并索取这篇论文。')
  process.exitCode = 1
}
