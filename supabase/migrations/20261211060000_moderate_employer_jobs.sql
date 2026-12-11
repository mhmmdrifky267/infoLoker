alter table public.jobs
  drop constraint if exists jobs_status_check;

alter table public.jobs
  add constraint jobs_status_check
  check (status in ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'CLOSED', 'FLAGGED'));

alter table public.jobs
  add column if not exists moderation_note text,
  add column if not exists moderated_by uuid references auth.users (id) on delete set null,
  add column if not exists moderated_at timestamptz;

alter table public.jobs
  drop constraint if exists jobs_moderation_note_length;

alter table public.jobs
  add constraint jobs_moderation_note_length
  check (moderation_note is null or char_length(moderation_note) <= 1000);

create index if not exists jobs_moderation_queue_idx
  on public.jobs (created_at)
  where status = 'PENDING_REVIEW';

drop policy if exists "Verified company owners can create jobs" on public.jobs;
drop policy if exists "Verified company owners can create draft jobs" on public.jobs;
create policy "Verified company owners can create draft jobs"
  on public.jobs
  for insert
  to authenticated
  with check (
    status = 'DRAFT'
    and exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  );

drop policy if exists "Company owners can update their jobs" on public.jobs;
drop policy if exists "Company owners can update editable jobs" on public.jobs;
create policy "Company owners can update editable jobs"
  on public.jobs
  for update
  to authenticated
  using (
    status in ('DRAFT', 'REJECTED')
    and exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  )
  with check (
    status in ('DRAFT', 'REJECTED')
    and exists (
      select 1
      from public.companies
      where companies.id = jobs.company_id
        and companies.owner_user_id = (select auth.uid())
        and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    )
  );

drop policy if exists "Admins can read jobs for moderation" on public.jobs;
create policy "Admins can read jobs for moderation"
  on public.jobs
  for select
  to authenticated
  using (public.is_app_admin());

drop policy if exists "Admins can read company profiles" on public.companies;
create policy "Admins can read company profiles"
  on public.companies
  for select
  to authenticated
  using (public.is_app_admin());

revoke update on public.jobs from authenticated;
grant update (
  title,
  slug,
  industry_code,
  city_name,
  province_name,
  work_mode,
  employment_type,
  salary_min,
  salary_max,
  salary_visibility,
  description_sanitized,
  source_name,
  external_url
) on public.jobs to authenticated;

create or replace function public.guard_job_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if new.company_id is distinct from old.company_id then
    raise exception using
      errcode = '42501',
      message = 'JOB_COMPANY_CANNOT_BE_CHANGED';
  end if;

  if new.moderation_note is distinct from old.moderation_note
    or new.moderated_by is distinct from old.moderated_by
    or new.moderated_at is distinct from old.moderated_at then
    if not public.is_app_admin() then
      raise exception using
        errcode = '42501',
        message = 'JOB_MODERATION_FIELDS_ARE_READ_ONLY';
    end if;
  end if;

  if old.status not in ('DRAFT', 'REJECTED')
    and row(
      new.title,
      new.slug,
      new.industry_code,
      new.city_name,
      new.province_name,
      new.work_mode,
      new.employment_type,
      new.salary_min,
      new.salary_max,
      new.salary_visibility,
      new.description_sanitized,
      new.source_name,
      new.external_url
    ) is distinct from row(
      old.title,
      old.slug,
      old.industry_code,
      old.city_name,
      old.province_name,
      old.work_mode,
      old.employment_type,
      old.salary_min,
      old.salary_max,
      old.salary_visibility,
      old.description_sanitized,
      old.source_name,
      old.external_url
    ) and not public.is_app_admin() then
    raise exception using
      errcode = '42501',
      message = 'JOB_CONTENT_CANNOT_BE_CHANGED_AFTER_SUBMISSION';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'PENDING_REVIEW'
      and old.status in ('DRAFT', 'REJECTED')
      and exists (
        select 1
        from public.companies
        where companies.id = old.company_id
          and companies.owner_user_id = (select auth.uid())
          and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
      ) then
      return new;
    end if;

    if new.status = 'CLOSED'
      and old.status in ('PENDING_REVIEW', 'PUBLISHED')
      and exists (
        select 1
        from public.companies
        where companies.id = old.company_id
          and companies.owner_user_id = (select auth.uid())
      ) then
      return new;
    end if;

    if old.status = 'PENDING_REVIEW'
      and new.status in ('PUBLISHED', 'REJECTED')
      and public.is_app_admin() then
      return new;
    end if;

    if old.status = 'PUBLISHED'
      and new.status = 'FLAGGED'
      and public.is_app_admin() then
      return new;
    end if;

    raise exception using
      errcode = '42501',
      message = 'INVALID_JOB_STATUS_TRANSITION';
  end if;

  return new;
