ALTER TABLE public.ad_accounts
ADD COLUMN IF NOT EXISTS login_customer_id text;

COMMENT ON COLUMN public.ad_accounts.login_customer_id IS
'Google Ads manager customer ID used in the login-customer-id request header. NULL for standalone accounts.';
