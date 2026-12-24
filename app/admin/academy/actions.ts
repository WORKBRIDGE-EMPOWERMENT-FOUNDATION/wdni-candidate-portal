"use server";

import { revalidatePath } from "next/cache";
import { MAX_ATTEMPTS, quizPassed } from "@/lib/academy/answers";
import { newCertificateNo } from "@/lib/academy/certificate";
import { isChapterKey, isStepKey, stepTitle, type StepKey } from "@/lib/academy/content";
import { renderEmailHtml } from "@/lib/email-html";
import { sendMail } from "@/lib/mailer";
import { requireAdmin } from "@/lib/auth";
import type { FormState } from "../actions";

function refresh(id?: string) {
  revalidatePath("/admin/academy");
  if (id) revalidatePath(`/admin/academy/${id}`);
  revalidatePath("/portal/academy", "layout");
  revalidatePath("/portal");
}

export async function saveAcademySettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const mode = String(formData.get("mode") ?? "off");
  const start = String(formData.get("start_date") ?? "").trim() || null;
  if (!["off", "pilot", "live"].includes(mode)) return { error: "Choose Off, Pilot or Live." };
  if (start && !/^\d{4}-\d{2}-\d{2}$/.test(start)) return { error: "The start date isn't valid." };
  if (mode !== "off" && !start && formData.get("unlock_all") !== "on") {
    return { error: "Set a start date (or tick “Open all chapters now”) before opening the academy." };
  }
  const { error } = await supabase
    .from("academy_settings")
    .update({ mode, start_date: start, unlock_all: formData.get("unlock_all") === "on", updated_at: new Date().toISOString(), updated_by: user.email })
    .eq("id", 1);
  if (error) return { error: `Not saved: ${error.message}` };
  refresh();
  return {
    ok: mode === "live" ? "Saved. The academy is live for all approved candidates." : mode === "pilot" ? "Saved. Only pilot learners can see the academy." : "Saved. The academy is hidden from candidates.",
  };
}

export async function togglePilot(shortlistId: string) {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("academy_settings").select("pilot_ids").eq("id", 1).single();
  const ids: string[] = data?.pilot_ids ?? [];
  const next = ids.includes(shortlistId) ? ids.filter((x) => x !== shortlistId) : [...ids, shortlistId];
  await supabase.from("academy_settings").update({ pilot_ids: next }).eq("id", 1);
  refresh();
}

