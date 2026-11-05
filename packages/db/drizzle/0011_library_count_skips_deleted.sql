-- Håndskrevet: en slettet bog tæller ikke med i biblioteket (docs/DOMAIN.md),
-- heller ikke i de 30 dage, før workeren sletter den helt.
create or replace function public.can_hold_more_books(user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select count(*) < 2
  from public.book_access ba
  join public.books b on b.id = ba.book_id
  where ba.user_id = can_hold_more_books.user_id
    and ba.archived_at is null
    and b.deleted_at is null;
$$;
