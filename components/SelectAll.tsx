"use client";

/** Ticks or unticks every checkbox called `name` inside the same form. */
export function SelectAll({ name, label = "Select all" }: { name: string; label?: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      className="h-4 w-4 accent-brand"
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>(`input[type=checkbox][name="${name}"]:not(:disabled)`).forEach((c) => {
          c.checked = e.currentTarget.checked;
        });
      }}
    />
  );
}
