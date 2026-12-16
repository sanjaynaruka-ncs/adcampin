-- Add separate video slots for Google Ads Performance Max formats.
-- Existing business_video_url is intentionally preserved.

ALTER TABLE public.business_profiles
ADD COLUMN IF NOT EXISTS business_video_horizontal_url text,
ADD COLUMN IF NOT EXISTS business_video_square_url text;
