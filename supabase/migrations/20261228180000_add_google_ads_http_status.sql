ALTER TABLE public.google_ads_campaign_operations
ADD COLUMN IF NOT EXISTS google_ads_http_status integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'google_ads_campaign_operations_http_status_check'
      AND conrelid = 'public.google_ads_campaign_operations'::regclass
  ) THEN
    ALTER TABLE public.google_ads_campaign_operations
    ADD CONSTRAINT google_ads_campaign_operations_http_status_check
    CHECK (
      google_ads_http_status IS NULL
      OR google_ads_http_status BETWEEN 100 AND 599
    );
  END IF;
END
$$;