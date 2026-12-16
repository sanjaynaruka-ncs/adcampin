-- ============================================================================
-- AdCampin Reusable Video Asset Library
-- Source videos are organization-owned; Google Ads assets are account-scoped.
-- ============================================================================

-- ============================================================================
-- SOURCE VIDEO LIBRARY
-- ============================================================================

create table if not exists public.video_library (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  uploaded_by uuid
    references auth.users(id)
    on delete set null,

  name text not null,

  storage_bucket text not null default 'business-videos',
  storage_path text not null,

  source_type text not null default 'upload'
    check (
      source_type in (
        'upload',
        'ai_generated',
        'business_profile',
        'import'
      )
    ),

  content_hash text,

  mime_type text not null,
  size_bytes bigint not null
    check (size_bytes > 0),

  status text not null default 'active'
    check (status in ('active', 'archived')),

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (storage_bucket, storage_path),
  unique (id, organization_id)

);

create index if not exists video_library_organization_idx
  on public.video_library(organization_id);

create index if not exists video_library_status_idx
  on public.video_library(organization_id, status);

create unique index if not exists video_library_content_hash_idx
  on public.video_library(organization_id, content_hash)
  where content_hash is not null;

-- ============================================================================
-- ORGANIZATION-SAFE ACCOUNT RELATIONSHIP
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'ad_accounts_id_organization_id_unique'
      and conrelid = 'public.ad_accounts'::regclass
  ) then
    alter table public.ad_accounts
      add constraint ad_accounts_id_organization_id_unique
      unique (id, organization_id);
  end if;
end;
$$;

-- ============================================================================
-- GOOGLE ADS ACCOUNT-SPECIFIC VIDEO ASSETS
-- ============================================================================

create table if not exists public.google_ads_video_assets (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  ad_account_id uuid not null,

  video_library_id uuid not null,

  constraint google_ads_video_assets_account_org_fk
    foreign key (ad_account_id, organization_id)
    references public.ad_accounts(id, organization_id)
    on delete cascade,

  constraint google_ads_video_assets_video_org_fk
    foreign key (video_library_id, organization_id)
    references public.video_library(id, organization_id)
    on delete cascade,

  customer_id text not null,

  upload_resource_name text,
  youtube_video_id text,
  google_ads_asset_resource_name text,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'uploading',
        'uploaded',
        'processing',
        'ready',
        'failed',
        'rejected',
        'unavailable'
      )
    ),

  error_message text,
  attempt_count integer not null default 0
    check (attempt_count >= 0),

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (ad_account_id, video_library_id)
);

create index if not exists google_ads_video_assets_organization_idx
  on public.google_ads_video_assets(organization_id);

create index if not exists google_ads_video_assets_account_status_idx
  on public.google_ads_video_assets(ad_account_id, status);

create index if not exists google_ads_video_assets_library_idx
  on public.google_ads_video_assets(video_library_id);


-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

create or replace function public.update_video_library_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists video_library_updated_at
on public.video_library;

create trigger video_library_updated_at
before update on public.video_library
for each row
execute function public.update_video_library_updated_at();


create or replace function public.update_google_ads_video_assets_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists google_ads_video_assets_updated_at
on public.google_ads_video_assets;

create trigger google_ads_video_assets_updated_at
before update on public.google_ads_video_assets
for each row
execute function public.update_google_ads_video_assets_updated_at();


-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

alter table public.video_library enable row level security;
alter table public.google_ads_video_assets enable row level security;


-- Video library: organization members can read source videos.

create policy "Organization members can view video library"
  on public.video_library
  for select
  using (
    public.is_org_member(organization_id)
  );


create policy "Organization members can insert video library"
  on public.video_library
  for insert
  with check (
    public.is_org_member(organization_id)
  );


create policy "Organization members can update video library"
  on public.video_library
  for update
  using (
    public.is_org_member(organization_id)
  )
  with check (
    public.is_org_member(organization_id)
  );


create policy "Organization members can delete video library"
  on public.video_library
  for delete
  using (
    public.is_org_member(organization_id)
  );


-- Google Ads video assets: enforce organization membership and account ownership.
-- The linked account must belong to the same organization and be Google Ads.
-- The linked source video must also belong to the same organization.

create policy "Organization members can view Google Ads video assets"
  on public.google_ads_video_assets
  for select
  using (
    public.is_org_member(organization_id)
    and exists (
      select 1
      from public.ad_accounts a
      where a.id = ad_account_id
        and a.organization_id = google_ads_video_assets.organization_id
        and a.platform = 'google_ads'
    )
  );


create policy "Organization members can insert Google Ads video assets"
  on public.google_ads_video_assets
  for insert
  with check (
    public.is_org_member(organization_id)
    and exists (
      select 1
      from public.ad_accounts a
      where a.id = ad_account_id
        and a.organization_id = google_ads_video_assets.organization_id
        and a.platform = 'google_ads'
    )
    and exists (
      select 1
      from public.video_library v
      where v.id = video_library_id
        and v.organization_id = google_ads_video_assets.organization_id
    )
  );


create policy "Organization members can update Google Ads video assets"
  on public.google_ads_video_assets
  for update
  using (
    public.is_org_member(organization_id)
    and exists (
      select 1
      from public.ad_accounts a
      where a.id = ad_account_id
        and a.organization_id = google_ads_video_assets.organization_id
        and a.platform = 'google_ads'
    )
  )
  with check (
    public.is_org_member(organization_id)
    and exists (
      select 1
      from public.ad_accounts a
      where a.id = ad_account_id
        and a.organization_id = google_ads_video_assets.organization_id
        and a.platform = 'google_ads'
    )
    and exists (
      select 1
      from public.video_library v
      where v.id = video_library_id
        and v.organization_id = google_ads_video_assets.organization_id
    )
  );


create policy "Organization members can delete Google Ads video assets"
  on public.google_ads_video_assets
  for delete
  using (
    public.is_org_member(organization_id)
    and exists (
      select 1
      from public.ad_accounts a
      where a.id = ad_account_id
        and a.organization_id = google_ads_video_assets.organization_id
        and a.platform = 'google_ads'
    )
  );
