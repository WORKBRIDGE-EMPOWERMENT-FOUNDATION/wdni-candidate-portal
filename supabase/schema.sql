-- =============================================================
-- WDNI Candidate Portal — Supabase schema
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run
-- Safe to read top to bottom: tables, helper functions, security rules, storage.
-- =============================================================

create extension if not exists pgcrypto;

-- ---------- Types ----------
do $$ begin
  create type public.candidate_status as enum
    ('shortlisted', 'in_progress', 'submitted', 'needs_changes', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.doc_type as enum
    ('passport_photo', 'nin_document', 'drivers_licence', 'guarantor_form',
     'medical_certificate', 'education_certificate');
exception when duplicate_object then null; end $$;

-- ---------- Tables ----------

-- HR staff who can open /admin. Add rows by email (see README).
create table if not exists public.admins (
  email      text primary key check (email = lower(email)),
  full_name  text,
  created_at timestamptz not null default now()
);

-- One row per shortlisted candidate. Only people listed here can use the portal.
create table if not exists public.shortlist (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  email       text unique check (email is null or email = lower(email)),
  phone       text unique,                      -- stored as +234XXXXXXXXXX
  cohort      text not null default 'Pioneer 100',
  status      public.candidate_status not null default 'shortlisted',
  user_id     uuid unique references auth.users(id) on delete set null,
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint shortlist_has_contact check (email is not null or phone is not null)
);

-- The candidate's biodata form (one per shortlisted candidate).
create table if not exists public.submissions (
  shortlist_id uuid primary key references public.shortlist(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,

  -- Personal details
  surname text, first_name text, middle_name text,
  date_of_birth date, gender text, marital_status text,
  phone text, alt_phone text, email text,
  residential_address text,
  state_of_residence text, lga_of_residence text,
  state_of_origin text, lga_of_origin text,
  nin text, highest_education text, occupation text,

  -- Next of kin
  nok_full_name text, nok_relationship text, nok_phone text, nok_email text, nok_address text,

  -- Driving experience
  has_drivers_licence boolean, licence_number text, licence_class text, licence_expiry date,
  driving_experience_years integer, vehicle_types text,

  -- Guarantor
  guarantor_full_name text, guarantor_relationship text, guarantor_phone text,
  guarantor_email text, guarantor_occupation text, guarantor_years_known integer,
  guarantor_address text,

  -- Health & fitness
  blood_group text, genotype text,
  has_medical_condition boolean, medical_condition_details text,
  wears_corrective_lenses boolean,

  -- Declaration
  declaration_accepted boolean not null default false,
  submitted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Uploaded files (the file itself lives in the private "candidate-docs" storage bucket).
create table if not exists public.documents (
  id           uuid primary key default gen_random_uuid(),
  shortlist_id uuid not null references public.shortlist(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  doc_type     public.doc_type not null,
  storage_path text not null,
  file_name    text,
  mime_type    text,
  size_bytes   integer,
  uploaded_at  timestamptz not null default now(),
  unique (shortlist_id, doc_type)
);

create index if not exists shortlist_status_idx on public.shortlist(status);

-- ---------- Helper functions ----------

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists shortlist_updated_at on public.shortlist;
create trigger shortlist_updated_at before update on public.shortlist
  for each row execute function public.set_updated_at();

drop trigger if exists submissions_updated_at on public.submissions;
create trigger submissions_updated_at before update on public.submissions
  for each row execute function public.set_updated_at();

-- Is the signed-in user an HR admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.email <> ''
  );
$$;

-- The shortlist row that belongs to the signed-in candidate (null if none).
create or replace function public.my_shortlist_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.shortlist where user_id = auth.uid();
$$;

-- Can the signed-in candidate still edit their application?
create or replace function public.can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shortlist
    where user_id = auth.uid()
      and status in ('shortlisted', 'in_progress', 'needs_changes')
  );
$$;

-- Links a newly signed-in account to its shortlist row by email or phone.
create or replace function public.claim_shortlist() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id    uuid;
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_phone text := nullif(auth.jwt() ->> 'phone', '');
begin
  if auth.uid() is null then return null; end if;

  select id into v_id from shortlist where user_id = auth.uid();
  if v_id is not null then return v_id; end if;

  if v_phone is not null then v_phone := '+' || ltrim(v_phone, '+'); end if;

  select id into v_id from shortlist
   where user_id is null
     and ((v_email is not null and email = v_email)
       or (v_phone is not null and phone = v_phone))
   order by created_at
   limit 1;

  if v_id is not null then
    update shortlist set user_id = auth.uid() where id = v_id;
  end if;
  return v_id;
end $$;

-- Moves a candidate from "shortlisted" to "in_progress" the first time they save.
create or replace function public.mark_in_progress() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update shortlist set status = 'in_progress'
   where id = new.shortlist_id and status = 'shortlisted';
  return new;
end $$;

drop trigger if exists submissions_mark_in_progress on public.submissions;
create trigger submissions_mark_in_progress after insert or update on public.submissions
  for each row execute function public.mark_in_progress();

-- Final submit: checks required details and documents, then locks the application.
create or replace function public.submit_application() returns void
language plpgsql security definer set search_path = public as $$
declare
  v_sid     uuid;
  v_status  candidate_status;
  s         submissions;
  v_needed  doc_type[];
  v_missing text[];
begin
  select id, status into v_sid, v_status from shortlist where user_id = auth.uid();
  if v_sid is null then raise exception 'You are not on the WDNI shortlist.'; end if;
  if v_status not in ('shortlisted', 'in_progress', 'needs_changes') then
    raise exception 'This application has already been submitted.';
  end if;

  select * into s from submissions where shortlist_id = v_sid;
  if not found then raise exception 'Please complete the form before submitting.'; end if;
  if not s.declaration_accepted then raise exception 'Please accept the declaration before submitting.'; end if;

  if s.surname is null or s.first_name is null or s.date_of_birth is null
     or s.phone is null or s.nin is null or s.residential_address is null
     or s.nok_full_name is null or s.nok_phone is null
     or s.has_drivers_licence is null then
    raise exception 'Some required details are missing. Please check each section.';
  end if;

  -- Guarantor and medical fitness are collected at a later stage; the app checks them when
  -- NEXT_PUBLIC_COLLECT_FINAL_STAGE=true (lib/form-config.ts).
  v_needed := array['passport_photo', 'nin_document']::doc_type[];
  if s.has_drivers_licence then v_needed := v_needed || 'drivers_licence'::doc_type; end if;

  select array_agg(t::text) into v_missing
    from unnest(v_needed) as t
   where not exists (select 1 from documents d where d.shortlist_id = v_sid and d.doc_type = t);

  if v_missing is not null then
    raise exception 'Missing documents: %', array_to_string(v_missing, ', ');
  end if;

  update submissions set submitted_at = now() where shortlist_id = v_sid;
  update shortlist set status = 'submitted' where id = v_sid;
end $$;

revoke execute on function public.claim_shortlist()    from anon;
revoke execute on function public.submit_application() from anon;

-- ---------- Row-level security ----------
alter table public.admins      enable row level security;
alter table public.shortlist   enable row level security;
alter table public.submissions enable row level security;
alter table public.documents   enable row level security;

-- admins: only admins can see the list; changes are made in the SQL editor.
drop policy if exists "admins read" on public.admins;
create policy "admins read" on public.admins for select to authenticated
  using (public.is_admin());

-- shortlist: candidates see their own row; admins manage everything.
drop policy if exists "shortlist read" on public.shortlist;
create policy "shortlist read" on public.shortlist for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "shortlist admin insert" on public.shortlist;
create policy "shortlist admin insert" on public.shortlist for insert to authenticated
  with check (public.is_admin());

drop policy if exists "shortlist admin update" on public.shortlist;
create policy "shortlist admin update" on public.shortlist for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "shortlist admin delete" on public.shortlist;
create policy "shortlist admin delete" on public.shortlist for delete to authenticated
  using (public.is_admin());

-- submissions: candidates read/write their own while editable; admins read all.
drop policy if exists "submissions read" on public.submissions;
create policy "submissions read" on public.submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "submissions insert own" on public.submissions;
create policy "submissions insert own" on public.submissions for insert to authenticated
  with check (user_id = auth.uid() and shortlist_id = public.my_shortlist_id() and public.can_edit());

drop policy if exists "submissions update own" on public.submissions;
create policy "submissions update own" on public.submissions for update to authenticated
  using (user_id = auth.uid() and public.can_edit())
  with check (user_id = auth.uid() and shortlist_id = public.my_shortlist_id() and public.can_edit());

-- documents: same pattern.
drop policy if exists "documents read" on public.documents;
create policy "documents read" on public.documents for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "documents insert own" on public.documents;
create policy "documents insert own" on public.documents for insert to authenticated
  with check (user_id = auth.uid() and shortlist_id = public.my_shortlist_id() and public.can_edit()
              and storage_path like auth.uid()::text || '/%');

drop policy if exists "documents update own" on public.documents;
create policy "documents update own" on public.documents for update to authenticated
  using (user_id = auth.uid() and public.can_edit())
  with check (user_id = auth.uid() and shortlist_id = public.my_shortlist_id() and public.can_edit()
              and storage_path like auth.uid()::text || '/%');

drop policy if exists "documents delete own" on public.documents;
create policy "documents delete own" on public.documents for delete to authenticated
  using ((user_id = auth.uid() and public.can_edit()) or public.is_admin());

-- ---------- Private file storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('candidate-docs', 'candidate-docs', false, 5242880,
        array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored as <user_id>/<doc_type>-<timestamp>.<ext>
drop policy if exists "candidate docs upload own" on storage.objects;
create policy "candidate docs upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'candidate-docs'
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.can_edit());

drop policy if exists "candidate docs read" on storage.objects;
create policy "candidate docs read" on storage.objects for select to authenticated
  using (bucket_id = 'candidate-docs'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "candidate docs delete" on storage.objects;
create policy "candidate docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'candidate-docs'
         and (((storage.foldername(name))[1] = auth.uid()::text and public.can_edit())
              or public.is_admin()));

-- ---------- Bulk email log (/admin/messages) ----------
-- One row per email sent (or failed) to a candidate, so HR can see who has been emailed.
create table if not exists public.email_log (
  id           bigint generated always as identity primary key,
  shortlist_id uuid not null references public.shortlist(id) on delete cascade,
  to_email     text not null,
  subject      text not null,
  status       text not null check (status in ('sent', 'failed')),
  error        text,
  sent_by      text,
  created_at   timestamptz not null default now()
);
create index if not exists email_log_shortlist_idx on public.email_log (shortlist_id, created_at desc);

alter table public.email_log enable row level security;

drop policy if exists "email log admin read" on public.email_log;
create policy "email log admin read" on public.email_log for select to authenticated
  using (public.is_admin());

drop policy if exists "email log admin insert" on public.email_log;
create policy "email log admin insert" on public.email_log for insert to authenticated
  with check (public.is_admin());

-- ---------- Bulk SMS log (/admin/sms) ----------
-- One row per SMS sent (or failed) to a candidate. `message` is the text HR wrote (before
-- {first_name} is filled in), so HR can skip people who already got the same message.
create table if not exists public.sms_log (
  id           bigint generated always as identity primary key,
  shortlist_id uuid not null references public.shortlist(id) on delete cascade,
  to_phone     text not null,
  message      text not null,
  status       text not null check (status in ('sent', 'failed')),
  provider_id  text,
  error        text,
  sent_by      text,
  created_at   timestamptz not null default now()
);
create index if not exists sms_log_shortlist_idx on public.sms_log (shortlist_id, created_at desc);

alter table public.sms_log enable row level security;

drop policy if exists "sms log admin read" on public.sms_log;
create policy "sms log admin read" on public.sms_log for select to authenticated
  using (public.is_admin());

drop policy if exists "sms log admin insert" on public.sms_log;
create policy "sms log admin insert" on public.sms_log for insert to authenticated
  with check (public.is_admin());

-- ---------- Table privileges ----------
-- Row-level security decides WHICH rows; these grants allow the operations at all.
-- Without them Supabase returns "42501 permission denied".
grant usage on schema public to anon, authenticated;
grant select                         on public.admins      to authenticated;
grant select, insert, update, delete on public.shortlist   to authenticated;
grant select, insert, update         on public.submissions to authenticated;
grant select, insert, update, delete on public.documents   to authenticated;
grant select, insert                 on public.email_log   to authenticated;
grant select, insert                 on public.sms_log     to authenticated;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ---------- Session library (/portal/sessions, /admin/sessions) ----------
-- Live sessions (induction, workshops) with their recording, slides and a summary, so approved
-- candidates who missed one can catch up. HR adds them; only approved candidates can see them.

-- Is the signed-in user an approved candidate?
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shortlist
    where user_id = auth.uid() and status = 'approved'
  );
$$;
revoke execute on function public.is_approved() from anon;

create table if not exists public.class_sessions (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  held_on       date,
  summary       text,
  recording_url text,          -- YouTube / Google Drive / Vimeo / Loom link
  slides_path   text,          -- file in the private "session-files" bucket
  slides_name   text,
  slides_url    text,          -- or a link (Google Slides, Drive, Canva)
  published     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists class_sessions_updated_at on public.class_sessions;
create trigger class_sessions_updated_at before update on public.class_sessions
  for each row execute function public.set_updated_at();

alter table public.class_sessions enable row level security;

drop policy if exists "class sessions read" on public.class_sessions;
create policy "class sessions read" on public.class_sessions for select to authenticated
  using (public.is_admin() or (published and public.is_approved()));

drop policy if exists "class sessions admin write" on public.class_sessions;
create policy "class sessions admin write" on public.class_sessions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.class_sessions to authenticated;
grant all on public.class_sessions to service_role;

-- Who opened which session (one row per candidate per session).
create table if not exists public.class_session_views (
  session_id      uuid not null references public.class_sessions(id) on delete cascade,
  shortlist_id    uuid not null references public.shortlist(id) on delete cascade,
  first_viewed_at timestamptz not null default now(),
  last_viewed_at  timestamptz not null default now(),
  view_count      int not null default 1,
  primary key (session_id, shortlist_id)
);

alter table public.class_session_views enable row level security;

drop policy if exists "class session views read" on public.class_session_views;
create policy "class session views read" on public.class_session_views for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());

grant select on public.class_session_views to authenticated;
grant all on public.class_session_views to service_role;

-- Called when an approved candidate opens a session page.
create or replace function public.record_session_view(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_shortlist uuid := public.my_shortlist_id();
begin
  if v_shortlist is null or not public.is_approved() then return; end if;
  if not exists (select 1 from class_sessions where id = p_session and published) then return; end if;

  insert into class_session_views (session_id, shortlist_id)
  values (p_session, v_shortlist)
  on conflict (session_id, shortlist_id) do update
    set last_viewed_at = now(),
        view_count     = class_session_views.view_count + 1;
end $$;
revoke execute on function public.record_session_view(uuid) from anon;

-- Slides files: private bucket, HR uploads, approved candidates read (via signed links).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('session-files', 'session-files', false, 52428800,
        array['application/pdf',
              'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              'application/vnd.ms-powerpoint'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "session files read" on storage.objects;
create policy "session files read" on storage.objects for select to authenticated
  using (bucket_id = 'session-files' and (public.is_admin() or public.is_approved()));

drop policy if exists "session files admin insert" on storage.objects;
create policy "session files admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'session-files' and public.is_admin());

drop policy if exists "session files admin update" on storage.objects;
create policy "session files admin update" on storage.objects for update to authenticated
  using (bucket_id = 'session-files' and public.is_admin());

drop policy if exists "session files admin delete" on storage.objects;
create policy "session files admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'session-files' and public.is_admin());

-- ---------- Beyond the Wheel academy (/portal/academy, /admin/academy) ----------
-- Learners (approved candidates) never write these tables directly: the portal's server actions
-- check who they are, mark quizzes on the server and save with the service role, so scores can't
-- be tampered with from the browser. Learners can read their own rows; HR reads and scores all.

-- Link a recorded session to an academy chapter (shown on that chapter's page).
alter table public.class_sessions add column if not exists academy_step text;

-- One row of settings: off / pilot (only listed learners) / live, start date, unlock everything.
create table if not exists public.academy_settings (
  id          int primary key default 1 check (id = 1),
  mode        text not null default 'off' check (mode in ('off', 'pilot', 'live')),
  start_date  date,
  unlock_all  boolean not null default false,
  pilot_ids   uuid[] not null default '{}',
  updated_at  timestamptz not null default now(),
  updated_by  text
);
insert into public.academy_settings (id) values (1) on conflict (id) do nothing;

alter table public.academy_settings enable row level security;
drop policy if exists "academy settings read" on public.academy_settings;
create policy "academy settings read" on public.academy_settings for select to authenticated using (true);
drop policy if exists "academy settings admin update" on public.academy_settings;
create policy "academy settings admin update" on public.academy_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.academy_settings to authenticated;
grant all on public.academy_settings to service_role;

-- A learner's work on one step (orientation, ch1–ch5, final).
create table if not exists public.academy_progress (
  shortlist_id            uuid not null references public.shortlist(id) on delete cascade,
  step                    text not null check (step in ('orientation','ch1','ch2','ch3','ch4','ch5','final')),
  checkpoint              jsonb,
  checkpoint_submitted_at timestamptz,
  reflection              text,
  reflection_submitted_at timestamptz,
  quiz_question_ids       text[],          -- the five questions shown on the latest attempt
  quiz_answers            int[],
  quiz_score              int check (quiz_score between 0 and 5),
  quiz_attempts           int not null default 0,
  quiz_safety_misses      text[],          -- ids of safety questions answered wrongly
  quiz_submitted_at       timestamptz,
  hr_checkpoint_score     int check (hr_checkpoint_score between 0 and 4),
  hr_reflection_score     int check (hr_reflection_score between 0 and 2),
  hr_feedback             text,
  reviewed_at             timestamptz,
  reviewed_by             text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  primary key (shortlist_id, step)
);

-- Upgrade tables created by an earlier version of this file.
alter table public.academy_progress add column if not exists quiz_question_ids text[];
alter table public.academy_progress alter column quiz_safety_misses type text[] using quiz_safety_misses::text[];

drop trigger if exists academy_progress_updated_at on public.academy_progress;
create trigger academy_progress_updated_at before update on public.academy_progress
  for each row execute function public.set_updated_at();

alter table public.academy_progress enable row level security;
drop policy if exists "academy progress read" on public.academy_progress;
create policy "academy progress read" on public.academy_progress for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
drop policy if exists "academy progress admin update" on public.academy_progress;
create policy "academy progress admin update" on public.academy_progress for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.academy_progress to authenticated;
grant all on public.academy_progress to service_role;

-- Every quiz attempt, kept for the audit history the guide asks for.
create table if not exists public.academy_quiz_attempts (
  id             bigint generated always as identity primary key,
  shortlist_id   uuid not null references public.shortlist(id) on delete cascade,
  step           text not null,
  question_ids   text[] not null,
  answers        int[] not null,
  score          int not null,
  safety_misses  text[],
  created_at     timestamptz not null default now()
);
alter table public.academy_quiz_attempts add column if not exists question_ids text[];
alter table public.academy_quiz_attempts alter column safety_misses type text[] using safety_misses::text[];
create index if not exists academy_quiz_attempts_idx on public.academy_quiz_attempts (shortlist_id, step, created_at desc);

alter table public.academy_quiz_attempts enable row level security;
drop policy if exists "academy attempts read" on public.academy_quiz_attempts;
create policy "academy attempts read" on public.academy_quiz_attempts for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
grant select on public.academy_quiz_attempts to authenticated;
grant all on public.academy_quiz_attempts to service_role;

-- HR's completion decision per learner (certificate number added once the certificate is approved).
create table if not exists public.academy_completion (
  shortlist_id    uuid primary key references public.shortlist(id) on delete cascade,
  status          text not null check (status in ('completed', 'support')),
  note            text,
  certificate_no  text unique,
  decided_at      timestamptz not null default now(),
  decided_by      text
);

alter table public.academy_completion enable row level security;
drop policy if exists "academy completion read" on public.academy_completion;
create policy "academy completion read" on public.academy_completion for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
drop policy if exists "academy completion admin write" on public.academy_completion;
create policy "academy completion admin write" on public.academy_completion for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.academy_completion to authenticated;
grant all on public.academy_completion to service_role;
-- "Was this chapter helpful?" (one rating per learner per step; they can change it).
create table if not exists public.academy_feedback (
  shortlist_id  uuid not null references public.shortlist(id) on delete cascade,
  step          text not null,
  rating        int not null check (rating between 1 and 5),
  comment       text,
  updated_at    timestamptz not null default now(),
  primary key (shortlist_id, step)
);
alter table public.academy_feedback enable row level security;
drop policy if exists "academy feedback read" on public.academy_feedback;
create policy "academy feedback read" on public.academy_feedback for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
grant select on public.academy_feedback to authenticated;
grant all on public.academy_feedback to service_role;

-- "Ask the team": a learner's question on a chapter, answered by HR in the console.
create table if not exists public.academy_questions (
  id            bigint generated always as identity primary key,
  shortlist_id  uuid not null references public.shortlist(id) on delete cascade,
  step          text not null,
  question      text not null,
  answer        text,
  answered_at   timestamptz,
  answered_by   text,
  created_at    timestamptz not null default now()
);
create index if not exists academy_questions_idx on public.academy_questions (answered_at nulls first, created_at desc);
alter table public.academy_questions enable row level security;
drop policy if exists "academy questions read" on public.academy_questions;
create policy "academy questions read" on public.academy_questions for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
drop policy if exists "academy questions admin update" on public.academy_questions;
create policy "academy questions admin update" on public.academy_questions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.academy_questions to authenticated;
grant all on public.academy_questions to service_role;

grant all on all sequences in schema public to service_role;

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

-- ---------- First admin (edit and run separately) ----------
-- insert into public.admins (email, full_name) values ('you@workbridgefoundation.org', 'HR Desk');

-- ---------- Cohort links (WhatsApp group)
-- One row of links for approved candidates, such as the cohort WhatsApp group invite. Only approved
-- candidates and admins can read it; only admins can change it (HR console → Overview).
create table if not exists public.cohort_links (
  id            int primary key default 1 check (id = 1),
  whatsapp_url  text check (whatsapp_url is null or whatsapp_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]+$'),
  updated_at    timestamptz not null default now(),
  updated_by    text
);
insert into public.cohort_links (id) values (1) on conflict (id) do nothing;

alter table public.cohort_links enable row level security;
drop policy if exists "cohort links read" on public.cohort_links;
create policy "cohort links read" on public.cohort_links for select to authenticated
  using (public.is_admin() or public.is_approved());
drop policy if exists "cohort links admin update" on public.cohort_links;
create policy "cohort links admin update" on public.cohort_links for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.cohort_links to authenticated;
grant all on public.cohort_links to service_role;

notify pgrst, 'reload schema';

-- ---------- Live session attendance
-- Who attended a session live, recorded by HR (ticked by hand or matched from a pasted attendance list).
-- Separate from class_session_views, which records who opened the recording page afterwards.
create table if not exists public.class_session_attendance (
  session_id   uuid not null references public.class_sessions(id) on delete cascade,
  shortlist_id uuid not null references public.shortlist(id) on delete cascade,
  marked_at    timestamptz not null default now(),
  marked_by    text,
  primary key (session_id, shortlist_id)
);

alter table public.class_session_attendance enable row level security;
drop policy if exists "session attendance read" on public.class_session_attendance;
create policy "session attendance read" on public.class_session_attendance for select to authenticated
  using (public.is_admin() or shortlist_id = public.my_shortlist_id());
drop policy if exists "session attendance admin write" on public.class_session_attendance;
create policy "session attendance admin write" on public.class_session_attendance for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.class_session_attendance to authenticated;
grant all on public.class_session_attendance to service_role;

notify pgrst, 'reload schema';

-- ---------- Certificate release date
-- Certificates are issued to the whole cohort together. Until this date (Lagos time) learners who are
-- marked complete see a "certificates are issued together" message instead of their certificate.
-- Null = held, no date announced yet.
alter table public.academy_settings add column if not exists certificates_from date;
notify pgrst, 'reload schema';

-- ---------- Review: send back for changes
-- Set when HR sends a step back with feedback; cleared when the learner resubmits it complete or HR approves.
alter table public.academy_progress add column if not exists changes_requested_at timestamptz;
notify pgrst, 'reload schema';
