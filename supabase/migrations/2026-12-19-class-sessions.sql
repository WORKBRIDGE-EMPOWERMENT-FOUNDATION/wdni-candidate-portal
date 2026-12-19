-- Run once in Supabase → SQL Editor. Safe to re-run. Also included in supabase/schema.sql.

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
