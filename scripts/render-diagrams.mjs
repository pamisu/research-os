#!/usr/bin/env node
/**
 * Render every mermaid source in `docs/diagrams/*.mmd` to `docs/img/*.svg`.
 *
 * Why a script instead of mermaid code blocks in the markdown: the documentation
 * is read in a plain editor, on GitHub, in VS Code, and in a browser without
 * mermaid installed. An SVG renders in all of them, and the `.mmd` file next to
 * it stays the editable source. The pair is committed; this script is how the
 * pair is produced.
 *
 * Usage:
 *   pnpm run diagrams                     # 全部重渲染
 *   pnpm run diagrams -- --only write-path
 *   pnpm run diagrams -- --check            # 只报告缺图/过期，不写
 *
 * Requires a Chrome/Chromium binary (override with CHROME).
 * The mermaid bundle is cached in the OS temp dir; the first run downloads it
 * from jsDelivr, later runs are offline.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = resolve(import.meta.dirname, '..')
const sourceDir = join(root, 'docs/diagrams')
const outDir = join(root, 'docs/img')
const chrome = process.env.CHROME ?? '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe'
const MERMAID_VERSION = '10.9.1'
const BUNDLE_URL = `https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_VERSION}/dist/mermaid.min.js`
const cachePath = join(tmpdir(), `ros-mermaid-${MERMAID_VERSION}.min.js`)

const args = process.argv.slice(2)
const check = args.includes('--check')
const onlyAt = args.indexOf('--only')
const only = onlyAt >= 0 ? args[onlyAt + 1] : undefined

function unescapeHtml(value) {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
}

async function bundle() {
  if (existsSync(cachePath)) return readFile(cachePath, 'utf8')
  console.log(`下载 mermaid ${MERMAID_VERSION}（只第一次需要网络）…`)
  const response = await fetch(BUNDLE_URL)
  if (!response.ok) throw new Error(`下载失败：${String(response.status)} ${BUNDLE_URL}`)
  const text = await response.text()
  await writeFile(cachePath, text, 'utf8')
  return text
}

async function sources() {
  const names = (await readdir(sourceDir)).filter((name) => name.endsWith('.mmd')).sort()
  const picked = only === undefined ? names : names.filter((name) => name === `${only}.mmd`)
  if (picked.length === 0) throw new Error(`没有匹配的 .mmd：${sourceDir}${only === undefined ? '' : ` / ${only}`}`)
  const out = []
  for (const name of picked) {
    out.push({ name: name.replace(/\.mmd$/, ''), text: await readFile(join(sourceDir, name), 'utf8') })
  }
  return out
}

/** One page, every diagram, one Chrome run: a page per diagram pays 3MB three times. */
async function renderPage(entries, bundleText) {
  const payload = JSON.stringify(Object.fromEntries(entries.map((entry) => [entry.name, entry.text])))
    .replaceAll('<', '\\u003c')
  const html = `<!doctype html><meta charset="utf-8">
<body>
<script type="application/json" id="src">${payload}</script>
<pre id="out">RENDERING</pre>
<script>${bundleText}</script>
<script>
(async () => {
  const sources = JSON.parse(document.getElementById('src').textContent);
  const out = {};
  mermaid.initialize({
    startOnLoad: false,
    theme: 'neutral',
    securityLevel: 'loose',
    fontFamily: '-apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif',
  });
  for (const [name, code] of Object.entries(sources)) {
    try {
      const result = await mermaid.render('mermaid-' + name, code);
      out[name] = result.svg;
    } catch (error) {
      out[name] = 'ERROR: ' + (error && error.message ? error.message : String(error));
    }
  }
  document.getElementById('out').textContent = JSON.stringify(out);
})();
</script>
</body>`
  const dir = await mkdtemp(join(tmpdir(), 'ros-diagrams-'))
  const htmlPath = join(dir, 'index.html')
  await writeFile(htmlPath, html, 'utf8')
  const winPath = (await run('wslpath', ['-w', htmlPath])).stdout.trim()
  const { stdout } = await run(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--virtual-time-budget=30000',
    '--dump-dom',
    `file:///${winPath.replaceAll('\\', '/')}`,
  ], { maxBuffer: 128 * 1024 * 1024 })
  const match = /<pre id="out">([\s\S]*?)<\/pre>/.exec(stdout)
  if (match === null) throw new Error('Chrome 没有返回渲染结果（页面脚本可能没跑完）')
  const text = unescapeHtml(match[1])
  if (text === 'RENDERING') throw new Error('渲染还没结束：把 --virtual-time-budget 调大')
  return JSON.parse(text)
}

/** A source whose hash is not the one stamped in the SVG means: re-render. */
async function stalePairs(entries) {
  const stale = []
  for (const entry of entries) {
    const svgPath = join(outDir, `framework-${entry.name}.svg`)
    if (!existsSync(svgPath)) {
      stale.push(`${entry.name}: 没有图`)
      continue
    }
    const svg = await readFile(svgPath, 'utf8')
    const stamped = /data-src-sha256="([0-9a-f]{64})"/.exec(svg)?.[1]
    const actual = createHash('sha256').update(entry.text, 'utf8').digest('hex')
    if (stamped === undefined) stale.push(`${entry.name}: 图里没有源哈希，重渲染一次`)
    else if (stamped !== actual) stale.push(`${entry.name}: 源改过，图没重渲染`)
  }
  return stale
}

async function main() {
  const entries = await sources()
  if (check) {
    const stale = await stalePairs(entries)
    if (stale.length === 0) {
      console.log(`diagrams consistent（${String(entries.length)} 张）`)
      return
    }
    for (const line of stale) console.log(`STALE ${line}`)
    process.exitCode = 1
    return
  }
  const bundleText = await bundle()
  const rendered = await renderPage(entries, bundleText)
  await mkdir(outDir, { recursive: true })
  let failed = 0
  for (const entry of entries) {
    const svg = rendered[entry.name]
    if (typeof svg !== 'string' || svg.startsWith('ERROR:')) {
      console.log(`✘ ${entry.name}: ${String(svg)}`)
      failed += 1
      continue
    }
    const target = join(outDir, `framework-${entry.name}.svg`)
    const digest = createHash('sha256').update(entry.text, 'utf8').digest('hex')
    // 源哈希嵌在根元素上：`--check` 比内容，不比 mtime。git checkout 会把
    // 所有文件的 mtime 刷成同一秒，按时间判断会在每次 clone 后误报。
    const stamped = `${svg.trim().replace('<svg ', `<svg data-src-sha256="${digest}" `)}\n`
    await writeFile(target, stamped, 'utf8')
    console.log(`✔ ${entry.name} → docs/img/framework-${entry.name}.svg`)
  }
  if (failed > 0) {
    process.exitCode = 1
    return
  }
  console.log(`\n${String(entries.length)} 张图渲染完成（mermaid ${MERMAID_VERSION}）`)
}

await main()
