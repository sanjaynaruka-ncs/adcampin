-- ============================================================================
-- GOOGLE BUSINESS PROFILE CONNECTIONS
-- Stores Business Profile OAuth authorization separately from Google Ads.
-- OAuth tokens must never be exposed to browser clients.
-- ============================================================================

create table if not exists public.google_business_profile_connections (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  status text not null default 'pending'
    check (status in ('pending', 'connected', 'expired', 'revoked', 'error')),

  external_account_id text,
  access_token_ciphertext text,
  refresh_token_ciphertext text,

  token_expires_at timestamptz,

  scopes text[] not null default '{}',

  last_error text,
  last_connected_at timestamptz,
  last_sync_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint google_business_profile_connections_org_unique
    unique (organization_id)
);

create index if not exists google_business_profile_connections_org_idx
  on public.google_business_profile_connections(organization_id);

alter table public.google_business_profile_connections
  enable row level security;

create policy "members can view Google Business Profile connections"
on public.google_business_profile_connections
for select
using (
  public.is_org_member(organization_id)
);