function scoreOrNull(v: FormDataEntryValue | null, max: number) {
  const s = String(v ?? "");
  if (s === "" || s === "auto") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

/**
 * Saves HR's marks and feedback for one step. "approve" locks the learner's answers (and the quiz, unless a
 * safety question is still wrong); "changes" keeps it open and asks her to update it.
 */
export async function reviewStep(shortlistId: string, step: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  if (!isStepKey(step)) return { error: "Unknown step." };
  const decision = String(formData.get("decision") ?? "");
  if (decision !== "approve" && decision !== "changes") return { error: "Choose Approve or Send back." };
  const feedback = String(formData.get("hr_feedback") ?? "").trim() || null;
  if (decision === "changes" && !feedback) return { error: "Write feedback so she knows what to change." };
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("academy_progress")
    .update({
      hr_checkpoint_score: scoreOrNull(formData.get("hr_checkpoint_score"), 4),
      hr_reflection_score: scoreOrNull(formData.get("hr_reflection_score"), 2),
      hr_feedback: feedback,
      reviewed_at: decision === "approve" ? now : null,
      changes_requested_at: decision === "changes" ? now : null,
      reviewed_by: user.email,
    })
    .eq("shortlist_id", shortlistId)
    .eq("step", step)
    .select("step, quiz_safety_misses");
  if (error) {
    return { error: error.message.includes("changes_requested_at") ? "Run supabase/migrations/2026-12-24-review-changes.sql first." : `Not saved: ${error.message}` };
  }
  if (!data?.length) return { error: "The learner hasn't started this step yet, so there's nothing to review." };
  refresh(shortlistId);
  if (decision === "changes") return { ok: "Sent back. She sees your feedback and can update her answers; it returns to “Waiting for review” when she resubmits." };
  return {
    ok: (data[0].quiz_safety_misses as string[] | null)?.length
      ? "Approved and locked. Her quiz stays open until she gets the safety question right."
      : "Approved. Her answers for this part are now locked.",
  };
}

export async function setCompletion(shortlistId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;
  if (status === "clear") {
    const { error } = await supabase.from("academy_completion").delete().eq("shortlist_id", shortlistId);
    if (error) return { error: error.message };
    refresh(shortlistId);
    return { ok: "Completion decision cleared." };
  }
  if (!["completed", "support"].includes(status)) return { error: "Choose Completed or Support needed." };
  // Completed learners get a certificate number (kept if they already had one).
  const { data: current } = await supabase.from("academy_completion").select("certificate_no").eq("shortlist_id", shortlistId).maybeSingle();
  const certificate_no = status === "completed" ? (current?.certificate_no ?? newCertificateNo()) : (current?.certificate_no ?? null);
  const { error } = await supabase.from("academy_completion").upsert(
    { shortlist_id: shortlistId, status, note, certificate_no, decided_at: new Date().toISOString(), decided_by: user.email },
    { onConflict: "shortlist_id" },
  );
  if (error) return { error: error.message };
  refresh(shortlistId);
  return { ok: status === "completed" ? `Marked as completed. Certificate ${certificate_no} is now in their portal.` : "Marked as needing support. They'll see your note." };
}

export async function answerQuestion(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const answer = String(formData.get("answer") ?? "").trim();
  if (!answer) return { error: "Write an answer first." };
  const { data, error } = await supabase
    .from("academy_questions")
    .update({ answer: answer.slice(0, 3000), answered_at: new Date().toISOString(), answered_by: user.email })
    .eq("id", id)
    .select("step, shortlist(full_name, email)")
    .maybeSingle();
  if (error) return { error: error.message };
  refresh();

  // Optional email so she knows to look (the answer itself stays in the portal).
  if (formData.get("notify") === "on" && data) {
    const who = (Array.isArray(data.shortlist) ? data.shortlist[0] : data.shortlist) as { full_name: string; email: string | null } | null;
    if (who?.email) {
      const first = who.full_name.trim().split(/\s+/)[0];
      const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://portal.wdni.ng"}/portal/academy/${data.step}#help`;
      const text = `Dear ${first},\n\nThe WDNI team has answered the question you asked in ${stepTitle(data.step as StepKey)}. Sign in to read it:\n\n${link}\n\nWarm regards,\nThe WDNI Team`;
      const mailError = await sendMail(who.email, "The WDNI team answered your question", text, renderEmailHtml(text));
      if (mailError) return { ok: "Answer saved, but the email didn't send. She can still see it on that chapter." };
      return { ok: "Answer sent, and she's been emailed to let her know." };
    }
    return { ok: "Answer saved. She has no email address, so she'll see it on that chapter." };
  }
  return { ok: "Answer sent. The learner sees it on that chapter." };
}

/** Gives a learner who has used all her quiz attempts some more. Her best score so far is kept. */
export async function allowMoreAttempts(shortlistId: string, step: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  if (!isChapterKey(step)) return { error: "Unknown chapter." };
  const extra = Number(formData.get("extra"));
  if (![1, 2, MAX_ATTEMPTS].includes(extra)) return { error: "Choose how many attempts to give." };
  const { data: row } = await supabase
    .from("academy_progress")
    .select("quiz_attempts, quiz_score, quiz_safety_misses, quiz_submitted_at")
    .eq("shortlist_id", shortlistId)
    .eq("step", step)
    .maybeSingle();
  if (!row?.quiz_submitted_at) return { error: "She hasn't taken this quiz yet." };
  if (quizPassed(row.quiz_score, row.quiz_safety_misses)) return { error: "She has already passed this quiz." };
  const { error } = await supabase
    .from("academy_progress")
    .update({ quiz_attempts: Math.max(0, MAX_ATTEMPTS - extra) })
    .eq("shortlist_id", shortlistId)
    .eq("step", step);
  if (error) return { error: `Not saved: ${error.message}` };
  refresh(shortlistId);
  return { ok: `Done. She now has ${extra} ${extra === 1 ? "attempt" : "attempts"} on this quiz.` };
}

/** Sets (or clears) the date certificates become visible to learners marked complete. */
export async function saveCertificateRelease(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const date = String(formData.get("certificates_from") ?? "").trim() || null;
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "The date isn't valid." };
  const { error } = await supabase
    .from("academy_settings")
    .update({ certificates_from: date, updated_at: new Date().toISOString(), updated_by: user.email })
    .eq("id", 1);
  if (error) {
    return { error: error.message.includes("certificates_from") ? "Run supabase/migrations/2026-12-24-certificate-release.sql first." : `Not saved: ${error.message}` };
  }
  refresh();
  return { ok: date ? "Saved. Learners marked complete see their certificate from that date." : "Saved. Certificates are held until you set a date." };
}
