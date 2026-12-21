/**
 * Tal skrevet ud som danske ord, før teksten sendes til ElevenLabs, som ellers
 * udtaler fx 1962 forkert. Teksten, der vises, ændres ikke; `spokenIndex`
 * siger, hvor hvert tegn i den viste tekst ligger i den talte tekst, så
 * ord-tiderne kan flyttes tilbage (docs/BOOK_PIPELINE.md, "Oplæsning").
 */

const UNITS = ['nul', 'et', 'to', 'tre', 'fire', 'fem', 'seks', 'syv', 'otte', 'ni'];
const TEENS = ['ti', 'elleve', 'tolv', 'tretten', 'fjorten', 'femten', 'seksten', 'sytten', 'atten', 'nitten'];
const TENS = ['', '', 'tyve', 'tredive', 'fyrre', 'halvtreds', 'tres', 'halvfjerds', 'firs', 'halvfems'];
const ORDINALS = [
  '', 'første', 'anden', 'tredje', 'fjerde', 'femte', 'sjette', 'syvende', 'ottende', 'niende', 'tiende',
  'ellevte', 'tolvte', 'trettende', 'fjortende', 'femtende', 'sekstende', 'syttende', 'attende', 'nittende',
  'tyvende',
];

function underHundred(n: number): string {
  if (n < 10) return UNITS[n]!;
  if (n < 20) return TEENS[n - 10]!;
  const unit = n % 10;
  return unit === 0 ? TENS[n / 10]! : `${unit === 1 ? 'en' : UNITS[unit]}og${TENS[Math.floor(n / 10)]}`;
}

function underThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds === 0) return underHundred(rest);
  const head = hundreds === 1 ? 'hundrede' : `${UNITS[hundreds]} hundrede`;
  return rest === 0 ? head : `${head} og ${underHundred(rest)}`;
}

function cardinal(n: number): string {
  if (n < 1000) return underThousand(n);
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const head = thousands === 1 ? 'tusind' : `${underThousand(thousands)} tusind`;
  if (rest === 0) return head;
  return rest < 100 ? `${head} og ${underHundred(rest)}` : `${head} ${underThousand(rest)}`;
}

// 1100-1999 læses som hundreder ("nitten hundrede og toogtres"); alt andet som
// almindelige tal ("to tusind og fem").
function year(n: number): string {
  const rest = n % 100;
  const head = `${underHundred(Math.floor(n / 100))} hundrede`;
  return rest === 0 ? head : `${head} og ${underHundred(rest)}`;
}

// Kun dagens dato (1-31): "1." bliver til "første", "22." til "toogtyvende".
function ordinal(n: number): string {
  if (n <= 20) return ORDINALS[n]!;
  if (n === 30) return 'tredivte';
  const unit = n % 10;
  return `${unit === 1 ? 'en' : UNITS[unit]}og${n < 30 ? 'tyvende' : 'tredivte'}`;
}

function spell(digits: string): string | null {
  if (digits.startsWith('0') || digits.length > 6) return null;
  const n = Number(digits);
  if (n === 1) return null; // "en" eller "et" afhænger af ordet efter; ElevenLabs klarer det selv
  return n >= 1100 && n <= 1999 ? year(n) : cardinal(n);
}

// Et tal, der ikke hænger sammen med andet (3,5 - 12.30 - 10:30 - 70'erne - 50% - 3D).
const NUMBER =
  /(?<![\p{L}\d.,:/'’])(?:(\d{1,2})\.(?= +\p{Ll})|(\d+)(?![\p{L}\d:/%+'’]|[.,]\d))/gu;

export function normalizeNumbers(text: string): { spoken: string; spokenIndex: { first: number[]; last: number[] } } {
  const first: number[] = [];
  const last: number[] = [];
  let spoken = '';
  let done = 0;
  for (const match of text.matchAll(NUMBER)) {
    const [whole, dateDay, digits] = match;
    const words = dateDay ? (Number(dateDay) <= 31 ? ordinal(Number(dateDay)) : null) : spell(digits!);
    if (words === null) continue;
    for (let i = done; i < match.index; i++) {
      first[i] = last[i] = spoken.length + (i - done);
    }
    spoken += text.slice(done, match.index);
    const from = spoken.length;
    spoken += words;
    for (let i = match.index; i < match.index + whole.length; i++) {
      first[i] = from;
      last[i] = spoken.length - 1;
    }
    done = match.index + whole.length;
  }
  for (let i = done; i < text.length; i++) {
    first[i] = last[i] = spoken.length + (i - done);
  }
  spoken += text.slice(done);
  return { spoken, spokenIndex: { first, last } };
}
