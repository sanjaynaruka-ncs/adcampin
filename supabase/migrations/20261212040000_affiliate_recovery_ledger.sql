
BEGIN;

-- Preserve every lost chargeback event, including events whose
-- proportional commission reversal rounds to zero paise.
CREATE TABLE public.affiliate_chargeback_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id uuid NOT NULL,
  affiliate_id uuid NOT NULL,
  razorpay_payment_id text NOT NULL,
  dispute_id text NOT NULL UNIQUE,
  source_amount_paise bigint NOT NULL CHECK (source_amount_paise > 0),
  commission_reversal_paise bigint NOT NULL DEFAULT 0
    CHECK (commission_reversal_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_chargeback_events_commission_fk
    FOREIGN KEY (commission_id, affiliate_id)
    REFERENCES public.affiliate_commissions(id, affiliate_id)
    ON DELETE RESTRICT
);

CREATE INDEX affiliate_chargeback_events_commission_idx
  ON public.affiliate_chargeback_events (commission_id, created_at);

-- Append-only accounting ledger.
CREATE TABLE public.affiliate_balance_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL
    REFERENCES public.affiliates(id) ON DELETE RESTRICT,

  entry_type text NOT NULL CHECK (
    entry_type IN (
      'chargeback_recovery',
      'payout_offset',
      'manual_credit',
      'manual_debit'
    )
  ),

  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  reference_id text NOT NULL,
  chargeback_event_id uuid
    REFERENCES public.affiliate_chargeback_events(id)
    ON DELETE RESTRICT,
  payout_id uuid
    REFERENCES public.affiliate_payouts(id)
    ON DELETE RESTRICT,
  reason text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_balance_ledger_reference_unique
    UNIQUE (entry_type, reference_id),

  CONSTRAINT affiliate_balance_ledger_chargeback_type_check
    CHECK (
      (entry_type = 'chargeback_recovery' AND chargeback_event_id IS NOT NULL)
      OR
      (entry_type <> 'chargeback_recovery' AND chargeback_event_id IS NULL)
    ),

  CONSTRAINT affiliate_balance_ledger_payout_type_check
    CHECK (
      (entry_type = 'payout_offset' AND payout_id IS NOT NULL)
      OR
      (entry_type <> 'payout_offset' AND payout_id IS NULL)
    )
);

CREATE INDEX affiliate_balance_ledger_affiliate_date_idx
  ON public.affiliate_balance_ledger (affiliate_id, created_at DESC);

-- Prevent edits or deletions of financial history.
CREATE OR REPLACE FUNCTION public.prevent_affiliate_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'Affiliate financial ledger records are immutable';
END;
$$;

CREATE TRIGGER affiliate_balance_ledger_immutable
BEFORE UPDATE OR DELETE
ON public.affiliate_balance_ledger
FOR EACH ROW
EXECUTE FUNCTION public.prevent_affiliate_ledger_mutation();

CREATE TRIGGER affiliate_chargeback_events_immutable
BEFORE UPDATE OR DELETE
ON public.affiliate_chargeback_events
FOR EACH ROW
EXECUTE FUNCTION public.prevent_affiliate_ledger_mutation();

-- Enable row-level security.
ALTER TABLE public.affiliate_chargeback_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_balance_ledger ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.affiliate_chargeback_events,
  public.affiliate_balance_ledger
FROM PUBLIC, anon, authenticated;

-- Affiliates may read their own balance ledger.
GRANT SELECT ON TABLE
  public.affiliate_balance_ledger
TO authenticated;

CREATE POLICY affiliate_balance_ledger_read_own
ON public.affiliate_balance_ledger
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.affiliates a
    WHERE a.id = affiliate_balance_ledger.affiliate_id
      AND a.user_id = auth.uid()
  )
);

-- Trusted server-side operations only.
GRANT ALL PRIVILEGES ON TABLE
  public.affiliate_chargeback_events,
  public.affiliate_balance_ledger
TO service_role;

REVOKE ALL PRIVILEGES ON FUNCTION
  public.prevent_affiliate_ledger_mutation()
FROM PUBLIC, anon, authenticated;

COMMIT;
