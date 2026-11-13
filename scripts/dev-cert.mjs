// pnpm dev:cert: laver et certifikat til appens https-server i dev
// (apps/app/.cert), udstedt af mkcerts lokale udsteder, så browseren ikke
// advarer om forbindelsen. Det gælder localhost og maskinens IP lige nu; skifter
// IP'en, køres scriptet igen. Kræver mkcert (brew install mkcert) og at
// udstederen er installeret én gang (mkcert -install). Uden certifikatet bruger
// appen et selvsigneret (apps/app/vite.config.ts).
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';

const ips = Object.values(networkInterfaces())
  .flat()
  .flatMap((net) => (net?.family === 'IPv4' && !net.internal ? [net.address] : []));

mkdirSync('apps/app/.cert', { recursive: true });
const result = spawnSync(
  'mkcert',
  ['-cert-file', 'apps/app/.cert/dev.pem', '-key-file', 'apps/app/.cert/dev-key.pem', 'localhost', '127.0.0.1', ...ips],
  { stdio: 'inherit' },
);
if (result.error) {
  console.error('\n  mkcert blev ikke fundet. Installer det med: brew install mkcert\n');
  process.exit(1);
}
process.exit(result.status ?? 0);
