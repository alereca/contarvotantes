import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

let outDir: string;

export default defineConfig({
  plugins: [
    {
      name: 'out-dir',
      configResolved({ root, build }) {
        outDir = resolve(root, build.outDir);
      },
    },
    react(),
    VitePWA({
      registerType: 'prompt',
      includeManifestIcons: false,
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // While a deploy spreads, the server can still answer with the previous
        // page, whose script this version doesn't have. A phone that saved that
        // mix would open blank until the next deploy, so the worker only
        // installs with the page of its own version. It tries again later.
        manifestTransforms: [
          (manifest) => ({
            manifest: manifest.map((entry) => {
              if (entry.url !== 'index.html') return entry;
              const hash = createHash('sha256')
                .update(readFileSync(resolve(outDir, entry.url)))
                .digest('base64');
              return { ...entry, integrity: `sha256-${hash}` };
            }),
          }),
        ],
      },
      manifest: {
        name: 'Contar Votantes',
        short_name: 'Votantes',
        description:
          'Registrá la participación electoral durante la jornada de votación.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#3730A3',
        background_color: '#F8FAFC',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  server: { port: 3000 },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
});
