create table if not exists public.applicant_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  phone_encrypted text,
  city_name text not null,
  province_name text not null,
  headline text,
  summary text,
  skills text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint applicant_profiles_full_name_length check (char_length(full_name) between 2 and 120),
  constraint applicant_profiles_city_name_length check (char_length(city_name) between 2 and 100),
  constraint applicant_profiles_province_name_length check (char_length(province_name) between 2 and 100),
  constraint applicant_profiles_headline_length check (headline is null or char_length(headline) <= 120),
  constraint applicant_profiles_summary_length check (summary is null or char_length(summary) <= 1000),
  constraint applicant_profiles_skills_count check (cardinality(skills) <= 15)
);

alter table public.applicant_profiles enable row level security;

create policy "Applicants can read their own profile"
  on public.applicant_profiles
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Applicants can create their own profile"
  on public.applicant_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Applicants can update their own profile"
  on public.applicant_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.applicant_profiles to authenticated;

create or replace function public.set_applicant_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_applicant_profile_updated_at
  before update on public.applicant_profiles
  for each row
  execute function public.set_applicant_profile_updated_at();
