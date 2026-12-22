-- Run once in Supabase → SQL Editor, AFTER 2026-12-19-class-sessions.sql. Safe to re-run.
-- Also included in supabase/schema.sql.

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
