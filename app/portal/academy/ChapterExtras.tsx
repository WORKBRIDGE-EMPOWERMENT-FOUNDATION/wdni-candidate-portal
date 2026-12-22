"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import type { StepKey } from "@/lib/academy/content";
import { askQuestion, saveFeedback, type SaveState } from "./actions";

const FACES = ["😞", "😕", "😐", "🙂", "😃"];

export function ChapterFeedback({ step, rating, comment }: { step: StepKey; rating: number | null; comment: string | null }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveFeedback.bind(null, step), null);
  const [value, setValue] = useState(rating ?? 0);
  useEffect(() => {
    if (state?.ok) toast.success(state.ok);
    if (state?.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={action} className="space-y-3">
      <fieldset>
        <legend className="font-bold">Was this chapter helpful?</legend>
        <div className="mt-2 flex gap-2">
          {FACES.map((f, i) => (
            <label key={i} title={`${i + 1} of 5`}
              className={`grid h-12 w-12 cursor-pointer place-items-center rounded-full border text-2xl transition-transform ${value === i + 1 ? "scale-110 border-brand bg-brand-50" : "border-line bg-white hover:scale-105"}`}>
              <input type="radio" name="rating" value={i + 1} checked={value === i + 1} onChange={() => setValue(i + 1)} className="sr-only" />
              <span aria-hidden>{f}</span>
              <span className="sr-only">{i + 1} out of 5</span>
            </label>
          ))}
        </div>
      </fieldset>
      {value > 0 && (
        <>
          <textarea name="comment" rows={2} maxLength={1000} defaultValue={comment ?? ""} className="input"
            placeholder="Anything we could make clearer? (optional)" aria-label="Comment" />
          <button disabled={pending} className="btn-secondary">{pending ? <Spinner label="Sending…" /> : rating ? "Update feedback" : "Send feedback"}</button>
        </>
      )}
    </form>
  );
}

export function AskTeam({ step, questions }: { step: StepKey; questions: { id: number; question: string; answer: string | null; created_at: string }[] }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(askQuestion.bind(null, step), null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      toast.success(state.ok);
      formRef.current?.reset();
    }
    if (state?.error) toast.error(state.error);
  }, [state]);
  return (
    <div className="space-y-4">
      {questions.length > 0 && (
        <ul className="space-y-3">
          {questions.map((q) => (
            <li key={q.id} className="rounded-lg bg-mist p-4 text-[15px]">
              <p><strong>You asked:</strong> {q.question}</p>
              {q.answer ? (
                <p className="mt-2 whitespace-pre-line border-l-4 border-brand pl-3"><strong className="text-brand-dark">WDNI team:</strong> {q.answer}</p>
              ) : (
                <p className="mt-1 text-[13px] text-muted">Waiting for an answer…</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form ref={formRef} action={action} className="space-y-2">
        <label htmlFor={`ask-${step}`} className="font-bold">Ask the team a question about this chapter</label>
        <p className="text-[13px] text-muted">Only you and the WDNI team see it. Don&apos;t include personal ID, bank or passenger details.</p>
        <textarea id={`ask-${step}`} name="question" rows={3} maxLength={1000} className="input" />
        <button disabled={pending} className="btn-secondary">{pending ? <Spinner label="Sending…" /> : "Send question"}</button>
      </form>
    </div>
  );
}
