"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import { PRETRAINING_DOCUMENTS, PRETRAINING_SECTIONS, isVisible, type Values } from "@/lib/form-config";
import type { DocRecord } from "../actions";
import { DocumentUploader } from "../DocumentUploader";
import { FieldInput } from "../PortalForm";
import { recordPretrainingDocument, savePretraining, submitPretraining } from "./actions";

export function PretrainingForm({ userId, initialValues, initialDocs }: { userId: string; initialValues: Values; initialDocs: DocRecord[] }) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(initialValues);
  const [docs, setDocs] = useState<DocRecord[]>(initialDocs);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, startSave] = useTransition();
  const [submitting, startSubmit] = useTransition();

  function setValue(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      if (!e[name]) return e;
      const next = { ...e };
      delete next[name];
      return next;
    });
    setDirty(true);
  }

  function showErrors(fieldErrors?: Record<string, string>) {
    if (!fieldErrors) return;
    setErrors(fieldErrors);
    const first = Object.keys(fieldErrors)[0];
    if (first) document.getElementById(`f-${first}`)?.focus();
  }

  function onSave() {
    startSave(async () => {
      const res = await savePretraining(values).catch(() => ({ ok: false as const, error: "Check your connection and try again." }));
      if (res.ok) {
        setDirty(false);
        toast.success("Progress saved", { description: "You can come back and finish later." });
      } else {
        toast.error(res.error);
        showErrors("fieldErrors" in res ? res.fieldErrors : undefined);
      }
    });
  }

  function onSubmit() {
    startSubmit(async () => {
      const res = await submitPretraining(values).catch(() => ({ ok: false as const, error: "Check your connection and try again." }));
      if (res.ok) {
        toast.success("Submitted", { description: "The WDNI team will review your documents." });
        router.refresh();
      } else {
        toast.error(res.error);
        showErrors("fieldErrors" in res ? res.fieldErrors : undefined);
      }
    });
  }

  const busy = saving || submitting;

  return (
    <div className="space-y-6">
      {PRETRAINING_SECTIONS.map((section) => (
        <section key={section.id} className="panel p-5 sm:p-6">
          <h2 className="text-xl">{section.title}</h2>
          {section.description && <p className="mt-1 text-[15px] text-muted">{section.description}</p>}
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {section.fields.filter((f) => isVisible(f, values)).map((f) => (
              <FieldInput key={f.name} field={f} value={values[f.name] ?? ""} error={errors[f.name]} onChange={setValue} />
            ))}
          </div>
        </section>
      ))}

      <section className="panel overflow-hidden">
        <div className="p-5 sm:p-6">
          <h2 className="text-xl">Documents</h2>
          <p className="mt-1 text-[15px] text-muted">JPG, PNG or PDF, up to 5 MB each. Each upload saves straight away.</p>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {PRETRAINING_DOCUMENTS.map((d) => (
            <DocumentUploader
              key={d.type}
              spec={d}
              required={d.required(values)}
              userId={userId}
              existing={docs.find((x) => x.doc_type === d.type) ?? null}
              onUploaded={(doc) => setDocs((list) => [...list.filter((x) => x.doc_type !== doc.doc_type), doc])}
              record={recordPretrainingDocument}
            />
          ))}
        </ul>
      </section>

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white/95 p-4 shadow-sm backdrop-blur lg:bottom-4">
        <button type="button" onClick={onSave} disabled={busy} className="btn-secondary">
          {saving ? <Spinner label="Saving…" /> : "Save progress"}
        </button>
        <button type="button" onClick={onSubmit} disabled={busy} className="btn-primary">
          {submitting ? <Spinner label="Submitting…" /> : "Submit to WDNI"}
        </button>
        {dirty && !busy && <span className="text-[13px] font-semibold text-muted">Unsaved changes</span>}
      </div>
    </div>
  );
}
