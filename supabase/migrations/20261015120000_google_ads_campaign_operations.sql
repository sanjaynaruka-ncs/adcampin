-- Track Google Ads campaign creation across external API and database writes.
-- Mutations are performed server-side using the existing service-role client.

create table if not exists public.google_ads_campaign_operations (
  id uuid primary key default gen_random_uuid(),

  organization_id uuid not null
    references public.organizations(id)
    on delete cascade,

  user_id uuid
    references auth.users(id)
    on delete set null,

  ad_account_id uuid not null
    references public.ad_accounts(id)
    on delete cascade,

  status text not null default 'pending'
    check (
      status in (
        'pending',
        'budget_created',
        'campaign_created',
        'completed',
        'failed',
        'needs_reconciliation'
      )
    ),

  customer_id text,

  budget_resource_name text,
  campaign_resource_name text,

  google_ads_request_id text,
  error_message text,

  reconciliation_required boolean not null default false,

  metadata jsonb not null default '{}'::jsonb,

  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists google_ads_campaign_operations_org_date_idx
  on public.google_ads_campaign_operations(organization_id, created_at desc);

create index if not exists google_ads_campaign_operations_account_status_idx
  on public.google_ads_campaign_operations(ad_account_id, status);

create index if not exists google_ads_campaign_operations_reconciliation_idx
  on public.google_ads_campaign_operations(reconciliation_required, created_at desc)
  where reconciliation_required = true;

alter table public.google_ads_campaign_operations enable row level security;

create policy "members can view Google Ads campaign operations"
on public.google_ads_campaign_operations
for select
using (
  public.is_org_member(organization_id)
);
