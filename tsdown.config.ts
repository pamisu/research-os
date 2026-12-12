import { defineConfig } from 'tsdown'

/**
 * Host half. `js-yaml` stays external (a declared dependency the profile
 * installs next to the plugin); everything else is either a Node builtin or
 * this repository's own source, so the artifact imports nothing else.
 */
export default defineConfig({
  entry: ['lib/types/index.js'],
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  fixedExtension: false,
  dts: false,
  clean: false,
})
