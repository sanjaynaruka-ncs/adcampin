-- AdCampin global affiliate program foundation.
-- INR commission ledger. All monetary values are stored in paise.

CREATE TABLE public.affiliates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  affiliate_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'suspended', 'deleted')),
  display_name text NOT NULL,
  email text NOT NULL,
  country text,
  website text,
  promotion_method text,
  audience_description text,
  applied_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliates_code_format
    CHECK (affiliate_code ~ '^[A-Z0-9]{6,16}$')
);

CREATE TABLE public.affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliates(id) ON DELETE RESTRICT,
  clicked_at timestamptz NOT NULL DEFAULT now(),
  landing_path text,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_clicks_id_affiliate_unique
    UNIQUE (id, affiliate_id)
);

CREATE INDEX affiliate_clicks_affiliate_date_idx
  ON public.affiliate_clicks (affiliate_id, clicked_at DESC);

CREATE TABLE public.affiliate_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliates(id) ON DELETE RESTRICT,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  click_id uuid,
  referred_at timestamptz NOT NULL DEFAULT now(),
  first_payment_at timestamptz,
  commission_eligible_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_referrals_payment_window_check
    CHECK (
      (first_payment_at IS NULL AND commission_eligible_until IS NULL)
      OR
      (
        first_payment_at IS NOT NULL
        AND commission_eligible_until IS NOT NULL
        AND commission_eligible_until > first_payment_at
      )
    ),

  CONSTRAINT affiliate_referrals_id_affiliate_user_unique
    UNIQUE (id, affiliate_id, referred_user_id),

  CONSTRAINT affiliate_referrals_click_affiliate_fk
    FOREIGN KEY (click_id, affiliate_id)
    REFERENCES public.affiliate_clicks(id, affiliate_id)
    ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION public.prevent_affiliate_self_referral()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  affiliate_owner_id uuid;
BEGIN
  SELECT a.user_id
  INTO affiliate_owner_id
  FROM public.affiliates a
  WHERE a.id = NEW.affiliate_id;

  IF affiliate_owner_id = NEW.referred_user_id THEN
    RAISE EXCEPTION 'Self-referrals are not allowed';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER affiliate_referrals_prevent_self_referral
BEFORE INSERT OR UPDATE OF affiliate_id, referred_user_id
ON public.affiliate_referrals
FOR EACH ROW
EXECUTE FUNCTION public.prevent_affiliate_self_referral();

CREATE OR REPLACE FUNCTION public.validate_affiliate_referral_click()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  click_affiliate_id uuid;
BEGIN
  IF NEW.click_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT affiliate_id
  INTO click_affiliate_id
  FROM public.affiliate_clicks
  WHERE id = NEW.click_id;

  IF click_affiliate_id IS DISTINCT FROM NEW.affiliate_id THEN
    RAISE EXCEPTION 'Referral click does not belong to this affiliate';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER affiliate_referrals_validate_click
BEFORE INSERT OR UPDATE OF click_id, affiliate_id
ON public.affiliate_referrals
FOR EACH ROW
EXECUTE FUNCTION public.validate_affiliate_referral_click();

CREATE INDEX affiliate_referrals_affiliate_date_idx
  ON public.affiliate_referrals (affiliate_id, referred_at DESC);

CREATE TABLE public.affiliate_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliates(id) ON DELETE RESTRICT,
  referral_id uuid NOT NULL,
  referred_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT affiliate_commissions_referral_affiliate_user_fk
    FOREIGN KEY (referral_id, affiliate_id, referred_user_id)
    REFERENCES public.affiliate_referrals(id, affiliate_id, referred_user_id)
    ON DELETE RESTRICT,
  razorpay_payment_id text NOT NULL UNIQUE
    REFERENCES public.payments(razorpay_payment_id) ON DELETE RESTRICT,
  plan text NOT NULL CHECK (plan IN ('starter', 'growth', 'pro')),
  billing text NOT NULL CHECK (billing IN ('monthly', 'yearly')),
  base_amount_paise bigint NOT NULL CHECK (base_amount_paise > 0),
  commission_rate_bps integer NOT NULL DEFAULT 1000
    CHECK (commission_rate_bps = 1000),
  commission_amount_paise bigint NOT NULL
    CHECK (
      commission_amount_paise > 0
      AND commission_amount_paise =
        round(base_amount_paise::numeric * commission_rate_bps / 10000)::bigint
    ),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'available', 'paid', 'partially_reversed', 'reversed')),
  hold_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_commissions_id_affiliate_unique
    UNIQUE (id, affiliate_id)
);

CREATE INDEX affiliate_commissions_affiliate_status_idx
  ON public.affiliate_commissions (affiliate_id, status, created_at DESC);

CREATE TABLE public.affiliate_commission_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id uuid NOT NULL REFERENCES public.affiliate_commissions(id) ON DELETE RESTRICT,
  adjustment_type text NOT NULL
    CHECK (adjustment_type IN ('chargeback', 'manual_reversal')),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  source_amount_paise bigint CHECK (source_amount_paise > 0),
  reason text,
  reference_id text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_adjustments_reference_unique
    UNIQUE (adjustment_type, reference_id)
);

