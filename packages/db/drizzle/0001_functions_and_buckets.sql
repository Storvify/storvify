-- Håndskrevet: funktioner, triggere og buckets, som Drizzle-skemaet ikke kan udtrykke.

-- En profil for hver ny bruger. Sproget sættes bagefter via api (#11).
-- security definer, fordi triggeren kører som auth-rollen, der ikke må skrive i public.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function public.handle_new_user() from public, anon, authenticated;
--> statement-breakpoint
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
--> statement-breakpoint

-- Om brugeren kan få endnu en bog i biblioteket. Bruges ved køb, aktivering og
-- visning (docs/DOMAIN.md). Tæller aktive rækker i book_access.
-- TODO(#24): sand uanset antal, når brugeren har et aktivt abonnement.
create function public.can_hold_more_books(user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) < 2
  from public.book_access ba
  where ba.user_id = can_hold_more_books.user_id
    and ba.archived_at is null;
$$;
--> statement-breakpoint
-- Kun api og worker kalder den. Klienter må ikke slå andres biblioteker op.
revoke execute on function public.can_hold_more_books(uuid) from public, anon, authenticated;
--> statement-breakpoint

-- Private buckets. Adgang kun via api med signerede URL'er, så ingen policies.
insert into storage.buckets (id, name, public)
values
  ('audio', 'audio', false),
  ('voice-samples', 'voice-samples', false)
on conflict (id) do nothing;
