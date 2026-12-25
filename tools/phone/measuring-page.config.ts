import path from 'node:path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds the measuring page into one file beside the island's, dist/measure.html, for a site that
// has no dev server behind it: `npm run build:measuring`.
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  build: {
    outDir: path.resolve(import.meta.dirname, '../../dist'),
    // (the island is there already)
    emptyOutDir: false,
    modulePreload: { polyfill: false },
    rolldownOptions: { input: path.join(import.meta.dirname, 'measure.html') },
  },
  plugins: [viteSingleFile()],
});
