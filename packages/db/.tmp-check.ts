import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
const rls = await sql`select relname, relrowsecurity from pg_class where relname = 'support_attachments'`;
const pol = await sql`select count(*)::int as n from pg_policies where tablename = 'support_attachments'`;
const cols = await sql`select column_name from information_schema.columns where table_name = 'support_threads' and column_name in ('closed_at','customer_read_at')`;
const bucket = await sql`select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'support-attachments'`;
console.log(JSON.stringify({ rls, pol, cols, bucket }));
await sql.end();
