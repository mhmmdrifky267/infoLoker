create table if not exists public.company_verification_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  document_type text not null
    check (document_type in ('NIB', 'NPWP', 'AKTA', 'DOMISILI', 'OTHER')),
  storage_key text not null unique,
  original_filename_encrypted text not null,
  mime_type text not null check (mime_type = 'application/pdf'),
  file_size integer not null check (file_size between 1 and 5242880),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  review_status text not null default 'PENDING'
    check (review_status in ('PENDING', 'APPROVED', 'REJECTED')),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint company_verification_storage_owner check (
    split_part(storage_key, '/', 1) = company_id::text
  ),
  constraint company_verification_review_note_length check (
    review_note is null or char_length(review_note) <= 1000
  )
);

alter table public.company_verification_documents enable row level security;

create policy "Company owners can read their verification documents"
  on public.company_verification_documents
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.companies
      where companies.id = company_verification_documents.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

create policy "Company owners can add pending verification documents"
  on public.company_verification_documents
  for insert
  to authenticated
  with check (
    review_status = 'PENDING'
    and reviewed_at is null
    and exists (
      select 1
      from public.companies
      where companies.id = company_verification_documents.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

create policy "Company owners can delete their pending documents"
  on public.company_verification_documents
  for delete
  to authenticated
  using (
    review_status = 'PENDING'
    and exists (
      select 1
      from public.companies
      where companies.id = company_verification_documents.company_id
        and companies.owner_user_id = (select auth.uid())
    )
  );

grant select, insert, delete on public.company_verification_documents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'company-verification',
  'company-verification',
  false,
  5242880,
  array['application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Company owners can upload their verification objects"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'company-verification'
    and exists (
      select 1
      from public.companies
      join public.company_verification_documents
        on company_verification_documents.company_id = companies.id
      where companies.owner_user_id = (select auth.uid())
        and company_verification_documents.storage_key = name
        and company_verification_documents.review_status = 'PENDING'
        and (storage.foldername(name))[1] = companies.id::text
    )
  );

create policy "Company owners can delete their pending verification objects"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'company-verification'
    and exists (
      select 1
      from public.companies
      join public.company_verification_documents
        on company_verification_documents.company_id = companies.id
      where companies.owner_user_id = (select auth.uid())
        and company_verification_documents.storage_key = name
        and company_verification_documents.review_status = 'PENDING'
        and (storage.foldername(name))[1] = companies.id::text
    )
  );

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
    'FLAG_JOB'
  ));
