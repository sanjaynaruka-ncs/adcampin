BEGIN;

-- ============================================================
-- 1. Preserve payout-item history while allowing reservations
--    to be released after failed or cancelled payouts.
-- ============================================================

ALTER TABLE public.affiliate_payout_items
  ADD COLUMN IF NOT EXISTS released_at timestamptz,
  ADD COLUMN IF NOT EXISTS release_reason text;

-- Existing failed/cancelled payouts should no longer reserve
-- their commissions. Paid payouts remain permanently reserved.
UPDATE public.affiliate_payout_items AS item
SET
  released_at = COALESCE(item.released_at, payout.updated_at, now()),
  release_reason = COALESCE(
    item.release_reason,
    payout.status
  )
FROM public.affiliate_payouts AS payout
WHERE payout.id = item.payout_id
  AND payout.status IN ('failed', 'cancelled')
  AND item.released_at IS NULL;

-- Remove the original unconditional UNIQUE constraint.
-- It prevented a commission from being requested again even
-- after its previous payout had failed or been cancelled.
ALTER TABLE public.affiliate_payout_items
  DROP CONSTRAINT IF EXISTS affiliate_payout_items_commission_id_key;

-- A commission may have only one active reservation.
-- Released historical records remain in the table.
CREATE UNIQUE INDEX IF NOT EXISTS
  affiliate_payout_items_active_commission_unique
ON public.affiliate_payout_items (commission_id)
WHERE released_at IS NULL;

ALTER TABLE public.affiliate_payout_items
  DROP CONSTRAINT IF EXISTS affiliate_payout_items_release_reason_check;

ALTER TABLE public.affiliate_payout_items
  ADD CONSTRAINT affiliate_payout_items_release_reason_check
  CHECK (
    (released_at IS NULL AND release_reason IS NULL)
    OR
    (
      released_at IS NOT NULL
      AND release_reason IN ('failed', 'cancelled')
    )
  );

-- ============================================================
-- 2. Add an administrator-managed USD/INR exchange-rate
--    setting.
--
-- Rate meaning:
--   usd_per_inr = USD received for INR 1.
--
-- Example:
--   0.0120000000 means INR 1 = USD 0.012.
--
-- NULL means no verified rate has been configured yet.
-- International payout requests must remain disabled until
-- an administrator enters a valid rate.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.affiliate_payout_settings (
  id boolean PRIMARY KEY DEFAULT true
    CHECK (id = true),

  usd_per_inr numeric(20, 10)
    CHECK (usd_per_inr IS NULL OR usd_per_inr > 0),

  updated_at timestamptz NOT NULL DEFAULT now(),

  updated_by uuid
    REFERENCES auth.users(id)
    ON DELETE SET NULL
);

INSERT INTO public.affiliate_payout_settings (id, usd_per_inr)
VALUES (true, NULL)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.affiliate_payout_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.affiliate_payout_settings
FROM PUBLIC, anon, authenticated;

GRANT ALL PRIVILEGES
ON TABLE public.affiliate_payout_settings
TO service_role;

-- ============================================================
-- 3. Add an index for the administrator's active payout queue.
-- ============================================================

CREATE INDEX IF NOT EXISTS affiliate_payouts_active_status_date_idx
ON public.affiliate_payouts (status, created_at ASC)
WHERE status IN ('pending', 'processing');

COMMIT;
