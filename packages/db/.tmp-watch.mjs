import postgres from 'postgres';
const sql = postgres(process.env.DATABASE_URL, { prepare: false });
for (let i = 0; i < 60; i++) {
  const rows = await sql`select id, sent_at from gift_cards where id in ('d2b96f96-96b9-4a73-a4c3-f2d463d5386d','d0b8264b-29ba-485d-825e-68ff391c2e5a')`;
  const sent = rows.filter((r) => r.sent_at);
  if (sent.length === rows.length) { console.log('BEGGE SENDT'); break; }
  await new Promise((r) => setTimeout(r, 10000));
}
console.log('stop');
await sql.end();
