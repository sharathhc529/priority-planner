import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8'));

// Relative base, so the build works under any GitHub Pages repo name.
export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(version), __BUILT__: JSON.stringify(new Date().toISOString()) },
});
