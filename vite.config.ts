import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite-plus';
import htmlPartialsPlugin from './scripts/html-partials-plugin.ts';

export default defineConfig({
  plugins: [tailwindcss(), htmlPartialsPlugin()],
  server: {
    port: 3000,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    // Why: every HTML entrypoint must be registered so Vite builds all multi-page routes into dist/.
    rollupOptions: {
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        kundalini: path.resolve(import.meta.dirname, 'kundalini/index.html'),
        clasesGrupales: path.resolve(import.meta.dirname, 'clases-grupales/index.html'),
        volverATi: path.resolve(import.meta.dirname, 'volver-a-ti/index.html'),
        descargo: path.resolve(import.meta.dirname, 'descargo/index.html'),
        notFound: path.resolve(import.meta.dirname, '404.html'),
      },
    },
  },
});
