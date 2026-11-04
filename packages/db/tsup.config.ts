import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  // Ryd aldrig dist: andre pakkers dts-build og api'en i pnpm dev læser herfra,
  // mens vi bygger, og api'en kommer ikke op igen, hvis filerne mangler, når den
  // genstarter. Filerne har faste navne, så et nyt build overskriver dem.
  clean: false,
  sourcemap: true,
  // import.meta.url i migrate-db.ts skal også virke i CJS-buildet, som api bruger.
  shims: true,
});
