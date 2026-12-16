-- Pending affiliate applications must not receive a referral code.
-- The code will be generated only after an administrator approves the application.

ALTER TABLE public.affiliates
  ALTER COLUMN affiliate_code DROP NOT NULL;
