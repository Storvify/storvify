-- Håndskrevet: bucket'en social-media (0074) skal også tillade SVG, fordi
-- logoer og grafiske elementer (brand_assets) kan uploades som SVG.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'image/svg+xml')
where id = 'social-media'
  and not ('image/svg+xml' = any(allowed_mime_types));
