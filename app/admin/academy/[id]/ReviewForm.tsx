"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/Icon";
import { Spinner } from "@/components/Spinner";
import type { FormState } from "../../actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  reflection: boolean;
  checkpointScore: number | null;
  reflectionScore: number | null;
  feedback: string | null;
  state: "not_ready" | "waiting" | "changes" | "approved";
  stateNote: string;
  safetyOpen: boolean;
  /** Word counts of what she wrote, to spot thin answers quickly. */
  words: { blueprint: number; reflection: number | null };
};

const BLUEPRINT_LEVELS: [number, string][] = [
  [0, "Missing"],
  [1, "Weak"],
  [2, "Partial"],
  [3, "Good"],
  [4, "Excellent"],
];
const REFLECTION_LEVELS: [number, string][] = [
  [0, "Missing"],
  [1, "Brief"],
  [2, "Thoughtful"],
];

const PHRASES = [
  "Great work: clear, honest and thoughtful.",
  "Please expand your answers. Write 3–4 full sentences for each.",
  "Please add a specific example from your own life.",
  "Please answer every part of the question.",
  "Remember not to include personal details such as phone or account numbers.",
];

function ScorePicker({ name, label, levels, value, full }: { name: string; label: string; levels: [number, string][]; value: number | null; full: number }) {
  return (
    <fieldset className="min-w-0">
      <legend className="field-label">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <label className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-center has-[:checked]:border-navy-900 has-[:checked]:bg-navy-900 has-[:checked]:text-white has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand/30">
          <input type="radio" name={name} value="auto" defaultChecked={value == null} className="sr-only" />
          <span className="block text-[15px] font-extrabold leading-tight">–</span>
          <span className="block text-[11px] font-semibold opacity-75">Auto ({full})</span>
        </label>
        {levels.map(([n, l]) => (
          <label key={n} className="cursor-pointer rounded-lg border border-line bg-white px-3 py-1.5 text-center has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand/30">
            <input type="radio" name={name} value={n} defaultChecked={value === n} className="sr-only" />
            <span className="block text-[15px] font-extrabold leading-tight">{n}</span>
            <span className="block text-[11px] font-semibold opacity-75">{l}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function WordCount({ label, n, thin }: { label: string; n: number; thin: number }) {
  const low = n < thin;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold ${low ? "bg-orange-50 text-orange-800" : "bg-white text-muted"}`}>
      {low && <Icon name="alert" className="h-3.5 w-3.5" />}
      {label}: {n} {n === 1 ? "word" : "words"}
    </span>
  );
}

/** HR's review of one step: marks, feedback, then Approve and lock or Send back for changes. */
export function ReviewForm({ action, reflection, checkpointScore, reflectionScore, feedback, state, stateNote, safetyOpen, words }: Props) {
  const [result, act, pending] = useActionState<FormState, FormData>(action, null);
  const decision = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const fbId = useId();
  useEffect(() => {
    if (result?.ok) toast.success(result.ok);
    if (result?.error) toast.error(result.error);
  }, [result]);

  const pill = {
    not_ready: "bg-white text-muted",
    waiting: "bg-accent text-navy-950",
    changes: "bg-orange-100 text-orange-900",
    approved: "bg-brand text-white",
  }[state];

  function addPhrase(p: string) {
    const el = text.current;
    if (!el) return;
    el.value = el.value.trim() ? `${el.value.trim()} ${p}` : p;
    el.focus();
  }

  return (
    <form action={act} className="mt-5 overflow-hidden rounded-xl border border-line bg-mist">
      <input ref={decision} type="hidden" name="decision" defaultValue="approve" />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-3">
        <p className="font-extrabold">Your review</p>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${pill}`}>{stateNote}</span>
      </div>

      <fieldset disabled={pending} className="space-y-5 p-4">
        <div className="flex flex-wrap gap-2">
          <WordCount label="Blueprint" n={words.blueprint} thin={30} />
          {words.reflection != null && <WordCount label="Reflection" n={words.reflection} thin={20} />}
        </div>

        <div className="grid gap-5 lg:grid-cols-[auto_auto] lg:justify-start lg:gap-8">
          <ScorePicker name="hr_checkpoint_score" label="Blueprint (0–4)" levels={BLUEPRINT_LEVELS} value={checkpointScore} full={4} />
          {reflection && <ScorePicker name="hr_reflection_score" label="Reflection (0–2)" levels={REFLECTION_LEVELS} value={reflectionScore} full={2} />}
        </div>

        <div>
          <label htmlFor={fbId} className="field-label">Feedback to the learner</label>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PHRASES.map((p) => (
              <button key={p} type="button" onClick={() => addPhrase(p)}
                className="rounded-full border border-line bg-white px-3 py-1 text-left text-[12px] font-semibold text-muted hover:border-brand hover:text-ink">
                + {p}
              </button>
            ))}
          </div>
          <textarea ref={text} id={fbId} name="hr_feedback" rows={3} defaultValue={feedback ?? ""} className="input mt-2"
            placeholder="Shown on this chapter in her portal. Required when sending back." />
        </div>

        {safetyOpen && (
          <p className="flex items-start gap-1.5 rounded-lg bg-orange-50 px-3 py-2 text-[13px] font-semibold text-orange-900">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            A safety question is still wrong, so her quiz stays open after approval until she fixes it.
          </p>
        )}

        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <div>
            <button className="btn-primary w-full" onClick={() => { if (decision.current) decision.current.value = "approve"; }}>
              {pending ? <Spinner label="Saving…" /> : <span className="inline-flex items-center gap-1.5"><Icon name="lock" className="h-4 w-4" />Approve and lock</span>}
            </button>
            <p className="mt-1.5 text-[12px] text-muted">Marks are final and her answers lock.</p>
          </div>
          <div>
            <button className="btn-secondary w-full" onClick={() => { if (decision.current) decision.current.value = "changes"; }}>
              <span className="inline-flex items-center gap-1.5"><Icon name="alert" className="h-4 w-4" />Send back for changes</span>
            </button>
            <p className="mt-1.5 text-[12px] text-muted">She sees your feedback and can edit and resubmit.</p>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
