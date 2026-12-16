-- Expand business profiles for AdCampin's conditional campaign requirements.
-- Existing columns, records, ownership and RLS policies are preserved.

ALTER TABLE public.business_profiles
  ADD COLUMN IF NOT EXISTS business_type text,
  ADD COLUMN IF NOT EXISTS business_email text,
  ADD COLUMN IF NOT EXISTS business_phone text,
  ADD COLUMN IF NOT EXISTS business_address text,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS product_service_details text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS gstin_status text,
  ADD COLUMN IF NOT EXISTS google_business_profile_url text,
  ADD COLUMN IF NOT EXISTS facebook_url text,
  ADD COLUMN IF NOT EXISTS instagram_url text,
  ADD COLUMN IF NOT EXISTS linkedin_url text,
  ADD COLUMN IF NOT EXISTS youtube_channel_url text,
  ADD COLUMN IF NOT EXISTS app_android_url text,
  ADD COLUMN IF NOT EXISTS app_ios_url text,
  ADD COLUMN IF NOT EXISTS target_customer_description text,
  ADD COLUMN IF NOT EXISTS target_customer_locations jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS target_customer_age_ranges jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS target_customer_languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS target_customer_interests text,
  ADD COLUMN IF NOT EXISTS conversion_tracking_status text,
  ADD COLUMN IF NOT EXISTS conversion_tracking_notes text,
  ADD COLUMN IF NOT EXISTS product_feed_url text,
  ADD COLUMN IF NOT EXISTS profile_completion_status jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Explicit GSTIN states prevent an unanswered field from being confused
-- with a user confirming that they do not have a GSTIN.
ALTER TABLE public.business_profiles
  DROP CONSTRAINT IF EXISTS business_profiles_gstin_status_check;

ALTER TABLE public.business_profiles
  ADD CONSTRAINT business_profiles_gstin_status_check
  CHECK (
    gstin_status IS NULL OR
    gstin_status IN ('has_gstin', 'no_gstin', 'not_applicable', 'pending')
  );

-- Explicit conversion setup states are descriptive profile data.
-- Campaign-specific validation must still verify the actual Google Ads setup.
ALTER TABLE public.business_profiles
  DROP CONSTRAINT IF EXISTS business_profiles_conversion_tracking_status_check;

ALTER TABLE public.business_profiles
  ADD CONSTRAINT business_profiles_conversion_tracking_status_check
  CHECK (
    conversion_tracking_status IS NULL OR
    conversion_tracking_status IN (
      'configured',
      'not_configured',
      'not_applicable',
      'unknown'
    )
  );
