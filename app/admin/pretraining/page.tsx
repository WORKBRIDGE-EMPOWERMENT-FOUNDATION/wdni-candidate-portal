import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { SelectAll } from "@/components/SelectAll";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/constants";
import { PRETRAINING_DOCUMENTS } from "@/lib/form-config";
import { PRE_STATUS } from "@/lib/pretraining";
import { formatSessionDate } from "@/lib/sessions";
import { requestPretraining } from "./actions";

export const dynamic = "force-dynamic";

const FILTERS = ["all", "none", "requested", "needs_changes", "submitted", "verified"] as const;

export default async function PretrainingAdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: filterParam } = await searchParams;
  const filter = (FILTERS as readonly string[]).includes(filterParam ?? "") ? filterParam! : "all";
  const { supabase } = await requireAdmin();

  const [{ data: people }, { data: reqs, error }, { data: docs }] = await Promise.all([
    supabase.from("shortlist").select("id, full_name, status").order("full_name"),
    supabase.from("pretraining_requests").select("shortlist_id, status, due_date, submitted_at, requested_at"),
    supabase.from("documents").select("shortlist_id, doc_type").in("doc_type", PRETRAINING_DOCUMENTS.map((d) => d.type)),
  ]);

  const reqBy = new Map((reqs ?? []).map((r) => [r.shortlist_id as string, r]));
  const docCount = new Map<string, number>();
  for (const d of docs ?? []) docCount.set(d.shortlist_id, (docCount.get(d.shortlist_id) ?? 0) + 1);

  // Approved candidates, plus anyone else who was already sent a request.
  const rows = (people ?? [])
    .filter((p) => p.status === "approved" || reqBy.has(p.id))
    .map((p) => ({ ...p, req: reqBy.get(p.id), st: (reqBy.get(p.id)?.status as string) ?? "none" }));
  const counts = Object.fromEntries(FILTERS.map((f) => [f, f === "all" ? rows.length : rows.filter((r) => r.st === f).length]));
  const shown = filter === "all" ? rows : rows.filter((r) => r.st === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Pre-training documents</h1>
        <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-muted">
          Guarantor, health &amp; fitness, emergency contact, bank details for stipends, plus the signed guarantor form,
          medical certificate, police character certificate and participation agreement. Candidates only see this once
          you request it, and stay approved while they complete it.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border-l-4 border-red-600 bg-red-50 px-5 py-4 text-[15px] text-red-900">
          Couldn&apos;t load: {error.message}. Run supabase/migrations/2026-12-22-pretraining.sql in the Supabase SQL editor.
        </p>
      )}

      <nav aria-label="Filter" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={f === "all" ? "/admin/pretraining" : `/admin/pretraining?status=${f}`}
            className={`rounded-full border px-4 py-1.5 text-[14px] font-bold ${filter === f ? "border-brand bg-brand-50 text-brand-dark" : "border-line bg-white text-muted hover:text-ink"}`}>
            {f === "all" ? "All" : PRE_STATUS[f].label} <span className="font-normal">{counts[f]}</span>
          </Link>
        ))}
      </nav>

      <ActionForm action={requestPretraining} submitLabel="Request from ticked candidates" className="space-y-4">
        <div className="panel grid gap-4 p-5 sm:grid-cols-[200px_minmax(0,1fr)]">
          <label>
            <span className="field-label">Due date (optional)</span>
            <input type="date" name="due_date" className="input mt-1" />
          </label>
          <label>
            <span className="field-label">Note to candidates (optional)</span>
            <input name="note" className="input mt-1" placeholder="e.g. Your guarantor form and agreement were emailed to you." />
          </label>
        </div>

        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead className="border-b border-line text-[12px] uppercase tracking-wide text-muted">
              <tr>
                <th className="w-10 px-4 py-3"><SelectAll name="ids" label="Select all shown" /></th>
                <th className="px-3 py-3">Candidate</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Documents</th>
                <th className="px-3 py-3">Due</th>
                <th className="px-3 py-3">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">Nobody here.</td></tr>
              )}
              {shown.map((r) => {
                const chip = PRE_STATUS[r.st];
                return (
                  <tr key={r.id} className="border-b border-line last:border-0 hover:bg-mist">
                    <td className="px-4 py-2.5">
                      <input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.full_name}`} className="h-4 w-4 accent-brand" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={`/admin/candidates/${r.id}#pretraining`} className="font-bold text-brand-dark hover:underline">{r.full_name}</Link>
                    </td>
                    <td className="px-3 py-2.5"><span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${chip.cls}`}>{chip.label}</span></td>
                    <td className="px-3 py-2.5">{r.req ? `${docCount.get(r.id) ?? 0}/${PRETRAINING_DOCUMENTS.length}` : "–"}</td>
                    <td className="px-3 py-2.5 text-muted">{r.req?.due_date ? formatSessionDate(r.req.due_date) : "–"}</td>
                    <td className="px-3 py-2.5 text-muted">{r.req?.submitted_at ? formatDateTime(r.req.submitted_at) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[13px] text-muted">
          Ticking someone who already submitted won&apos;t reset their work. Open a candidate to verify their documents or send them back with a note.
        </p>
      </ActionForm>
    </div>
  );
}
