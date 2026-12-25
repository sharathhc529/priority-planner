import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { CHANGES } from './src/changes';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8'));

// Relative base, so the build works under any GitHub Pages repo name.
export default defineConfig({
  base: './',
  plugins: [react(), {
    // Open copies of the app read this small file to learn that a newer version is out.
    name: 'version-file',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, changes: CHANGES[0][0] === version ? CHANGES[0][1] : [] }) }); },
  }],
  define: { __VERSION__: JSON.stringify(version), __BUILT__: JSON.stringify(new Date().toISOString()) },
});