CREATE INDEX affiliate_commission_adjustments_commission_idx
  ON public.affiliate_commission_adjustments (commission_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.validate_affiliate_commission_adjustment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  original_commission bigint;
  existing_adjustments bigint;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.commission_id <> OLD.commission_id THEN
    RAISE EXCEPTION 'An adjustment cannot be moved to another commission';
  END IF;

  SELECT commission_amount_paise
  INTO original_commission
  FROM public.affiliate_commissions
  WHERE id = NEW.commission_id
  FOR UPDATE;

  IF original_commission IS NULL THEN
    RAISE EXCEPTION 'Affiliate commission not found';
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0)
  INTO existing_adjustments
  FROM public.affiliate_commission_adjustments
  WHERE commission_id = NEW.commission_id
    AND id IS DISTINCT FROM NEW.id;

  IF existing_adjustments + NEW.amount_paise > original_commission THEN
    RAISE EXCEPTION 'Total commission adjustments cannot exceed original commission';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER affiliate_commission_adjustment_validate
BEFORE INSERT OR UPDATE
ON public.affiliate_commission_adjustments
FOR EACH ROW
EXECUTE FUNCTION public.validate_affiliate_commission_adjustment();

CREATE TABLE public.affiliate_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.affiliates(id) ON DELETE RESTRICT,
  amount_paise bigint NOT NULL CHECK (amount_paise >= 100000),
  ledger_currency text NOT NULL DEFAULT 'INR' CHECK (ledger_currency = 'INR'),
  payout_currency text NOT NULL DEFAULT 'INR',
  exchange_rate numeric(20, 10) NOT NULL DEFAULT 1 CHECK (exchange_rate > 0),
  payout_fee numeric(20, 2) NOT NULL DEFAULT 0 CHECK (payout_fee >= 0),
  payout_amount numeric(20, 2) NOT NULL CHECK (payout_amount > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'paid', 'failed', 'cancelled')),
  payment_reference text,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_payouts_id_affiliate_unique
    UNIQUE (id, affiliate_id)
);

CREATE INDEX affiliate_payouts_affiliate_date_idx
  ON public.affiliate_payouts (affiliate_id, created_at DESC);

CREATE TABLE public.affiliate_payout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id uuid NOT NULL,
  commission_id uuid NOT NULL UNIQUE,
  affiliate_id uuid NOT NULL REFERENCES public.affiliates(id) ON DELETE RESTRICT,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_payout_items_payout_affiliate_fk
    FOREIGN KEY (payout_id, affiliate_id)
    REFERENCES public.affiliate_payouts(id, affiliate_id)
    ON DELETE RESTRICT,

  CONSTRAINT affiliate_payout_items_commission_affiliate_fk
    FOREIGN KEY (commission_id, affiliate_id)
    REFERENCES public.affiliate_commissions(id, affiliate_id)
    ON DELETE RESTRICT
);

CREATE TABLE public.affiliate_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid REFERENCES public.affiliates(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX affiliate_audit_logs_affiliate_date_idx
  ON public.affiliate_audit_logs (affiliate_id, created_at DESC);

-- Enable RLS. All writes will be performed by trusted server-side code.
ALTER TABLE public.affiliates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_commission_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_payout_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_audit_logs ENABLE ROW LEVEL SECURITY;

-- Explicitly restrict browser-facing database privileges.

REVOKE ALL PRIVILEGES ON TABLE
  public.affiliates,
  public.affiliate_clicks,
  public.affiliate_referrals,
  public.affiliate_commissions,
  public.affiliate_commission_adjustments,
  public.affiliate_payouts,
  public.affiliate_payout_items,
  public.affiliate_audit_logs
FROM PUBLIC, anon, authenticated;

-- Affiliates receive read-only access to their own permitted records.
GRANT SELECT ON TABLE
  public.affiliates,
  public.affiliate_referrals,
  public.affiliate_commissions,
  public.affiliate_payouts,
  public.affiliate_payout_items
TO authenticated;

-- Trusted server-side operations use the Supabase service role.
GRANT ALL PRIVILEGES ON TABLE
  public.affiliates,
  public.affiliate_clicks,
  public.affiliate_referrals,
  public.affiliate_commissions,
  public.affiliate_commission_adjustments,
  public.affiliate_payouts,
  public.affiliate_payout_items,
  public.affiliate_audit_logs
TO service_role;

-- Trigger functions are not intended for direct browser execution.
REVOKE ALL PRIVILEGES ON FUNCTION
  public.prevent_affiliate_self_referral(),
  public.validate_affiliate_commission_adjustment(),
  public.validate_affiliate_referral_click()
FROM PUBLIC, anon, authenticated;

-- Affiliates can read only their own affiliate account.
CREATE POLICY affiliates_read_own
  ON public.affiliates
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Affiliates can read only their own referrals.
CREATE POLICY affiliate_referrals_read_own
  ON public.affiliate_referrals
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.affiliates a
      WHERE a.id = affiliate_referrals.affiliate_id
        AND a.user_id = auth.uid()
    )
  );

-- Affiliates can read only their own commissions.
CREATE POLICY affiliate_commissions_read_own
  ON public.affiliate_commissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.affiliates a
      WHERE a.id = affiliate_commissions.affiliate_id
        AND a.user_id = auth.uid()
    )
  );

-- Affiliates can read only their own payouts.
CREATE POLICY affiliate_payouts_read_own
  ON public.affiliate_payouts
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.affiliates a
      WHERE a.id = affiliate_payouts.affiliate_id
        AND a.user_id = auth.uid()
    )
  );

-- Affiliates can read payout items belonging to their own payouts.
CREATE POLICY affiliate_payout_items_read_own
  ON public.affiliate_payout_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.affiliate_payouts p
      JOIN public.affiliates a ON a.id = p.affiliate_id
      WHERE p.id = affiliate_payout_items.payout_id
        AND a.user_id = auth.uid()
    )
  );

-- No browser-facing write policies are added.
-- Clicks, attribution, commissions, adjustments and audit logs are server-managed.
