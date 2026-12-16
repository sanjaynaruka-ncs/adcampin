-- ============================================================================
-- AdCampin AI Ad Manager
-- Core multi-tenant advertising architecture
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- ORGANIZATIONS
-- ============================================================================

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ORGANIZATION MEMBERS
-- ============================================================================

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner'
    check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),

  unique (organization_id, user_id)
);

create index if not exists organization_members_user_id_idx
  on public.organization_members(user_id);

create index if not exists organization_members_organization_id_idx
  on public.organization_members(organization_id);

-- ============================================================================
-- PLATFORM CONNECTIONS
-- Stores the connection/authorization relationship.
-- Sensitive OAuth tokens must NOT be exposed to the browser.
-- ============================================================================

create table if not exists public.platform_connections (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  platform text not null
    check (platform in ('google_ads', 'meta_ads')),

  status text not null default 'pending'
    check (status in ('pending', 'connected', 'expired', 'revoked', 'error')),

  external_user_id text,
  access_token_ciphertext text,
  refresh_token_ciphertext text,

  token_expires_at timestamptz,

  scopes text[] not null default '{}',

  last_error text,
  last_connected_at timestamptz,
  last_sync_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists platform_connections_org_idx
  on public.platform_connections(organization_id);

create index if not exists platform_connections_platform_idx
  on public.platform_connections(platform);

-- ============================================================================
-- AD ACCOUNTS
-- ============================================================================

create table if not exists public.ad_accounts (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  platform_connection_id uuid
    references public.platform_connections(id)
    on delete set null,

  platform text not null
    check (platform in ('google_ads', 'meta_ads')),

  external_account_id text not null,
  account_name text,

  currency_code text,
  timezone text,

  status text not null default 'active'
    check (status in ('active', 'inactive', 'suspended', 'unknown')),

  metadata jsonb not null default '{}'::jsonb,

  last_synced_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (platform, external_account_id)
);

create index if not exists ad_accounts_org_idx
  on public.ad_accounts(organization_id);

create index if not exists ad_accounts_connection_idx
  on public.ad_accounts(platform_connection_id);

-- ============================================================================
-- CAMPAIGNS
-- ============================================================================

create table if not exists public.ad_manager_campaigns (
  id uuid primary key default gen_random_uuid(),

  ad_account_id uuid not null
    references public.ad_accounts(id)
    on delete cascade,

  external_campaign_id text not null,

  name text,
  campaign_type text,
  status text,

  objective text,
  bidding_strategy text,

  daily_budget numeric(18, 6),

  start_date date,
  end_date date,

  raw_data jsonb not null default '{}'::jsonb,

  first_synced_at timestamptz not null default now(),
  last_synced_at timestamptz not null default now(),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (ad_account_id, external_campaign_id)
);

create index if not exists ad_manager_campaigns_account_idx
  on public.ad_manager_campaigns(ad_account_id);

create index if not exists ad_manager_campaigns_status_idx
  on public.ad_manager_campaigns(status);

-- ============================================================================
-- AD GROUPS
-- ============================================================================

create table if not exists public.ad_groups (
  id uuid primary key default gen_random_uuid(),

  campaign_id uuid not null
    references public.ad_manager_campaigns(id)
    on delete cascade,

  external_ad_group_id text not null,

  name text,
  status text,

  raw_data jsonb not null default '{}'::jsonb,

  last_synced_at timestamptz not null default now(),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (campaign_id, external_ad_group_id)
);

create index if not exists ad_groups_campaign_idx
  on public.ad_groups(campaign_id);

-- ============================================================================
-- ADS
-- ============================================================================

create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),

  ad_group_id uuid not null
    references public.ad_groups(id)
    on delete cascade,

  external_ad_id text not null,

  name text,
  ad_type text,
  status text,

  final_url text,

  raw_data jsonb not null default '{}'::jsonb,

  last_synced_at timestamptz not null default now(),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (ad_group_id, external_ad_id)
);

