import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { varlockVitePlugin } from '@varlock/vite-integration';
import { DEV_HTTPS_PORT } from '@storvify/shared';
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { version } from './package.json';

// pnpm dev starter appen to gange: på http på 5173 til desktop (localhost tæller
// som sikker, så mikrofonen virker der) og med DEV_HTTPS=1 på https med et
// selvsigneret certifikat til en telefon på maskinens IP, fordi browsere ellers
// ikke giver adgang til mikrofonen. Api'en nås gennem /api på samme adresse, så
// en https-side ikke kalder api'en over http. Har man lavet et certifikat med
// pnpm dev:cert (mkcert), bruges det i stedet, så browseren ikke advarer.
const https = process.env.DEV_HTTPS === '1';
const trusted =
  https && existsSync('.cert/dev.pem') && existsSync('.cert/dev-key.pem')
    ? { cert: readFileSync('.cert/dev.pem'), key: readFileSync('.cert/dev-key.pem') }
    : undefined;

export default defineConfig({
  plugins: [
    varlockVitePlugin(),
    react(),
    tailwindcss(),
    ...(https && !trusted ? [basicSsl()] : []),
    // Splashen i index.html viser versionen fra package.json, ligesom SplashScreen.
    { name: 'app-version', transformIndexHtml: (html) => html.replace('%APP_VERSION%', version) },
  ],
  server: {
    port: https ? DEV_HTTPS_PORT : 5173,
    strictPort: true,
    https: trusted,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
