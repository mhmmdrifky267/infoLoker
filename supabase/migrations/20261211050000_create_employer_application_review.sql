alter table public.applications
  add column if not exists company_id uuid references public.companies (id) on delete set null;

alter table public.applications
  add column if not exists employer_job_id uuid references public.jobs (id) on delete set null;

alter table public.applications
  drop constraint if exists applications_status_check;

alter table public.applications
  add constraint applications_status_check
  check (status in ('SUBMITTED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED'));

create index if not exists applications_company_status_idx
  on public.applications (company_id, status, applied_at desc);

create index if not exists applications_employer_job_idx
  on public.applications (employer_job_id, applied_at desc);

create policy "Employers can read applications for their company"
  on public.applications
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.companies
      where companies.id = applications.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  );

create policy "Employers can update application status for their company"
  on public.applications
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.companies
      where companies.id = applications.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  )
  with check (
    exists (
      select 1
      from public.companies
      where companies.id = applications.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  );

grant select, update on public.applications to authenticated;

create or replace function public.update_application_status(
  application_id uuid,
  next_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_application public.applications%rowtype;
begin
  if next_status not in ('VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED') then
    raise exception using
      errcode = '22023',
      message = 'INVALID_APPLICATION_STATUS';
  end if;

  select *
    into target_application
    from public.applications
    where id = application_id
    for update;

  if target_application.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'APPLICATION_NOT_FOUND';
  end if;

  if not exists (
    select 1
    from public.companies
    where companies.id = target_application.company_id
      and companies.owner_user_id = (select auth.uid())
      and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
  ) then
    raise exception using
      errcode = '42501',
      message = 'EMPLOYER_APPLICATION_ACCESS_DENIED';
  end if;

  update public.applications
    set status = next_status,
        updated_at = now()
    where id = target_application.id;
end;
$$;

grant execute on function public.update_application_status(uuid, text) to authenticated;
