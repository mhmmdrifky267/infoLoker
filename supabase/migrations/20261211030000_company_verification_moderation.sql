create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

create policy "Admins can read their own admin record"
  on public.app_admins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.app_admins to authenticated;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_admins
    where user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_app_admin() to authenticated;

create policy "Admins can read company verification documents"
  on public.company_verification_documents
  for select
  to authenticated
  using (public.is_app_admin());

create policy "Admins can review company verification documents"
  on public.company_verification_documents
  for update
  to authenticated
  using (public.is_app_admin())
  with check (
    public.is_app_admin()
    and review_status in ('APPROVED', 'REJECTED')
  );

grant update (
  review_status,
  review_note,
  reviewed_at
) on public.company_verification_documents to authenticated;

create policy "Admins can review company status"
  on public.companies
  for update
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

grant update (
  verification_tier,
  verified_at
) on public.companies to authenticated;

create or replace function public.review_company_verification(
  document_id uuid,
  decision text,
  note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_document public.company_verification_documents%rowtype;
  target_company public.companies%rowtype;
  next_tier text;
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

  if note is not null and char_length(note) > 1000 then
    raise exception using
      errcode = '22023',
      message = 'REVIEW_NOTE_TOO_LONG';
  end if;

  select *
    into target_document
    from public.company_verification_documents
    where id = document_id
      and review_status = 'PENDING'
    for update;

  if target_document.id is null then
    raise exception using
      errcode = 'P0002',
      message = 'DOCUMENT_NOT_FOUND';
  end if;

  select *
    into target_company
    from public.companies
    where id = target_document.company_id
    for update;

  if decision = 'APPROVED' then
    if target_company.entity_type = 'GOV' then
      next_tier := 'VERIFIED_GOV';
    elsif target_company.entity_type = 'UMKM' then
      next_tier := 'VERIFIED_UMKM';
    else
      next_tier := 'VERIFIED_PT';
    end if;

    update public.companies
      set verification_tier = next_tier,
          verified_at = now()
      where id = target_company.id;
  else
    update public.companies
      set verification_tier = 'UNVERIFIED',
          verified_at = null
      where id = target_company.id;
  end if;

  update public.company_verification_documents
    set review_status = decision,
        review_note = note,
        reviewed_at = now()
    where id = target_document.id;
end;
$$;

grant execute on function public.review_company_verification(uuid, text, text) to authenticated;
