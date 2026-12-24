import { Icon } from "@/components/Icon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { CHAPTERS, FINAL, ORIENTATION, type Field, type StepKey } from "@/lib/academy/content";
import { computeScore, PROGRESS_COLUMNS, type ProgressRow } from "@/lib/academy/progress";
import { MAX_ATTEMPTS, questionText, quizPassed } from "@/lib/academy/answers";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/constants";
import { allowMoreAttempts, reviewStep, setCompletion } from "../actions";

export const dynamic = "force-dynamic";

function Answers({ fields, values }: { fields: Field[]; values: Record<string, string> | null }) {
  if (!values || !Object.keys(values).length) return <p className="text-[14px] text-muted">Nothing saved yet.</p>;
  return (
    <dl className="space-y-2 text-[15px]">
      {fields.filter((f) => values[f.key]).map((f) => (
        <div key={f.key}>
          <dt className="text-[13px] font-bold text-muted">{f.label}</dt>
          <dd className="whitespace-pre-line [overflow-wrap:anywhere]">{f.type === "check" ? <Icon name="check" className="h-4 w-4 text-brand" label="Ticked" /> : values[f.key]}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewForm({ id, step, row, reflection = true }: { id: string; step: StepKey; row: ProgressRow; reflection?: boolean }) {
  return (
    <ActionForm action={reviewStep.bind(null, id, step)} submitLabel="Save review" buttonClassName="btn-secondary"
      className="mt-4 space-y-3 rounded-lg bg-mist p-4">
      <div className="flex flex-wrap gap-4">
        <label className="text-[14px]">
          <span className="field-label block">Blueprint score (0–4)</span>
          <select name="hr_checkpoint_score" defaultValue={row.hr_checkpoint_score ?? "auto"} className="input mt-1 w-44">
            <option value="auto">Auto (4 if submitted)</option>
            {[4, 3, 2, 1, 0].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {reflection && (
          <label className="text-[14px]">
            <span className="field-label block">Reflection (0–2)</span>
            <select name="hr_reflection_score" defaultValue={row.hr_reflection_score ?? "auto"} className="input mt-1 w-44">
              <option value="auto">Auto (2 if submitted)</option>
              {[2, 1, 0].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      <label className="block">
        <span className="field-label">Feedback to the learner</span>
        <textarea name="hr_feedback" rows={2} defaultValue={row.hr_feedback ?? ""} className="input mt-1" placeholder="Shown on this chapter in their portal" />
      </label>
      <label className="flex items-start gap-2 text-[14px]">
        <input type="checkbox" name="reopen" className="mt-1 accent-brand" />
        <span>
          <span className="font-bold">Reopen for changes</span>
          <span className="block text-[13px] text-muted">
            Saving a review locks her quiz and answers for this part. Tick this to save your marks and feedback but let her edit and resubmit.
          </span>
        </span>
      </label>
      <p className="text-[12px] text-muted">
        {row.reviewed_at ? `Reviewed and locked ${formatDateTime(row.reviewed_at)}` : row.hr_feedback || row.hr_checkpoint_score != null ? "Open for changes (not locked)" : "Not reviewed yet"}
      </p>
    </ActionForm>
  );
}

export default async function AcademyLearnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();

  const [{ data: learner }, { data: progress }, { data: completion }, { data: attempts }] = await Promise.all([
    supabase.from("shortlist").select("id, full_name, status").eq("id", id).maybeSingle(),
    supabase.from("academy_progress").select(PROGRESS_COLUMNS).eq("shortlist_id", id),
    supabase.from("academy_completion").select("status, note, decided_at, decided_by").eq("shortlist_id", id).maybeSingle(),
    supabase.from("academy_quiz_attempts").select("step, score, created_at").eq("shortlist_id", id).order("created_at"),
  ]);
  if (!learner) notFound();
  const rows = (progress ?? []) as ProgressRow[];
  const by = new Map(rows.map((r) => [r.step, r]));
  const score = computeScore(rows);
  const attemptsBy = new Map<string, number[]>();
  for (const a of attempts ?? []) attemptsBy.set(a.step, [...(attemptsBy.get(a.step) ?? []), a.score]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <div>
          <Link href="/admin/academy" className="text-sm font-bold text-brand-dark hover:underline">← Academy</Link>
          <h1 className="mt-2 text-3xl">{learner.full_name}</h1>
          <p className="mt-1 text-[15px] text-muted">
            <Link href={`/admin/candidates/${id}`} className="underline">Candidate file</Link>
            {learner.status !== "approved" && <span className="ml-2 font-bold text-orange-800">Not approved: can&apos;t see the academy</span>}
          </p>
        </div>

        <section className="panel p-5">
          <h2 className="text-lg">Orientation</h2>
          <div className="mt-3"><Answers fields={ORIENTATION.fields} values={by.get("orientation")?.checkpoint ?? null} /></div>
        </section>

        {CHAPTERS.map((c) => {
          const r = by.get(c.key);
          const tries = attemptsBy.get(c.key) ?? [];
          return (
            <details key={c.key} open={Boolean(r)} className="panel p-5">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                <span className="text-lg font-extrabold">Chapter {c.week}: {c.title}</span>
                <span className="text-[13px] font-semibold text-muted">
                  {!r ? "Not started" : [
                    r.quiz_submitted_at ? `Quiz ${r.quiz_score}/5` : "No quiz",
                    r.checkpoint_submitted_at ? "Blueprint done" : "No blueprint",
                    r.reflection_submitted_at ? "Reflection done" : "No reflection",
                  ].join(" · ")}
                  {r?.quiz_safety_misses?.length ? <Icon name="alert" className="ml-1.5 h-4 w-4 align-[-3px] text-orange-600" label="Safety question wrong" /> : null}
                  {r?.reviewed_at ? " · reviewed" : ""}
                </span>
              </summary>
              {!r ? (
                <p className="mt-2 text-[14px] text-muted">Not started.</p>
              ) : (
                <>
                  <p className="mt-2 text-[15px]">
                    <strong>Quiz:</strong>{" "}
                    {r.quiz_submitted_at
                      ? `best ${r.quiz_score}/5 · ${quizPassed(r.quiz_score, r.quiz_safety_misses) ? "passed" : "not passed yet"} · ${r.quiz_attempts} of ${MAX_ATTEMPTS} attempts used`
                      : "not taken"}
                    {tries.length > 1 && <span className="text-muted"> · scores so far: {tries.join(", ")}</span>}
                    {r.quiz_safety_misses?.length ? (
                      <span className="mt-1 flex items-start gap-1.5 font-semibold text-orange-700"><Icon name="alert" className="mt-0.5 h-4 w-4" />Safety question wrong: {r.quiz_safety_misses.map(questionText).join(" · ")}</span>
                    ) : null}
                  </p>
                  {r.quiz_submitted_at && r.quiz_attempts >= MAX_ATTEMPTS && !quizPassed(r.quiz_score, r.quiz_safety_misses) && (
                    <ActionForm action={allowMoreAttempts.bind(null, id, c.key)} submitLabel="Allow more attempts" buttonClassName="btn-secondary"
                      className="mt-3 flex flex-wrap items-end gap-3 rounded-lg bg-mist p-3">
                      <label className="text-[14px]">
                        <span className="field-label">She has used all {MAX_ATTEMPTS} attempts without passing. Give her:</span>
                        <select name="extra" defaultValue="1" className="input mt-1 w-auto">
                          <option value="1">1 more attempt</option>
                          <option value="2">2 more attempts</option>
                          <option value={MAX_ATTEMPTS}>{MAX_ATTEMPTS} more attempts</option>
                        </select>
                      </label>
                    </ActionForm>
                  )}
                  <h3 className="mt-4 text-[15px] font-extrabold">{c.checkpoint.title} {r.checkpoint_submitted_at ? <Icon name="checkCircle" className="ml-1 h-4 w-4 align-[-3px] text-brand" label="Submitted" /> : <span className="text-muted">(draft)</span>}</h3>
                  <div className="mt-2"><Answers fields={c.checkpoint.fields} values={r.checkpoint} /></div>
                  <h3 className="mt-4 text-[15px] font-extrabold">Reflection {r.reflection_submitted_at ? <Icon name="checkCircle" className="ml-1 h-4 w-4 align-[-3px] text-brand" label="Submitted" /> : null}</h3>
                  <p className="mt-1 text-[13px] text-muted">{c.reflection}</p>
                  <p className="mt-1 whitespace-pre-line text-[15px]">{r.reflection || <span className="text-muted">Not written yet.</span>}</p>
                  <ReviewForm id={id} step={c.key} row={r} />
                </>
              )}
            </details>
          );
        })}

        <section className="panel p-5">
          <h2 className="text-lg">Week 6: final blueprint</h2>
          <div className="mt-3"><Answers fields={FINAL.fields} values={by.get("final")?.checkpoint ?? null} /></div>
          {by.get("final") && <ReviewForm id={id} step="final" row={by.get("final")!} reflection={false} />}
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:h-fit">
        <div className="panel p-5">
          <p className="text-4xl font-extrabold">{score.total}%</p>
          <p className="text-[13px] text-muted">Quizzes {score.quizPts}/40 · Blueprint {score.checkpointPts}/40 · Reflections {score.reflectionPts}/20</p>
          <ul className="mt-4 space-y-1.5 text-[14px]">
            {[
              [score.gate.score, "70% or more overall"],
              [score.gate.quizzes, `All 5 quizzes taken (${score.quizzesDone})`],
              [score.gate.sections, `All 5 blueprint sections (${score.sectionsDone})`],
              [score.gate.final, "Final blueprint + reflection"],
              [score.gate.safety, score.safetyOpen.length ? `Safety wrong in Ch ${score.safetyOpen.map((k) => k.slice(2)).join(", ")}` : "Safety questions correct"],
            ].map(([ok, label]) => (
              <li key={String(label)} className={`flex items-center gap-2 ${ok ? "" : "text-orange-800"}`}><Icon name={ok ? "checkCircle" : "circle"} className={`h-4 w-4 ${ok ? "text-brand" : ""}`} />{label}</li>
            ))}
          </ul>
          <p className={`mt-3 text-[14px] font-bold ${score.meetsStandard ? "text-brand-dark" : "text-muted"}`}>
            {score.meetsStandard ? "Meets the completion standard" : "Doesn't meet the standard yet"}
          </p>
          {score.unreviewed > 0 && (
            <p className="mt-2 flex items-start gap-1.5 rounded-md bg-orange-50 px-3 py-2 text-[13px] font-semibold text-orange-900">
              <Icon name="alert" className="mt-0.5 h-4 w-4" />
              {score.unreviewed} {score.unreviewed === 1 ? "chapter hasn't" : "chapters haven't"} been reviewed. Unreviewed blueprint
              and reflection marks count as full, so review them before marking complete.
            </p>
          )}
        </div>

        {completion?.status === "completed" && (
          <Link href={`/admin/academy/${id}/certificate`} className="btn-secondary w-full">View certificate</Link>
        )}
        <ActionForm action={setCompletion.bind(null, id)} submitLabel="Save decision" className="panel space-y-3 p-5">
          <h2 className="text-lg">Completion</h2>
          {completion && (
            <p className="text-[13px] text-muted">
              Currently <strong>{completion.status === "completed" ? "Completed" : "Support needed"}</strong>, {formatDateTime(completion.decided_at)} by {completion.decided_by}
            </p>
          )}
          {[
            ["completed", "Completed", "Shows a congratulations message. The certificate appears on the cohort release date (Schedule & access)."],
            ["support", "Support / catch-up needed", "Shows your note to the learner"],
            ...(completion ? [["clear", "Clear decision", "Back to in progress"]] : []),
          ].map(([v, l, h]) => (
            <label key={v} className="flex cursor-pointer items-start gap-3 rounded-md border border-line px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-50">
              <input type="radio" name="status" value={v} defaultChecked={completion?.status === v} className="mt-1 accent-brand" />
              <span>
                <span className="block font-bold">{l}</span>
                <span className="block text-[13px] text-muted">{h}</span>
              </span>
            </label>
          ))}
          <textarea name="note" rows={3} defaultValue={completion?.note ?? ""} className="input" placeholder="Note to the learner (optional)" />
          <p className="text-[12px] text-muted">Course results are learning evidence only, not a selection decision for NITT training.</p>
        </ActionForm>
      </aside>
    </div>
  );
}
