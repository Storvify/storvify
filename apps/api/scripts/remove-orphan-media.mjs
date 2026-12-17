// Engangsoprydning: sletter filer i bucket'en social-media, som intet opslag
// bruger længere (opslag slettet, før api'en selv ryddede filerne op).
// Fotos i biblioteket, Flux' redigeringer og brand-elementer bliver. Filer
// under et døgn gamle bliver også, så en upload eller en render på vej ikke
// rammes, før opslaget er gemt.
//
// Viser kun listen:  pnpm --filter api exec varlock run -- node scripts/remove-orphan-media.mjs
// Sletter:           pnpm --filter api exec varlock run -- node scripts/remove-orphan-media.mjs --delete
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'social-media';
const KEEP_PREFIXES = ['library/', 'library-edits/', 'brand/'];
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const doDelete = process.argv.includes('--delete');

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
const bucket = supabase.storage.from(BUCKET);
const base = bucket.getPublicUrl('').data.publicUrl;

/** Alle filer i bucket'en med sti og oprettelsestid. Mapper har intet id. */
async function listAll(prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(prefix, { limit: 1000, offset });
    if (error) throw new Error(`Listing ${prefix || '/'} failed: ${error.message}`);
    for (const entry of data) {
      const path = `${prefix}${entry.name}`;
      if (entry.id === null) files.push(...(await listAll(`${path}/`)));
      else files.push({ path, createdAt: new Date(entry.created_at), bytes: entry.metadata?.size ?? 0 });
    }
    if (data.length < 1000) return files;
  }
}

/** Stierne, som et opslag bruger (medie, karrusel og grafikken med originalfotoet). */
async function usedPaths() {
  const used = new Set();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('posts')
      .select('media_url, carousel_urls, unedited_media_url')
      .range(from, from + 999);
    if (error) throw new Error(`Reading posts failed: ${error.message}`);
    for (const post of data) {
      for (const url of [post.media_url, ...(post.carousel_urls ?? []), post.unedited_media_url]) {
        if (url?.startsWith(base)) used.add(decodeURIComponent(url.slice(base.length)));
      }
    }
    if (data.length < 1000) return used;
  }
}

const [files, used] = await Promise.all([listAll(), usedPaths()]);
const now = Date.now();
const orphans = files.filter(
  (file) =>
    !used.has(file.path) &&
    !KEEP_PREFIXES.some((prefix) => file.path.startsWith(prefix)) &&
    now - file.createdAt.getTime() > MIN_AGE_MS,
);
const mb = (orphans.reduce((sum, file) => sum + file.bytes, 0) / 1e6).toFixed(1);
for (const file of orphans) console.log(file.path);
console.log(`\n${orphans.length} af ${files.length} filer bruges ikke (${mb} MB). Opslag bruger ${used.size} filer.`);

if (!doDelete) {
  console.log('Intet slettet. Kør igen med --delete for at slette dem.');
} else {
  for (let i = 0; i < orphans.length; i += 100) {
    const { error } = await bucket.remove(orphans.slice(i, i + 100).map((file) => file.path));
    if (error) throw new Error(`Removing failed: ${error.message}`);
  }
  console.log(`Slettet: ${orphans.length} filer.`);
}
