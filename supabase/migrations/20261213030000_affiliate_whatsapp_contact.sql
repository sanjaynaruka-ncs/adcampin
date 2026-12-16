ALTER TABLE public.affiliates
ADD COLUMN whatsapp_number text,
ADD COLUMN whatsapp_consent boolean NOT NULL DEFAULT false,
ADD COLUMN whatsapp_consent_at timestamptz;

COMMENT ON COLUMN public.affiliates.whatsapp_number
IS 'Affiliate applicant WhatsApp number in international E.164 format';

COMMENT ON COLUMN public.affiliates.whatsapp_consent
IS 'Whether the applicant agreed to WhatsApp contact from AdCampin';