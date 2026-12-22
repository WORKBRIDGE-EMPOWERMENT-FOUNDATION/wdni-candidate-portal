"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Spinner } from "./Spinner";

type State = { ok?: string; error?: string } | null;

/** A form for a server action returning {ok|error}: shows a toast and a spinner on the submit button. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className,
  buttonClassName = "btn-primary",
}: {
  action: (prev: State, formData: FormData) => Promise<State>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
  buttonClassName?: string;
}) {
  const [state, act, pending] = useActionState<State, FormData>(action, null);
  useEffect(() => {
    if (state?.ok) toast.success(state.ok);
    if (state?.error) toast.error(state.error);
  }, [state]);
  return (
    <form action={act} className={className}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <div>
        <button disabled={pending} className={buttonClassName}>
          {pending ? <Spinner label="Saving…" /> : submitLabel}
        </button>
      </div>
    </form>
  );
}