create index if not exists ads_ad_group_idx
  on public.ads(ad_group_id);

-- ============================================================================
-- CAMPAIGN PERFORMANCE
-- Daily normalized performance snapshot.
-- ============================================================================

create table if not exists public.campaign_metrics (
  id uuid primary key default gen_random_uuid(),

  campaign_id uuid not null
    references public.ad_manager_campaigns(id)
    on delete cascade,

  metric_date date not null,

  impressions bigint not null default 0,
  clicks bigint not null default 0,
  conversions numeric(18, 6) not null default 0,

  spend numeric(18, 6) not null default 0,
  revenue numeric(18, 6),

  ctr numeric(18, 8),
  average_cpc numeric(18, 8),
  cost_per_conversion numeric(18, 8),
  conversion_rate numeric(18, 8),
  roas numeric(18, 8),

  views bigint not null default 0,
  view_rate numeric(18, 8),
  average_cpv numeric(18, 8),

  currency_code text,

  raw_data jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),

  unique (campaign_id, metric_date)
);

create index if not exists campaign_metrics_campaign_date_idx
  on public.campaign_metrics(campaign_id, metric_date desc);

-- ============================================================================
-- AI RECOMMENDATIONS
-- ============================================================================

create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  ad_account_id uuid
    references public.ad_accounts(id)
    on delete cascade,

  campaign_id uuid
    references public.ad_manager_campaigns(id)
    on delete cascade,

  recommendation_type text not null,

  title text not null,
  explanation text not null,

  proposed_action jsonb not null default '{}'::jsonb,

  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'critical')),

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'approved',
        'rejected',
        'executed',
        'failed',
        'expired'
      )
    ),

  confidence numeric(6, 5),

  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists ai_recommendations_org_idx
  on public.ai_recommendations(organization_id);

create index if not exists ai_recommendations_campaign_idx
  on public.ai_recommendations(campaign_id);

create index if not exists ai_recommendations_status_idx
  on public.ai_recommendations(status);

-- ============================================================================
-- AI ACTIONS
-- ============================================================================

create table if not exists public.ai_actions (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  ad_account_id uuid
    references public.ad_accounts(id)
    on delete set null,

  campaign_id uuid
    references public.ad_manager_campaigns(id)
    on delete set null,

  recommendation_id uuid
    references public.ai_recommendations(id)
    on delete set null,

  action_type text not null,

  requested_by text not null default 'ai'
    check (requested_by in ('ai', 'user', 'system')),

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'approved',
        'executing',
        'completed',
        'failed',
        'cancelled'
      )
    ),

  parameters jsonb not null default '{}'::jsonb,

  before_state jsonb,
  after_state jsonb,

  error_message text,

  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);

create index if not exists ai_actions_org_idx
  on public.ai_actions(organization_id);

create index if not exists ai_actions_status_idx
  on public.ai_actions(status);

-- ============================================================================
-- APPROVAL REQUESTS
-- ============================================================================

create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  action_id uuid not null
    references public.ai_actions(id)
    on delete cascade,

  requested_by uuid
    references auth.users(id)
    on delete set null,

  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'expired')),

  reviewed_by uuid
    references auth.users(id)
    on delete set null,

  reviewed_at timestamptz,

  reason text,

  created_at timestamptz not null default now()
);

create index if not exists approval_requests_org_idx
  on public.approval_requests(organization_id);

create index if not exists approval_requests_status_idx
  on public.approval_requests(status);

-- ============================================================================
-- AUDIT LOG
-- ============================================================================

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  user_id uuid
    references auth.users(id)
    on delete set null,

  ad_account_id uuid
    references public.ad_accounts(id)
    on delete set null,

  campaign_id uuid
    references public.ad_manager_campaigns(id)
    on delete set null,

  action_id uuid
    references public.ai_actions(id)
    on delete set null,

  event_type text not null,

  description text,

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now()
);

create index if not exists audit_logs_org_date_idx
  on public.audit_logs(organization_id, created_at desc);

