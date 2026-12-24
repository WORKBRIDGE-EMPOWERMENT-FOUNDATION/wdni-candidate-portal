"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { setFlash } from "@/lib/flash";
import { isChapterKey } from "@/lib/academy/content";
import { cleanRecordingInput, isHttpUrl, SESSION_BUCKET } from "@/lib/sessions";
import type { FormState } from "../actions";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

/** Create (id null) or update a session. Slides are uploaded from the browser first; we get their path. */
export async function saveSession(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();

  const title = text(formData, "title");
  const held_on = text(formData, "held_on") || null;
  const summary = text(formData, "summary") || null;
  const recording_url = cleanRecordingInput(text(formData, "recording_url")) || null;
  const slides_url = text(formData, "slides_url") || null;
  const published = formData.get("published") === "on";
  const newSlidesPath = text(formData, "slides_path") || null;
  const newSlidesName = text(formData, "slides_name") || null;
  const removeSlides = formData.get("remove_slides") === "on";

  if (!title) return { error: "Give the session a title." };
  if (held_on && !/^\d{4}-\d{2}-\d{2}$/.test(held_on)) return { error: "The date isn't valid." };
  if (recording_url && !isHttpUrl(recording_url)) return { error: "The recording link must start with https://" };
  if (slides_url && !isHttpUrl(slides_url)) return { error: "The slides link must start with https://" };
  if (newSlidesPath && !newSlidesPath.startsWith("slides/")) return { error: "Slides upload not recognised. Try again." };

  const academyStep = text(formData, "academy_step");
  const academy_step = isChapterKey(academyStep) ? academyStep : null;
  const row: Record<string, unknown> = { title, held_on, summary, recording_url, slides_url, published, academy_step };

  let oldPath: string | null = null;
  if (id) {
    const { data: current } = await supabase.from("class_sessions").select("slides_path").eq("id", id).maybeSingle();
    if (!current) return { error: "This session no longer exists." };
    oldPath = (current.slides_path as string | null) ?? null;
  }
  if (newSlidesPath) {
    row.slides_path = newSlidesPath;
    row.slides_name = newSlidesName;
  } else if (removeSlides) {
    row.slides_path = null;
    row.slides_name = null;
  }

  const result = id
    ? await supabase.from("class_sessions").update(row).eq("id", id).select("id").single()
    : await supabase.from("class_sessions").insert(row).select("id").single();
  if (result.error || !result.data) return { error: `Not saved: ${result.error?.message ?? "unknown error"}.` };

  // Tidy up the file we replaced or removed.
  if (oldPath && (newSlidesPath || removeSlides) && oldPath !== newSlidesPath) {
    await supabase.storage.from(SESSION_BUCKET).remove([oldPath]);
  }

  revalidatePath("/admin/sessions");
  revalidatePath("/portal/sessions");
  revalidatePath("/portal/academy", "layout");

  if (!id) {
    await setFlash(
      "success",
      "Session added",
      published ? "Approved candidates can see it now." : "It's a draft. Tick “Show to candidates” when it's ready.",
    );
    redirect(`/admin/sessions/${result.data.id}`);
  }
  return { ok: published ? "Saved. Approved candidates can see it." : "Saved as a draft (hidden from candidates)." };
}

export async function deleteSession(id: string) {
  const { supabase } = await requireAdmin();
  const { data: current } = await supabase.from("class_sessions").select("title, slides_path").eq("id", id).maybeSingle();
  if (current) {
    const { error } = await supabase.from("class_sessions").delete().eq("id", id);
    if (error) {
      await setFlash("error", "Session not deleted", error.message);
      redirect(`/admin/sessions/${id}`);
    }
    if (current.slides_path) await supabase.storage.from(SESSION_BUCKET).remove([current.slides_path as string]);
    await setFlash("success", "Session deleted", current.title as string);
  }
  revalidatePath("/admin/sessions");
  revalidatePath("/portal/sessions");
  redirect("/admin/sessions");
}

/** Replaces the live-attendance list for a session with exactly these approved candidates. */
export async function saveAttendance(sessionId: string, shortlistIds: string[]): Promise<{ ok?: string; error?: string }> {
  const { supabase, user } = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return { error: "Unknown session." };
  const ids = [...new Set(shortlistIds)].filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  if (ids.length > 1000) return { error: "Too many people." };

  const { data: current, error: readError } = await supabase
    .from("class_session_attendance")
    .select("shortlist_id")
    .eq("session_id", sessionId);
  if (readError) return { error: `Not saved: ${readError.message}` };

  const keep = new Set(ids);
  const have = new Set((current ?? []).map((r) => r.shortlist_id as string));
  const remove = [...have].filter((x) => !keep.has(x));
  const add = ids.filter((x) => !have.has(x));

  if (remove.length) {
    const { error } = await supabase.from("class_session_attendance").delete().eq("session_id", sessionId).in("shortlist_id", remove);
    if (error) return { error: `Not saved: ${error.message}` };
  }
  if (add.length) {
    const { error } = await supabase
      .from("class_session_attendance")
      .insert(add.map((shortlist_id) => ({ session_id: sessionId, shortlist_id, marked_by: user.email ?? null })));
    if (error) return { error: `Not saved: ${error.message}` };
  }
  revalidatePath(`/admin/sessions/${sessionId}`);
  revalidatePath("/admin/sessions");
  return { ok: `Saved: ${ids.length} attended live${add.length || remove.length ? ` (${add.length} added, ${remove.length} removed)` : ""}.` };
}
