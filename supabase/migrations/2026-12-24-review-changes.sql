-- ---------- Review: send back for changes
-- Set when HR sends a step back with feedback; cleared when the learner resubmits it complete or HR approves.
alter table public.academy_progress add column if not exists changes_requested_at timestamptz;
notify pgrst, 'reload schema';
