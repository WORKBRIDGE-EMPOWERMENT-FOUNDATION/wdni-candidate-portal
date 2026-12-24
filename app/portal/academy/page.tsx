import { Icon, type IconName } from "@/components/Icon";
import Link from "next/link";
import { PortalShell } from "@/components/PortalShell";
import { CONTACT_EMAIL } from "@/lib/constants";
import { CHAPTERS, COURSE, ORIENTATION, STEP_KEYS, stepTitle, WEEKLY_RHYTHM, type StepKey } from "@/lib/academy/content";
import { certificatesReleased, computeScore, formatDay, learnerAccess, stepStatus, unlockDate, type StepStatus } from "@/lib/academy/progress";
import { getLearner } from "@/lib/academy/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Academy | WDNI candidate portal" };

const BADGES: { step: StepKey; icon: IconName; label: string }[] = [
  { step: "ch1", icon: "compass", label: "Professional mindset" },
  { step: "ch2", icon: "smartphone", label: "Digital & AI" },
  { step: "ch3", icon: "bus", label: "Transport operations" },
  { step: "ch4", icon: "wallet", label: "Money smart" },
  { step: "ch5", icon: "shield", label: "Safety & professionalism" },
  { step: "final", icon: "flag", label: "Readiness blueprint" },
];

const STATUS_CHIP: Record<StepStatus, { label: string; cls: string }> = {
  locked: { label: "Locked", cls: "bg-mist text-muted" },
  not_started: { label: "Start", cls: "bg-accent text-navy-950" },
  in_progress: { label: "In progress", cls: "bg-accent-soft text-navy-950" },
  done: { label: "Done", cls: "bg-brand-50 text-brand-dark" },
};

function stepMeta(step: StepKey) {
  if (step === "orientation") return { week: "Week 0", title: ORIENTATION.title.replace("Before Chapter 1: ", ""), sub: "Self-check, learning agreement and your goal" };
  if (step === "final") return { week: "Week 6", title: "Personal Driver Readiness Blueprint", sub: "Final reflection, catch-up and completion" };
  const c = CHAPTERS.find((x) => x.key === step)!;
  return { week: `Week ${c.week}`, title: `Chapter ${c.week}: ${c.title}`, sub: c.checkpoint.title.replace(/^Blueprint section \d: /, "Blueprint: ") };
}

