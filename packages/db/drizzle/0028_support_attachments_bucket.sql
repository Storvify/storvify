-- Håndskrevet: privat bucket til filer, kunden vedhæfter i en sag. Samme
-- grænser som packages/shared/src/support.ts. Adgang kun via api med
-- signerede URL'er, så ingen policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-attachments', 'support-attachments', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;
