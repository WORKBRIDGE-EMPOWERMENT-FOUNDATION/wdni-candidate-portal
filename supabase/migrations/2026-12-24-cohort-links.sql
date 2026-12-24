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