export default async function AcademyPage() {
  const { status, allowed, settings, rows, completion } = await getLearner();
  const approved = status === "approved";

  if (!allowed) {
    return (
      <>
        <PortalShell approved={approved} academy={false}>
        <main className="mx-auto max-w-xl px-6 py-20">
          <h1 className="text-2xl">{approved ? "The academy opens soon" : "The academy is for approved candidates"}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            {approved
              ? "The Beyond the Wheel Readiness Academy isn't open yet. We'll email you when it starts."
              : "Once your candidate file has been approved, you'll be able to take the Beyond the Wheel Readiness Academy here."}{" "}
            Questions? Email {CONTACT_EMAIL}.
          </p>
          <Link href="/portal" className="btn-primary mt-6">Go to my file</Link>
        </main>
        </PortalShell>
      </>
    );
  }

  const byStep = new Map(rows.map((r) => [r.step, r]));
  const statuses = STEP_KEYS.map((k) => {
    const access = learnerAccess(k, settings, rows);
    const own = stepStatus(k, byStep.get(k), true);
    // Work finished earlier stays "done" even if the step is now behind a lock.
    return { k, access, s: access.open || own === "done" ? own : ("locked" as const) };
  });
  const done = statuses.filter((x) => x.s === "done").length;
  const next = statuses.find((x) => x.s === "in_progress" || x.s === "not_started");
  const score = computeScore(rows);
  const notStarted = !settings.unlock_all && !settings.start_date;

  return (
    <>
      <PortalShell approved academy>
      <main className="pb-16">
        <section className="bg-navy-900 text-white">
          <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
            <p className="text-[13px] font-extrabold uppercase tracking-wider text-accent">{COURSE.name}</p>
            <h1 className="mt-1 text-3xl sm:text-4xl">{COURSE.title}</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-white/80">{COURSE.tagline}</p>
            <p className="mt-1 text-[15px] text-white/70">6 weeks · 5 chapters + final readiness week · about 2–3 hours a week</p>

            <div className="mt-6 max-w-md">
              <div className="flex justify-between text-[13px] font-bold text-white/80">
                <span>Your progress</span>
                <span>{done} of {STEP_KEYS.length} steps</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={STEP_KEYS.length} aria-valuenow={done}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${(done / STEP_KEYS.length) * 100}%` }} />
              </div>
            </div>
            {next && (
              <Link href={`/portal/academy/${next.k}`} className="btn-accent mt-6">
                {next.s === "in_progress" ? "Continue" : done === 0 ? "Start the course" : "Next step"}: {stepMeta(next.k).week}
              </Link>
            )}
          </div>
        </section>

        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          {completion?.status === "completed" && (
            <div className="mt-6 rounded-lg border-l-4 border-brand bg-brand-50 px-5 py-4 text-[15px]">
              <p className="font-bold">Congratulations: you have completed the academy</p>
              <p className="mt-1 leading-relaxed">
                Your completion recognises your participation and readiness learning. We will keep you updated on the planned
                professional training through official channels.
              </p>
              {certificatesReleased(settings) ? (
                <Link href="/portal/academy/certificate" className="btn-primary mt-3">View your certificate</Link>
              ) : (
                <p className="mt-2 font-semibold">
                  Certificates are issued to the whole cohort together
                  {settings.certificates_from ? ` on ${formatDay(settings.certificates_from)}` : " at the end of the course"}. We&apos;ll let you know when yours is ready.
                </p>
              )}
            </div>
          )}
          {completion?.status === "support" && (
            <div className="mt-6 rounded-lg border-l-4 border-accent-dark bg-accent-soft px-5 py-4 text-[15px]">
              <p className="font-bold">The team will help you finish</p>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{completion.note || "Some parts still need work. Check the feedback on each chapter."}</p>
            </div>
          )}
          {notStarted && (
            <p className="mt-6 rounded-lg bg-accent-soft px-5 py-4 text-[15px]">
              The start date hasn&apos;t been announced yet. You can read through what&apos;s coming below.
            </p>
          )}

          <section className="mt-8" aria-label="Your badges">
            <h2 className="text-xl">Your badges</h2>
            <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {BADGES.map((b) => {
                const earned = statuses.find((x) => x.k === b.step)?.s === "done";
                return (
                  <li key={b.step} title={earned ? `Earned: ${b.label}` : `Finish ${b.label} to earn this badge`}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center ${earned ? "border-accent-dark bg-accent-soft" : "border-line bg-white"}`}>
                    <span aria-hidden className={`grid h-12 w-12 place-items-center rounded-full ${earned ? "bg-accent text-navy-950" : "bg-mist text-muted/60"}`}><Icon name={b.icon} className="h-6 w-6" /></span>
                    <span className={`text-[12px] font-bold leading-tight ${earned ? "text-ink" : "text-muted"}`}>{b.label}</span>
                    <span className="sr-only">{earned ? "earned" : "not earned yet"}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <h2 className="mt-8 text-xl">Your 6-week journey</h2>
          <ol className="mt-4 space-y-3">
            {statuses.map(({ k, s, access }) => {
              const meta = stepMeta(k);
              const row = byStep.get(k);
              const chip = STATUS_CHIP[s];
              const opens = unlockDate(k, settings);
              const isChapter = k.startsWith("ch");
              const inner = (
                <div className="flex items-start gap-4">
                  <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${s === "done" ? "bg-brand text-white" : s === "locked" ? "bg-mist text-muted" : "bg-navy-900 text-white"}`}>
                    {s === "done" ? <Icon name="check" className="h-4 w-4" label="Done" /> : s === "locked" ? <Icon name="lock" className="h-4 w-4" label="Locked" /> : k === "orientation" ? "0" : k === "final" ? "6" : k.slice(2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-bold uppercase tracking-wide text-muted">{meta.week}</p>
                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[13px] font-bold ${chip.cls}`}>
                        {s === "locked" && <Icon name="lock" className="h-3.5 w-3.5" />}
                        {s === "locked"
                          ? !access.open && access.reason === "previous" ? "Locked" : opens ? `Opens ${formatDay(opens)}` : "Coming soon"
                          : s === "done" ? <span className="inline-flex items-center gap-1"><Icon name="check" className="h-3.5 w-3.5" />Done</span> : chip.label}
                      </span>
                    </div>
                    <p className="mt-0.5 font-display text-[17px] font-extrabold leading-snug">{meta.title}</p>
                    <p className="text-[14px] text-muted">{meta.sub}</p>
                    {s === "locked" && !access.open && access.reason === "previous" && (
                      <p className="mt-1 text-[13px] font-semibold text-muted">Finish {stepTitle(access.needs)} to unlock</p>
                    )}
                    {isChapter && s !== "locked" && (
                      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-muted">
                        <span className={row?.quiz_submitted_at ? "text-brand-dark" : ""}>
                          <Icon name={row?.quiz_submitted_at ? "checkCircle" : "circle"} className="mr-1 h-3.5 w-3.5 align-[-2px]" />{row?.quiz_submitted_at ? `Quiz ${row.quiz_score}/5` : "Quiz"}
                        </span>
                        <span className={row?.checkpoint_submitted_at ? "text-brand-dark" : ""}><Icon name={row?.checkpoint_submitted_at ? "checkCircle" : "circle"} className="mr-1 h-3.5 w-3.5 align-[-2px]" /> Blueprint</span>
                        <span className={row?.reflection_submitted_at ? "text-brand-dark" : ""}><Icon name={row?.reflection_submitted_at ? "checkCircle" : "circle"} className="mr-1 h-3.5 w-3.5 align-[-2px]" /> Reflection</span>
                        {row?.changes_requested_at && !row.reviewed_at ? (
                          <span className="inline-flex items-center gap-1 text-orange-800"><Icon name="alert" className="h-3.5 w-3.5" />Update requested</span>
                        ) : row?.reviewed_at ? (
                          <span className="inline-flex items-center gap-1 text-brand-dark"><Icon name="checkCircle" className="h-3.5 w-3.5" />Approved</span>
                        ) : row?.hr_feedback ? (
                          <span className="inline-flex items-center gap-1 text-accent-dark"><Icon name="alert" className="h-3.5 w-3.5" />Feedback from the team</span>
                        ) : null}
                      </p>
                    )}
                  </div>
                </div>
              );
              return (
                <li key={k}>
                  {s === "locked" ? (
                    <div className="panel p-4 opacity-75 sm:p-5">{inner}</div>
                  ) : (
                    <Link href={`/portal/academy/${k}`} className="panel block p-4 transition-colors hover:border-brand sm:p-5">
                      {inner}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <section className="panel p-5">
              <h2 className="text-lg">Each week</h2>
              <dl className="mt-3 space-y-2 text-[15px]">
                {WEEKLY_RHYTHM.map((r) => (
                  <div key={r.when}>
                    <dt className="font-bold">{r.when}</dt>
                    <dd className="text-muted">{r.what}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-[13px] text-muted">
                Each step unlocks when you finish the one before it.
              </p>
              <p className="mt-2 text-[13px] text-muted">
                Can&apos;t make a webinar? Recordings go up under <Link href="/portal/sessions" className="font-bold text-brand-dark underline">Sessions</Link>.
                If data, a device or accessibility is a challenge, email {CONTACT_EMAIL} for a low-data or assisted route.
              </p>
            </section>
            <section className="panel p-5">
              <h2 className="text-lg">To complete the course</h2>
              <ul className="mt-3 space-y-2 text-[15px]">
                {[
                  [score.gate.quizzes, `Take all five quizzes (${score.quizzesDone}/5)`],
                  [score.gate.sections, `Submit all five blueprint sections (${score.sectionsDone}/5)`],
                  [score.reflectionsDone === 5, `Write the five weekly reflections (${score.reflectionsDone}/5)`],
                  [score.gate.safety, "Get every safety question right (retakes allowed)"],
                  [score.gate.final, "Submit your final blueprint and reflection"],
                  [score.gate.score, `Reach 70% overall (now ${score.total}%)`],
                ].map(([ok, label]) => (
                  <li key={String(label)} className="flex gap-2">
                    <Icon name={ok ? "checkCircle" : "circle"} className={`mt-0.5 h-4 w-4 ${ok ? "text-brand" : "text-line"}`} label={ok ? "Done" : "Not yet"} />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-muted">
                Quizzes count for 40%, blueprint sections 40% and reflections 20%. Your score is private and is not a
                selection ranking.
              </p>
            </section>
          </div>

          <div className="mt-6 space-y-2 text-[13px] leading-relaxed text-muted">
            <p><strong className="text-ink">What completion means.</strong> {COURSE.completionMeaning}</p>
            <p><strong className="text-ink">Safety.</strong> {COURSE.safetyRule}</p>
            <p>{COURSE.disclaimer}</p>
          </div>
        </div>
      </main>
        </PortalShell>
    </>
  );
}
