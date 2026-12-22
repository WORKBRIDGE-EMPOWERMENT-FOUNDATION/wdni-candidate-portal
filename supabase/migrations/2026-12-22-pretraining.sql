-- Run once in Supabase → SQL Editor. Safe to re-run. Also included in supabase/schema.sql.

-- ---------- Pre-training documents (/portal/pretraining) ----------
-- An extension of the candidate file that HR asks for when training is about to start: guarantor,
-- health & fitness, emergency contact, bank details for stipends, plus four documents. Candidates
-- only see it once HR has requested it, and stay "approved" while they complete it. The answers are
-- stored on the same submissions row; candidates save through the portal's server, not directly.

alter type public.doc_type add value if not exists 'police_report';
alter type public.doc_type add value if not exists 'participation_agreement';

alter table public.submissions
  add column if not exists ec_full_name        text,
  add column if not exists ec_relationship     text,
  add column if not exists ec_phone            text,
  add column if not exists ec_alt_phone        text,
  add column if not exists ec_address          text,
  add column if not exists bank_name           text,
  add column if not exists bank_account_name   text,
  add column if not exists bank_account_number text;

create table if not exists public.pretraining_requests (
  shortlist_id  uuid primary key references public.shortlist(id) on delete cascade,
  status        text not null default 'requested'
                check (status in ('requested', 'submitted', 'verified', 'needs_changes')),
  due_date      date,
  note          text,          -- HR's message to the candidate (shown on their page)
  requested_at  timestamptz not null default now(),
  requested_by  text,
  submitted_at  timestamptz,
  reviewed_at   timestamptz,
  reviewed_by   text
);

alter table public.pretraining_requests enable row level security;
drop policy if exists "pretraining read" on public.pretraining_requests;
create policy "pretraining read" on public.pretraining_requests for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
drop policy if exists "pretraining admin write" on public.pretraining_requests;
create policy "pretraining admin write" on public.pretraining_requests for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.pretraining_requests to authenticated;
grant all on public.pretraining_requests to service_role;

-- Can the signed-in candidate add pre-training documents right now?
create or replace function public.can_edit_pretraining() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.pretraining_requests r
    join public.shortlist s on s.id = r.shortlist_id
    where s.user_id = auth.uid() and r.status in ('requested', 'needs_changes')
  );
$$;
revoke execute on function public.can_edit_pretraining() from anon;

-- Let candidates upload (and replace) files in their own folder while pre-training is open.
drop policy if exists "candidate docs upload own" on storage.objects;
create policy "candidate docs upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'candidate-docs'
              and (storage.foldername(name))[1] = auth.uid()::text
              and (public.can_edit() or public.can_edit_pretraining()));

drop policy if exists "candidate docs delete" on storage.objects;
create policy "candidate docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'candidate-docs'
         and (((storage.foldername(name))[1] = auth.uid()::text
               and (public.can_edit() or public.can_edit_pretraining()))
              or public.is_admin()));
