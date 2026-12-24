"use client";

import { useActionState, useEffect, useRef } from "react";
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
};

/** HR's review of one step: marks, feedback, then Approve and lock or Send back for changes. */
export function ReviewForm({ action, reflection, checkpointScore, reflectionScore, feedback, state, stateNote, safetyOpen }: Props) {
  const [result, act, pending] = useActionState<FormState, FormData>(action, null);
  const decision = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (result?.ok) toast.success(result.ok);
    if (result?.error) toast.error(result.error);
  }, [result]);

  const pill = {
    not_ready: "bg-mist text-muted",
    waiting: "bg-accent-soft text-ink",
    changes: "bg-orange-50 text-orange-800",
    approved: "bg-brand-50 text-brand-dark",
  }[state];

  return (
    <form action={act} className="mt-4 space-y-3 rounded-lg bg-mist p-4">
      <input ref={decision} type="hidden" name="decision" defaultValue="approve" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-extrabold">Review</p>
        <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${pill}`}>{stateNote}</span>
      </div>
      <fieldset disabled={pending} className="contents">
        <div className="flex flex-wrap gap-4">
          <label className="text-[14px]">
            <span className="field-label block">Blueprint score (0–4)</span>
            <select name="hr_checkpoint_score" defaultValue={checkpointScore ?? "auto"} className="input mt-1 w-44">
              <option value="auto">Auto (4 if submitted)</option>
              {[4, 3, 2, 1, 0].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          {reflection && (
            <label className="text-[14px]">
              <span className="field-label block">Reflection (0–2)</span>
              <select name="hr_reflection_score" defaultValue={reflectionScore ?? "auto"} className="input mt-1 w-44">
                <option value="auto">Auto (2 if submitted)</option>
                {[2, 1, 0].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
        </div>
        <label className="block">
          <span className="field-label">Feedback to the learner</span>
          <textarea name="hr_feedback" rows={2} defaultValue={feedback ?? ""} className="input mt-1"
            placeholder="Shown on this chapter in her portal. Required when sending back." />
        </label>
        {safetyOpen && (
          <p className="flex items-start gap-1.5 text-[13px] font-semibold text-orange-800">
            <Icon name="alert" className="mt-0.5 h-4 w-4" />
            A safety question is still wrong, so her quiz stays open after approval until she fixes it.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => { if (decision.current) decision.current.value = "approve"; }}>
            {pending ? <Spinner label="Saving…" /> : "Approve and lock"}
          </button>
          <button className="btn-secondary" onClick={() => { if (decision.current) decision.current.value = "changes"; }}>
            Send back for changes
          </button>
        </div>
        <p className="text-[12px] text-muted">
          Approve: marks are final and her answers lock. Send back: your feedback is shown and she can edit and resubmit.
        </p>
      </fieldset>
    </form>
  );
}
