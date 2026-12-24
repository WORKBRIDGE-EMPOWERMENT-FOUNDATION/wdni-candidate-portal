import { Icon } from "@/components/Icon";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PortalShell } from "@/components/PortalShell";
import {
  CHAPTERS,
  COURSE,
  FINAL,
  ORIENTATION,
  STEP_KEYS,
  chapterByKey,
  fieldsFor,
  isStepKey,
  stepTitle,
  type StepKey,
} from "@/lib/academy/content";
import { computeScore, formatDay, learnerAccess, quizLocked, type ProgressRow } from "@/lib/academy/progress";
import { chapterQuiz, MAX_ATTEMPTS, quizPassed, reviewAttempt } from "@/lib/academy/answers";
import { getLearner } from "@/lib/academy/server";
import { formatSessionDate } from "@/lib/sessions";
import { PRACTICE_BY_CHAPTER } from "@/lib/academy/practice";
import { AskTeam, ChapterFeedback } from "../ChapterExtras";
import { BudgetPractice, ScenarioPractice } from "../Practice";
import { Quiz } from "../Quiz";
import { ReadAloud } from "../ReadAloud";
import { StepForm } from "../StepForm";

export const dynamic = "force-dynamic";

function Feedback({ row }: { row: ProgressRow | undefined }) {
  if (!row?.hr_feedback) return null;
  return (
    <div className="rounded-lg border-l-4 border-accent-dark bg-accent-soft px-5 py-4 text-[15px]">
      <p className="font-bold">Feedback from the WDNI team</p>
      <p className="mt-1 whitespace-pre-line leading-relaxed">{row.hr_feedback}</p>
    </div>
  );
}

function PrivacyNote() {
  return <p className="flex gap-2 rounded-lg bg-mist px-4 py-3 text-[13px] text-muted"><Icon name="lock" className="mt-0.5 h-4 w-4" /><span>Only you and the WDNI team can see your answers. {COURSE.privacyRule}</span></p>;
}

function StepNav({ step }: { step: StepKey }) {
  const i = STEP_KEYS.indexOf(step);
  const prev = STEP_KEYS[i - 1];
  const next = STEP_KEYS[i + 1];
  return (
    <nav className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line pt-6" aria-label="Course steps">
      {prev ? <Link href={`/portal/academy/${prev}`} className="btn-secondary">← {stepTitle(prev)}</Link> : <span />}
      {next ? <Link href={`/portal/academy/${next}`} className="btn-secondary">{stepTitle(next)} →</Link> : <Link href="/portal/academy" className="btn-secondary">Course home</Link>}
    </nav>
  );
}

