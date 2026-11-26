import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  let resolvedOutDir = 'dist';
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'github-pages-spa-files',
        apply: 'build',
        configResolved(config) {
          resolvedOutDir = config.build.outDir || 'dist';
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const outPath = path.resolve(__dirname, resolvedOutDir);
          if (!fs.existsSync(outPath)) {
            return;
          }
          // Copy src/assets if present
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(outPath, 'src/assets');
          if (fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // Create .nojekyll so GitHub Pages never strips files or folders
          fs.writeFileSync(path.join(outPath, '.nojekyll'), '', 'utf-8');
          // Copy index.html to 404.html for GitHub Pages SPA routing (/haram-live)
          const indexHtml = path.join(outPath, 'index.html');
          if (fs.existsSync(indexHtml)) {
            fs.copyFileSync(indexHtml, path.join(outPath, '404.html'));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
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
