import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { speak, STOCK_VOICE_IDS, toWords } from '../audio/elevenlabs';
import { normalizeNumbers } from '../audio/danish-numbers';

/**
 * Lytteprøve af tal og årstal på dansk (issue 148): læser en kort tekst op med
 * Ida og Mads og gemmer mp3-filerne i eval-output/. Koster to ElevenLabs-kald
 * med ca. 200 tegn.
 *
 *   pnpm -F @storvify/worker eval:numbers
 */

const TEXT =
  'Jeg blev født den 1. maj 1962. I 1900 og 2005 skete der meget. ' +
  'Vi var 3 børn, og i 1975 kostede huset 125000 kroner. Den 22. juni 1988 giftede vi os.';

const dir = join(__dirname, '../../eval-output');
mkdirSync(dir, { recursive: true });
console.log(`Sendt til ElevenLabs:\n${normalizeNumbers(TEXT).spoken}\n`);

async function main() {
  for (const voice of Object.keys(STOCK_VOICE_IDS) as (keyof typeof STOCK_VOICE_IDS)[]) {
    const { audio, alignment } = await speak(STOCK_VOICE_IDS[voice], TEXT);
    const file = join(dir, `numbers-${voice}.mp3`);
    writeFileSync(file, audio);
    const words = toWords(TEXT, alignment);
    const year = words.find((w) => TEXT.slice(w.from, w.to).startsWith('1962'));
    console.log(
      `${voice}: ${file}\n  "1962" er markeret ${year?.start.toFixed(2)}-${year?.end.toFixed(2)} s af ${words.at(-1)?.end.toFixed(2)} s`,
    );
  }
}

void main();
