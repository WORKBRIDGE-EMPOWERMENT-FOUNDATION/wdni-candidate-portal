import Link from "next/link";
import { paginate, Pagination } from "@/components/Pagination";
import { requireAdmin } from "@/lib/auth";
import { formatSessionDate, SESSION_COLUMNS, type ClassSession } from "@/lib/sessions";

export const dynamic = "force-dynamic";

export default async function AdminSessionsPage({ searchParams }: { searchParams: Promise<{ page?: string; size?: string }> }) {
  const { page, size } = await searchParams;
  const { supabase } = await requireAdmin();

  const [{ data: rows, error }, { data: views }, { count: approvedCount }, { data: attendance }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .order("held_on", { ascending: false, nullsFirst: true })
      .order("created_at", { ascending: false }),
    supabase.from("class_session_views").select("session_id"),
    supabase.from("shortlist").select("id", { count: "exact", head: true }).eq("status", "approved"),
    supabase.from("class_session_attendance").select("session_id"),
  ]);
  const attendedBy = new Map<string, number>();
  for (const a of attendance ?? []) attendedBy.set(a.session_id, (attendedBy.get(a.session_id) ?? 0) + 1);
  const sessions = (rows ?? []) as ClassSession[];
  const pg = paginate(sessions, page, size);
  const hrefFor = (n: number) => {
    const u = new URLSearchParams();
    if (size) u.set("size", size);
    if (n > 1) u.set("page", String(n));
    const qs = u.toString();
    return qs ? `/admin/sessions?${qs}` : "/admin/sessions";
  };
  const openedBy = new Map<string, number>();
  for (const v of views ?? []) openedBy.set(v.session_id, (openedBy.get(v.session_id) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">Sessions</h1>
          <p className="mt-1 max-w-2xl text-[15px] leading-relaxed text-muted">
            Recordings, slides and notes from live sessions. Approved candidates ({approvedCount ?? 0}) see published
            sessions under <strong>Sessions</strong> in their portal.
          </p>
        </div>
        <Link href="/admin/sessions/new" className="btn-primary">
          Add session
        </Link>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border-l-4 border-red-600 bg-red-50 px-5 py-4 text-[15px] text-red-900">
          Couldn&apos;t load sessions: {error.message}. If this is a new setup, run
          supabase/migrations/2026-12-19-class-sessions.sql in the Supabase SQL editor.
        </p>
      ) : sessions.length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-bold">No sessions yet</p>
          <p className="mt-1 text-[15px] text-muted">Add the induction recording and slides to get started.</p>
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[15px]">
            <thead className="border-b border-line text-[13px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Session</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Content</th>
                <th className="px-4 py-3">Attended live</th>
                <th className="px-4 py-3">Opened by</th>
                <th className="px-4 py-3">Visibility</th>
              </tr>
            </thead>
            <tbody>
              {pg.items.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0 hover:bg-mist">
                  <td className="px-4 py-3">
                    <Link href={`/admin/sessions/${s.id}`} className="font-bold text-brand-dark hover:underline">
                      {s.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{s.held_on ? formatSessionDate(s.held_on) : "—"}</td>
                  <td className="px-4 py-3 text-muted">
                    {[s.recording_url && "Recording", (s.slides_path || s.slides_url) && "Slides", s.summary && "Notes"]
                      .filter(Boolean)
                      .join(" · ") || "Empty"}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/sessions/${s.id}#attendance`} className="font-bold text-brand-dark hover:underline">
                      {attendedBy.get(s.id) ?? 0}<span className="font-normal text-muted"> · view</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-mist">
                        <span className="block h-full bg-brand" style={{ width: `${((openedBy.get(s.id) ?? 0) / Math.max(1, approvedCount ?? 0)) * 100}%` }} />
                      </span>
                      <span>{openedBy.get(s.id) ?? 0}<span className="text-muted"> / {approvedCount ?? 0}</span></span>
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {s.published ? (
                      <span className="rounded-full bg-brand-50 px-3 py-1 text-[13px] font-bold text-brand-dark">Published</span>
                    ) : (
                      <span className="rounded-full bg-mist px-3 py-1 text-[13px] font-bold text-muted">Draft</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...pg} hrefFor={hrefFor} noun="sessions" />
        </div>
      )}
    </div>
  );
}