-- ============================================================================
-- SYNC JOBS
-- ============================================================================

create table if not exists public.sync_jobs (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  ad_account_id uuid
    references public.ad_accounts(id)
    on delete cascade,

  job_type text not null,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'running',
        'completed',
        'failed'
      )
    ),

  started_at timestamptz,
  completed_at timestamptz,

  records_processed integer not null default 0,

  error_message text,

  created_at timestamptz not null default now()
);

create index if not exists sync_jobs_account_idx
  on public.sync_jobs(ad_account_id);

create index if not exists sync_jobs_status_idx
  on public.sync_jobs(status);

-- ============================================================================
-- RLS
-- ============================================================================

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.platform_connections enable row level security;
alter table public.ad_accounts enable row level security;
alter table public.ad_manager_campaigns enable row level security;
alter table public.ad_groups enable row level security;
alter table public.ads enable row level security;
alter table public.campaign_metrics enable row level security;
alter table public.ai_recommendations enable row level security;
alter table public.ai_actions enable row level security;
alter table public.approval_requests enable row level security;
alter table public.audit_logs enable row level security;
alter table public.sync_jobs enable row level security;

-- ============================================================================
-- HELPER FUNCTION
-- ============================================================================

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = target_org
      and user_id = auth.uid()
  );
$$;

-- ============================================================================
-- ORGANIZATION BOOTSTRAP
-- ============================================================================

create or replace function public.create_default_organization()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  existing_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select om.organization_id
    into existing_org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  order by om.created_at
  limit 1;

  if existing_org_id is not null then
    return existing_org_id;
  end if;

  insert into public.organizations (name)
  values (
    coalesce(
      nullif(auth.jwt() ->> 'email', ''),
      'My AdCampin Organization'
    )
  )
  returning id into new_org_id;

  insert into public.organization_members (
    organization_id,
    user_id,
    role
  )
  values (
    new_org_id,
    auth.uid(),
    'owner'
  );

  return new_org_id;
end;
$$;

-- ============================================================================
-- ORGANIZATION POLICIES
-- ============================================================================

create policy "members can view organizations"
on public.organizations
for select
using (
  public.is_org_member(id)
);

create policy "users can view their memberships"
on public.organization_members
for select
using (
  user_id = auth.uid()
);

-- ============================================================================
-- PLATFORM CONNECTION POLICIES
-- ============================================================================

create policy "members can view platform connections"
on public.platform_connections
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- AD ACCOUNT POLICIES
-- ============================================================================

create policy "members can view ad accounts"
on public.ad_accounts
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- CAMPAIGN POLICIES
-- ============================================================================

create policy "members can view campaigns"
on public.ad_manager_campaigns
for select
using (
  exists (
    select 1
    from public.ad_accounts a
    where a.id = ad_manager_campaigns.ad_account_id
      and public.is_org_member(a.organization_id)
  )
);

-- ============================================================================
-- METRICS POLICIES
-- ============================================================================

create policy "members can view campaign metrics"
on public.campaign_metrics
for select
using (
  exists (
    select 1
    from public.ad_manager_campaigns c
    join public.ad_accounts a
      on a.id = c.ad_account_id
    where c.id = campaign_metrics.campaign_id
      and public.is_org_member(a.organization_id)
  )
);

-- ============================================================================
-- AI RECOMMENDATIONS
-- ============================================================================

create policy "members can view AI recommendations"
on public.ai_recommendations
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- AI ACTIONS
-- ============================================================================

create policy "members can view AI actions"
on public.ai_actions
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- APPROVAL REQUESTS
-- ============================================================================

create policy "members can view approval requests"
on public.approval_requests
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- AUDIT LOGS
-- ============================================================================

create policy "members can view audit logs"
on public.audit_logs
for select
using (
  public.is_org_member(organization_id)
);

-- ============================================================================
-- SYNC JOBS
-- ============================================================================

create policy "members can view sync jobs"
on public.sync_jobs
for select
using (
  public.is_org_member(organization_id)
);
