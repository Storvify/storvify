import { SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { ENV } from 'varlock/env';
import { supabase } from '../supabase/supabase';

const PUBLIC_PREFIX = `/object/public/${SOCIAL_MEDIA_BUCKET}/`;

/** Den offentlige URL til en fil i bucket'en social-media. */
export function socialMediaUrl(path: string): string {
  return `${ENV.SUPABASE_URL}/storage/v1${PUBLIC_PREFIX}${path}`;
}

/** Filens sti i bucket'en social-media ud fra dens offentlige URL. null, hvis URL'en ikke er derfra. */
function socialMediaPath(url: string): string | null {
  const at = url.indexOf(PUBLIC_PREFIX);
  return at === -1 ? null : decodeURIComponent(url.slice(at + PUBLIC_PREFIX.length));
}

/** Sletter opslagets filer i bucket'en social-media ud fra deres offentlige URL'er. */
export async function removeMedia(urls: string[]): Promise<void> {
  const paths = urls.flatMap((url) => socialMediaPath(url) ?? []);
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(SOCIAL_MEDIA_BUCKET).remove(paths);
  if (error) throw new Error(`Removing media failed: ${error.message}`);
}
