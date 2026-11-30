-- Run in the Supabase SQL Editor after schema.sql.
-- Public reads allow posters to render. Uploads go through the authorized backend.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('mediaverse','mediaverse',true,2097152,ARRAY['image/jpeg','image/png','image/webp','image/gif'])
ON CONFLICT(id) DO UPDATE SET public=true,file_size_limit=2097152,allowed_mime_types=EXCLUDED.allowed_mime_types;
-- No anonymous INSERT/UPDATE/DELETE policies: the backend service role uploads files.
