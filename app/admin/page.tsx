import Link from "next/link";
import { computeScore, PROGRESS_COLUMNS, type ProgressRow } from "@/lib/academy/progress";
import { getAcademySettings } from "@/lib/academy/server";
import { ActionForm } from "@/components/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { getWhatsAppGroup } from "@/lib/cohort";
import { saveWhatsAppLink } from "./cohort-actions";
import { STATUSES, STATUS_LABELS, formatDateTime, one, type CandidateStatus } from "@/lib/constants";
import { formatSessionDate } from "@/lib/sessions";

export const dynamic = "force-dynamic";

const PIPELINE_COLORS: Record<CandidateStatus, string> = {
  shortlisted: "bg-line",
  in_progress: "bg-accent-light",
  submitted: "bg-accent",
  needs_changes: "bg-orange-400",
  approved: "bg-brand",
  rejected: "bg-muted",
};

function Stat({ label, value, sub, href }: { label: string; value: number | string; sub?: string; href?: string }) {
  const body = (
    <>
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="panel block p-4 transition-colors hover:border-brand sm:p-5">{body}</Link>
  ) : (
    <div className="panel p-4 sm:p-5">{body}</div>
  );
}

function Card({ title, href, link, children }: { title: string; href: string; link: string; children: React.ReactNode }) {
  return (
    <section className="panel flex flex-col p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">{title}</h2>
        <Link href={href} className="text-sm font-bold text-brand-dark hover:underline">{link} →</Link>
      </div>
      <div className="mt-3 flex-1">{children}</div>
    </section>
  );
}

