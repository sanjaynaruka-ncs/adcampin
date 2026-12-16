-- Make Performance Max creative assets private.
-- Existing owner-scoped Storage policies remain unchanged.

DO $$
BEGIN
  UPDATE storage.buckets
  SET public = FALSE
  WHERE id = 'pmax-creative-assets';

  IF NOT FOUND THEN
    RAISE EXCEPTION
      'PMax creative assets bucket does not exist.';
  END IF;
END;
$$;
