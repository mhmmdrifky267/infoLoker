create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  slug text not null unique,
  entity_type text not null
    check (entity_type in ('GOV', 'BUMN', 'PT', 'CV', 'UMKM')),
  industry_code text not null,
  city_name text not null,
  province_name text not null,
  website_url text,
  address text,
  nib_hash text,
  npwp_hash text,
  verification_tier text not null default 'UNVERIFIED'
    check (verification_tier in ('UNVERIFIED', 'VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV', 'SUSPENDED')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companies_owner_unique unique (owner_user_id),
  constraint companies_name_length check (char_length(name) between 2 and 160),
  constraint companies_slug_length check (char_length(slug) between 2 and 180),
  constraint companies_industry_length check (char_length(industry_code) between 2 and 100),
  constraint companies_city_length check (char_length(city_name) between 2 and 100),
  constraint companies_province_length check (char_length(province_name) between 2 and 100),
  constraint companies_address_length check (address is null or char_length(address) <= 500),
  constraint companies_nib_hash_format check (nib_hash is null or nib_hash ~ '^[0-9a-f]{64}$'),
  constraint companies_npwp_hash_format check (npwp_hash is null or npwp_hash ~ '^[0-9a-f]{64}$')
);

alter table public.companies enable row level security;

create policy "Company owners can read their company"
  on public.companies
  for select
  to authenticated
  using ((select auth.uid()) = owner_user_id);

create policy "Company owners can create their company"
  on public.companies
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_user_id
    and verification_tier = 'UNVERIFIED'
    and verified_at is null
  );

create policy "Company owners can update their pending company"
  on public.companies
  for update
  to authenticated
  using (
    (select auth.uid()) = owner_user_id
    and verification_tier = 'UNVERIFIED'
  )
  with check (
    (select auth.uid()) = owner_user_id
    and verification_tier = 'UNVERIFIED'
    and verified_at is null
  );

grant select, insert, update on public.companies to authenticated;

create or replace function public.set_company_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_company_updated_at
  before update on public.companies
  for each row
  execute function public.set_company_updated_at();
