import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  let resolvedOutDir = 'docs';
  return {
    base: '/gesoooor/',
    build: {
      outDir: 'docs',
      emptyOutDir: true,
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'github-pages-spa-files',
        apply: 'build',
        configResolved(config) {
          resolvedOutDir = config.build.outDir || 'docs';
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const outPath = path.resolve(rootDir, resolvedOutDir);
          if (!fs.existsSync(outPath)) {
            return;
          }
          // Remove uploaded workspace attachment artifacts copied from public/assets/aistudio
          const copiedAistudio = path.join(outPath, 'assets', 'aistudio');
          if (fs.existsSync(copiedAistudio)) {
            fs.rmSync(copiedAistudio, {recursive: true, force: true});
          }
          // Copy src/assets if present
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(outPath, 'src/assets');
          if (fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Create .nojekyll and nojekyll so GitHub Pages serves all assets directly
          fs.writeFileSync(path.join(outPath, '.nojekyll'), '', 'utf-8');
          fs.writeFileSync(path.join(outPath, 'nojekyll'), '', 'utf-8');
          // Copy index.html to 404.html for GitHub Pages SPA fallback
          const indexHtml = path.join(outPath, 'index.html');
          if (fs.existsSync(indexHtml)) {
            fs.copyFileSync(indexHtml, path.join(outPath, '404.html'));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
