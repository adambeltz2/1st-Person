import { defineConfig } from 'vite';

// GitHub Pages serves this project at /1st-Person/, not at the domain root.
// A custom domain uses the root instead: change base to '/'.
export default defineConfig({
  base: '/1st-Person/',
  build: {
    outDir: 'dist',
  },
});
