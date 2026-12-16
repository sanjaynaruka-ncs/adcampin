ALTER TABLE public.ad_manager_campaigns
ADD COLUMN IF NOT EXISTS created_via text;

UPDATE public.ad_manager_campaigns
SET created_via = CASE
  WHEN raw_data ->> 'source' = 'adcampin_create_campaign'
    THEN 'adcampin'
  ELSE 'google_ads'
END
WHERE created_via IS NULL;

CREATE INDEX IF NOT EXISTS ad_manager_campaigns_created_via_idx
ON public.ad_manager_campaigns(created_via);
