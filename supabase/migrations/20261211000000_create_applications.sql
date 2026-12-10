create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references auth.users (id) on delete cascade,
  cv_document_id uuid not null references public.cv_documents (id) on delete restrict,
  job_id text not null,
  job_slug text not null,
  job_title text not null,
  company_name text not null,
  full_name text not null,
  email text not null,
  phone_encrypted text not null,
  city_name text not null,
  cover_note_encrypted text,
  screening_answers_encrypted text,
  status text not null default 'SUBMITTED'
    check (status in ('SUBMITTED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED')),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_job_id_length check (char_length(job_id) between 1 and 64),
  constraint applications_job_slug_length check (char_length(job_slug) between 1 and 180),
  constraint applications_full_name_length check (char_length(full_name) between 2 and 100),
  constraint applications_email_length check (char_length(email) between 3 and 254),
  constraint applications_city_name_length check (char_length(city_name) between 2 and 100),
  constraint applications_unique_job_applicant unique (job_id, applicant_id)
);

alter table public.applications enable row level security;

create policy "Applicants can read their own applications"
  on public.applications
  for select
  to authenticated
  using ((select auth.uid()) = applicant_id);

create policy "Applicants can create their own applications"
  on public.applications
  for insert
  to authenticated
  with check ((select auth.uid()) = applicant_id);

grant select, insert on public.applications to authenticated;

create or replace function public.set_application_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_application_updated_at
  before update on public.applications
  for each row
  execute function public.set_application_updated_at();

alter table public.audit_logs
  drop constraint if exists audit_logs_action_check;

alter table public.audit_logs
  add constraint audit_logs_action_check
  check (action in ('VIEW_CV', 'DOWNLOAD_CV', 'UPLOAD_CV', 'DELETE_CV', 'APPLY_JOB', 'VERIFY_COMPANY', 'FLAG_JOB'));
