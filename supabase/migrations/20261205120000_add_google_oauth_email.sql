ALTER TABLE public.platform_connections
ADD COLUMN IF NOT EXISTS oauth_email text;

COMMENT ON COLUMN public.platform_connections.oauth_email
IS 'Verified Google OAuth account email used for connection-specific policies';