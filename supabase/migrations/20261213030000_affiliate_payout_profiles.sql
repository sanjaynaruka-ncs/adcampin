
BEGIN;

CREATE TABLE IF NOT EXISTS public.affiliate_payout_profiles (
  affiliate_id uuid PRIMARY KEY
    REFERENCES public.affiliates(id) ON DELETE RESTRICT,

  payout_method text NOT NULL
    CHECK (payout_method IN ('indian_bank', 'paypal')),

  encrypted_details text NOT NULL,
  masked_identifier text NOT NULL,

  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'rejected')),

  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  review_notes text,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS affiliate_payout_profiles_status_idx
  ON public.affiliate_payout_profiles(status);

ALTER TABLE public.affiliate_payout_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.affiliate_payout_profiles
  FROM PUBLIC, anon, authenticated;

GRANT ALL PRIVILEGES ON public.affiliate_payout_profiles
  TO service_role;

COMMIT;
