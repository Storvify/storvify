import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import { varlockVitePlugin } from '@varlock/vite-integration';
import { defineConfig } from 'vite';

// Dev kører på https med et selvsigneret certifikat, fordi browsere kun giver
// adgang til mikrofonen på https eller localhost, og appen også åbnes fra en
// telefon på maskinens IP. Api'en nås gennem /api på samme adresse, så en
// https-side ikke kalder api'en over http.
export default defineConfig({
  plugins: [varlockVitePlugin(), react(), tailwindcss(), basicSsl()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
