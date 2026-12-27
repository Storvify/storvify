-- Håndskrevet: offentlig bucket til lydeksemplet på landingen (LANDING_BUCKET):
-- example.json og lydfilen. Offentlig, fordi alle må høre eksemplet. Kun det
-- klip, fortælleren har sagt ja til, aldrig andet fra en bog. Upload sker i
-- Supabase Studio, så ingen policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('landing', 'landing', true, 10485760, array['audio/mpeg', 'application/json'])
on conflict (id) do nothing;
