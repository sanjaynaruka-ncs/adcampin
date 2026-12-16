
BEGIN;

-- =========================================================
-- Affiliate Support Tickets
-- Completely separate from regular-user support tickets.
-- All database access is performed through trusted APIs.
-- =========================================================

CREATE TABLE IF NOT EXISTS public.affiliate_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  ticket_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,

  affiliate_id uuid NOT NULL
    REFERENCES public.affiliates(id) ON DELETE RESTRICT,

  subject text NOT NULL
    CHECK (char_length(subject) BETWEEN 5 AND 160),

  category text NOT NULL
    CHECK (
      category IN (
        'account',
        'referrals',
        'commissions',
        'payouts',
        'bank_details',
        'technical',
        'other'
      )
    ),

  priority text NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),

  status text NOT NULL DEFAULT 'open'
    CHECK (
      status IN (
        'open',
        'in_progress',
        'waiting_on_affiliate',
        'resolved',
        'closed'
      )
    ),

  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,

  last_message_at timestamptz NOT NULL DEFAULT now(),

  resolved_at timestamptz,
  closed_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT affiliate_support_ticket_id_affiliate_unique
    UNIQUE (id, affiliate_id)
);

CREATE INDEX IF NOT EXISTS affiliate_support_tickets_affiliate_idx
  ON public.affiliate_support_tickets (affiliate_id, created_at DESC);

CREATE INDEX IF NOT EXISTS affiliate_support_tickets_status_idx
  ON public.affiliate_support_tickets (status, last_message_at DESC);

CREATE INDEX IF NOT EXISTS affiliate_support_tickets_assigned_idx
  ON public.affiliate_support_tickets (assigned_to, status);


CREATE TABLE IF NOT EXISTS public.affiliate_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  ticket_id uuid NOT NULL
    REFERENCES public.affiliate_support_tickets(id) ON DELETE RESTRICT,

  sender_type text NOT NULL
    CHECK (sender_type IN ('affiliate', 'admin')),

  sender_user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE RESTRICT,

  message text NOT NULL
    CHECK (char_length(trim(message)) BETWEEN 1 AND 10000),

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS affiliate_support_messages_ticket_idx
  ON public.affiliate_support_messages (ticket_id, created_at ASC);


-- =========================================================
-- Security: no direct browser access.
-- All access goes through authenticated server-side APIs.
-- =========================================================

ALTER TABLE public.affiliate_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_support_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.affiliate_support_tickets,
  public.affiliate_support_messages
FROM PUBLIC, anon, authenticated;

GRANT ALL PRIVILEGES ON TABLE
  public.affiliate_support_tickets,
  public.affiliate_support_messages
TO service_role;

REVOKE ALL PRIVILEGES ON SEQUENCE
  public.affiliate_support_tickets_ticket_number_seq
FROM PUBLIC, anon, authenticated;

GRANT USAGE, SELECT ON SEQUENCE
  public.affiliate_support_tickets_ticket_number_seq
TO service_role;

COMMIT;