export default async function OverviewPage() {
  const { supabase } = await requireAdmin();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();

  const [
    { data: people },
    settings,
    { data: progress },
    { data: sessions },
    { data: views },
    { data: pre },
    { count: emails },
    { count: sms },
    whatsapp,
  ] = await Promise.all([
    supabase.from("shortlist").select("id, full_name, status, submissions(submitted_at)"),
    getAcademySettings(supabase),
    supabase.from("academy_progress").select(PROGRESS_COLUMNS),
    supabase.from("class_sessions").select("id, title, held_on, published").order("held_on", { ascending: false, nullsFirst: false }),
    supabase.from("class_session_views").select("session_id"),
    supabase.from("pretraining_requests").select("status"),
    supabase.from("email_log").select("id", { count: "exact", head: true }).eq("status", "sent").gte("created_at", weekAgo),
    supabase.from("sms_log").select("id", { count: "exact", head: true }).eq("status", "sent").gte("created_at", weekAgo),
    getWhatsAppGroup(supabase),
  ]);

  const all = people ?? [];
  const count = (s: CandidateStatus) => all.filter((p) => p.status === s).length;
  const registered = count("submitted") + count("approved") + count("needs_changes");
  const approved = all.filter((p) => p.status === "approved");

  const recent = all
    .map((p) => ({ ...p, at: (one(p.submissions) as { submitted_at: string | null } | null)?.submitted_at ?? null }))
    .filter((p) => p.at)
    .sort((a, b) => (a.at! < b.at! ? 1 : -1))
    .slice(0, 6);

  // Academy
  const rowsBy = new Map<string, ProgressRow[]>();
  for (const r of (progress ?? []) as ProgressRow[]) rowsBy.set(r.shortlist_id, [...(rowsBy.get(r.shortlist_id) ?? []), r]);
  const enrolled = settings.mode === "live" ? approved.length : settings.mode === "pilot" ? settings.pilot_ids.length : 0;
  const learnersStarted = rowsBy.size;
  const meeting = [...rowsBy.values()].filter((rows) => computeScore(rows).meetsStandard).length;

  // Sessions
  const published = (sessions ?? []).filter((s) => s.published);
  const latest = published[0];
  const latestOpens = latest ? (views ?? []).filter((v) => v.session_id === latest.id).length : 0;

  // Pre-training
  const preCount = (s: string) => (pre ?? []).filter((r) => r.status === s).length;

  const attention = [
    { n: count("submitted"), text: "candidate files waiting for your review", href: "/admin/candidates?status=submitted" },
    { n: preCount("submitted"), text: "pre-training submissions to check", href: "/admin/pretraining?status=submitted" },
    { n: (sessions ?? []).length - published.length, text: "draft sessions not yet shown to candidates", href: "/admin/sessions" },
  ].filter((a) => a.n > 0);

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[15px] font-semibold text-muted">{today}</p>
          <h1 className="mt-1 text-3xl">Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/shortlist" className="btn-secondary">Add candidates</Link>
          <a href="/admin/export" className="btn-primary lg:hidden">Download Excel</a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="On the shortlist" value={all.length} href="/admin/candidates" />
        <Stat label="Registered" value={registered} sub={`${all.length ? Math.round((registered / all.length) * 100) : 0}% of shortlist`} />
        <Stat label="Approved" value={approved.length} href="/admin/candidates?status=approved" />
        <Stat label="Not started" value={count("shortlisted")} href="/admin/candidates?status=shortlisted" />
      </div>

      <section className={`rounded-xl p-5 ${attention.length ? "border-2 border-accent-dark bg-accent-soft" : "panel"}`}>
        <h2 className="text-lg">Needs your attention</h2>
        {attention.length ? (
          <ul className="mt-3 space-y-2">
            {attention.map((a) => (
              <li key={a.href}>
                <Link href={a.href} className="flex items-center gap-3 text-[15px] hover:underline">
                  <span className="grid h-8 min-w-8 place-items-center rounded-full bg-navy-900 px-2 text-[14px] font-extrabold text-white">{a.n}</span>
                  {a.text}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[15px] text-muted">You&apos;re all caught up.</p>
        )}
      </section>

      <section className="panel p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg">Registration pipeline</h2>
          <Link href="/admin/candidates" className="text-sm font-bold text-brand-dark hover:underline">All candidates →</Link>
        </div>
        <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-mist" role="img"
          aria-label={STATUSES.map((s) => `${STATUS_LABELS[s]} ${count(s)}`).join(", ")}>
          {STATUSES.map((s) => count(s) > 0 && (
            <div key={s} className={PIPELINE_COLORS[s]} style={{ width: `${(count(s) / Math.max(1, all.length)) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
          {STATUSES.map((s) => (
            <li key={s}>
              <Link href={`/admin/candidates?status=${s}`} className="flex items-center gap-2 hover:underline">
                <span className={`h-3 w-3 rounded-sm ${PIPELINE_COLORS[s]}`} />
                {STATUS_LABELS[s]} <strong>{count(s)}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Academy" href="/admin/academy" link="Open">
          <p className="text-[14px] text-muted">
            Mode: <strong className="text-ink">{settings.mode === "live" ? "Live" : settings.mode === "pilot" ? "Pilot" : "Off"}</strong>
            {settings.start_date ? ` · starts ${formatSessionDate(settings.start_date)}` : ""}
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[["Enrolled", enrolled], ["Started", learnersStarted], ["Meet standard", meeting]].map(([l, n]) => (
              <div key={String(l)} className="rounded-lg bg-mist py-3">
                <dd className="text-2xl font-extrabold">{n}</dd>
                <dt className="text-[12px] font-semibold text-muted">{l}</dt>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Sessions" href="/admin/sessions" link="Manage">
          {latest ? (
            <>
              <p className="font-bold">{latest.title}</p>
              {latest.held_on && <p className="text-[14px] text-muted">{formatSessionDate(latest.held_on)}</p>}
              <p className="mt-3 text-[15px]">
                Opened by <strong>{latestOpens}</strong> of {approved.length} approved candidates
              </p>
              <p className="mt-1 text-[13px] text-muted">{published.length} published session{published.length === 1 ? "" : "s"}</p>
            </>
          ) : (
            <p className="text-[15px] text-muted">No published sessions yet.</p>
          )}
        </Card>

        <Card title="Pre-training" href="/admin/pretraining" link="Open">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[["Requested", preCount("requested") + preCount("needs_changes")], ["To review", preCount("submitted")], ["Verified", preCount("verified")]].map(([l, n]) => (
              <div key={String(l)} className="rounded-lg bg-mist py-3">
                <dd className="text-2xl font-extrabold">{n}</dd>
                <dt className="text-[12px] font-semibold text-muted">{l}</dt>
              </div>
            ))}
          </dl>
          {!(pre ?? []).length && <p className="mt-3 text-[13px] text-muted">Not requested from anyone yet.</p>}
        </Card>

        <Card title="Recently submitted" href="/admin/candidates?sort=submitted" link="All">
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/admin/candidates/${p.id}`} className="truncate font-semibold hover:underline">{p.full_name}</Link>
                  <span className="shrink-0 text-[13px] text-muted">{formatDateTime(p.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[15px] text-muted">No submissions yet.</p>
          )}
        </Card>

        <Card title="Messages this week" href="/admin/messages" link="Send">
          <dl className="grid grid-cols-2 gap-2 text-center">
            {[["Emails sent", emails ?? 0], ["SMS sent", sms ?? 0]].map(([l, n]) => (
              <div key={String(l)} className="rounded-lg bg-mist py-3">
                <dd className="text-2xl font-extrabold">{n}</dd>
                <dt className="text-[12px] font-semibold text-muted">{l}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13px] text-muted">
            <Link href="/admin/sms" className="font-bold text-brand-dark hover:underline">SMS candidates →</Link>
          </p>
        </Card>

        <section className="panel p-5 md:col-span-2 xl:col-span-3">
          <h2 className="text-lg">Cohort WhatsApp group</h2>
          {whatsapp.ready ? (
            <>
              <p className="mt-1 text-[14px] text-muted">
                {whatsapp.url
                  ? "Approved candidates see a “Join the WDNI Pioneer 100 WhatsApp group” card on their home page. If you reset the link in WhatsApp, paste the new one here."
                  : "Paste the group's invite link to show a join card on approved candidates' home page. Only approved candidates can see it."}
              </p>
              <ActionForm action={saveWhatsAppLink} submitLabel="Save link" buttonClassName="btn-secondary"
                className="mt-3 flex flex-wrap items-end gap-3">
                <label className="min-w-0 flex-1 basis-72">
                  <span className="field-label">Invite link</span>
                  <input name="whatsapp_url" type="url" defaultValue={whatsapp.url ?? ""} placeholder="https://chat.whatsapp.com/…" className="input mt-1" />
                </label>
              </ActionForm>
              <p className="mt-2 text-[13px] text-muted">Leave it empty and save to hide the card.</p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-orange-800">
              One setup step: run <code>supabase/migrations/2026-12-24-cohort-links.sql</code> in the Supabase SQL editor.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
