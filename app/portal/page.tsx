import { Icon } from "@/components/Icon";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/PortalShell";
import { SignOutButton, SiteHeader } from "@/components/SiteHeader";
import { CHAPTERS, ORIENTATION, STEP_KEYS, stepTitle, type StepKey } from "@/lib/academy/content";
import { formatDay, hasAccess, learnerAccess, lagosToday, PROGRESS_COLUMNS, stepStatus, unlockDate, type ProgressRow } from "@/lib/academy/progress";
import { getAcademySettings } from "@/lib/academy/server";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_WHATSAPP } from "@/lib/constants";
import { getWhatsAppGroup } from "@/lib/cohort";
import { formatSessionDate } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import CandidateFilePage from "./file/page";

export const dynamic = "force-dynamic";

function greeting() {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Lagos" }));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function stepLongTitle(step: StepKey) {
  if (step === "orientation") return ORIENTATION.title;
  if (step === "final") return "Week 6: Personal Driver Readiness Blueprint";
  const c = CHAPTERS.find((x) => x.key === step)!;
  return `Chapter ${c.week}: ${c.title}`;
}

export default async function PortalHome() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: shortlistId } = await supabase.rpc("claim_shortlist");
  if (!shortlistId) {
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (isAdmin) redirect("/admin");
    return (
      <>
        <SiteHeader href="/portal" right={<SignOutButton />} />
        <main className="mx-auto max-w-xl px-6 py-20">
          <h1 className="text-2xl">This account isn&apos;t on the shortlist</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            You signed in as {user.email || user.phone}, but that isn&apos;t on the WDNI shortlist. If you think this is a
            mistake, contact {CONTACT_EMAIL} or call {CONTACT_PHONE}.
          </p>
        </main>
      </>
    );
  }

  const { data: entry } = await supabase
    .from("shortlist")
    .select("full_name, status, review_note")
    .eq("id", shortlistId)
    .single();
  if (!entry) redirect("/login");

  // Candidates still registering only have their file: show it straight away.
  if (entry.status !== "approved") return <CandidateFilePage />;

  const id = shortlistId as string;
  const [settings, { data: progress }, { data: completion }, { data: sessions }, { data: views }, { data: pre }, whatsapp] = await Promise.all([
    getAcademySettings(supabase),
    supabase.from("academy_progress").select(PROGRESS_COLUMNS).eq("shortlist_id", id),
    supabase.from("academy_completion").select("status").eq("shortlist_id", id).maybeSingle(),
    supabase
      .from("class_sessions")
      .select("id, title, held_on, recording_url, slides_path, slides_url")
      .eq("published", true)
      .order("held_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("class_session_views").select("session_id").eq("shortlist_id", id),
    supabase.from("pretraining_requests").select("status, due_date, note").eq("shortlist_id", id).maybeSingle(),
    getWhatsAppGroup(supabase),
  ]);
  const preOpen = pre && (pre.status === "requested" || pre.status === "needs_changes");

  const academy = hasAccess(settings, id);
  const rows = (progress ?? []) as ProgressRow[];
  const byStep = new Map(rows.map((r) => [r.step, r]));
  const statuses = STEP_KEYS.map((k) => {
    const access = learnerAccess(k, settings, rows);
    const own = stepStatus(k, byStep.get(k), true);
    // Work finished earlier stays "done" even if the step is now behind a lock.
    return { k, access, s: access.open || own === "done" ? own : ("locked" as const) };
  });
  const done = statuses.filter((x) => x.s === "done").length;
  const next = statuses.find((x) => x.s === "in_progress" || x.s === "not_started");
  const firstLocked = statuses.find((x) => x.s === "locked");

  const allSessions = sessions ?? [];
  const latest = allSessions[0];
  const opened = new Set((views ?? []).map((v) => v.session_id as string));
  const unwatched = allSessions.filter((s) => !opened.has(s.id)).length;

  const today = lagosToday();
  const upcoming = academy && !settings.unlock_all
    ? STEP_KEYS.map((k) => ({ k, date: unlockDate(k, settings) }))
        .filter((x): x is { k: StepKey; date: string } => Boolean(x.date && x.date > today))
        .slice(0, 3)
    : [];

  const firstName = (entry.full_name as string).trim().split(/\s+/)[0];

  return (
    <PortalShell approved academy={academy}>
      <main className="mx-auto max-w-5xl px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] leading-tight sm:text-4xl">{greeting()}, {firstName}</h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[13px] font-bold text-brand-dark"><Icon name="checkCircle" />Verified candidate</span>
        </div>
        <p className="mt-1 text-[15px] text-muted">Women Drive Nigeria Initiative · Pioneer 100</p>

        {preOpen && (
          <Link href="/portal/pretraining"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-orange-400 bg-orange-50 p-5 hover:bg-orange-100 sm:p-6">
            <div>
              <p className="text-[12px] font-extrabold uppercase tracking-wider text-orange-800">Action needed</p>
              <p className="mt-1 font-display text-xl font-extrabold">
                {pre.status === "needs_changes" ? "Update your pre-training documents" : "Upload your pre-training documents"}
              </p>
              <p className="mt-1 text-[15px] text-orange-950">
                Guarantor, health, emergency contact, bank details and four documents
                {pre.due_date ? `, by ${formatSessionDate(pre.due_date)}` : ""}.
              </p>
            </div>
            <span className="btn-primary">Open →</span>
          </Link>
        )}

        {whatsapp.url && (
          <a href={whatsapp.url} target="_blank" rel="noopener noreferrer"
            className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-brand bg-brand-50 p-5 hover:bg-brand-100 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand text-white"><Icon name="chat" className="h-6 w-6" /></span>
              <div>
                <p className="text-[12px] font-extrabold uppercase tracking-wider text-brand-dark">Official cohort group</p>
                <p className="mt-0.5 font-display text-xl font-extrabold">Join the WDNI Pioneer 100 WhatsApp group</p>
                <p className="mt-1 text-[15px] text-muted">
                  Updates, session reminders and course news. WDNI will never ask for money, OTPs or passwords in the group.
                </p>
              </div>
            </div>
            <span className="btn-primary">Join on WhatsApp →</span>
          </a>
        )}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {academy && (
            <section className="overflow-hidden rounded-xl bg-navy-900 p-5 text-white sm:p-6 md:col-span-2">
              <p className="text-[12px] font-extrabold uppercase tracking-wider text-accent">Beyond the Wheel Academy</p>
              {completion?.status === "completed" ? (
                <>
                  <h2 className="mt-1 flex items-center gap-2 text-2xl"><Icon name="award" className="h-7 w-7 text-accent" />You&apos;ve completed the academy</h2>
                  <p className="mt-1 text-[15px] text-white/80">We&apos;ll keep you updated on professional training through official channels.</p>
                </>
              ) : next ? (
                <>
                  <h2 className="mt-1 text-xl sm:text-2xl">{next.s === "in_progress" ? "Continue" : done === 0 ? "Start here" : "Up next"}: {stepLongTitle(next.k)}</h2>
                  <p className="mt-1 text-[15px] text-white/75">
                    {next.k.startsWith("ch") ? "Read the lesson, take the quiz, then add your blueprint section and reflection." : "About 10 minutes."}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-1 text-xl sm:text-2xl">You&apos;re up to date</h2>
                  <p className="mt-1 text-[15px] text-white/75">
                    {firstLocked && unlockDate(firstLocked.k, settings)
                      ? `${stepTitle(firstLocked.k)} opens ${formatDay(unlockDate(firstLocked.k, settings))}.`
                      : "The start date will be announced soon."}
                  </p>
                </>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
                <div className="min-w-[200px] flex-1">
                  <div className="flex justify-between text-[13px] font-bold text-white/75">
                    <span>Progress</span>
                    <span>{done} of {STEP_KEYS.length} steps</span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(done / STEP_KEYS.length) * 100}%` }} />
                  </div>
                </div>
                <Link href={next ? `/portal/academy/${next.k}` : "/portal/academy"} className="btn-accent">
                  {next ? (next.s === "in_progress" ? "Continue" : "Open") : "View course"} →
                </Link>
              </div>
            </section>
          )}

          <section className="panel flex flex-col p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg">Latest session</h2>
              {unwatched > 0 && <span className="rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-bold text-navy-950">{unwatched} new</span>}
            </div>
            {latest ? (
              <>
                <p className="mt-3 font-display text-[17px] font-extrabold leading-snug">{latest.title}</p>
                {latest.held_on && <p className="text-[14px] text-muted">{formatSessionDate(latest.held_on)}</p>}
                <p className="mt-2 flex flex-wrap gap-3 text-[13px] font-bold text-brand-dark">
                  {latest.recording_url && <span className="inline-flex items-center gap-1"><Icon name="play_circle" />Recording</span>}
                  {(latest.slides_path || latest.slides_url) && <span>Slides</span>}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
                  <Link href={`/portal/sessions/${latest.id}`} className="btn-primary">
                    {opened.has(latest.id) ? "Watch again" : "Watch now"}
                  </Link>
                  {allSessions.length > 1 && (
                    <Link href="/portal/sessions" className="text-sm font-bold text-brand-dark hover:underline">
                      All {allSessions.length} sessions →
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-3 text-[15px] text-muted">Recordings and slides from live sessions will appear here.</p>
            )}
          </section>

          <section className="panel p-5 sm:p-6">
            <h2 className="text-lg">{upcoming.length ? "Coming up" : "My file"}</h2>
            {upcoming.length ? (
              <ul className="mt-3 divide-y divide-line">
                {upcoming.map((u) => (
                  <li key={u.k} className="flex items-center gap-3 py-2.5">
                    <span className="w-20 shrink-0 text-[13px] font-extrabold uppercase text-brand-dark">{formatDay(u.date)}</span>
                    <span className="text-[15px]">{stepTitle(u.k)} opens</span>
                  </li>
                ))}
                <li className="py-2.5 text-[14px] text-muted">Live webinar every Monday. Recordings go up under Sessions.</li>
              </ul>
            ) : (
              <>
                <p className="mt-3 text-[15px]">
                  <span className="inline-flex items-center gap-1 font-bold text-brand-dark"><Icon name="checkCircle" />Approved.</span> Your candidate file has been verified by the WDNI team.
                </p>
                {entry.review_note ? <p className="mt-2 whitespace-pre-line text-[15px] text-muted">{entry.review_note as string}</p> : null}
                <Link href="/portal/file" className="btn-secondary mt-4">View my file</Link>
              </>
            )}
          </section>

          {upcoming.length > 0 && (
            <section className="panel p-5 sm:p-6">
              <h2 className="text-lg">My file</h2>
              <p className="mt-3 text-[15px]"><span className="inline-flex items-center gap-1 font-bold text-brand-dark"><Icon name="checkCircle" />Approved.</span> Verified by the WDNI team.</p>
              {entry.review_note ? <p className="mt-2 whitespace-pre-line text-[15px] text-muted">{entry.review_note as string}</p> : null}
              <Link href="/portal/file" className="btn-secondary mt-4">View my file</Link>
              {pre && !preOpen && (
                <p className="mt-3 text-[14px] text-muted">
                  Pre-training documents: <strong className="text-ink">{pre.status === "verified" ? "verified" : "submitted, being reviewed"}</strong>
                </p>
              )}
            </section>
          )}

          <section className="panel p-5 sm:p-6 lg:hidden">
            <h2 className="text-lg">Need help?</h2>
            <ul className="mt-3 space-y-1.5 text-[15px]">
              <li>Email <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold text-brand-dark underline [overflow-wrap:anywhere]">{CONTACT_EMAIL}</a></li>
              <li>Call <a href={`tel:${CONTACT_PHONE.replace(/\s/g, "")}`} className="font-bold text-brand-dark underline">{CONTACT_PHONE}</a></li>
              <li>WhatsApp <a href={`https://wa.me/${CONTACT_WHATSAPP.replace(/\D/g, "")}`} className="font-bold text-brand-dark underline">{CONTACT_WHATSAPP}</a></li>
            </ul>
          </section>
        </div>
      </main>
    </PortalShell>
  );
}
