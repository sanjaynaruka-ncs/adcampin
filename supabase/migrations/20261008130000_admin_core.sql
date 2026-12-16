-- ============================================================================
-- AdCampin Admin Core
-- ============================================================================

create table if not exists public.admin_service_expenses (
  id uuid primary key default gen_random_uuid(),

  service_name text not null,
  category text not null default 'other',

  description text,

  billing_cycle text not null default 'monthly'
    check (billing_cycle in (
      'one_time',
      'monthly',
      'quarterly',
      'yearly'
    )),

  amount numeric(18,2),
  currency text not null default 'INR',

  next_due_date date,

  payment_status text not null default 'upcoming'
    check (payment_status in (
      'upcoming',
      'paid',
      'overdue',
      'cancelled'
    )),

  auto_renew boolean not null default true,

  usage_limit numeric(18,4),
  usage_unit text,

  current_usage numeric(18,4),

  alert_threshold numeric(6,2),

  provider_url text,

  notes text,

  active boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_service_expenses_due_date_idx
  on public.admin_service_expenses(next_due_date);

create index if not exists admin_service_expenses_category_idx
  on public.admin_service_expenses(category);

create index if not exists admin_service_expenses_status_idx
  on public.admin_service_expenses(payment_status);


-- ============================================================================
-- AI USAGE
-- ============================================================================

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),

  user_id uuid
    references auth.users(id)
    on delete set null,

  organization_id uuid
    references public.organizations(id)
    on delete set null,

  feature text not null,

  provider text not null default 'openai',

  model text,

  request_count integer not null default 1,

  input_tokens bigint not null default 0,

  output_tokens bigint not null default 0,

  total_tokens bigint not null default 0,

  estimated_cost_usd numeric(18,8) not null default 0,

  credits_used integer not null default 0,

  status text not null default 'success'
    check (status in (
      'success',
      'failed',
      'cancelled'
    )),

  error_message text,

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now()
);

create index if not exists ai_usage_logs_user_idx
  on public.ai_usage_logs(user_id);

create index if not exists ai_usage_logs_org_idx
  on public.ai_usage_logs(organization_id);

create index if not exists ai_usage_logs_created_at_idx
  on public.ai_usage_logs(created_at desc);

create index if not exists ai_usage_logs_feature_idx
  on public.ai_usage_logs(feature);


-- ============================================================================
-- ADMIN ALERTS
-- ============================================================================

create table if not exists public.admin_alerts (
  id uuid primary key default gen_random_uuid(),

  alert_type text not null,

  severity text not null default 'warning'
    check (severity in (
      'info',
      'warning',
      'critical'
    )),

  title text not null,

  message text not null,

  source text,

  status text not null default 'open'
    check (status in (
      'open',
      'acknowledged',
      'resolved'
    )),

  metadata jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),

  resolved_at timestamptz
);

create index if not exists admin_alerts_status_idx
  on public.admin_alerts(status);

create index if not exists admin_alerts_created_at_idx
  on public.admin_alerts(created_at desc);


-- ============================================================================
-- ADMIN AUDIT LOG
-- ============================================================================

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),

  admin_user_id uuid
    references auth.users(id)
    on delete set null,

  action text not null,

  target_type text,

  target_id text,

  details jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now()
);

create index if not exists admin_audit_logs_admin_idx
  on public.admin_audit_logs(admin_user_id);

create index if not exists admin_audit_logs_created_at_idx
  on public.admin_audit_logs(created_at desc);


-- ============================================================================
-- RLS
-- ============================================================================

alter table public.admin_service_expenses enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.admin_alerts enable row level security;
alter table public.admin_audit_logs enable row level security;

-- No browser/user policies.
-- Admin APIs will use the Supabase service role after verifying admin access.


-- ============================================================================
-- UPDATED_AT
-- ============================================================================

create or replace function public.update_admin_service_expenses_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists admin_service_expenses_updated_at
on public.admin_service_expenses;

create trigger admin_service_expenses_updated_at
before update on public.admin_service_expenses
for each row
execute function public.update_admin_service_expenses_updated_at();