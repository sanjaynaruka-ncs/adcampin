-- Prevent repeated campaign creation requests from creating duplicate operations.
-- Existing operation rows receive generated keys during the migration.

alter table public.google_ads_campaign_operations
  add column if not exists idempotency_key uuid;

update public.google_ads_campaign_operations
set idempotency_key = gen_random_uuid()
where idempotency_key is null;

alter table public.google_ads_campaign_operations
  alter column idempotency_key set default gen_random_uuid(),
  alter column idempotency_key set not null;

create unique index if not exists
  google_ads_campaign_operations_idempotency_key_uidx
on public.google_ads_campaign_operations (idempotency_key);
