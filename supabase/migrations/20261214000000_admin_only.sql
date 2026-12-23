-- 20261214000000_admin_only.sql — Tner: admin-only access (security audit 2026-12-11).
-- Run ONCE in the Supabase SQL editor, AFTER a backup (supabase db dump) and BEFORE deploying
-- the code that calls is_admin() (lib/supabase/admin.ts), or the real admin is locked out.
-- Proven in the lab (feturesss21/KNOWLEDGE/backend/lab): PGlite 17/17 and the real Supabase API
-- (stranger 0 leads / 0 subscribers / 0 edits, upload refused; admin still works).
-- Part 1: tables (lab/fix-tner-rls.sql). Part 2: storage (lab/supabase/fix-tner-storage.sql).
-- Part 3: upload limits on the bucket (new, not in the lab run).
-- Last step, by hand: make yourself the admin (your own sign-in email):
--   insert into public.admins (user_id) select id from auth.users where email = '<your admin email>';
-- Then close public sign-ups: Dashboard → Authentication → Sign In / Providers → turn off "Allow new users to sign up".

-- ===== Part 1: tables =====
create table if not exists public.admins (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;   -- no policies = no browser access at all

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "authenticated can read subscribers"     on public.subscribers;
drop policy if exists "authenticated can read all properties"  on public.properties;
drop policy if exists "authenticated can insert properties"    on public.properties;
drop policy if exists "authenticated can update properties"    on public.properties;
drop policy if exists "authenticated can delete properties"    on public.properties;
drop policy if exists "authenticated can read leads"           on public.leads;

create policy "admins read subscribers"     on public.subscribers for select to authenticated using ((select public.is_admin()));
create policy "admins read all properties"  on public.properties  for select to authenticated using ((select public.is_admin()));
create policy "admins insert properties"    on public.properties  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update properties"    on public.properties  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete properties"    on public.properties  for delete to authenticated using ((select public.is_admin()));
create policy "admins read leads"           on public.leads       for select to authenticated using ((select public.is_admin()));
-- The storage.objects policies (lines 113-120 of schema.sql) need the same is_admin() check;
-- storage is not part of this lab.

-- ===== Part 2: storage =====
drop policy if exists "authenticated can upload property images" on storage.objects;
drop policy if exists "authenticated can delete property images" on storage.objects;
create policy "admins upload property images" on storage.objects for insert to authenticated
  with check (bucket_id = 'property-images' and (select public.is_admin()));
create policy "admins delete property images" on storage.objects for delete to authenticated
  using (bucket_id = 'property-images' and (select public.is_admin()));

-- ===== Part 3: bucket limits (5 MB, pictures only) =====
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
 where id = 'property-images';
