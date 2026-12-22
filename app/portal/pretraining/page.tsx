import { Icon } from "@/components/Icon";
import Link from "next/link";
import { PortalShell } from "@/components/PortalShell";
import { academyVisible } from "@/lib/academy/server";
import { CONTACT_EMAIL, formatDateTime } from "@/lib/constants";
import { PRETRAINING_DOCUMENTS, PRETRAINING_SECTIONS, displayValue, fromDbRow, isVisible } from "@/lib/form-config";
import { requireCandidate } from "@/lib/portal";
import { formatSessionDate } from "@/lib/sessions";
import type { DocRecord } from "../actions";
import { PretrainingForm } from "./PretrainingForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pre-training documents | WDNI candidate portal" };

export default async function PretrainingPage() {
  const { supabase, user, shortlistId, status } = await requireCandidate();
  const [academy, { data: req }, { data: submission }, { data: docs }] = await Promise.all([
    academyVisible(supabase, shortlistId, status),
    supabase.from("pretraining_requests").select("status, due_date, note, submitted_at, reviewed_at").eq("shortlist_id", shortlistId).maybeSingle(),
    supabase.from("submissions").select("*").eq("shortlist_id", shortlistId).maybeSingle(),
    supabase.from("documents").select("doc_type, storage_path, file_name, mime_type, size_bytes, uploaded_at").eq("shortlist_id", shortlistId),
  ]);

  const values = fromDbRow(submission);
  const documents = (docs ?? []) as DocRecord[];
  const open = req && (req.status === "requested" || req.status === "needs_changes");

  return (
    <PortalShell approved={status === "approved"} academy={academy}>
      <main className="mx-auto max-w-4xl px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <Link href="/portal/file" className="text-sm font-bold text-brand-dark hover:underline">← My file</Link>
        <p className="mt-4 text-[13px] font-bold uppercase tracking-wide text-muted">Before training starts</p>
        <h1 className="mt-1 text-3xl sm:text-4xl">Pre-training documents</h1>

        {!req ? (
          <p className="panel mt-6 px-6 py-8 text-[15px] text-muted">
            Nothing is needed from you right now. When training is about to start, the WDNI team will ask for a few more
            details and documents here, and let you know by email.
          </p>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
              An extension of your candidate file: a guarantor, health &amp; fitness, an emergency contact, bank details
              for stipends, and four documents. Your original file stays as it is.
            </p>

            {req.status === "needs_changes" && req.note && (
              <div role="alert" className="mt-6 rounded-lg border-l-4 border-orange-500 bg-orange-50 px-5 py-4 text-[15px] text-orange-950">
                <p className="font-bold">The WDNI team has asked you to update something</p>
                <p className="mt-1 whitespace-pre-line leading-relaxed">{req.note}</p>
              </div>
            )}
            {req.status === "requested" && (req.due_date || req.note) && (
              <div className="mt-6 rounded-lg border-l-4 border-accent-dark bg-accent-soft px-5 py-4 text-[15px]">
                {req.due_date && <p>Please submit by <strong>{formatSessionDate(req.due_date)}</strong>.</p>}
                {req.note && <p className="mt-1 whitespace-pre-line">{req.note}</p>}
              </div>
            )}
            {req.status === "submitted" && (
              <div className="mt-6 rounded-lg border-l-4 border-brand bg-brand-50 px-5 py-4 text-[15px]">
                <p className="font-bold">Submitted{req.submitted_at ? ` ${formatDateTime(req.submitted_at)}` : ""}</p>
                <p className="mt-1">The WDNI team is reviewing your documents. If anything needs fixing, it will reopen here.</p>
              </div>
            )}
            {req.status === "verified" && (
              <div className="mt-6 rounded-lg bg-navy-900 px-5 py-4 text-[15px] text-white">
                <p className="flex items-center gap-1.5 font-bold"><Icon name="checkCircle" />Verified</p>
                <p className="mt-1 text-white/80">Your pre-training documents have been checked. Watch your email for training details.</p>
              </div>
            )}

            <div className="mt-6">
              {open ? (
                <PretrainingForm userId={user.id} initialValues={values} initialDocs={documents} />
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-white">
                  {PRETRAINING_SECTIONS.map((s) => (
                    <section key={s.id} className="px-5 py-5">
                      <h2 className="text-[15px]">{s.title}</h2>
                      <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                        {s.fields.filter((f) => isVisible(f, values)).map((f) => (
                          <div key={f.name} className="min-w-0">
                            <dt className="text-[13px] text-muted">{f.label}</dt>
                            <dd className="text-[15px] font-semibold [overflow-wrap:anywhere]">
                              {f.name === "bank_account_number" && values[f.name]
                                ? `•••••• ${values[f.name].slice(-4)}`
                                : displayValue(f, values) || <span className="font-normal text-muted/60">Not given</span>}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                  <section className="px-5 py-5">
                    <h2 className="text-[15px]">Documents</h2>
                    <ul className="mt-3 space-y-1 text-[15px]">
                      {PRETRAINING_DOCUMENTS.map((d) => (
                        <li key={d.type} className="flex items-center gap-2">
                          {documents.some((x) => x.doc_type === d.type)
                            ? <Icon name="checkCircle" className="h-4 w-4 text-brand" label="Uploaded" />
                            : <Icon name="circle" className="h-4 w-4 text-line" label="Not uploaded" />}
                          {d.label}
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              )}
            </div>
            <p className="mt-6 text-[13px] text-muted">Questions? Email {CONTACT_EMAIL}.</p>
          </>
        )}
      </main>
    </PortalShell>
  );
}
