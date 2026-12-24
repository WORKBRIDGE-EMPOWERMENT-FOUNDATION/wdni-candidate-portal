"use client";

import { Icon } from "@/components/Icon";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import type { QuizQuestion, StepKey } from "@/lib/academy/content";
import type { ReviewItem } from "@/lib/academy/answers";
import { submitQuiz, type QuizState } from "./actions";

const LETTERS = ["A", "B", "C"];

/**
 * The chapter quiz: the same five questions on every attempt, a limited number of attempts, and a
 * review after each one. Correct answers come from the server only once `finished` is true.
 */
export function Quiz({
  step,
  questions,
  attemptsUsed,
  maxAttempts,
  best,
  passed,
  finished,
  review,
  locked = false,
}: {
  step: StepKey;
  questions: QuizQuestion[];
  attemptsUsed: number;
  maxAttempts: number;
  best: { score: number; safetyMisses: number } | null;
  passed: boolean;
  finished: boolean;
  /** Finished: the best attempt with answers. Otherwise: the latest attempt, right/wrong and hints only. */
  review: ReviewItem[] | null;
  /** Chapter reviewed by HR: no more attempts. */
  locked?: boolean;
}) {
  const [state, action, pending] = useActionState<QuizState, FormData>(submitQuiz.bind(null, step), null);
  const [retaking, setRetaking] = useState(false);
  const left = Math.max(0, maxAttempts - attemptsUsed);

  useEffect(() => {
    if (state?.error) toast.error(state.error);
    if (state?.score !== undefined) {
      setRetaking(false);
      toast.success(`You scored ${state.score} out of ${state.total}`, {
        description: state.passed
          ? "You passed! The correct answers are below."
          : state.attemptsLeft
            ? `See what to review below. ${state.attemptsLeft} ${state.attemptsLeft === 1 ? "attempt" : "attempts"} left.`
            : "That was your last attempt. The correct answers are below.",
      });
      document.getElementById("quiz")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [state]);

  if (finished) {
    return (
      <div className="space-y-4">
        <div className={`rounded-lg px-5 py-4 ${passed ? "bg-brand-50" : "bg-accent-soft"}`}>
          <p className="flex items-center gap-2 text-lg font-extrabold">
            <Icon name={passed ? "checkCircle" : "flag"} className="h-5 w-5" />
            {passed ? "Passed" : locked ? "Quiz closed" : `All ${maxAttempts} attempts used`}
            <span className="font-bold text-muted">· best score {best?.score ?? 0} / {questions.length}</span>
          </p>
          {locked && !passed ? (
            <p className="mt-1 text-[15px] text-muted">The WDNI team has reviewed this chapter, so the quiz is closed. Here are the correct answers from your best attempt.</p>
          ) : !passed && (best?.safetyMisses ?? 0) > 0 ? (
            <p className="mt-1 text-[15px] font-semibold text-orange-800">
              A safety question is still wrong, and you need it right to complete the course. Read the answers below, then ask
              the team under “Questions and feedback” to give you another try.
            </p>
          ) : (
            <p className="mt-1 text-[15px] text-muted">
              {passed ? "Well done. " : "Your best score counts. "}Here are the correct answers and why, from your best attempt.
            </p>
          )}
        </div>
        {review && <ReviewList items={review} />}
        {!review && locked && !best && <p className="text-[15px] text-muted">You didn&apos;t take this quiz before the chapter was reviewed.</p>}
      </div>
    );
  }

  if (review && !retaking) {
    const score = review.filter((r) => r.correct).length;
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-mist px-5 py-4">
          <p className="text-lg font-extrabold">
            Attempt {attemptsUsed} of {maxAttempts}: {score} / {review.length}
          </p>
          <p className="mt-1 text-[15px] text-muted">
            {best && best.score > score ? `Your best so far is ${best.score} / ${review.length}. ` : ""}
            To pass you need 4 out of 5, with every safety question right. Read the hints, re-read the lesson, then try again.
            The correct answers appear once you pass or use your last attempt.
          </p>
        </div>
        <ReviewList items={review} />
        <button type="button" onClick={() => setRetaking(true)} className="btn-primary">
          Retake quiz ({left} {left === 1 ? "attempt" : "attempts"} left)
        </button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" key={attemptsUsed}>
      <p className="rounded-lg bg-mist px-4 py-3 text-[15px]">
        <strong>Attempt {attemptsUsed + 1} of {maxAttempts}.</strong>{" "}
        {left === 1 ? "This is your last attempt: the correct answers will be shown after it." : "Pass with 4 out of 5 and every safety question right."}
      </p>
      {questions.map((q, i) => (
        <fieldset key={q.id}>
          <legend className="font-bold">{i + 1}. {q.q}</legend>
          <div className="mt-2 space-y-2">
            {q.options.map((o, j) => (
              <label key={j} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-white px-4 py-3 text-[15px] has-[:checked]:border-brand has-[:checked]:bg-brand-50">
                <input type="radio" name={`q${i}`} value={j} required className="mt-1 accent-brand" />
                <span><strong className="mr-1">{LETTERS[j]}.</strong>{o}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <button disabled={pending} className="btn-primary">
          {pending ? <Spinner label="Marking…" /> : "Submit answers"}
        </button>
        {review && (
          <button type="button" onClick={() => setRetaking(false)} className="btn-secondary" disabled={pending}>
            Back to my last result
          </button>
        )}
      </div>
    </form>
  );
}

/** Udemy-style review: each question with her answer marked, then the answer and why (or a hint). */
function ReviewList({ items }: { items: ReviewItem[] }) {
  return (
    <ol className="space-y-4">
      {items.map((r, i) => (
        <li key={r.id} className={`rounded-lg border p-4 ${r.correct ? "border-brand-100" : "border-orange-300"}`}>
          <p className="font-bold">
            {i + 1}. {r.q}{" "}
            {r.safety && <span className="ml-1 rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold uppercase text-orange-900">Safety</span>}
          </p>
          <ul className="mt-3 space-y-1.5">
            {r.options.map((o, j) => {
              const mine = j === r.picked;
              const isAnswer = r.answer === j;
              const tone = isAnswer
                ? "border-brand bg-brand-50"
                : mine && !r.correct
                  ? "border-orange-400 bg-orange-50"
                  : mine
                    ? "border-brand bg-brand-50"
                    : "border-line";
              return (
                <li key={j} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[15px] ${tone}`}>
                  {mine ? (
                    <Icon name={r.correct ? "checkCircle" : "x"} className={`mt-0.5 h-4 w-4 ${r.correct ? "text-brand-dark" : "text-orange-700"}`} />
                  ) : isAnswer ? (
                    <Icon name="check" className="mt-0.5 h-4 w-4 text-brand-dark" />
                  ) : (
                    <span className="h-4 w-4 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1"><strong className="mr-1">{LETTERS[j]}.</strong>{o}</span>
                  {mine && <span className="shrink-0 text-[12px] font-bold uppercase text-muted">Your answer</span>}
                  {!mine && isAnswer && <span className="shrink-0 text-[12px] font-bold uppercase text-brand-dark">Correct answer</span>}
                </li>
              );
            })}
          </ul>
          <p className={`mt-2 text-[15px] font-semibold ${r.correct ? "text-brand-dark" : "text-orange-800"}`}>
            {r.correct ? "Correct" : "Incorrect"}
          </p>
          {r.why && <p className="mt-1 text-[15px] text-muted">{r.why}</p>}
          {!r.why && r.hint && <p className="mt-1 text-[15px] text-muted"><strong>Hint:</strong> {r.hint}</p>}
        </li>
      ))}
    </ol>
  );
}
