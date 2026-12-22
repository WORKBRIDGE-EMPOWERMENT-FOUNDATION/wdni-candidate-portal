"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import { createClient } from "@/lib/supabase/client";
import { CHAPTERS } from "@/lib/academy/content";
import { MAX_SLIDES_BYTES, SESSION_BUCKET, SLIDES_ACCEPT, toEmbedUrl, type ClassSession } from "@/lib/sessions";
import type { FormState } from "../actions";
import { saveSession } from "./actions";

export function SessionForm({ session }: { session: ClassSession | null }) {
  const [state, action, saving] = useActionState<FormState, FormData>(saveSession.bind(null, session?.id ?? null), null);
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(session?.recording_url ?? "");
  const fileRef = useRef<HTMLInputElement>(null);
  const busy = saving || uploading;

  useEffect(() => {
    if (state?.ok) toast.success(state.ok);
    if (state?.error) toast.error(state.error);
  }, [state]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const file = fileRef.current?.files?.[0];

    if (file) {
      if (!SLIDES_ACCEPT.includes(file.type)) {
        toast.error("Slides must be a PDF or PowerPoint file.");
        return;
      }
      if (file.size > MAX_SLIDES_BYTES) {
        toast.error(`This file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is 50 MB.`, {
          description: "Export the slides as PDF, or share a Google Slides link instead.",
        });
        return;
      }
      setUploading(true);
      const ext = file.name.split(".").pop()?.toLowerCase() || "pdf";
      const path = `slides/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await createClient()
        .storage.from(SESSION_BUCKET)
        .upload(path, file, { contentType: file.type, upsert: false });
      setUploading(false);
      if (error) {
        toast.error("Slides not uploaded", { description: error.message });
        return;
      }
      formData.set("slides_path", path);
      formData.set("slides_name", file.name);
      if (fileRef.current) fileRef.current.value = "";
    }
    formData.delete("slides_file");
    startTransition(() => action(formData));
  }

  const embed = toEmbedUrl(recording);

  return (
    <form onSubmit={onSubmit} className="panel space-y-5 p-5 sm:p-6">
      <fieldset disabled={busy} className="space-y-5">
        <div>
          <label htmlFor="title" className="field-label">Title</label>
          <input id="title" name="title" required defaultValue={session?.title ?? ""} className="input mt-1"
            placeholder="Induction & Capacity Building Workshop" />
        </div>

        <div className="max-w-xs">
          <label htmlFor="held_on" className="field-label">Date held</label>
          <input id="held_on" name="held_on" type="date" defaultValue={session?.held_on ?? ""} className="input mt-1" />
        </div>

        <div>
          <label htmlFor="recording_url" className="field-label">Recording link</label>
          <p className="text-[13px] text-muted">
            Paste a link or an embed code from Fireflies, YouTube (unlisted is best: it adjusts to slow connections), Google Drive, Vimeo or Loom. For Drive, set
            sharing to <strong>Anyone with the link → Viewer</strong> or candidates can&apos;t play it.
          </p>
          <input id="recording_url" name="recording_url" type="text" inputMode="url" value={recording}
            onChange={(e) => setRecording(e.target.value)} className="input mt-1"
            placeholder="https://youtu.be/… or https://drive.google.com/file/d/…" />
          {recording && (
            <p className={`mt-1 text-[13px] font-semibold ${embed ? "text-brand-dark" : "text-orange-700"}`}>
              {embed
                ? "✓ Will play inside the portal."
                : "Not a Fireflies/YouTube/Drive/Vimeo/Loom link, so candidates will get an “open in new tab” link instead."}
            </p>
          )}
        </div>

        <div className="rounded-lg border border-line p-4">
          <p className="field-label">Slides</p>
          {session?.slides_path ? (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[15px]">
              <span className="font-semibold [overflow-wrap:anywhere]">Current file: {session.slides_name}</span>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <input type="checkbox" name="remove_slides" className="accent-brand" /> Remove it
              </label>
            </div>
          ) : null}
          <label htmlFor="slides_file" className="mt-3 block text-[13px] text-muted">
            {session?.slides_path ? "Upload a replacement" : "Upload a file"} (PDF or PowerPoint, up to 50 MB; PDF
            opens best on phones)
          </label>
          <input id="slides_file" name="slides_file" ref={fileRef} type="file" accept={SLIDES_ACCEPT.join(",")}
            className="mt-1 block w-full text-[15px] file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-bold file:text-brand-dark" />
          <label htmlFor="slides_url" className="mt-4 block text-[13px] text-muted">
            …or link to them (Google Slides, Drive, Canva). Make sure the link is viewable by anyone.
          </label>
          <input id="slides_url" name="slides_url" type="url" defaultValue={session?.slides_url ?? ""}
            className="input mt-1" placeholder="https://docs.google.com/presentation/d/…" />
        </div>

        <div className="max-w-md">
          <label htmlFor="academy_step" className="field-label">Academy chapter (optional)</label>
          <p className="text-[13px] text-muted">If this was an academy webinar, it also appears on that chapter&apos;s page.</p>
          <select id="academy_step" name="academy_step" defaultValue={session?.academy_step ?? ""} className="input mt-1">
            <option value="">Not part of the academy</option>
            {CHAPTERS.map((c) => (
              <option key={c.key} value={c.key}>Chapter {c.week}: {c.title}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="summary" className="field-label">What we covered</label>
          <p className="text-[13px] text-muted">A few lines or bullet points, plus any action items for candidates.</p>
          <textarea id="summary" name="summary" rows={7} defaultValue={session?.summary ?? ""} className="input mt-1" />
        </div>

        <label className="flex items-start gap-3 rounded-lg bg-brand-50 p-4">
          <input type="checkbox" name="published" defaultChecked={session?.published ?? false} className="mt-1 accent-brand" />
          <span>
            <span className="block font-bold">Show to candidates</span>
            <span className="block text-[13px] text-muted">
              Only candidates whose file is approved can see sessions. Leave unticked to keep it as a draft.
            </span>
          </span>
        </label>
      </fieldset>

      <button type="submit" disabled={busy} className="btn-primary">
        {uploading ? <Spinner label="Uploading slides…" /> : saving ? <Spinner label="Saving…" /> : session ? "Save changes" : "Add session"}
      </button>
    </form>
  );
}
