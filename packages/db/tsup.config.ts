import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  // import.meta.url i migrate-db.ts skal også virke i CJS-buildet, som api bruger.
  shims: true,
});
