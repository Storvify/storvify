import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { varlockVitePlugin } from '@varlock/vite-integration';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [varlockVitePlugin(), react(), tailwindcss()],
  server: { port: 5174 },
});
