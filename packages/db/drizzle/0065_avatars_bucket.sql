-- Håndskrevet: privat bucket til profilbilleder. Samme grænser som
-- AVATAR_MAX_BYTES i packages/shared/src/profile.ts. Appen sender kun JPEG.
-- Adgang kun via api med signerede URL'er, så ingen policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
