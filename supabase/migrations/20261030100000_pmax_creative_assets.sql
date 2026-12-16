ALTER TABLE public.business_profiles
ADD COLUMN IF NOT EXISTS pmax_creative_assets JSONB
NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.business_profiles.pmax_creative_assets
IS 'Validated Performance Max creative image records owned by the business profile user.';

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'pmax-creative-assets',
  'pmax-creative-assets',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/gif']
)
ON CONFLICT (id)
DO UPDATE SET
  public = TRUE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/gif'];

DROP POLICY IF EXISTS "PMax assets owner upload"
ON storage.objects;

CREATE POLICY "PMax assets owner upload"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'pmax-creative-assets'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "PMax assets owner read"
ON storage.objects;

CREATE POLICY "PMax assets owner read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'pmax-creative-assets'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "PMax assets owner delete"
ON storage.objects;

CREATE POLICY "PMax assets owner delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'pmax-creative-assets'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);
