import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { MessageLinks } from "@/components/MessageLinks";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime, one } from "@/lib/constants";
import { SESSION_COLUMNS, type ClassSession } from "@/lib/sessions";
import { deleteSession } from "../actions";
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

  const [{ data }, { data: viewRows }, { data: approved }] = await Promise.all([
    supabase.from("class_sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("class_session_views")
      .select("shortlist_id, first_viewed_at, last_viewed_at, view_count, shortlist(full_name)")
      .eq("session_id", id)
      .order("last_viewed_at", { ascending: false }),
    supabase.from("shortlist").select("id, full_name").eq("status", "approved").order("full_name"),
  ]);
  if (!data) notFound();
  const session = data as ClassSession;
  const views = (viewRows ?? []) as ViewRow[];
  const opened = new Set(views.map((v) => v.shortlist_id));
  const notOpened = (approved ?? []).filter((a) => !opened.has(a.id));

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
