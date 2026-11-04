import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { varlockVitePlugin } from '@varlock/vite-integration';
import { DEV_HTTPS_PORT } from '@storvify/shared';
import { defineConfig } from 'vite';

// pnpm dev starter appen to gange: på http på 5173 til desktop (localhost tæller
// som sikker, så mikrofonen virker der) og med DEV_HTTPS=1 på https med et
// selvsigneret certifikat til en telefon på maskinens IP, fordi browsere ellers
// ikke giver adgang til mikrofonen. Api'en nås gennem /api på samme adresse, så
// en https-side ikke kalder api'en over http.
const https = process.env.DEV_HTTPS === '1';

export default defineConfig({
  plugins: [varlockVitePlugin(), react(), tailwindcss(), ...(https ? [basicSsl()] : [])],
  server: {
    port: https ? DEV_HTTPS_PORT : 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
