// Testdata til udvikling: én bruger med én bog. Kan køres igen uden at lave
// dubletter. Dev og prod deler i dag Supabase-projekt, så dataene ligger i prod.
import { createClient } from '@supabase/supabase-js';
import { bookAccess, books, createDb } from './index';

const SEED_EMAIL = 'seed@storvify.test';
const SEED_BOOK_ID = '00000000-0000-4000-8000-000000000001';

const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const db = createDb(process.env.DATABASE_URL!);

async function seedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.admin.listUsers();
  if (error) throw error;
  const existing = data.users.find((u) => u.email === SEED_EMAIL);
  if (existing) return existing.id;

  // Profilen oprettes af triggeren on_auth_user_created.
  const created = await supabase.auth.admin.createUser({ email: SEED_EMAIL, email_confirm: true });
  if (created.error) throw created.error;
  return created.data.user.id;
}

const userId = await seedUserId();

await db
  .insert(books)
  .values({
    id: SEED_BOOK_ID,
    creatorId: userId,
    title: 'Testbog',
    template: 'life-story',
    language: 'da',
  })
  .onConflictDoNothing();
await db
  .insert(bookAccess)
  .values({ bookId: SEED_BOOK_ID, userId, role: 'creator' })
  .onConflictDoNothing();

console.log(`seed: ${SEED_EMAIL} (${userId}) med bog ${SEED_BOOK_ID}`);
await db.$client.end();
