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
  // Lydeksemplet havde før sin egen side; nu står det på "Sådan virker det".
  async redirects() {
    return [
      { source: '/hoer-et-eksempel', destination: '/saadan-virker-det#listen', permanent: true },
      { source: '/hear-an-example', destination: '/how-it-works#listen', permanent: true },
    ];
  },
  // Alle sider får sikkerhedsheaders: ingen indlejring i fremmede sider
  // (clickjacking), kun HTTPS, ingen MIME-gæt og ingen fuld URL i Referer til
  // andre sites. Gavelinks indeholder en kode og må ikke i søgemaskiner.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/g/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

export default withVarlock(nextConfig);
