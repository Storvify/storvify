// pnpm dev: starter landing, app, admin og api, så de kan åbnes både på
// localhost og fra andre enheder på netværket (fx en telefon). Finder
// maskinens LAN-IP og overskriver de offentlige URL'er, så landingens links
// peger på IP'en. App og admin kalder api'en på den host, siden er åbnet på,
// og api'en tillader alle lokale hosts i dev (packages/shared/src/dev-host.ts),
// så localhost og IP'en virker begge, også hvis IP'en skifter. Uden netværk
// bruges localhost. varlock lader en variabel i processen vinde over Infisical.
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const ip =
  Object.values(networkInterfaces())
    .flat()
    .find((net) => net?.family === 'IPv4' && !net.internal)?.address ?? 'localhost';

const env = {
  ...process.env,
  WEB_URL_DA: `http://${ip}:3000`,
  WEB_URL_EN: `http://${ip}:3000/en`,
  APP_URL: `http://${ip}:5173`,
  ADMIN_URL: `http://${ip}:5174`,
  API_URL: `http://${ip}:4000`,
};

console.log(`\n  Landing  ${env.WEB_URL_DA}\n  App      ${env.APP_URL}\n  Telefon  https://${ip}:5443 (mikrofonen kræver https)\n  Admin    ${env.ADMIN_URL}\n  API      ${env.API_URL}\n`);

// På Windows er turbo en .cmd-fil, som kun kan startes gennem en shell.
const turbo = spawn('turbo', ['run', 'dev:host', 'dev:https', '--filter=!@storvify/worker'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
turbo.on('exit', (code) => process.exit(code ?? 0));
