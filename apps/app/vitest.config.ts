import { defineConfig } from 'vitest/config';

// Testene kører uden appens Vite-plugins (varlock, React, Tailwind): de tester
// kun logik i src/lib.
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
