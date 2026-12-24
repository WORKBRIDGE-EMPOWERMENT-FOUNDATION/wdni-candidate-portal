import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { StatusBadge } from "@/components/StatusBadge";
import { SubmissionSummary } from "@/components/SubmissionSummary";
import { requireAdmin } from "@/lib/auth";
import { BUCKET, formatDateTime, one, type CandidateStatus } from "@/lib/constants";
import { fromDbRow } from "@/lib/form-config";
import { PRE_STATUS } from "@/lib/pretraining";
import { formatSessionDate } from "@/lib/sessions";
import { deleteCandidate } from "../../actions";
import { requestPretraining, reviewPretraining } from "../../pretraining/actions";
import { DecisionForm } from "./DecisionForm";

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();

  const { data: entry } = await supabase
    .from("shortlist")
    .select("*, submissions(*), documents(doc_type, storage_path, file_name, uploaded_at)")
    .eq("id", id)
    .maybeSingle();
  if (!entry) notFound();

  const { data: pre } = await supabase
    .from("pretraining_requests")
    .select("status, due_date, note, requested_at, requested_by, submitted_at, reviewed_at, reviewed_by")
    .eq("shortlist_id", id)
    .maybeSingle();

  const [{ data: sessions }, { data: attendedRows }, { data: viewedRows }] = await Promise.all([
    supabase.from("class_sessions").select("id, title, held_on").eq("published", true).order("held_on", { ascending: false, nullsFirst: false }),
    supabase.from("class_session_attendance").select("session_id").eq("shortlist_id", id),
    supabase.from("class_session_views").select("session_id").eq("shortlist_id", id),
  ]);
  const attendedSet = new Set((attendedRows ?? []).map((r) => r.session_id as string));
  const viewedSet = new Set((viewedRows ?? []).map((r) => r.session_id as string));

  const submission = one(entry.submissions) as Record<string, unknown> | null;
  const docs = (entry.documents ?? []) as { doc_type: string; storage_path: string; file_name: string | null }[];
  const status = entry.status as CandidateStatus;

  const urls: Record<string, string> = {};
  if (docs.length) {
    const { data: signed } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(docs.map((d) => d.storage_path), 60 * 60);
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
    }
  }

  const photo = docs.find((d) => d.doc_type === "passport_photo");
  const photoUrl = photo ? urls[photo.storage_path] : null;
  const isImage = (path: string) => /\.(jpe?g|png)$/i.test(path);

  const initials = (entry.full_name as string).split(/\s+/).map((p: string) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="space-y-6">
      <Link href="/admin/candidates" className="inline-flex text-sm font-semibold text-muted hover:text-ink hover:underline">
        Back to all candidates
      </Link>

      <div className="flex flex-wrap items-center gap-5">
        {photoUrl && isImage(photo!.storage_path) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={`Passport photo of ${entry.full_name as string}`} className="h-24 w-20 rounded-md object-cover ring-1 ring-line" />
        ) : (
          <div className="grid h-24 w-20 place-items-center rounded-md bg-brand-50 text-xl font-extrabold text-brand">{initials}</div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">{entry.full_name as string}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1 text-[15px] text-muted">{[entry.email, entry.phone].filter(Boolean).join(", ")}</p>
          <p className="mt-0.5 text-sm text-muted">
            {entry.cohort as string}
            {submission?.submitted_at ? `. Submitted ${formatDateTime(submission.submitted_at as string)}` : ""}
            {entry.reviewed_at ? `. Last reviewed ${formatDateTime(entry.reviewed_at as string)} by ${entry.reviewed_by as string}` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 lg:order-1">
          {submission ? (
            <SubmissionSummary
              values={fromDbRow(submission)}
              docs={docs.map((d) => ({ type: d.doc_type, fileName: d.file_name, url: urls[d.storage_path] ?? null }))}
            />
          ) : (
            <div className="panel px-6 py-10 text-center text-[15px] text-muted">
              This candidate hasn&apos;t started their candidate file yet.
            </div>
          )}
        </div>

        <aside className="order-1 space-y-4 lg:order-2">
          <DecisionForm
            id={id}
            name={entry.full_name as string}
            status={status}
            note={(entry.review_note as string | null) ?? ""}
          />

          {status === "approved" && (sessions ?? []).length > 0 && (
            <section className="panel space-y-3 p-5">
              <h2 className="text-lg">Sessions</h2>
              <ul className="space-y-2 text-[14px]">
                {(sessions ?? []).map((ss) => {
                  const live = attendedSet.has(ss.id);
                  const viewed = viewedSet.has(ss.id);
                  return (
                    <li key={ss.id} className="flex items-start justify-between gap-3">
                      <Link href={`/admin/sessions/${ss.id}`} className="min-w-0 font-semibold hover:underline">
                        {ss.title}
                        {ss.held_on && <span className="block text-[12px] font-normal text-muted">{formatSessionDate(ss.held_on)}</span>}
                      </Link>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${live ? "bg-brand-50 text-brand-dark" : viewed ? "bg-accent-soft text-ink" : "bg-orange-50 text-orange-800"}`}>
                        {live ? "Attended live" : viewed ? "Opened recording" : "Missed"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section id="pretraining" className="panel scroll-mt-6 space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg">Pre-training documents</h2>
              <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${PRE_STATUS[pre?.status ?? "none"].cls}`}>
                {PRE_STATUS[pre?.status ?? "none"].label}
              </span>
            </div>
            {!pre ? (
              status === "approved" ? (
                <ActionForm action={requestPretraining} submitLabel="Request from this candidate" buttonClassName="btn-secondary w-full" className="space-y-3">
                  <input type="hidden" name="ids" value={id} />
                  <p className="text-[13px] text-muted">Opens the pre-training page in their portal: guarantor, health, emergency contact, bank details and four documents.</p>
                  <label className="block"><span className="field-label">Due date (optional)</span><input type="date" name="due_date" className="input mt-1" /></label>
                  <label className="block"><span className="field-label">Note (optional)</span><textarea name="note" rows={2} className="input mt-1" /></label>
                </ActionForm>
              ) : (
                <p className="text-[13px] text-muted">Available once the candidate is approved.</p>
              )
            ) : (
              <>
                <p className="text-[13px] text-muted">
                  Requested {formatDateTime(pre.requested_at)}{pre.requested_by ? ` by ${pre.requested_by}` : ""}
                  {pre.due_date ? `. Due ${formatSessionDate(pre.due_date)}` : ""}
                  {pre.submitted_at ? `. Submitted ${formatDateTime(pre.submitted_at)}` : ""}
                  {pre.reviewed_at ? `. Reviewed ${formatDateTime(pre.reviewed_at)} by ${pre.reviewed_by}` : ""}.
                </p>
                <p className="text-[13px] text-muted">Their answers and files appear in the file on the left (Guarantor, Health, Emergency contact, Bank, Documents).</p>
                <ActionForm action={reviewPretraining.bind(null, id)} submitLabel="Save" buttonClassName="btn-secondary w-full" className="space-y-2">
                  {[
                    ["verified", "Verified", "Everything checks out"],
                    ["needs_changes", "Ask for changes", "Reopens it with your note"],
                    ["requested", "Reopen", "Let them edit again, no note"],
                    ["cancel", "Withdraw request", "Hides the page from them"],
                  ].map(([v, l, h]) => (
                    <label key={v} className="flex cursor-pointer items-start gap-3 rounded-md border border-line px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-50">
                      <input type="radio" name="decision" value={v} defaultChecked={pre.status === v} className="mt-1 accent-brand" />
                      <span><span className="block text-[15px] font-bold">{l}</span><span className="block text-[12px] text-muted">{h}</span></span>
                    </label>
                  ))}
                  <textarea name="note" rows={2} defaultValue={pre.note ?? ""} className="input" placeholder="Note to the candidate" />
                </ActionForm>
              </>
            )}
          </section>

          <form action={deleteCandidate.bind(null, id)} className="rounded-lg border border-red-200 bg-white p-5">
            <h2 className="text-[15px] font-bold text-red-900">Remove from shortlist</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Deletes this candidate&apos;s shortlist entry, biodata and uploaded documents. This can&apos;t be undone.
            </p>
            <ConfirmSubmit
              message={`Delete ${entry.full_name as string} and all their data? This can't be undone.`}
              className="btn-danger mt-3 w-full"
            >
              Delete candidate
            </ConfirmSubmit>
          </form>
        </aside>
      </div>
    </div>
  );
}
