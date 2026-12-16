BEGIN;

-- =========================================================
-- AdCampin Blog System
-- Public visitors can read published articles only.
-- All write operations are performed through admin APIs.
-- =========================================================

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  title text NOT NULL
    CHECK (char_length(trim(title)) BETWEEN 3 AND 200),

  slug text NOT NULL UNIQUE
    CHECK (
      char_length(slug) BETWEEN 3 AND 220
      AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    ),

  excerpt text
    CHECK (excerpt IS NULL OR char_length(excerpt) <= 500),

  content text NOT NULL DEFAULT '',

  featured_image_url text,
  featured_image_path text,

  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),

  meta_title text
    CHECK (meta_title IS NULL OR char_length(meta_title) <= 200),

  meta_description text
    CHECK (
      meta_description IS NULL
      OR char_length(meta_description) <= 320
    ),

  published_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =========================================================
-- Indexes
-- =========================================================

CREATE INDEX IF NOT EXISTS blog_posts_published_idx
  ON public.blog_posts (published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS blog_posts_status_updated_idx
  ON public.blog_posts (status, updated_at DESC);

-- =========================================================
-- Database security
-- =========================================================

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE public.blog_posts
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.blog_posts
  TO anon, authenticated;

GRANT ALL PRIVILEGES ON TABLE public.blog_posts
  TO service_role;

-- Visitors can only read articles that are published
-- and whose publication date has arrived.

DROP POLICY IF EXISTS blog_posts_public_read_published
  ON public.blog_posts;

CREATE POLICY blog_posts_public_read_published
  ON public.blog_posts
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    AND published_at IS NOT NULL
    AND published_at <= now()
  );

-- =========================================================
-- Featured image storage
-- Public read access; uploads and modifications are
-- restricted to trusted server-side service-role APIs.
-- =========================================================

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'blog-images',
  'blog-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id)
DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;
