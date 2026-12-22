-- Run once in Supabase → SQL Editor. Safe to re-run.
-- Upgrades academy tables created from the first version of 2026-12-22-academy.sql to the
-- question-bank version (quizzes now draw 5 of 10 questions, so we store which ones were shown).

alter table public.academy_progress
  add column if not exists quiz_question_ids text[];
alter table public.academy_progress
  alter column quiz_safety_misses type text[] using quiz_safety_misses::text[];

alter table public.academy_quiz_attempts
  add column if not exists question_ids text[];
alter table public.academy_quiz_attempts
  alter column safety_misses type text[] using safety_misses::text[];

-- Tell the API about the new columns straight away.
notify pgrst, 'reload schema';
