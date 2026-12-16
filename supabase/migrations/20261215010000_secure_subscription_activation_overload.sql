
BEGIN;

REVOKE ALL ON FUNCTION public.activate_paid_subscription(
  uuid, text, text, text, integer, text, text,
  text, text, text, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(
  uuid, text, text, text, integer, text, text,
  text, text, text, text, text
) TO service_role;

COMMIT;
