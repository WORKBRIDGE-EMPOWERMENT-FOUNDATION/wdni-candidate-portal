"use client";

import { Icon } from "@/components/Icon";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import type { Field, StepKey } from "@/lib/academy/content";
import { saveStepForm, type SaveState } from "./actions";

export function StepForm({
  step,
  part,
  fields,
  initial,
  submitted,
  submitLabel = "Submit",
  locked = false,
}: {
  step: StepKey;
  part: "checkpoint" | "reflection";
  fields: Field[];
  initial: Record<string, string>;
  submitted: boolean;
  submitLabel?: string;
  /** Reviewed by HR: answers are shown read-only and can't be resubmitted. */
  locked?: boolean;
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveStepForm.bind(null, step, part), null);
  const missing = new Set(state?.missing ?? []);

  useEffect(() => {
    if (state?.error) toast.error(state.error);
    else if (state?.ok) (state.missing?.length ? toast.info : toast.success)(state.ok);
    if (state?.missing?.length) {
      document.getElementById(`${part}-${state.missing[0]}`)?.focus();
    }
  }, [state, part]);

  return (
    <form action={action} className="space-y-5">
      <fieldset disabled={locked} className="contents">
      {fields.map((f) => {
        const id = `${part}-${f.key}`;
        const invalid = missing.has(f.key);
        const value = initial[f.key] ?? "";
        const label = (
          <>
            {f.label}
            {f.required ? null : <span className="font-normal text-muted"> (optional)</span>}
          </>
        );

        if (f.type === "check") {
          return (
            <label key={f.key} className={`flex items-start gap-3 rounded-lg border p-3 ${invalid ? "border-red-600" : "border-line"}`}>
              <input id={id} type="checkbox" name={f.key} defaultChecked={value === "yes"} className="mt-1 h-4 w-4 accent-brand" />
              <span className="text-[15px]">{f.label}</span>
            </label>
          );
        }

        if (f.type === "choice" || f.type === "rating") {
          const options = f.type === "rating" ? ["1", "2", "3", "4", "5"] : f.options ?? [];
          return (
            <fieldset key={f.key}>
              <legend className={`field-label ${invalid ? "text-red-800" : ""}`}>{label}</legend>
              {f.type === "rating" && <p className="text-[13px] text-muted">1 = need a lot of help, 5 = confident</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {options.map((o, i) => (
                  <label
                    key={o}
                    className="cursor-pointer rounded-full border border-line bg-white px-4 py-2 text-[15px] font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand-50 has-[:checked]:text-brand-dark has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand/30"
                  >
                    <input id={i === 0 ? id : undefined} type="radio" name={f.key} value={o} defaultChecked={value === o} className="sr-only" />
                    {o}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }

        return (
          <div key={f.key}>
            <label htmlFor={id} className="field-label">{label}</label>
            {f.hint && <p className="text-[13px] text-muted">{f.hint}</p>}
            {f.type === "textarea" ? (
              <textarea id={id} name={f.key} rows={f.rows ?? 3} defaultValue={value} placeholder={f.placeholder}
                aria-invalid={invalid || undefined} maxLength={4000} className="input mt-1" />
            ) : (
              <input id={id} name={f.key} defaultValue={value} placeholder={f.placeholder}
                aria-invalid={invalid || undefined} maxLength={500} className="input mt-1" />
            )}
          </div>
        );
      })}

      </fieldset>
      {locked ? (
        <p className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted">
          <Icon name="lock" className="h-4 w-4" />Reviewed by the WDNI team: your answers are locked.
        </p>
      ) : (
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="btn-primary">
          {pending ? <Spinner label="Saving…" /> : submitted ? "Save changes" : submitLabel}
        </button>
        {submitted && <span className="inline-flex items-center gap-1 text-[13px] font-bold text-brand-dark"><Icon name="checkCircle" />Submitted</span>}
      </div>
      )}
    </form>
  );
}
