import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { SOCIAL_MEDIA_BUCKET, type BrandProps } from '@storvify/shared';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { speak, STOCK_VOICE_IDS, type Alignment } from '../../audio/elevenlabs';
import { supabase } from '../../supabase/supabase';
import type { ListenLine, ListenProps, ReelProps, SlideProps } from './compositions';

// Remotion bygger kompositionerne én gang pr. proces (webpack) og renderer
// med sin egen headless Chrome. Filerne lægges i den offentlige bucket, så
// Meta kan hente dem, når opslaget udgives.

let bundled: Promise<string> | null = null;
function serveUrl(): Promise<string> {
  // Kompileret til dist/social/video/index.js; bundleren læser JS fint.
  bundled ??= bundle({ entryPoint: join(__dirname, 'index.js') });
  return bundled;
}

const bucket = () => supabase.storage.from(SOCIAL_MEDIA_BUCKET);

// Kommer et foto fra biblioteket, står dets id i filnavnet, så kilden kan spores fra filen (docs/MARKETING.md).
async function upload(file: string, ext: 'jpg' | 'mp4', photoId?: string): Promise<string> {
  const path = `${new Date().toISOString().slice(0, 7)}/ai-${photoId ? `${photoId}-` : ''}${randomUUID()}.${ext}`;
  const storage = bucket();
  const { error } = await storage.upload(path, await readFile(file), {
    contentType: ext === 'jpg' ? 'image/jpeg' : 'video/mp4',
  });
  if (error) throw new Error(`Upload of rendered media failed: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}

async function inTempDir<T>(work: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'storvify-render-'));
  try {
    return await work(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Ét billede (1080x1350 JPEG). Returnerer den offentlige URL. */
export async function renderSlide(props: SlideProps, photoId?: string): Promise<string> {
  const url = await serveUrl();
  const composition = await selectComposition({ serveUrl: url, id: 'Slide', inputProps: props });
  return inTempDir(async (dir) => {
    const output = join(dir, 'slide.jpg');
    await renderStill({ composition, serveUrl: url, output, inputProps: props, imageFormat: 'jpeg', jpegQuality: 90 });
    return upload(output, 'jpg', photoId);
  });
}

/** En reel (1080x1920 MP4, H.264). Returnerer den offentlige URL. */
export async function renderReel(props: ReelProps, photoId?: string): Promise<string> {
  const url = await serveUrl();
  const composition = await selectComposition({ serveUrl: url, id: 'Reel', inputProps: props });
  return inTempDir(async (dir) => {
    const output = join(dir, 'reel.mp4');
    await renderMedia({ composition, serveUrl: url, codec: 'h264', outputLocation: output, inputProps: props });
    return upload(output, 'mp4', photoId);
  });
}

/**
 * Sætningerne i en tekst og sekundet, hver begynder i oplæsningen. ElevenLabs
 * giver tider pr. tegn i teksten, så en sætning får sit første tegns start.
 */
export function sentenceTimes(text: string, alignment: Alignment): ListenLine[] {
  const lines: ListenLine[] = [];
  for (const match of text.matchAll(/[^.!?]+[.!?]*/g)) {
    const sentence = match[0].trim();
    if (!sentence) continue;
    const index = match.index + match[0].indexOf(sentence);
    lines.push({ text: sentence, at: alignment.character_start_times_seconds[index] ?? 0 });
  }
  return lines;
}

/**
 * "Lyt til et eksempel" (1080x1920 MP4): uddraget læses op med en af
 * Storvifys stemmer (aldrig en kundes) og vises sætning for sætning.
 * Returnerer den offentlige URL.
 */
export async function renderListen(input: {
  headline: string;
  label: string;
  text: string;
  voice: keyof typeof STOCK_VOICE_IDS;
  brand: BrandProps;
}): Promise<string> {
  const { audio, alignment } = await speak(STOCK_VOICE_IDS[input.voice], input.text);
  const props: ListenProps = {
    headline: input.headline,
    label: input.label,
    lines: sentenceTimes(input.text, alignment),
    audio: `data:audio/mpeg;base64,${audio.toString('base64')}`,
    seconds: alignment.character_end_times_seconds.at(-1) ?? 1,
    ...input.brand,
  };
  const url = await serveUrl();
  const composition = await selectComposition({ serveUrl: url, id: 'Listen', inputProps: props });
  return inTempDir(async (dir) => {
    const output = join(dir, 'listen.mp4');
    await renderMedia({ composition, serveUrl: url, codec: 'h264', outputLocation: output, inputProps: props });
    return upload(output, 'mp4');
  });
}
