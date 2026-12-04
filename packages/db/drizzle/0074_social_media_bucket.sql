-- Håndskrevet: offentlig bucket til medierne i vores egne opslag
-- (SOCIAL_MEDIA_BUCKET). Offentlig, fordi Meta henter filen ud fra URL'en,
-- når opslaget udgives. Kun vores egne marketingfiler, aldrig brugernes.
-- Upload sker med secret key, så ingen policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-media', 'social-media', true, 104857600,
        array['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;
