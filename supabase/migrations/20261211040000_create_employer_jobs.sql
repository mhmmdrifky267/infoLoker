create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null,
  slug text not null,
  industry_code text not null,
  city_name text not null,
  province_name text not null,
  work_mode text not null check (work_mode in ('ONSITE', 'HYBRID', 'REMOTE')),
  employment_type text not null
    check (employment_type in ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'DAILY_FREELANCE')),
  salary_min integer,
  salary_max integer,
  salary_visibility text not null default 'RANGE'
    check (salary_visibility in ('EXACT', 'RANGE', 'ESTIMATED_UMK')),
  description_sanitized text not null,
  status text not null default 'DRAFT'
    check (status in ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'CLOSED', 'FLAGGED')),
  source_type text not null default 'DIRECT'
    check (source_type in ('DIRECT', 'EXTERNAL_API')),
  source_name text not null,
  external_url text,
  expires_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_company_slug_unique unique (company_id, slug),
  constraint jobs_title_length check (char_length(title) between 5 and 160),
  constraint jobs_slug_length check (char_length(slug) between 5 and 180),
  constraint jobs_location_length check (
    char_length(city_name) between 2 and 100
    and char_length(province_name) between 2 and 100
  ),
  constraint jobs_description_length check (char_length(description_sanitized) between 20 and 10000),
  constraint jobs_salary_range check (
    (salary_min is null and salary_max is null)
    or (salary_min is not null and salary_max is not null and salary_min >= 0 and salary_max >= salary_min)
  ),
  constraint jobs_external_url_length check (external_url is null or char_length(external_url) <= 2048)
);

alter table public.jobs enable row level security;

create policy "Company owners can read their jobs"
  on public.jobs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

create policy "Verified company owners can create jobs"
  on public.jobs
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
    and status in ('DRAFT', 'PENDING_REVIEW')
  );

create policy "Company owners can update their jobs"
  on public.jobs
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

create policy "Company owners can delete draft jobs"
  on public.jobs
  for delete
  to authenticated
  using (
    status = 'DRAFT'
    and exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.jobs to authenticated;

create or replace function public.set_job_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_job_updated_at
  before update on public.jobs
  for each row
  execute function public.set_job_updated_at();

create or replace function public.guard_job_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'PUBLISHED' and auth.role() <> 'service_role' then
    raise exception using
      errcode = '42501',
      message = 'JOB_PUBLICATION_REQUIRES_MODERATION';
  end if;
  return new;
end;
$$;

create trigger guard_job_status_transition
  before update on public.jobs
  for each row
  execute function public.guard_job_status_transition();

alter table public.audit_logs
  drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check
  check (action in (
    'VIEW_CV',
    'DOWNLOAD_CV',
    'UPLOAD_CV',
    'DELETE_CV',
    'APPLY_JOB',
    'UPLOAD_COMPANY_DOCUMENT',
    'DELETE_COMPANY_DOCUMENT',
    'VERIFY_COMPANY',
    'CREATE_JOB',
    'PUBLISH_JOB',
    'CLOSE_JOB',
    'FLAG_JOB'
  ));