export default async function AcademyStepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (!isStepKey(step)) notFound();
  const { supabase, allowed, settings, rows } = await getLearner();
  if (!allowed) redirect("/portal/academy");

  const byStep = new Map(rows.map((r) => [r.step, r]));
  const row = byStep.get(step);

  const access = learnerAccess(step, settings, rows);
  if (!access.open) {
    return (
      <>
        <PortalShell approved academy>
        <main className="mx-auto max-w-xl px-6 py-20">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-mist text-muted"><Icon name="lock" className="h-7 w-7" /></span>
          <h1 className="mt-3 text-2xl">{stepTitle(step)} is locked</h1>
          {access.reason === "previous" ? (
            <>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                Each part of the course opens when you finish the one before it. Complete{" "}
                <strong className="text-ink">{stepTitle(access.needs)}</strong>
                {access.needs.startsWith("ch") ? ": the quiz, your blueprint section and the reflection" : ""}.
              </p>
              <Link href={`/portal/academy/${access.needs}`} className="btn-primary mt-6">Go to {stepTitle(access.needs)}</Link>
            </>
          ) : (
            <>
              <p className="mt-3 text-[15px] text-muted">{access.opens ? `It opens on ${formatDay(access.opens)}.` : "The start date will be announced soon."}</p>
              <Link href="/portal/academy" className="btn-primary mt-6">Back to the course</Link>
            </>
          )}
        </main>
        </PortalShell>
      </>
    );
  }

  const back = (
    <Link href="/portal/academy" className="text-sm font-bold text-brand-dark hover:underline">← Course home</Link>
  );

  // ---------- Orientation ----------
  if (step === "orientation") {
    return (
      <>
        <PortalShell approved academy>
        <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
          {back}
          <p className="mt-4 text-[13px] font-bold uppercase tracking-wide text-muted">Week 0</p>
          <h1 className="mt-1 text-3xl">{ORIENTATION.title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{ORIENTATION.intro}</p>
          <div className="panel mt-6 space-y-5 p-5 sm:p-6">
            <PrivacyNote />
            <StepForm step="orientation" part="checkpoint" fields={fieldsFor("orientation", "checkpoint")}
              initial={row?.checkpoint ?? {}} submitted={Boolean(row?.checkpoint_submitted_at)} submitLabel="Save my orientation" locked={Boolean(row?.reviewed_at)} />
          </div>
          <StepNav step={step} />
        </main>
        </PortalShell>
      </>
    );
  }

  // ---------- Week 6: final blueprint ----------
  if (step === "final") {
    const score = computeScore(rows);
    return (
      <>
        <PortalShell approved academy>
        <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
          {back}
          <p className="mt-4 text-[13px] font-bold uppercase tracking-wide text-muted">Week 6</p>
          <h1 className="mt-1 text-3xl">{FINAL.title.replace("Week 6: ", "")}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">{FINAL.intro}</p>

          <h2 className="mt-8 text-xl">Your blueprint</h2>
          <div className="mt-3 space-y-3">
            {CHAPTERS.map((c) => {
              const r = byStep.get(c.key);
              const values = r?.checkpoint ?? {};
              return (
                <section key={c.key} className="panel p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg">{c.checkpoint.title.replace("Blueprint section ", "")}</h3>
                    <Link href={`/portal/academy/${c.key}#blueprint`} className="text-sm font-bold text-brand-dark hover:underline">
                      {r?.checkpoint_submitted_at ? "Edit" : "Complete it"} →
                    </Link>
                  </div>
                  {r?.checkpoint_submitted_at ? (
                    <dl className="mt-3 space-y-2 text-[15px]">
                      {c.checkpoint.fields.filter((f) => values[f.key]).map((f) => (
                        <div key={f.key}>
                          <dt className="text-[13px] font-bold text-muted">{f.label}</dt>
                          <dd className="whitespace-pre-line">{f.type === "check" ? <span className="inline-flex items-center gap-1 text-brand-dark"><Icon name="check" />Done</span> : values[f.key]}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-2 text-[15px] font-semibold text-orange-800">Not submitted yet.</p>
                  )}
                </section>
              );
            })}
          </div>

          {score.safetyOpen.length > 0 && (
            <p className="mt-4 rounded-lg border-l-4 border-orange-500 bg-orange-50 px-5 py-4 text-[15px] text-orange-950">
              A safety question needs a correct answer in{" "}
              {score.safetyOpen.map((k, i) => (
                <span key={k}>
                  {i > 0 ? ", " : ""}
                  <Link href={`/portal/academy/${k}#quiz`} className="font-bold underline">Chapter {k.slice(2)}</Link>
                </span>
              ))}
              . Retake the quiz before you finish, or ask the team for another try if you’ve used all your attempts.
            </p>
          )}

          <h2 className="mt-8 text-xl">Final reflection and check</h2>
          <div className="panel mt-3 space-y-5 p-5 sm:p-6">
            <Feedback row={row} />
            <PrivacyNote />
            <StepForm step="final" part="checkpoint" fields={fieldsFor("final", "checkpoint")}
              initial={row?.checkpoint ?? {}} submitted={Boolean(row?.checkpoint_submitted_at)} submitLabel="Submit my blueprint" locked={Boolean(row?.reviewed_at)} />
          </div>
          <StepNav step={step} />
        </main>
        </PortalShell>
      </>
    );
  }

  // ---------- Chapters 1–5 ----------
  const c = chapterByKey(step)!;
  const [{ data: recordings }, { data: feedback }, { data: myQuestions }, { data: lastAttempt }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, title, held_on")
      .eq("academy_step", step)
      .eq("published", true)
      .order("held_on", { ascending: false }),
    supabase.from("academy_feedback").select("rating, comment").eq("step", step).maybeSingle(),
    supabase.from("academy_questions").select("id, question, answer, created_at").eq("step", step).order("created_at"),
    supabase.from("academy_quiz_attempts").select("question_ids, answers").eq("step", step).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  // Same five questions on every attempt. Answers are revealed once she passes or runs out of attempts.
  const attemptsUsed = row?.quiz_attempts ?? 0;
  const passed = Boolean(row?.quiz_submitted_at) && quizPassed(row?.quiz_score, row?.quiz_safety_misses);
  const locked = Boolean(row?.reviewed_at);
  const quizClosed = quizLocked(row);
  const finished = passed || attemptsUsed >= MAX_ATTEMPTS || quizClosed;
  const review = finished
    ? reviewAttempt(c.key, row?.quiz_question_ids ?? null, row?.quiz_answers ?? null, true)
    : reviewAttempt(c.key, lastAttempt?.question_ids ?? null, lastAttempt?.answers ?? null, false);
  const practice = PRACTICE_BY_CHAPTER[step];
  const readText = [
    `Chapter ${c.week}. ${c.title}.`,
    `By the end of this chapter you will ${c.outcome.charAt(0).toLowerCase() + c.outcome.slice(1)}`,
    ...c.sections.flatMap((sec) => [sec.heading + ".", ...sec.body]),
    `Think it through. ${c.scenario}`,
  ];

  const parts = [
    { id: "learn", label: "Learn", done: true },
    ...(practice ? [{ id: "practice", label: "Practise", done: false }] : []),
    { id: "quiz", label: "Quiz", done: Boolean(row?.quiz_submitted_at) },
    { id: "blueprint", label: "Blueprint", done: Boolean(row?.checkpoint_submitted_at) },
    { id: "reflection", label: "Reflect", done: Boolean(row?.reflection_submitted_at) },
  ];

  return (
    <>
      <PortalShell approved academy>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        {back}
        <p className="mt-4 text-[13px] font-bold uppercase tracking-wide text-muted">Week {c.week} · Chapter {c.week}</p>
        <h1 className="mt-1 text-3xl">{c.title}</h1>
        <p className="mt-3 rounded-lg bg-brand-50 px-4 py-3 text-[15px]">
          <strong>By the end of this chapter you will:</strong> {c.outcome.charAt(0).toLowerCase() + c.outcome.slice(1)}
        </p>
        {locked && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-navy-900 px-4 py-3 text-[15px] text-white">
            <Icon name="lock" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              The WDNI team approved this chapter on {formatDay(row!.reviewed_at!.slice(0, 10))}. Your
              {quizClosed ? " quiz, blueprint and reflection are" : " blueprint and reflection are"} now locked
              {quizClosed ? "" : " (your quiz stays open until you get the safety question right)"}, but you can keep reading the
              lessons and practising.
            </span>
          </p>
        )}
        {!locked && row?.changes_requested_at && (
          <a href="#blueprint" className="mt-3 flex items-start gap-2 rounded-lg border-l-4 border-orange-500 bg-orange-50 px-4 py-3 text-[15px] text-orange-950">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>The WDNI team has asked you to update this chapter.</strong> Read their feedback below, improve your answers
              and submit again.
            </span>
          </a>
        )}

        <nav aria-label="This chapter" className="sticky top-0 z-10 -mx-4 mt-6 flex gap-2 overflow-x-auto border-b border-line bg-mist/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-full sm:border sm:bg-white sm:px-2">
          {parts.map((p, i) => (
            <a key={p.id} href={`#${p.id}`} className="whitespace-nowrap rounded-full px-3 py-1.5 text-[14px] font-bold text-muted hover:bg-brand-50 hover:text-brand-dark">
              <span className="inline-flex items-center gap-1">{i > 0 && p.done ? <Icon name="check" className="h-3.5 w-3.5 text-brand" /> : `${i + 1}.`} {p.label}</span>
            </a>
          ))}
        </nav>

        <section id="learn" className="scroll-mt-16 pt-6">
          <div className="mb-5"><ReadAloud paragraphs={readText} /></div>
          {c.sections.map((s) => (
            <div key={s.heading} className="mb-6">
              <h2 className="text-xl">{s.heading}</h2>
              {s.body.map((p) => (
                <p key={p} className="mt-2 text-[16px] leading-relaxed">{p}</p>
              ))}
            </div>
          ))}
          <div className="rounded-lg border-l-4 border-brand bg-white px-5 py-4">
            <p className="font-bold text-brand-dark">Think it through</p>
            <p className="mt-1 text-[15px] leading-relaxed">{c.scenario}</p>
          </div>

          {(recordings ?? []).length > 0 ? (
            <div className="mt-6 space-y-2">
              <p className="font-bold">This week&apos;s webinar</p>
              {(recordings ?? []).map((r) => (
                <Link key={r.id} href={`/portal/sessions/${r.id}`} className="panel flex items-center justify-between gap-3 p-4 hover:border-brand">
                  <span>
                    <span className="flex items-center gap-1.5 font-bold"><Icon name="play_circle" className="h-5 w-5 text-brand" />{r.title}</span>
                    {r.held_on && <span className="text-[13px] text-muted">{formatSessionDate(r.held_on)}</span>}
                  </span>
                  <span className="text-sm font-bold text-brand-dark">Watch →</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-[14px] text-muted">
              Join this week&apos;s live webinar on Monday. The recording will appear here and under Sessions afterwards.
            </p>
          )}
          <p className="mt-4 text-[13px] text-muted">Extra practice: {c.resource}</p>
        </section>

        {practice && (
          <section id="practice" className="scroll-mt-16 pt-10">
            <h2 className="text-2xl">{practice === "budget" ? "Practice: budget and payments" : practice.title}</h2>
            <p className="mt-1 text-[13px] font-semibold text-muted">Just for practice: nothing here is saved or scored.</p>
            <div className="mt-4">
              {practice === "budget" ? <BudgetPractice /> : <ScenarioPractice practice={practice} />}
            </div>
          </section>
        )}

        <section id="quiz" className="scroll-mt-16 pt-10">
          <h2 className="text-2xl">Knowledge check</h2>
          <p className="mt-1 text-[15px] text-muted">
            Five questions, {MAX_ATTEMPTS} attempts. After each try you&apos;ll see what you got right and wrong; the correct
            answers appear once you pass (4 out of 5, with every safety question right) or use your last attempt. Your best score counts.
          </p>
          <div className="panel mt-4 p-5 sm:p-6">
            <Quiz
              step={step}
              questions={chapterQuiz(c.key)}
              attemptsUsed={attemptsUsed}
              maxAttempts={MAX_ATTEMPTS}
              best={row?.quiz_submitted_at ? { score: row.quiz_score ?? 0, safetyMisses: row.quiz_safety_misses?.length ?? 0 } : null}
              passed={passed}
              finished={finished}
              review={review}
              locked={quizClosed}
            />
          </div>
        </section>

        <section id="blueprint" className="scroll-mt-16 pt-10">
          <h2 className="text-2xl">{c.checkpoint.title}</h2>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">{c.checkpoint.intro}</p>
          <div className="panel mt-4 space-y-5 p-5 sm:p-6">
            <Feedback row={row} />
            <PrivacyNote />
            <StepForm step={step} part="checkpoint" fields={fieldsFor(step, "checkpoint")}
              initial={row?.checkpoint ?? {}} submitted={Boolean(row?.checkpoint_submitted_at)} locked={locked} />
          </div>
        </section>

        <section id="reflection" className="scroll-mt-16 pt-10">
          <h2 className="text-2xl">Reflection</h2>
          <div className="panel mt-4 p-5 sm:p-6">
            <StepForm step={step} part="reflection" fields={fieldsFor(step, "reflection")}
              initial={row?.reflection ? { text: row.reflection } : {}} submitted={Boolean(row?.reflection_submitted_at)}
              submitLabel="Submit reflection" locked={locked} />
          </div>
        </section>

        <section id="help" className="scroll-mt-16 pt-10">
          <h2 className="text-2xl">Questions and feedback</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="panel p-5"><AskTeam step={step} questions={myQuestions ?? []} /></div>
            <div className="panel p-5"><ChapterFeedback step={step} rating={feedback?.rating ?? null} comment={feedback?.comment ?? null} /></div>
          </div>
        </section>

        <StepNav step={step} />
      </main>
        </PortalShell>
    </>
  );
}
