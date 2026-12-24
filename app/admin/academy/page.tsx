import { Icon } from "@/components/Icon";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { paginate, Pagination } from "@/components/Pagination";
import { MAX_ATTEMPTS, ANSWERS, HINTS } from "@/lib/academy/answers";
import { CHAPTERS, CHAPTER_KEYS, FINAL, ORIENTATION, STEP_KEYS, type StepKey } from "@/lib/academy/content";
import {
  certificatesReleased, computeScore, reviewState, formatDay, isUnlocked, lagosToday, PROGRESS_COLUMNS, stepStatus, unlockDate, type ProgressRow, type StepStatus,
} from "@/lib/academy/progress";
import { getAcademySettings } from "@/lib/academy/server";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/constants";
import { answerQuestion, saveAcademySettings, saveCertificateRelease, togglePilot } from "./actions";

export const dynamic = "force-dynamic";

type Params = { tab?: string; q?: string; filter?: string; sort?: string; page?: string; size?: string };

const STEP_SHORT: Record<StepKey, string> = {
  orientation: "Orientation", ch1: "Ch 1", ch2: "Ch 2", ch3: "Ch 3", ch4: "Ch 4", ch5: "Ch 5", final: "Week 6",
};
const STEP_LONG: Record<StepKey, string> = {
  orientation: "Orientation",
  ...Object.fromEntries(CHAPTERS.map((c) => [c.key, `Ch ${c.week}: ${c.short}`])),
  final: "Week 6: Blueprint",
} as Record<StepKey, string>;

const MODE_PILL = {
  off: { label: "Off", cls: "bg-mist text-muted", text: "Hidden from candidates" },
  pilot: { label: "Pilot", cls: "bg-accent text-navy-950", text: "Only pilot learners can see it" },
  live: { label: "Live", cls: "bg-brand text-white", text: "Open to all approved candidates" },
};

function Dot({ on, warn, label }: { on: boolean; warn?: boolean; label: string }) {
  return (
    <span title={label} aria-label={label}
      className={`inline-block h-2.5 w-2.5 rounded-sm ${warn ? "bg-orange-500" : on ? "bg-brand" : "bg-line"}`} />
  );
}

