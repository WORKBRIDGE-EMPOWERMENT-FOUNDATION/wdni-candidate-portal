import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { CHAPTER_KEYS } from "@/lib/academy/content";
import { computeScore, isUnlocked, PROGRESS_COLUMNS, stepStatus, unlockDate, formatDay, type ProgressRow } from "@/lib/academy/progress";
import { getAcademySettings } from "@/lib/academy/server";
import { requireAdmin } from "@/lib/auth";
import { saveAcademySettings, togglePilot } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminAcademyPage() {
  const { supabase } = await requireAdmin();

  const [settings, { data: learners }, { data: progress, error }, { data: completions }] = await Promise.all([
    getAcademySettings(supabase),
    supabase.from("shortlist").select("id, full_name").eq("status", "approved").order("full_name"),
    supabase.from("academy_progress").select(PROGRESS_COLUMNS),
    supabase.from("academy_completion").select("shortlist_id, status"),
  ]);

  const rowsBy = new Map<string, ProgressRow[]>();
  for (const r of (progress ?? []) as ProgressRow[]) {
    const list = rowsBy.get(r.shortlist_id) ?? [];
    list.push(r);
    rowsBy.set(r.shortlist_id, list);
  }
  const completionBy = new Map((completions ?? []).map((c) => [c.shortlist_id as string, c.status as string]));
  const all = learners ?? [];
  const enrolled = settings.mode === "pilot" ? all.filter((l) => settings.pilot_ids.includes(l.id)) : all;
  const started = enrolled.filter((l) => rowsBy.has(l.id)).length;
  const meeting = enrolled.filter((l) => computeScore(rowsBy.get(l.id) ?? []).meetsStandard).length;
  const completed = enrolled.filter((l) => completionBy.get(l.id) === "completed").length;

  // The latest chapter that is open: "this week".
  const current = [...CHAPTER_KEYS].reverse().find((k) => isUnlocked(k, settings));
  const currentDone = current
    ? enrolled.filter((l) => stepStatus(current, (rowsBy.get(l.id) ?? []).find((r) => r.step === current), true) === "done").length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Beyond the Wheel Academy</h1>
        <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-muted">
          The six-week readiness course for approved candidates. Quizzes are marked automatically. Blueprint sections and
          reflections get full marks when submitted unless you set a score on a learner&apos;s page.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border-l-4 border-red-600 bg-red-50 px-5 py-4 text-[15px] text-red-900">
          Couldn&apos;t load the academy: {error.message}. Run supabase/migrations/2026-12-19-class-sessions.sql and then
          2026-12-22-academy.sql in the Supabase SQL editor.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <ActionForm action={saveAcademySettings} submitLabel="Save settings" className="panel h-fit space-y-4 p-5">
          <h2 className="text-lg">Settings</h2>
          <fieldset className="space-y-2">
            <legend className="field-label">Who can see the academy</legend>
            {[
              ["off", "Off", "Hidden from all candidates"],
              ["pilot", "Pilot", "Only learners you tick in the table (test it first)"],
              ["live", "Live", `All ${all.length} approved candidates`],
            ].map(([v, l, h]) => (
              <label key={v} className="flex cursor-pointer items-start gap-3 rounded-md border border-line px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-50">
                <input type="radio" name="mode" value={v} defaultChecked={settings.mode === v} className="mt-1 accent-brand" />
                <span>
                  <span className="block font-bold">{l}</span>
                  <span className="block text-[13px] text-muted">{h}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="start_date" className="field-label">Start date (week 1, a Monday)</label>
            <input id="start_date" name="start_date" type="date" defaultValue={settings.start_date ?? ""} className="input mt-1" />
            <p className="mt-1 text-[13px] text-muted">Orientation and Chapter 1 open on this date; each later chapter a week after; Week 6 on day 36.</p>
          </div>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="unlock_all" defaultChecked={settings.unlock_all} className="mt-1 accent-brand" />
            <span className="text-[15px]">
              <span className="font-bold">Open all chapters now</span>
              <span className="block text-[13px] text-muted">Self-paced: ignores the weekly schedule.</span>
            </span>
          </label>
          {settings.start_date && !settings.unlock_all && (
            <ul className="rounded-md bg-mist p-3 text-[13px] text-muted">
              {(["orientation", ...CHAPTER_KEYS, "final"] as const).map((k) => (
                <li key={k}>
                  {k === "orientation" ? "Orientation" : k === "final" ? "Week 6" : `Chapter ${k.slice(2)}`}: {formatDay(unlockDate(k, settings))}
                </li>
              ))}
            </ul>
          )}
        </ActionForm>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [settings.mode === "pilot" ? "Pilot learners" : "Enrolled", enrolled.length],
              ["Started", started],
              [current ? `Done Ch. ${current.slice(2)}` : "This week", current ? currentDone : "—"],
              ["Meet standard", meeting],
            ].map(([label, n]) => (
              <div key={String(label)} className="panel p-4">
                <p className="text-2xl font-extrabold">{n}</p>
                <p className="text-[13px] font-semibold text-muted">{label}</p>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-muted">
            Completed (marked by HR): {completed}. Mode: <strong>{settings.mode}</strong>.
          </p>

          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="border-b border-line text-[12px] uppercase tracking-wide text-muted">
                <tr>
                  {settings.mode === "pilot" && <th className="px-3 py-3">Pilot</th>}
                  <th className="px-3 py-3">Learner</th>
                  <th className="px-2 py-3">Orient.</th>
                  {CHAPTER_KEYS.map((k) => <th key={k} className="px-2 py-3">Ch {k.slice(2)}</th>)}
                  <th className="px-2 py-3">Wk 6</th>
                  <th className="px-2 py-3">Score</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {all.map((l) => {
                  const rows = rowsBy.get(l.id) ?? [];
                  const by = new Map(rows.map((r) => [r.step, r]));
                  const s = computeScore(rows);
                  const comp = completionBy.get(l.id);
                  const pilot = settings.pilot_ids.includes(l.id);
                  return (
                    <tr key={l.id} className="border-b border-line last:border-0 hover:bg-mist">
                      {settings.mode === "pilot" && (
                        <td className="px-3 py-2">
                          <form action={togglePilot.bind(null, l.id)}>
                            <button className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${pilot ? "bg-brand text-white" : "border border-line text-muted hover:border-brand"}`}>
                              {pilot ? "✓ Pilot" : "Add"}
                            </button>
                          </form>
                        </td>
                      )}
                      <td className="px-3 py-2">
                        <Link href={`/admin/academy/${l.id}`} className="font-bold text-brand-dark hover:underline">{l.full_name}</Link>
                      </td>
                      <td className="px-2 py-2">{by.get("orientation")?.checkpoint_submitted_at ? "✓" : "·"}</td>
                      {CHAPTER_KEYS.map((k) => {
                        const r = by.get(k);
                        if (!r) return <td key={k} className="px-2 py-2 text-muted">·</td>;
                        return (
                          <td key={k} className="px-2 py-2 whitespace-nowrap">
                            <span title="Quiz score">{r.quiz_submitted_at ? `${r.quiz_score}/5` : "–"}</span>
                            <span className="ml-1 text-[12px] text-muted" title="Blueprint · Reflection">
                              {r.checkpoint_submitted_at ? "B" : "b"}
                              {r.reflection_submitted_at ? "R" : "r"}
                            </span>
                            {r.quiz_safety_misses?.length ? <span title="Safety question wrong" className="ml-1 text-orange-600">⚠</span> : null}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2">{by.get("final")?.checkpoint_submitted_at ? "✓" : "·"}</td>
                      <td className="px-2 py-2 font-bold">{rows.length ? `${s.total}%` : "–"}</td>
                      <td className="px-3 py-2">
                        {comp === "completed" ? (
                          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-bold text-brand-dark">Completed</span>
                        ) : comp === "support" ? (
                          <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[12px] font-bold text-orange-800">Support</span>
                        ) : s.meetsStandard ? (
                          <span className="rounded-full bg-accent px-2.5 py-1 text-[12px] font-bold text-navy-950">Ready to confirm</span>
                        ) : rows.length ? (
                          <span className="text-[13px] text-muted">In progress</span>
                        ) : (
                          <span className="text-[13px] text-muted">Not started</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-muted">
            Chapter cells: quiz score, then B/b = blueprint submitted/not, R/r = reflection submitted/not. ⚠ = a safety question
            is still wrong on their latest attempt.
          </p>
        </div>
      </div>
    </div>
  );
}
