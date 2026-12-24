import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { MessageLinks } from "@/components/MessageLinks";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, one } from "@/lib/constants";
import { SESSION_COLUMNS, type ClassSession } from "@/lib/sessions";
import { deleteSession } from "../actions";
import { AttendanceEditor, type AttendancePerson } from "../AttendanceEditor";
import { SessionForm } from "../SessionForm";

export const dynamic = "force-dynamic";

type ViewRow = {
  shortlist_id: string;
  first_viewed_at: string;
  last_viewed_at: string;
  view_count: number;
  shortlist: { full_name: string } | { full_name: string }[] | null;
};

export default async function EditSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();

  const [{ data }, { data: viewRows }, { data: approved }, { data: attendRows, error: attendError }] = await Promise.all([
    supabase.from("class_sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("class_session_views")
      .select("shortlist_id, first_viewed_at, last_viewed_at, view_count, shortlist(full_name)")
      .eq("session_id", id)
      .order("last_viewed_at", { ascending: false }),
    supabase.from("shortlist").select("id, full_name, email, phone, submissions(phone, alt_phone)").eq("status", "approved").order("full_name"),
    supabase.from("class_session_attendance").select("shortlist_id").eq("session_id", id),
  ]);
  if (!data) notFound();
  const session = data as ClassSession;
  const views = (viewRows ?? []) as ViewRow[];
  const opened = new Set(views.map((v) => v.shortlist_id));
  const notOpened = (approved ?? []).filter((a) => !opened.has(a.id));
  const attended = new Set((attendRows ?? []).map((r) => r.shortlist_id as string));
  const missedAndNotWatched = notOpened.filter((a) => !attended.has(a.id));
  const last10 = (p: string | null | undefined) => (p ? p.replace(/\D/g, "").slice(-10) : "");
  const people: AttendancePerson[] = (approved ?? []).map((a) => {
    const sub = one(a.submissions) as { phone: string | null; alt_phone: string | null } | null;
    return {
      id: a.id,
      name: a.full_name,
      email: a.email,
      phones: [...new Set([last10(a.phone), last10(sub?.phone), last10(sub?.alt_phone)].filter((p) => p.length === 10))],
    };
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <div>
          <Link href="/admin/sessions" className="text-sm font-bold text-brand-dark hover:underline">
            ← Sessions
          </Link>
          <h1 className="mt-2 text-3xl">{session.title}</h1>
          <p className="mt-1 text-[15px] text-muted">
            {session.published ? "Published: approved candidates can see this." : "Draft: hidden from candidates."}
          </p>
        </div>
        <section id="attendance" className="panel scroll-mt-6 p-5 sm:p-6">
          <h2 className="text-xl">Attended live</h2>
          <p className="mt-1 text-[14px] text-muted">
            For the team&apos;s reference: tick who joined the session live, or paste the attendance list. Candidates don&apos;t see this.
          </p>
          <div className="mt-4">
            {attendError ? (
              <p className="text-[14px] text-orange-800">
                One setup step: run <code>supabase/migrations/2026-12-24-session-attendance.sql</code> in the Supabase SQL editor.
              </p>
            ) : (
              <AttendanceEditor sessionId={id} people={people} initial={[...attended]} />
            )}
          </div>
        </section>
        <SessionForm session={session} />
        <form action={deleteSession.bind(null, id)} className="rounded-lg border border-red-200 bg-white p-5">
          <p className="font-bold">Delete this session</p>
          <p className="mt-1 text-[13px] text-muted">Removes it from the portal and deletes the uploaded slides. This can&apos;t be undone.</p>
          <ConfirmSubmit message={`Delete “${session.title}”? This can't be undone.`} className="btn-danger mt-3">
            Delete session
          </ConfirmSubmit>
        </form>
      </div>

      <aside className="space-y-4">
        <div className="panel p-5">
          <h2 className="text-lg">Opened by {views.length} of {(approved ?? []).length}</h2>
          <p className="mt-1 text-[13px] text-muted">
            Approved candidates who opened this session page. Opening isn&apos;t proof they watched it all.
          </p>
          {views.length > 0 && (
            <ul className="mt-3 divide-y divide-line text-[15px]">
              {views.map((v) => (
                <li key={v.shortlist_id} className="py-2">
                  <Link href={`/admin/candidates/${v.shortlist_id}`} className="font-semibold hover:underline">
                    {one(v.shortlist)?.full_name ?? "Candidate"}
                  </Link>
                  <span className="block text-[13px] text-muted">
                    {formatDateTime(v.last_viewed_at)}
                    {v.view_count > 1 ? ` · ${v.view_count} visits` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!attendError && (
          <div className="panel p-5">
            <h2 className="text-lg">Live and recording</h2>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ["Attended live", attended.size],
                ["Opened recording", views.length],
                ["Neither", missedAndNotWatched.length],
              ].map(([l, n]) => (
                <div key={String(l)} className="rounded-lg bg-mist py-3">
                  <dd className="text-2xl font-extrabold">{n}</dd>
                  <dt className="text-[12px] font-semibold text-muted">{l}</dt>
                </div>
              ))}
            </dl>
            {session.published && missedAndNotWatched.length > 0 && (
              <div className="mt-3">
                <MessageLinks ids={missedAndNotWatched.map((a) => a.id)} label="Missed it and not watched" />
              </div>
            )}
          </div>
        )}
        {session.published && notOpened.length > 0 && (
          <div className="panel space-y-2 p-5">
            <p className="font-bold">Remind people who haven&apos;t opened it</p>
            <MessageLinks ids={notOpened.map((a) => a.id)} label="Not opened" />
          </div>
        )}
        {session.published && notOpened.length > 0 && (
          <details className="panel p-5">
            <summary className="cursor-pointer font-bold">Not opened yet ({notOpened.length})</summary>
            <ul className="mt-3 space-y-1 text-[15px]">
              {notOpened.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/candidates/${a.id}`} className="hover:underline">
                    {a.full_name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </aside>
    </div>
  );
}