export default async function AdminAcademyPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const tab = ["schedule", "content", "questions"].includes(params.tab ?? "") ? params.tab! : "learners";
  const { supabase } = await requireAdmin();

  const [settings, { data: learners }, { data: progress, error }, { data: completions }, { count: openQuestions }] = await Promise.all([
    getAcademySettings(supabase),
    supabase.from("shortlist").select("id, full_name").eq("status", "approved").order("full_name"),
    supabase.from("academy_progress").select(PROGRESS_COLUMNS),
    supabase.from("academy_completion").select("shortlist_id, status"),
    supabase.from("academy_questions").select("id", { count: "exact", head: true }).is("answered_at", null),
  ]);

  const mode = MODE_PILL[settings.mode];
  const all = learners ?? [];
  const today = lagosToday();
  const currentChapter = [...CHAPTER_KEYS].reverse().find((k) => isUnlocked(k, settings)) ?? null;
  const weekNo = currentChapter ? Number(currentChapter.slice(2)) : 0;

  const href = (change: Partial<Params>) => {
    const next = { ...params, page: undefined, ...change }; // any other change goes back to page 1
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v && !(k === "tab" && v === "learners")) u.set(k, v);
    const qs = u.toString();
    return qs ? `/admin/academy?${qs}` : "/admin/academy";
  };

  const header = (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl">Beyond the Wheel Academy</h1>
            <span className={`rounded-full px-3 py-1 text-[13px] font-extrabold ${mode.cls}`}>{mode.label}</span>
          </div>
          <p className="mt-1 text-[15px] text-muted">
            {mode.text}
            {settings.unlock_all ? " · all chapters open (self-paced)" : settings.start_date
              ? settings.start_date > today ? ` · starts ${formatDay(settings.start_date)}` : ` · week ${weekNo} of 6`
              : " · no start date yet"}
          </p>
        </div>
        <Link href={href({ tab: "schedule" })} className="btn-secondary">Schedule &amp; access</Link>
      </div>
      <nav aria-label="Academy sections" className="flex gap-1 border-b border-line">
        {[
          ["learners", "Learners"],
          ["schedule", "Schedule & access"],
          ["questions", "Questions & feedback"],
          ["content", "Course content & answer key"],
        ].map(([k, l]) => (
          <Link key={k} href={href({ tab: k, q: undefined, filter: undefined, sort: undefined })} aria-current={tab === k ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-3 py-2.5 text-[15px] font-bold ${tab === k ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {l}
            {k === "questions" && (openQuestions ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-accent px-1.5 text-[11px] font-extrabold text-navy-950">{openQuestions}</span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <div className="panel max-w-2xl p-6">
          <h2 className="text-xl">The academy database needs an update</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            The database said: <code className="rounded bg-mist px-1.5 py-0.5 text-[13px] text-ink">{error.message}</code>
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">In Supabase → SQL Editor, run these files from the project, in order, then reload this page:</p>
          <ol className="mt-3 list-decimal space-y-1 pl-6 font-mono text-[14px]">
            <li>supabase/migrations/2026-12-19-class-sessions.sql</li>
            <li>supabase/migrations/2026-12-22-academy.sql</li>
            <li>supabase/migrations/2026-12-22-academy-quiz-bank-fix.sql</li>
          </ol>
          <p className="mt-4 text-[13px] text-muted">Until then, candidates don&apos;t see the academy. You can still read the course on the “Course content” tab.</p>
        </div>
        {tab === "content" && <ContentTab />}
      </div>
    );
  }

  // ---------- Schedule & access ----------
  if (tab === "schedule") {
    const pilotNames = all.filter((l) => settings.pilot_ids.includes(l.id));
    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <ActionForm action={saveAcademySettings} submitLabel="Save settings" className="panel space-y-5 p-5 sm:p-6">
            <fieldset className="space-y-2">
              <legend className="field-label">Who can see the academy</legend>
              {(["off", "pilot", "live"] as const).map((v) => (
                <label key={v} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-4 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-50">
                  <input type="radio" name="mode" value={v} defaultChecked={settings.mode === v} className="mt-1 accent-brand" />
                  <span>
                    <span className="block font-bold">{MODE_PILL[v].label}</span>
                    <span className="block text-[13px] text-muted">
                      {v === "off" ? "Hidden from all candidates." : v === "pilot"
                        ? `Only the learners on the pilot list (${pilotNames.length}). Use this to test with a few people first.`
                        : `All ${all.length} approved candidates.`}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div>
              <label htmlFor="start_date" className="field-label">Start date</label>
              <p className="text-[13px] text-muted">Pick a Monday. Orientation and Chapter 1 open that day, then one chapter each Monday.</p>
              <input id="start_date" name="start_date" type="date" defaultValue={settings.start_date ?? ""} className="input mt-1 max-w-xs" />
            </div>
            <label className="flex items-start gap-3 rounded-lg bg-mist p-4">
              <input type="checkbox" name="unlock_all" defaultChecked={settings.unlock_all} className="mt-1 accent-brand" />
              <span>
                <span className="block font-bold">Open all chapters now (self-paced)</span>
                <span className="block text-[13px] text-muted">Ignores the weekly schedule. Useful for catch-up or for the pilot group.</span>
              </span>
            </label>
          </ActionForm>

          <div className="space-y-6">
            <ActionForm action={saveCertificateRelease} submitLabel="Save release date" buttonClassName="btn-secondary" className="panel space-y-3 p-5 sm:p-6">
              <h2 className="text-lg">Certificates</h2>
              <p className="text-[14px] text-muted">
                Certificates go to the whole cohort together. Learners you mark complete see a “certificates are issued together”
                message until this date, then their certificate. Leave it empty to hold them with no date announced.
              </p>
              <p className="text-[14px] font-semibold">
                {certificatesReleased(settings)
                  ? `Released: learners marked complete can see their certificates (since ${formatDay(settings.certificates_from)}).`
                  : settings.certificates_from
                    ? `Held until ${formatDay(settings.certificates_from)}.`
                    : "Held: no release date set."}
              </p>
              <label className="block">
                <span className="field-label">Release date</span>
                <input name="certificates_from" type="date" defaultValue={settings.certificates_from ?? ""} className="input mt-1 max-w-xs" />
              </label>
            </ActionForm>
            <section className="panel p-5 sm:p-6">
              <h2 className="text-lg">Schedule</h2>
              {!settings.start_date && !settings.unlock_all ? (
                <p className="mt-2 text-[15px] text-muted">Set a start date to see when each part opens.</p>
              ) : (
                <ol className="mt-3 space-y-0">
                  {STEP_KEYS.map((k) => {
                    const open = isUnlocked(k, settings);
                    const d = unlockDate(k, settings);
                    return (
                      <li key={k} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${open ? "bg-brand" : "bg-line"}`} />
                        <span className="flex-1 text-[15px] font-semibold">{STEP_LONG[k]}</span>
                        <span className={`text-[13px] font-bold ${open ? "text-brand-dark" : "text-muted"}`}>
                          {settings.unlock_all ? "Open" : open ? `Open since ${formatDay(d)}` : `Opens ${formatDay(d)}`}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="panel p-5 sm:p-6">
              <h2 className="text-lg">Pilot list ({pilotNames.length})</h2>
              <p className="mt-1 text-[13px] text-muted">
                Used only in Pilot mode. Add people from the <Link href={href({ tab: "learners" })} className="font-bold text-brand-dark underline">Learners</Link> tab.
              </p>
              {pilotNames.length > 0 && (
                <ul className="mt-3 divide-y divide-line">
                  {pilotNames.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-[15px] font-semibold">{l.full_name}</span>
                      <form action={togglePilot.bind(null, l.id)}>
                        <button className="text-[13px] font-bold text-red-800 hover:underline">Remove</button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Questions & feedback ----------
  if (tab === "questions") {
    const [{ data: questions }, { data: feedback }] = await Promise.all([
      supabase.from("academy_questions").select("id, shortlist_id, step, question, answer, answered_at, answered_by, created_at, shortlist(full_name)")
        .order("created_at", { ascending: false }).limit(300),
      supabase.from("academy_feedback").select("shortlist_id, step, rating, comment, updated_at, shortlist(full_name)").order("updated_at", { ascending: false }),
    ]);
    type Q = { id: number; shortlist_id: string; step: StepKey; question: string; answer: string | null; answered_at: string | null; answered_by: string | null; created_at: string; shortlist: { full_name: string } | { full_name: string }[] | null };
    type F = { shortlist_id: string; step: StepKey; rating: number; comment: string | null; updated_at: string; shortlist: { full_name: string } | { full_name: string }[] | null };
    const nameOf = (x: Q | F) => (Array.isArray(x.shortlist) ? x.shortlist[0]?.full_name : x.shortlist?.full_name) ?? "Learner";
    const qs = (questions ?? []) as Q[];
    const open = qs.filter((q) => !q.answered_at).reverse(); // oldest first
    const answered = qs.filter((q) => q.answered_at).slice(0, 30);
    const fb = (feedback ?? []) as F[];

    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section className="space-y-3">
            <h2 className="text-xl">Waiting for an answer ({open.length})</h2>
            {open.length === 0 && <p className="panel flex items-center gap-2 px-5 py-6 text-[15px] text-muted"><Icon name="checkCircle" className="h-5 w-5 text-brand" />No open questions. You&apos;re all caught up.</p>}
            {open.map((q) => (
              <div key={q.id} className="panel p-5">
                <p className="text-[13px] text-muted">
                  <Link href={`/admin/academy/${q.shortlist_id}`} className="font-bold text-brand-dark hover:underline">{nameOf(q)}</Link>
                  {" · "}{STEP_LONG[q.step] ?? q.step}{" · "}{formatDateTime(q.created_at)}
                </p>
                <p className="mt-2 whitespace-pre-line text-[15px]">{q.question}</p>
                <ActionForm action={answerQuestion.bind(null, q.id)} submitLabel="Send answer" buttonClassName="btn-primary" className="mt-3 space-y-2">
                  <textarea name="answer" rows={3} className="input" placeholder="Your answer (the learner sees it on that chapter)" aria-label="Answer" />
                </ActionForm>
              </div>
            ))}
            {answered.length > 0 && (
              <details className="panel p-5">
                <summary className="cursor-pointer font-bold">Recently answered ({answered.length})</summary>
                <ul className="mt-3 divide-y divide-line">
                  {answered.map((q) => (
                    <li key={q.id} className="py-3 text-[14px]">
                      <p className="text-muted"><strong className="text-ink">{nameOf(q)}</strong> · {STEP_LONG[q.step] ?? q.step}</p>
                      <p className="mt-1">{q.question}</p>
                      <p className="mt-1 border-l-4 border-brand pl-3 text-muted">{q.answer} <span className="text-[12px]">({q.answered_by})</span></p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl">Was this chapter helpful?</h2>
            <div className="panel divide-y divide-line">
              {STEP_KEYS.filter((k) => k.startsWith("ch")).map((k) => {
                const list = fb.filter((f) => f.step === k);
                const avg = list.length ? list.reduce((a, f) => a + f.rating, 0) / list.length : 0;
                return (
                  <div key={k} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="text-[14px] font-semibold">{STEP_LONG[k]}</span>
                    <span className="text-[14px]">
                      {list.length ? <span className="inline-flex items-center gap-1"><Icon name="star" filled className="h-4 w-4 text-accent-dark" /><strong>{avg.toFixed(1)}</strong><span className="text-muted"> / 5 · {list.length} rating{list.length === 1 ? "" : "s"}</span></span> : <span className="text-muted">No ratings</span>}
                    </span>
                  </div>
                );
              })}
            </div>
            <h3 className="pt-2 font-extrabold">Comments</h3>
            {fb.filter((f) => f.comment).length === 0 && <p className="text-[14px] text-muted">No comments yet.</p>}
            <ul className="space-y-2">
              {fb.filter((f) => f.comment).slice(0, 30).map((f) => (
                <li key={`${f.shortlist_id}-${f.step}`} className="panel p-3 text-[14px]">
                  <p className="flex flex-wrap items-center gap-2 text-muted">
                    <span className="inline-flex" aria-label={`${f.rating} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" filled={n <= f.rating} className={`h-3.5 w-3.5 ${n <= f.rating ? "text-accent-dark" : "text-line"}`} />)}</span>
                    {nameOf(f)} · {STEP_LONG[f.step] ?? f.step}
                  </p>
                  <p className="mt-1">{f.comment}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    );
  }

  // ---------- Course content ----------
  if (tab === "content") {
    return (
      <div className="space-y-6">
        {header}
        <ContentTab />
      </div>
    );
  }

  // ---------- Learners ----------
  const rowsBy = new Map<string, ProgressRow[]>();
  for (const r of (progress ?? []) as ProgressRow[]) rowsBy.set(r.shortlist_id, [...(rowsBy.get(r.shortlist_id) ?? []), r]);
  const completionBy = new Map((completions ?? []).map((c) => [c.shortlist_id as string, c.status as string]));
  const enrolledIds = new Set(settings.mode === "pilot" ? settings.pilot_ids : all.map((l) => l.id));

  const people = all.map((l) => {
    const rows = rowsBy.get(l.id) ?? [];
    const by = new Map(rows.map((r) => [r.step, r]));
    const statuses = Object.fromEntries(STEP_KEYS.map((k) => [k, stepStatus(k, by.get(k), true)])) as Record<StepKey, StepStatus>;
    const done = STEP_KEYS.filter((k) => statuses[k] === "done").length;
    const score = computeScore(rows);
    const waiting = STEP_KEYS.filter((k) => reviewState(k, by.get(k)) === "waiting");
    const sentBack = STEP_KEYS.filter((k) => reviewState(k, by.get(k)) === "changes");
    const lastActive = rows.reduce<string | null>((m, r) => (!m || r.updated_at > m ? r.updated_at : m), null);
    return { ...l, rows, by, statuses, done, score, waiting, sentBack, lastActive, completion: completionBy.get(l.id), enrolled: enrolledIds.has(l.id) };
  });
  const enrolled = people.filter((p) => p.enrolled);

  type Person = (typeof people)[number];
  const FILTERS: { key: string; label: string; test: (p: Person) => boolean }[] = [
    { key: "all", label: "All", test: () => true },
    { key: "not_started", label: "Not started", test: (p) => p.rows.length === 0 },
    ...(currentChapter
      ? [{ key: "behind", label: `Behind on Ch ${weekNo}`, test: (p: Person) => p.statuses[currentChapter] !== "done" }]
      : []),
    { key: "review", label: "Waiting for review", test: (p) => p.waiting.length > 0 },
    { key: "sent_back", label: "Sent back", test: (p) => p.sentBack.length > 0 },
    { key: "safety", label: "Safety flag", test: (p) => p.score.safetyOpen.length > 0 },
    { key: "ready", label: "Ready to confirm", test: (p) => p.score.meetsStandard && !p.completion && !p.waiting.length && !p.sentBack.length },
    { key: "completed", label: "Completed", test: (p) => p.completion === "completed" },
  ];
  const missingStep = params.filter?.startsWith("missing:") ? (params.filter.slice(8) as StepKey) : null;
  const activeFilter = missingStep && STEP_KEYS.includes(missingStep)
    ? { key: params.filter!, label: `Not done: ${STEP_LONG[missingStep]}`, test: (p: Person) => p.statuses[missingStep] !== "done" }
    : FILTERS.find((f) => f.key === params.filter) ?? FILTERS[0];

  const term = (params.q ?? "").trim().toLowerCase();
  const base = settings.mode === "pilot" && activeFilter.key === "all" ? people : enrolled;
  const filtered = base.filter((p) => activeFilter.test(p) && (!term || p.full_name.toLowerCase().includes(term)));
  const sort = ["progress", "score", "active"].includes(params.sort ?? "") ? params.sort! : "name";
  const shown = [...filtered].sort((a, b) =>
    sort === "progress" ? b.done - a.done || a.full_name.localeCompare(b.full_name)
      : sort === "score" ? b.score.total - a.score.total
      : sort === "active" ? (b.lastActive ?? "").localeCompare(a.lastActive ?? "")
      : a.full_name.localeCompare(b.full_name),
  );

  const started = enrolled.filter((p) => p.rows.length).length;
  const ready = enrolled.filter((p) => p.score.meetsStandard && !p.completion && !p.waiting.length && !p.sentBack.length).length;
  const toReview = enrolled.filter((p) => p.waiting.length > 0);
  const completed = enrolled.filter((p) => p.completion === "completed").length;
  const behind = currentChapter ? enrolled.filter((p) => p.statuses[currentChapter] !== "done") : [];
  const messageIds = shown.map((p) => p.id).join(",");
  const pg = paginate(shown, params.page, params.size);

  return (
    <div className="space-y-6">
      {header}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          [settings.mode === "pilot" ? "Pilot learners" : "Enrolled", enrolled.length, null],
          ["Started", started, enrolled.length ? `${Math.round((started / enrolled.length) * 100)}%` : null],
          [currentChapter ? `Done Ch ${weekNo} (this week)` : "This week", currentChapter ? enrolled.length - behind.length : "–", null],
          ["Waiting for review", toReview.length, toReview.length ? `${toReview.reduce((n, p) => n + p.waiting.length, 0)} parts` : null],
          ["Ready to confirm", ready, completed ? `${completed} completed` : null],
        ].map(([label, n, sub]) => (
          <div key={String(label)} className={`panel p-4 ${label === "Waiting for review" ? "col-span-2 md:col-span-1" : ""}`}>
            <p className="text-[13px] font-semibold text-muted">{label}</p>
            <p className="mt-1 text-3xl font-extrabold">{n}</p>
            {sub && <p className="text-[13px] text-muted">{sub}</p>}
          </div>
        ))}
      </div>

      <section className="panel p-5">
        <h2 className="text-lg">Progress by step</h2>
        <p className="mt-0.5 text-[13px] text-muted">How many {settings.mode === "pilot" ? "pilot learners" : "enrolled learners"} have finished each step. Click a step to see who hasn&apos;t.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {STEP_KEYS.map((k) => {
            const open = isUnlocked(k, settings);
            const n = enrolled.filter((p) => p.statuses[k] === "done").length;
            const pct = enrolled.length ? (n / enrolled.length) * 100 : 0;
            return (
              <Link key={k} href={href({ filter: `missing:${k}` })}
                className={`rounded-lg border p-3 transition-colors hover:border-brand ${activeFilter.key === `missing:${k}` ? "border-brand bg-brand-50" : "border-line"} ${open ? "" : "opacity-60"}`}>
                <p className="text-[13px] font-bold">{STEP_SHORT[k]}</p>
                <p className="mt-1 text-xl font-extrabold">{n}<span className="text-[13px] font-semibold text-muted">/{enrolled.length}</span></p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
                <p className="mt-1.5 text-[11px] font-semibold text-muted">{open ? "Open" : `Opens ${formatDay(unlockDate(k, settings))}`}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => {
            const n = enrolled.filter(f.test).length;
            return (
              <Link key={f.key} href={href({ filter: f.key === "all" ? undefined : f.key })}
                className={`rounded-full border px-3.5 py-1.5 text-[14px] font-bold ${activeFilter.key === f.key ? "border-brand bg-brand-50 text-brand-dark" : "border-line bg-white text-muted hover:text-ink"} ${f.key === "safety" && n ? "text-orange-800" : ""}`}>
                {f.label} <span className="font-normal">{n}</span>
              </Link>
            );
          })}
          {missingStep && (
            <Link href={href({ filter: undefined })} className="rounded-full border border-brand bg-brand-50 px-3.5 py-1.5 text-[14px] font-bold text-brand-dark">
              <span className="inline-flex items-center gap-1">{activeFilter.label}<Icon name="x" className="h-3.5 w-3.5" label="Clear filter" /></span>
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <form action="/admin/academy" className="flex flex-wrap items-center gap-2" role="search">
            {params.filter && <input type="hidden" name="filter" value={params.filter} />}
            {params.size && <input type="hidden" name="size" value={params.size} />}
            <input name="q" defaultValue={params.q ?? ""} placeholder="Search by name" aria-label="Search learners" className="input w-56 py-2" />
            <select name="sort" defaultValue={sort} aria-label="Sort" className="input w-auto py-2">
              <option value="name">Sort: name</option>
              <option value="progress">Sort: most progress</option>
              <option value="score">Sort: highest score</option>
              <option value="active">Sort: recently active</option>
            </select>
            <button className="btn-secondary py-2">Apply</button>
          </form>
          {shown.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[14px]">
              <span className="text-muted">Message these {shown.length}:</span>
              <Link href={`/admin/messages?ids=${messageIds}`} className="btn-secondary py-1.5">Email</Link>
              <Link href={`/admin/sms?ids=${messageIds}`} className="btn-secondary py-1.5">SMS</Link>
            </div>
          )}
        </div>

        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[14px]">
            <thead className="border-b border-line bg-mist/60 text-[12px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Learner</th>
                <th className="px-3 py-3">Progress</th>
                {STEP_KEYS.map((k) => <th key={k} className="px-2 py-3 text-center">{STEP_SHORT[k].replace("Orientation", "Orient.")}</th>)}
                <th className="px-3 py-3">Score</th>
                <th className="px-3 py-3">Status</th>
                {settings.mode === "pilot" && <th className="px-3 py-3">Pilot</th>}
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={12} className="px-4 py-10 text-center text-muted">
                  {settings.mode === "off" ? "The academy is off. Turn it on under Schedule & access." : "Nobody matches."}
                </td></tr>
              )}
              {pg.items.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-mist/60">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/academy/${p.id}`} className="font-bold text-brand-dark hover:underline">{p.full_name}</Link>
                    <span className="block text-[12px] text-muted">{p.lastActive ? `Active ${formatDateTime(p.lastActive)}` : "No activity yet"}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-mist"><div className="h-full bg-brand" style={{ width: `${(p.done / 7) * 100}%` }} /></div>
                      <span className="text-[12px] font-semibold text-muted">{p.done}/7</span>
                    </div>
                  </td>
                  {STEP_KEYS.map((k) => {
                    const r = p.by.get(k);
                    if (k === "orientation" || k === "final") {
                      return <td key={k} className="px-2 py-2.5 text-center">{r?.checkpoint_submitted_at ? <Icon name="checkCircle" className="h-4 w-4 text-brand" label="Done" /> : <Icon name="circle" className="h-4 w-4 text-line" label="Not done" />}</td>;
                    }
                    return (
                      <td key={k} className="px-2 py-2.5 text-center">
                        <span className="inline-flex gap-0.5 align-middle">
                          <Dot on={Boolean(r?.quiz_submitted_at)} warn={Boolean(r?.quiz_safety_misses?.length)} label={r?.quiz_submitted_at ? `Quiz ${r.quiz_score}/5${r.quiz_safety_misses?.length ? ", safety question wrong" : ""}` : "Quiz not taken"} />
                          <Dot on={Boolean(r?.checkpoint_submitted_at)} label={r?.checkpoint_submitted_at ? "Blueprint submitted" : "Blueprint not submitted"} />
                          <Dot on={Boolean(r?.reflection_submitted_at)} label={r?.reflection_submitted_at ? "Reflection submitted" : "Reflection not written"} />
                        </span>
                        {r?.quiz_submitted_at && <span className="block text-[11px] font-semibold text-muted">{r.quiz_score}/5</span>}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2.5 font-extrabold">{p.rows.length ? `${p.score.total}%` : "–"}</td>
                  <td className="px-3 py-2.5">
                    {p.completion === "completed" ? <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-bold text-brand-dark">Completed</span>
                      : p.completion === "support" ? <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[12px] font-bold text-orange-800">Support</span>
                      : p.waiting.length ? <Link href={`/admin/academy/${p.id}`} className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-bold text-ink hover:underline">Review {p.waiting.length} →</Link>
                      : p.sentBack.length ? <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[12px] font-bold text-orange-800">Sent back</span>
                      : p.score.meetsStandard ? <Link href={`/admin/academy/${p.id}`} className="rounded-full bg-accent px-2.5 py-1 text-[12px] font-bold text-navy-950">Confirm →</Link>
                      : p.score.safetyOpen.length ? <span className="inline-flex items-center gap-1 text-[12px] font-bold text-orange-700"><Icon name="alert" className="h-3.5 w-3.5" />Safety</span>
                      : <span className="text-[12px] text-muted">{p.rows.length ? "In progress" : "Not started"}</span>}
                  </td>
                  {settings.mode === "pilot" && (
                    <td className="px-3 py-2.5">
                      <form action={togglePilot.bind(null, p.id)}>
                        <button className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${p.enrolled ? "bg-brand text-white" : "border border-line text-muted hover:border-brand hover:text-ink"}`}>
                          {p.enrolled ? <span className="inline-flex items-center gap-1"><Icon name="check" className="h-3.5 w-3.5" />Pilot</span> : "+ Add"}
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination {...pg} hrefFor={(n) => href({ page: String(n) })} noun="learners" />
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
          <span>Chapter squares:</span>
          <span className="flex items-center gap-1"><Dot on label="" /> quiz · blueprint · reflection done</span>
          <span className="flex items-center gap-1"><Dot on={false} label="" /> not yet</span>
          <span className="flex items-center gap-1"><Dot on warn label="" /> safety question wrong</span>
          <span>Hover a square for details.</span>
        </p>
      </section>
    </div>
  );
}

/** Facilitator view of the course: what learners read, the blueprint tasks, and the quiz answer key. */
function ContentTab() {
  const LETTERS = ["A", "B", "C"];
  return (
    <div className="space-y-3">
      <p className="text-[15px] text-muted">
        What learners see, plus the answer key. The answer key is for the team only. Candidates see the correct answers only after they pass a quiz or use all their attempts.
      </p>
      <details className="panel p-5">
        <summary className="cursor-pointer text-lg font-extrabold">Week 0 · {ORIENTATION.title.replace("Before Chapter 1: ", "")}</summary>
        <p className="mt-3 text-[15px] text-muted">{ORIENTATION.intro}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">{ORIENTATION.fields.map((f) => <li key={f.key}>{f.label}</li>)}</ul>
      </details>
      {CHAPTERS.map((c) => (
        <details key={c.key} className="panel p-5">
          <summary className="cursor-pointer">
            <span className="text-lg font-extrabold">Week {c.week} · {c.title}</span>
            <span className="mt-0.5 block text-[14px] text-muted">{c.outcome}</span>
          </summary>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 text-[15px]">
              {c.sections.map((s) => (
                <div key={s.heading}>
                  <h3 className="font-extrabold">{s.heading}</h3>
                  {s.body.map((b) => <p key={b} className="mt-1 leading-relaxed">{b}</p>)}
                </div>
              ))}
              <p className="rounded-lg bg-brand-50 p-3"><strong>Think it through:</strong> {c.scenario}</p>
              <div>
                <h3 className="font-extrabold">{c.checkpoint.title}</h3>
                <ul className="mt-1 list-disc pl-5">{c.checkpoint.fields.map((f) => <li key={f.key}>{f.label}</li>)}</ul>
              </div>
              <p><strong>Reflection:</strong> {c.reflection}</p>
            </div>
            <div>
              <h3 className="font-extrabold">Quiz and answer key</h3>
              <p className="text-[13px] text-muted">
                The same five questions from the guide for everyone, {MAX_ATTEMPTS} attempts each, best score counts. Pass: 4 of 5 with every
                safety question right. Before that, wrong answers show a hint, not the answer.
              </p>
              <ol className="mt-2 space-y-3">
                {c.quiz.map((q, i) => {
                  const key = ANSWERS[q.id];
                  return (
                    <li key={i} className="rounded-lg border border-line p-3 text-[14px]">
                      <p className="font-bold">
                        {i + 1}. {q.q}
                        {key.safety && <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold uppercase text-orange-900">Safety</span>}
                      </p>
                      <ul className="mt-1.5 space-y-0.5">
                        {q.options.map((o, j) => (
                          <li key={j} className={j === key.answer ? "font-bold text-brand-dark" : "text-muted"}>
                            {j === key.answer ? <Icon name="check" className="mr-1 h-3.5 w-3.5 align-[-2px]" label="Correct answer" /> : <span className="mr-1 inline-block w-3.5" />}{LETTERS[j]}. {o}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-muted"><strong className="text-ink">Why:</strong> {key.why}</p>
                      {HINTS[q.id] && <p className="mt-1 text-muted"><strong className="text-ink">Hint</strong> (shown for a wrong answer before the answers are revealed): {HINTS[q.id]}</p>}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </details>
      ))}
      <details className="panel p-5">
        <summary className="cursor-pointer text-lg font-extrabold">Week 6 · Personal Driver Readiness Blueprint</summary>
        <p className="mt-3 text-[15px] text-muted">{FINAL.intro}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px]">{FINAL.fields.filter((f) => f.type !== "rating").map((f) => <li key={f.key}>{f.label}</li>)}</ul>
        <p className="mt-2 text-[14px] text-muted">Plus before/after 1–5 confidence ratings on five skills.</p>
      </details>
    </div>
  );
}
