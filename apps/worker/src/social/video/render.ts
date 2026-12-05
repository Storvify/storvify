import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ENV } from 'varlock/env';
import type { ReelProps, SlideProps } from './compositions';

// Remotion bygger kompositionerne én gang pr. proces (webpack) og renderer
// med sin egen headless Chrome. Filerne lægges i den offentlige bucket, så
// Meta kan hente dem, når opslaget udgives.

let bundled: Promise<string> | null = null;
function serveUrl(): Promise<string> {
  // Kompileret til dist/social/video/index.js; bundleren læser JS fint.
  bundled ??= bundle({ entryPoint: join(__dirname, 'index.js') });
  return bundled;
}

const bucket = () =>
  createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(SOCIAL_MEDIA_BUCKET);

async function upload(file: string, ext: 'jpg' | 'mp4'): Promise<string> {
  const path = `${new Date().toISOString().slice(0, 7)}/ai-${randomUUID()}.${ext}`;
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
export async function renderSlide(props: SlideProps): Promise<string> {
  const url = await serveUrl();
  const composition = await selectComposition({ serveUrl: url, id: 'Slide', inputProps: props });
  return inTempDir(async (dir) => {
    const output = join(dir, 'slide.jpg');
    await renderStill({ composition, serveUrl: url, output, inputProps: props, imageFormat: 'jpeg', jpegQuality: 90 });
    return upload(output, 'jpg');
  });
}

/** En reel (1080x1920 MP4, H.264). Returnerer den offentlige URL. */
export async function renderReel(props: ReelProps): Promise<string> {
  const url = await serveUrl();
  const composition = await selectComposition({ serveUrl: url, id: 'Reel', inputProps: props });
  return inTempDir(async (dir) => {
    const output = join(dir, 'reel.mp4');
    await renderMedia({ composition, serveUrl: url, codec: 'h264', outputLocation: output, inputProps: props });
    return upload(output, 'mp4');
  });
}
