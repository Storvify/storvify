import { EDITED_PHOTO_PREFIX, SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { ENV } from 'varlock/env';
import { supabase } from '../../supabase/supabase';

// FLUX.2 [pro], fast version, så resultatet ikke ændrer sig under os.
// EU-endpointet; svaret skal hentes fra polling_url (docs.bfl.ai).
const ENDPOINT = 'https://api.eu.bfl.ai/v1/flux-2-pro';
const POLL_MS = 1000;
const TIMEOUT_MS = 120_000;

// Rammen om Claudes instruks: ændr kun det beskrevne, intet nyt (ægthed).
const FRAME =
  'Edit this real photograph minimally. Change only this: {instruction}. Keep everything else exactly as it is: composition, subject, colors, textures, grain and photographic style. Do not add people, faces, text or logos. The result must look like an unedited real photo.';

const bucket = () => supabase.storage.from(SOCIAL_MEDIA_BUCKET);

/**
 * Redigerer et foto med Flux og lægger resultatet i bucket'en under
 * library-edits/ (Flux' egne links udløber efter 10 minutter). Kaster ved
 * fejl; kaldet bruger så originalen (resolvePhoto).
 */
export async function editWithFlux(url: string, instruction: string): Promise<string> {
  const headers = { 'x-key': ENV.BFL_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' };
  const created = await fetch(ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: FRAME.replace('{instruction}', () => instruction),
      input_image: url,
      output_format: 'jpeg',
      safety_tolerance: 2,
      // Instruksen skal ikke pyntes: hellere for lidt end for meget.
      disable_pup: true,
    }),
  });
  if (!created.ok) throw new Error(`Flux HTTP ${created.status}`);
  const { polling_url } = (await created.json()) as { polling_url: string };

  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    const poll = await fetch(polling_url, { headers });
    if (!poll.ok) throw new Error(`Flux poll HTTP ${poll.status}`);
    const result = (await poll.json()) as { status: string; result?: { sample: string } };
    if (result.status === 'Ready' && result.result) return save(result.result.sample);
    if (!['Pending', 'Reasoning', 'Generating'].includes(result.status)) throw new Error(`Flux: ${result.status}`);
  }
  throw new Error('Flux: timeout');
}

async function save(sample: string): Promise<string> {
  const image = await fetch(sample);
  if (!image.ok) throw new Error(`Flux result HTTP ${image.status}`);
  const path = `${EDITED_PHOTO_PREFIX}${randomUUID()}.jpg`;
  const storage = bucket();
  const { error } = await storage.upload(path, Buffer.from(await image.arrayBuffer()), { contentType: 'image/jpeg' });
  if (error) throw new Error(`Upload of edited photo failed: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}
