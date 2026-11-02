import { varlockNextConfigPlugin } from '@varlock/nextjs-integration/plugin';
import type { NextConfig } from 'next';
import { networkInterfaces } from 'node:os';
import path from 'node:path';

// Standalone-serveren har hverken varlock-CLI eller .env-filer, så i Docker
// fryses env'en (krypteret) ind i buildet. Build og runtime skal have samme
// _VARLOCK_ENV_KEY (varlock generate-key). Lokalt, uden nøgle, resolves env
// som hidtil ved opstart, så `pnpm build` virker uden ekstra opsætning.
const withVarlock = varlockNextConfigPlugin({
  freezeIntoBundle: Boolean(process.env._VARLOCK_ENV_KEY),
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Standalone-server til Docker. Tracing-roden er monorepoets rod, så
  // workspace-pakkerne kommer med i .next/standalone.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  // pnpm dev:host: Next blokerer dev-filer for andre origins end localhost, så
  // maskinens egne netværks-IP'er tillades (fx fra en telefon på samme wifi).
  allowedDevOrigins: Object.values(networkInterfaces())
    .flat()
    .flatMap((net) => (net?.family === 'IPv4' && !net.internal ? [net.address] : [])),
};

export default withVarlock(nextConfig);
