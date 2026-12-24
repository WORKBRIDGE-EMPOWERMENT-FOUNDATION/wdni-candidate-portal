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
