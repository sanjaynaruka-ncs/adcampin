CREATE OR REPLACE FUNCTION public.append_pmax_creative_asset(
  p_asset jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_assets jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF jsonb_typeof(p_asset) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid PMax asset metadata.';
  END IF;

  IF split_part(COALESCE(p_asset->>'path', ''), '/', 1)
     <> v_user_id::text THEN
    RAISE EXCEPTION 'PMax asset path does not belong to the authenticated user.';
  END IF;

  INSERT INTO public.business_profiles AS profile (
    user_id,
    pmax_creative_assets
  )
  VALUES (
    v_user_id,
    jsonb_build_array(p_asset)
  )
  ON CONFLICT (user_id)
  DO UPDATE SET
    pmax_creative_assets =
      CASE
        WHEN jsonb_typeof(profile.pmax_creative_assets) = 'array'
        THEN
          CASE
            WHEN EXISTS (
              SELECT 1
              FROM jsonb_array_elements(
                profile.pmax_creative_assets
              ) AS existing(asset)
              WHERE existing.asset->>'path' = p_asset->>'path'
            )
            THEN profile.pmax_creative_assets
            ELSE
              profile.pmax_creative_assets
              || jsonb_build_array(p_asset)
          END
        ELSE jsonb_build_array(p_asset)
      END
  RETURNING profile.pmax_creative_assets INTO v_assets;

  RETURN v_assets;
END;
$$;


CREATE OR REPLACE FUNCTION public.remove_pmax_creative_asset(
  p_path text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_assets jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_path IS NULL
     OR split_part(p_path, '/', 1) <> v_user_id::text THEN
    RAISE EXCEPTION 'PMax asset path does not belong to the authenticated user.';
  END IF;

  UPDATE public.business_profiles AS profile
  SET pmax_creative_assets = COALESCE(
    (
      SELECT jsonb_agg(
        item.asset ORDER BY item.ordinality
      )
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(profile.pmax_creative_assets) = 'array'
          THEN profile.pmax_creative_assets
          ELSE '[]'::jsonb
        END
      ) WITH ORDINALITY AS item(asset, ordinality)
      WHERE item.asset->>'path' <> p_path
    ),
    '[]'::jsonb
  )
  WHERE profile.user_id = v_user_id
  RETURNING profile.pmax_creative_assets INTO v_assets;

  IF NOT FOUND THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN v_assets;
END;
$$;


REVOKE ALL ON FUNCTION public.append_pmax_creative_asset(jsonb)
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.remove_pmax_creative_asset(text)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.append_pmax_creative_asset(jsonb)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.remove_pmax_creative_asset(text)
TO authenticated;
