import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Relative asset paths are required for file:// loading inside Electron and
  // also work for the Vercel deployment.
  base: './',
  server: {
    port: 3000,
    host: '0.0.0.0'
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': rootDir
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          katex: ['katex', '@mdit/plugin-katex'],
          highlight: ['highlight.js'],
          'markdown-core': ['markdown-it'],
          'markdown-plugins': [
            'markdown-it-task-lists',
            'markdown-it-footnote',
            'markdown-it-mark',
            'markdown-it-sub',
            'markdown-it-sup',
            'markdown-it-emoji',
            'markdown-it-container',
            'markdown-it-deflist',
            'markdown-it-abbr',
            'markdown-it-toc-done-right'
          ],
          'react-vendor': ['react', 'react-dom']
        }
      }
    }
  }
});
