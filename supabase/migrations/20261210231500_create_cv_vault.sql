create table if not exists public.cv_documents (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references auth.users (id) on delete cascade,
  storage_key text not null unique,
  original_filename_encrypted text not null,
  mime_type text not null check (mime_type = 'application/pdf'),
  file_size integer not null check (file_size between 1 and 5242880),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  virus_scan_status text not null default 'PENDING_SCAN'
    check (virus_scan_status in ('PENDING_SCAN', 'CLEAN', 'INFECTED')),
  created_at timestamptz not null default now(),
  constraint cv_documents_storage_key_owner check (
    split_part(storage_key, '/', 1) = applicant_id::text
  )
);

alter table public.cv_documents enable row level security;

create policy "Applicants can read their own CV metadata"
  on public.cv_documents
  for select
  to authenticated
  using ((select auth.uid()) = applicant_id);

create policy "Applicants can add their own CV to quarantine"
  on public.cv_documents
  for insert
  to authenticated
  with check (
    (select auth.uid()) = applicant_id
    and virus_scan_status = 'PENDING_SCAN'
  );

create policy "Applicants can delete their own CV metadata"
  on public.cv_documents
  for delete
  to authenticated
  using ((select auth.uid()) = applicant_id);

grant select, insert, delete on public.cv_documents to authenticated;
grant select on public.cv_documents to service_role;
grant update (virus_scan_status) on public.cv_documents to service_role;

create or replace function public.enforce_cv_document_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.applicant_id::text, 0)
  );

  select count(*)::integer
    into existing_count
    from public.cv_documents
    where applicant_id = new.applicant_id;

  if existing_count >= 3 then
    raise exception using
      errcode = '23514',
      message = 'CV_DOCUMENT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

create trigger enforce_cv_document_limit
  before insert on public.cv_documents
  for each row
  execute function public.enforce_cv_document_limit();

create table if not exists public.audit_logs (
  id uuid primary key,
  actor_user_id uuid not null references auth.users (id) on delete cascade,
  action text not null check (action in ('VIEW_CV', 'DOWNLOAD_CV', 'UPLOAD_CV', 'DELETE_CV', 'VERIFY_COMPANY', 'FLAG_JOB')),
  target_type text not null,
  target_id text not null,
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  user_agent text not null default '' check (char_length(user_agent) <= 256),
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

create policy "Users can add audit events for their own actions"
  on public.audit_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = actor_user_id);

grant insert on public.audit_logs to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv-vault', 'cv-vault', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Applicants can upload CV objects to their own folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'cv-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
        from public.cv_documents
        where cv_documents.storage_key = name
          and cv_documents.applicant_id = (select auth.uid())
          and cv_documents.virus_scan_status = 'PENDING_SCAN'
    )
  );

create policy "Applicants can download only clean CV objects"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'cv-vault'
    and exists (
      select 1
        from public.cv_documents
        where cv_documents.storage_key = storage.objects.name
          and cv_documents.applicant_id = (select auth.uid())
          and cv_documents.virus_scan_status = 'CLEAN'
    )
  );

create policy "Applicants can delete CV objects from their own folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'cv-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
