"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import type { CandidateStatus } from "@/lib/constants";
import { updateStatus, type FormState } from "../../actions";

const REVIEW_OPTIONS: CandidateStatus[] = ["approved", "needs_changes", "rejected", "submitted"];

const DECISION_COPY: Record<string, { label: string; hint: string }> = {
  approved: { label: "Approve", hint: "Verified and ready for training" },
  needs_changes: { label: "Ask for changes", hint: "Reopens their form with your note" },
  rejected: { label: "Not selected", hint: "Closes the application" },
  submitted: { label: "Awaiting review", hint: "Undo a decision" },
};

export function DecisionForm({ id, name, status, note }: { id: string; name: string; status: CandidateStatus; note: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateStatus.bind(null, id), null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state?.ok) toast.success(state.ok, { description: `${name} will see this in their portal.` });
    if (state?.error) {
      toast.error(state.error);
      if (/note/i.test(state.error)) noteRef.current?.focus();
    }
  }, [state, name]);

  return (
    <form action={action} className="panel space-y-4 p-5 lg:sticky lg:top-6">
      <h2 className="text-lg">Decision</h2>
      <fieldset className="space-y-2" disabled={pending}>
        <legend className="sr-only">Set status</legend>
        {REVIEW_OPTIONS.map((s) => (
          <label
            key={s}
            className="flex cursor-pointer items-start gap-3 rounded-md border border-line px-3 py-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-50"
          >
            <input
              type="radio"
              name="status"
              value={s}
              defaultChecked={REVIEW_OPTIONS.includes(status) ? status === s : s === "approved"}
              className="mt-1 accent-brand"
            />
            <span>
              <span className="block text-[15px] font-bold">{DECISION_COPY[s].label}</span>
              <span className="block text-[13px] text-muted">{DECISION_COPY[s].hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="review_note" className="field-label">Note to the candidate</label>
        <p className="text-[13px] text-muted">Shown in their portal. Required when asking for changes.</p>
        <textarea
          ref={noteRef}
          id="review_note"
          name="review_note"
          rows={4}
          defaultValue={note}
          disabled={pending}
          placeholder="Please upload a clearer photo of your NIN slip."
          className="input mt-1.5"
        />
      </div>
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? <Spinner label="Saving…" /> : "Save decision"}
      </button>
    </form>
  );
}
