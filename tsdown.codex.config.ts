import { defineConfig } from 'tsdown'

// The Codex plugin is installed independently of the DSH package.
export default defineConfig([{
  entry: { reader: 'lib/types/codex/reader.js', papers: 'lib/types/codex/papers.js' },
  platform: 'node',
  target: 'node22',
  format: ['esm'],
  outDir: 'codex',
  clean: false,
  dts: false,
  deps: { alwaysBundle: ['js-yaml'] },
}, {
  entry: { ros: 'lib/types/codex/ros.js' },
  platform: 'node',
  target: 'node22',
  format: ['esm'],
  outDir: 'codex/runtime',
  clean: false,
  dts: false,
  deps: { alwaysBundle: ['js-yaml'] },
}])
