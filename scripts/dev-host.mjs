// pnpm dev: starter landing, app, admin, api og worker, så de kan åbnes både på
// localhost og fra andre enheder på netværket (fx en telefon). Finder
// maskinens LAN-IP og overskriver de offentlige URL'er, så landingens links
// peger på IP'en. App og admin kalder api'en på den host, siden er åbnet på,
// og api'en tillader alle lokale hosts i dev (packages/shared/src/dev-host.ts),
// så localhost og IP'en virker begge, også hvis IP'en skifter. Uden netværk
// bruges localhost. varlock lader en variabel i processen vinde over Infisical.
//
// pnpm dev <app ...> starter kun de nævnte apps og altid api'en: pnpm dev app,
// pnpm dev mobile, pnpm dev web admin. App og mobile tager også worker med, som
// skriver lydsvar ned og skriver bogen. Uden navne startes alt undtagen mobilen
// (Metro); pnpm dev all tager den med.
//
// Pakkerne (shared, api-client, prompts, db) bygges løbende (dev:watch), så
// appene ikke læser en gammel dist efter en pull eller en ændring i en pakke.
//
// APP_URL er adressen i mails (svar på sager, invitationer, bøger, gavebeviser).
// Som standard er den localhost, så linket virker i samme browser, man er logget
// ind i. Med pnpm dev:phone peger den på appens https-server på IP'en, så
// linket kan åbnes på en telefon på samme netværk.
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const WITHOUT_MOBILE = ['web', 'app', 'admin', 'api', 'worker'];
const ALL = [...WITHOUT_MOBILE, 'mobile'];

const args = process.argv.slice(2);
const phone = args.includes('--phone');
const names = args.filter((arg) => arg !== '--phone');

const unknown = names.filter((name) => name !== 'all' && !ALL.includes(name));
if (unknown.length > 0) {
  console.error(`Ukendt app: ${unknown.join(', ')}. Vælg mellem ${ALL.join(', ')} og all.`);
  process.exit(1);
}

let apps = WITHOUT_MOBILE;
if (names.includes('all')) apps = ALL;
else if (names.includes('app') || names.includes('mobile'))
  apps = [...new Set([...names, 'api', 'worker'])];
else if (names.length > 0) apps = [...new Set([...names, 'api'])];

const ip =
  Object.values(networkInterfaces())
    .flat()
    .find((net) => net?.family === 'IPv4' && !net.internal)?.address ?? 'localhost';

const env = {
  ...process.env,
  WEB_URL_DA: `http://${ip}:3000`,
  WEB_URL_EN: `http://${ip}:3000/en`,
  APP_URL: phone ? `https://${ip}:5443` : 'http://localhost:5173',
  ADMIN_URL: `http://${ip}:5174`,
  API_URL: `http://${ip}:4000`,
};

const addresses = [
  ['web', 'Landing', env.WEB_URL_DA],
  ['app', 'App', `http://${ip}:5173`],
  ['app', 'Telefon', `https://${ip}:5443 (mikrofonen kræver https)`],
  ['admin', 'Admin', env.ADMIN_URL],
  ['api', 'API', env.API_URL],
  ['mobile', 'Metro', `http://${ip}:8081`],
  ['api', 'Mails', `${env.APP_URL}${phone ? '' : " (pnpm dev:phone for IP'en)"}`],
];
console.log(
  `\n${addresses
    .filter(([app]) => apps.includes(app))
    .map(([, label, url]) => `  ${label.padEnd(8)} ${url}`)
    .join('\n')}\n`,
);

// På Windows er turbo en .cmd-fil, som kun kan startes gennem en shell. Alle
// dev-opgaverne kører hele tiden, så turbo skal have plads til flere end 10.
const turbo = spawn(
  'turbo',
  [
    'run',
    'dev:host',
    'dev:https',
    'dev:watch',
    '--concurrency=20',
    // "..." tager de pakker med, appen bruger, så de også bygges løbende.
    ...apps.map((app) => `--filter=@storvify/${app}...`),
  ],
  {
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  },
);
turbo.on('exit', (code) => process.exit(code ?? 0));
