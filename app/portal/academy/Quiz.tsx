"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import type { QuizQuestion, StepKey } from "@/lib/academy/content";
import { submitQuiz, type QuizState } from "./actions";

const LETTERS = ["A", "B", "C"];

export function Quiz({
  step,
  questions,
  latest,
}: {
  step: StepKey;
  questions: QuizQuestion[];
  latest: { score: number; attempts: number; safetyMisses: number } | null;
}) {
  const [state, action, pending] = useActionState<QuizState, FormData>(submitQuiz.bind(null, step), null);
  const [retaking, setRetaking] = useState(false);
  const showResult = Boolean(state?.result) && !retaking;

  useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.result) {
      setRetaking(false);
      const { score, total } = state.result;
      toast.success(`You scored ${score} out of ${total}`, {
        description: score === total ? "Excellent work!" : "Read the explanations below, then try again if you like.",
      });
      document.getElementById(`quiz-${step}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [state, step]);

  if (showResult && state?.result && state.picked) {
    const { result, picked } = state;
    return (
      <div className="space-y-4">
        <div className={`rounded-lg px-5 py-4 ${result.score === result.total ? "bg-brand-50" : "bg-accent-soft"}`}>
          <p className="text-2xl font-extrabold">
            {result.score} / {result.total}
          </p>
          {result.safetyMisses.length > 0 && (
            <p className="mt-1 text-[15px] font-semibold text-orange-800">
              Question {result.safetyMisses.join(" and ")} {result.safetyMisses.length > 1 ? "are" : "is"} about safety.
              Please read why, then retake the quiz. You need these right to complete the course.
            </p>
          )}
        </div>
        <ol className="space-y-4">
          {questions.map((q, i) => {
            const r = result.results[i];
            return (
              <li key={i} className={`rounded-lg border p-4 ${r.correct ? "border-brand-100" : "border-orange-300"}`}>
                <p className="font-bold">
                  {i + 1}. {q.q} {r.safety && <span className="ml-1 rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold uppercase text-orange-900">Safety</span>}
                </p>
                <p className={`mt-2 text-[15px] font-semibold ${r.correct ? "text-brand-dark" : "text-orange-800"}`}>
                  {r.correct ? "✓ Correct: " : `✗ You chose ${LETTERS[picked[i]]}. The answer is ${LETTERS[r.answer]}: `}
                  {q.options[r.answer]}
                </p>
                <p className="mt-1 text-[15px] text-muted">{r.why}</p>
              </li>
            );
          })}
        </ol>
        <button type="button" onClick={() => setRetaking(true)} className="btn-secondary">
          Retake quiz
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" key={retaking ? "retake" : "first"}>
      {latest && (
        <p className="rounded-lg bg-mist px-4 py-3 text-[15px]">
          Your latest score: <strong>{latest.score} / 5</strong>
          {latest.attempts > 1 ? ` (${latest.attempts} attempts)` : ""}. You can retake it as many times as you like.
          {latest.safetyMisses > 0 && (
            <span className="block font-semibold text-orange-800">A safety question still needs a correct answer.</span>
          )}
        </p>
      )}
      {questions.map((q, i) => (
        <fieldset key={i}>
          <legend className="font-bold">
            {i + 1}. {q.q}
          </legend>
          <div className="mt-2 space-y-2">
            {q.options.map((o, j) => (
              <label key={j} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-white px-4 py-3 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-brand-50">
                <input type="radio" name={`q${i}`} value={j} required className="mt-1 accent-brand" />
                <span>
                  <strong className="mr-1">{LETTERS[j]}.</strong>
                  {o}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <button disabled={pending} className="btn-primary">
        {pending ? <Spinner label="Marking…" /> : "Submit answers"}
      </button>
    </form>
  );
}
