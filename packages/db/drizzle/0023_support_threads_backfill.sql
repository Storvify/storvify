-- Håndskrevet: flytter henvendelser og svarene i support_replies over i
-- support_threads og support_messages (#58). Henvendelsen beholder sit
-- sagsnummer. contact_requests.number, read_at og handled_at og tabellen
-- support_replies bruges ikke længere og fjernes i en senere migration.

-- Én tråd pr. henvendelse, med henvendelsens nummer og status.
insert into public.support_threads
  (number, origin, customer_email, customer_name, user_id, contact_request_id, subject, locale, reply_token,
   created_at, last_message_at, read_at, handled_at)
select
  cr.number, 'contact', cr.email, cr.name, cr.user_id, cr.id,
  case cr.locale when 'en' then 'Your enquiry #' || cr.number else 'Din henvendelse #' || cr.number end,
  cr.locale, substr(md5(random()::text || cr.id::text), 1, 12),
  cr.created_at, cr.created_at, cr.read_at, cr.handled_at
from public.contact_requests cr;
--> statement-breakpoint

-- Nye tråde nummereres efter de gamle henvendelser.
select setval(
  pg_get_serial_sequence('public.support_threads', 'number'),
  greatest((select max(number) from public.support_threads), 1000)
);
--> statement-breakpoint

-- Henvendelsens tekst er trådens første besked.
insert into public.support_messages (thread_id, direction, status, from_email, from_name, subject, body, created_at)
select t.id, 'in', 'received', cr.email, cr.name, t.subject, cr.message, cr.created_at
from public.contact_requests cr
join public.support_threads t on t.contact_request_id = cr.id;
--> statement-breakpoint

-- En tråd pr. feedback, vi har svaret på.
insert into public.support_threads
  (origin, customer_email, user_id, feedback_id, subject, locale, reply_token, created_at, last_message_at, read_at, handled_at)
select distinct on (r.feedback_id)
  'feedback', r.to_email, r.user_id, r.feedback_id, r.subject, f.locale,
  substr(md5(random()::text || r.feedback_id::text), 1, 12),
  r.created_at, r.created_at, r.created_at, r.created_at
from public.support_replies r
join public.feedback f on f.id = r.feedback_id
order by r.feedback_id, r.created_at;
--> statement-breakpoint

-- Vores svar bliver udgående beskeder.
insert into public.support_messages (thread_id, direction, status, from_email, subject, body, sent_by, message_id, created_at)
select
  t.id, 'out', r.status, 'support@storvify.com', r.subject, r.body, r.sent_by,
  nullif(trim(both '<> ' from r.provider_message_id), ''), r.created_at
from public.support_replies r
join public.support_threads t
  on t.contact_request_id = r.contact_request_id or t.feedback_id = r.feedback_id;
--> statement-breakpoint

update public.support_threads t
set last_message_at = m.last
from (select thread_id, max(created_at) as last from public.support_messages group by thread_id) m
where m.thread_id = t.id;
