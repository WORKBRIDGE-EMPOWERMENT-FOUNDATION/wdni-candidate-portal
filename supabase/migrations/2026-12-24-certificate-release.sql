-- ---------- Certificate release date
-- Certificates are issued to the whole cohort together. Until this date (Lagos time) learners who are
-- marked complete see a "certificates are issued together" message instead of their certificate.
-- Null = held, no date announced yet.
alter table public.academy_settings add column if not exists certificates_from date;
notify pgrst, 'reload schema';