end;
$$;

create or replace function public.submit_job_for_review(job_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_job public.jobs%rowtype;
begin
  select jobs.*
    into target_job
    from public.jobs
    join public.companies on companies.id = jobs.company_id
    where jobs.id = job_id
      and companies.owner_user_id = (select auth.uid())
      and companies.verification_tier in ('VERIFIED_UMKM', 'VERIFIED_PT', 'VERIFIED_GOV')
    for update of jobs;

  if target_job.id is null then
    raise exception using
      errcode = '42501',
      message = 'JOB_NOT_FOUND_OR_EMPLOYER_NOT_VERIFIED';
  end if;

  if target_job.status not in ('DRAFT', 'REJECTED') then
    raise exception using
      errcode = '22023',
      message = 'JOB_NOT_SUBMITTABLE';
  end if;

  update public.jobs
    set status = 'PENDING_REVIEW',
        published_at = null,
        updated_at = now()
    where id = target_job.id;
end;
$$;

create or replace function public.close_employer_job(job_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_job public.jobs%rowtype;
begin
  select jobs.*
    into target_job
    from public.jobs
    join public.companies on companies.id = jobs.company_id
    where jobs.id = job_id
      and companies.owner_user_id = (select auth.uid())
    for update of jobs;

  if target_job.id is null then
    raise exception using
      errcode = '42501',
      message = 'JOB_NOT_FOUND_OR_NOT_OWNED';
  end if;

  if target_job.status not in ('PENDING_REVIEW', 'PUBLISHED') then
    raise exception using
      errcode = '22023',
      message = 'JOB_NOT_CLOSABLE';
  end if;

  update public.jobs
    set status = 'CLOSED',
        updated_at = now()
    where id = target_job.id;
end;
$$;

create or replace function public.review_job_moderation(
  job_id uuid,
  decision text,
  note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_job public.jobs%rowtype;
  next_status text;
  clean_note text;
begin
  if not public.is_app_admin() then
    raise exception using
      errcode = '42501',
      message = 'ADMIN_REQUIRED';
  end if;

  if decision not in ('APPROVED', 'REJECTED') then
    raise exception using
      errcode = '22023',
      message = 'INVALID_DECISION';
  end if;

  clean_note := nullif(btrim(note), '');
  if decision = 'REJECTED' and clean_note is null then
    raise exception using
      errcode = '22023',
      message = 'REJECTION_NOTE_REQUIRED';
  end if;
  if clean_note is not null and char_length(clean_note) > 1000 then
    raise exception using
      errcode = '22023',
      message = 'REVIEW_NOTE_TOO_LONG';
  end if;

  select *
    into target_job
    from public.jobs
    where id = job_id
      and status = 'PENDING_REVIEW'
    for update;

  if target_job.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'JOB_NOT_FOUND_OR_ALREADY_REVIEWED';
  end if;

  next_status := case when decision = 'APPROVED' then 'PUBLISHED' else 'REJECTED' end;

  update public.jobs
    set status = next_status,
        moderation_note = clean_note,
        moderated_by = (select auth.uid()),
        moderated_at = now(),
        published_at = case when decision = 'APPROVED' then now() else null end,
        updated_at = now()
    where id = target_job.id;
end;
$$;

revoke all on function public.submit_job_for_review(uuid) from public, anon;
revoke all on function public.close_employer_job(uuid) from public, anon;
revoke all on function public.review_job_moderation(uuid, text, text) from public, anon;
grant execute on function public.submit_job_for_review(uuid) to authenticated;
grant execute on function public.close_employer_job(uuid) to authenticated;
grant execute on function public.review_job_moderation(uuid, text, text) to authenticated;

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
    'FLAG_JOB',
    'MODERATE_JOB',
    'UPDATE_JOB'
  ));
