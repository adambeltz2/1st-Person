import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The title screen reads its version from package.json, so it always matches the release tag.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// GitHub Pages serves this project at /1st-Person/, not at the domain root.
// A custom domain uses the root instead: change base to '/'.
export default defineConfig({
  base: '/1st-Person/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: 'dist',
  },
});
