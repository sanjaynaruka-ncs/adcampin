-- Store the verified Google account email that authorized
-- the Google Business Profile connection.
--
-- This is required later when creating Google Ads LOCATION_SYNC
-- asset sets from the connected Business Profile.

alter table public.google_business_profile_connections
add column if not exists oauth_email text;
