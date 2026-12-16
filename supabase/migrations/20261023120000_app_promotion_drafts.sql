create table if not exists public.app_promotion_drafts (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  user_id uuid not null
    references auth.users(id)
    on delete cascade,

  ad_account_id uuid not null
    references public.ad_accounts(id)
    on delete cascade,

  campaign_name text not null
    check (length(trim(campaign_name)) between 1 and 120),

  app_platform text not null
    check (app_platform in ('android', 'ios')),

  app_store_url text not null,

  daily_budget numeric(18, 6) not null
    check (daily_budget >= 100),

  duration_days integer not null
    check (duration_days between 1 and 365),

  status text not null default 'draft'
    check (status in ('draft', 'archived')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists app_promotion_drafts_user_account_status_idx
  on public.app_promotion_drafts (
    organization_id,
    user_id,
    ad_account_id,
    status,
    updated_at desc
  );

alter table public.app_promotion_drafts enable row level security;

revoke all on public.app_promotion_drafts from anon, authenticated;

grant select, insert, update, delete
  on public.app_promotion_drafts to service_role;