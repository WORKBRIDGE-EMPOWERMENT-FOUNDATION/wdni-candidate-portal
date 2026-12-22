"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import type { FormState } from "../actions";

function refresh(id?: string) {
  revalidatePath("/admin", "layout");
  if (id) revalidatePath(`/admin/candidates/${id}`);
  revalidatePath("/portal", "layout");
}

function dueAndNote(formData: FormData): { due_date: string | null; note: string | null } | string {
  const due = String(formData.get("due_date") ?? "").trim() || null;
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return "The due date isn't valid.";
  return { due_date: due, note: String(formData.get("note") ?? "").trim() || null };
}

/**
 * Opens pre-training for the chosen candidates. Anyone who already has a request keeps it (their
 * progress isn't reset); only the due date and note are updated for those still working on it.
 */
export async function requestPretraining(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const ids = formData.getAll("ids").map(String).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  if (!ids.length) return { error: "Tick at least one candidate." };
  const extra = dueAndNote(formData);
  if (typeof extra === "string") return { error: extra };

  const { data: existing } = await supabase.from("pretraining_requests").select("shortlist_id, status").in("shortlist_id", ids);
  const have = new Map((existing ?? []).map((r) => [r.shortlist_id as string, r.status as string]));
  const fresh = ids.filter((id) => !have.has(id));
  const stillOpen = ids.filter((id) => have.get(id) === "requested" || have.get(id) === "needs_changes");

  if (fresh.length) {
    const { error } = await supabase.from("pretraining_requests").insert(
      fresh.map((shortlist_id) => ({ shortlist_id, status: "requested", ...extra, requested_by: user.email })),
    );
    if (error) return { error: `Not saved: ${error.message}` };
  }
  if (stillOpen.length) {
    await supabase.from("pretraining_requests").update(extra).in("shortlist_id", stillOpen);
  }
  refresh(ids.length === 1 ? ids[0] : undefined);
  const skipped = ids.length - fresh.length - stillOpen.length;
  return {
    ok:
      `Requested from ${fresh.length} candidate${fresh.length === 1 ? "" : "s"}.` +
      (stillOpen.length ? ` Updated the due date/note for ${stillOpen.length} already working on it.` : "") +
      (skipped ? ` ${skipped} already submitted, so left as they are.` : "") +
      " They'll see it next time they sign in. Use Email/SMS candidates to tell them.",
  };
}

export async function reviewPretraining(shortlistId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;

  if (decision === "cancel") {
    const { error } = await supabase.from("pretraining_requests").delete().eq("shortlist_id", shortlistId);
    if (error) return { error: error.message };
    refresh(shortlistId);
    return { ok: "Request withdrawn. The candidate no longer sees the pre-training page (anything they uploaded is kept)." };
  }
  if (!["verified", "needs_changes", "requested"].includes(decision)) return { error: "Choose a decision." };
  if (decision === "needs_changes" && !note) return { error: "Add a note telling the candidate what to fix." };

  const { error } = await supabase
    .from("pretraining_requests")
    .update({ status: decision, note, reviewed_at: new Date().toISOString(), reviewed_by: user.email })
    .eq("shortlist_id", shortlistId);
  if (error) return { error: error.message };
  refresh(shortlistId);
  return {
    ok: decision === "verified" ? "Marked as verified." : decision === "needs_changes" ? "Reopened with your note." : "Reopened for the candidate.",
  };
}
