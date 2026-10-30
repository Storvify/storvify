import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  // Ryd ikke dist i watch-tilstand: andre pakkers dts-build læser typerne herfra, mens vi bygger.
  clean: !options.watch,
  sourcemap: true,
  external: ['react', '@tanstack/react-query'],
}));
