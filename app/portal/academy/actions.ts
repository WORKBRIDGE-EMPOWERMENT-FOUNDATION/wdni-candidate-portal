"use server";

import { revalidatePath } from "next/cache";
import { markQuiz, type QuizResult } from "@/lib/academy/answers";
import { fieldsFor, isChapterKey, isStepKey, stepTitle, type StepKey } from "@/lib/academy/content";
import { hasAccess, learnerAccess, PROGRESS_COLUMNS, type ProgressRow } from "@/lib/academy/progress";
import { getAcademySettings } from "@/lib/academy/server";
import { requireCandidate } from "@/lib/portal";
import { createAdminClient } from "@/lib/supabase/admin";

export type SaveState = { ok?: string; error?: string; missing?: string[] } | null;

const MAX_FIELD = 4000;

/** Who is saving, and are they allowed to work on this step right now? */
async function learnerFor(step: string): Promise<{ shortlistId: string } | { error: string }> {
  if (!isStepKey(step)) return { error: "Unknown course step." };
  const { supabase, shortlistId, status } = await requireCandidate();
  if (status !== "approved") return { error: "The academy is for approved candidates." };
  const settings = await getAcademySettings(supabase);
  if (!hasAccess(settings, shortlistId)) return { error: "The academy isn't open yet." };
  const { data: rows } = await supabase.from("academy_progress").select(PROGRESS_COLUMNS).eq("shortlist_id", shortlistId);
  const access = learnerAccess(step, settings, (rows ?? []) as ProgressRow[]);
  if (!access.open) {
    return {
      error: access.reason === "previous"
        ? `Finish ${stepTitle(access.needs)} first: its quiz, blueprint section and reflection.`
        : "This part of the course hasn't opened yet.",
    };
  }
  return { shortlistId };
}

function revalidate(step: StepKey) {
  revalidatePath("/portal/academy");
  revalidatePath(`/portal/academy/${step}`);
  revalidatePath("/admin/academy");
}

export async function saveStepForm(
  step: StepKey,
  part: "checkpoint" | "reflection",
  _prev: SaveState,
  formData: FormData,
): Promise<SaveState> {
  const who = await learnerFor(step);
  if ("error" in who) return { error: who.error };

  const fields = fieldsFor(step, part);
  if (!fields.length) return { error: "Nothing to save here." };

  const values: Record<string, string> = {};
  const missing: string[] = [];
  for (const f of fields) {
    let v = String(formData.get(f.key) ?? "").trim();
    if (f.type === "check") v = v ? "yes" : "";
    if (f.type === "choice" && v && !f.options?.includes(v)) v = "";
    if (f.type === "rating" && v && !/^[1-5]$/.test(v)) v = "";
    if (v.length > MAX_FIELD) return { error: `“${f.label}” is too long. Please shorten it.` };
    if (v) values[f.key] = v;
    if (f.required && !v) missing.push(f.key);
  }
  const complete = missing.length === 0;

  const service = createAdminClient();
  const { data: existing } = await service
    .from("academy_progress")
    .select("checkpoint_submitted_at, reflection_submitted_at")
    .eq("shortlist_id", who.shortlistId)
    .eq("step", step)
    .maybeSingle();

  const row: Record<string, unknown> = { shortlist_id: who.shortlistId, step };
  if (part === "checkpoint") {
    row.checkpoint = values;
    row.checkpoint_submitted_at = complete ? (existing?.checkpoint_submitted_at ?? new Date().toISOString()) : null;
  } else {
    row.reflection = values.text ?? null;
    row.reflection_submitted_at = complete ? (existing?.reflection_submitted_at ?? new Date().toISOString()) : null;
  }

  const { error } = await service.from("academy_progress").upsert(row, { onConflict: "shortlist_id,step" });
  if (error) return { error: "Not saved. Check your connection and try again." };

  revalidate(step);
  if (!complete) {
    return { ok: "Draft saved. Fill in the remaining required answers to submit.", missing };
  }
  return { ok: part === "reflection" ? "Reflection submitted." : "Submitted. You can still edit it." };
}

export type QuizState = { error?: string; result?: QuizResult; picked?: number[] } | null;

export async function submitQuiz(step: StepKey, _prev: QuizState, formData: FormData): Promise<QuizState> {
  const who = await learnerFor(step);
  if ("error" in who) return { error: who.error };
  if (!isChapterKey(step)) return { error: "This step has no quiz." };

  const ids: string[] = [];
  const picked: number[] = [];
  for (let i = 0; i < 5; i++) {
    const v = String(formData.get(`q${i}`) ?? "");
    if (!/^[0-2]$/.test(v)) return { error: `Choose an answer for question ${i + 1}.` };
    picked.push(Number(v));
    ids.push(String(formData.get(`qid${i}`) ?? ""));
  }
  const result = markQuiz(step, ids, picked);
  if (!result) return { error: "This quiz has changed. Reload the page and try again." };

  const service = createAdminClient();
  const { data: existing } = await service
    .from("academy_progress")
    .select("quiz_attempts")
    .eq("shortlist_id", who.shortlistId)
    .eq("step", step)
    .maybeSingle();

  const now = new Date().toISOString();
  const [{ error }] = await Promise.all([
    service.from("academy_progress").upsert(
      {
        shortlist_id: who.shortlistId,
        step,
        quiz_question_ids: ids,
        quiz_answers: picked,
        quiz_score: result.score,
        quiz_attempts: (existing?.quiz_attempts ?? 0) + 1,
        quiz_safety_misses: result.safetyMisses,
        quiz_submitted_at: now,
      },
      { onConflict: "shortlist_id,step" },
    ),
    service.from("academy_quiz_attempts").insert({
      shortlist_id: who.shortlistId,
      step,
      question_ids: ids,
      answers: picked,
      score: result.score,
      safety_misses: result.safetyMisses,
    }),
  ]);
  if (error) return { error: "Your answers weren't saved. Check your connection and try again." };

  revalidate(step);
  return { result, picked };
}

/** "Was this chapter helpful?" One rating per learner per step; saving again updates it. */
export async function saveFeedback(step: StepKey, _prev: SaveState, formData: FormData): Promise<SaveState> {
  const who = await learnerFor(step);
  if ("error" in who) return { error: who.error };
  const rating = Number(formData.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Choose a rating from 1 to 5." };
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000) || null;
  const { error } = await createAdminClient()
    .from("academy_feedback")
    .upsert({ shortlist_id: who.shortlistId, step, rating, comment, updated_at: new Date().toISOString() }, { onConflict: "shortlist_id,step" });
  if (error) return { error: "Not saved. Please try again." };
  revalidatePath(`/portal/academy/${step}`);
  revalidatePath("/admin/academy");
  return { ok: "Thank you for your feedback!" };
}

/** "Ask the team": a question about this chapter, answered by HR in the console. */
export async function askQuestion(step: StepKey, _prev: SaveState, formData: FormData): Promise<SaveState> {
  const who = await learnerFor(step);
  if ("error" in who) return { error: who.error };
  const question = String(formData.get("question") ?? "").trim();
  if (question.length < 5) return { error: "Please write your question." };
  if (question.length > 1000) return { error: "Please keep your question under 1,000 characters." };
  const service = createAdminClient();
  const { count } = await service
    .from("academy_questions")
    .select("id", { count: "exact", head: true })
    .eq("shortlist_id", who.shortlistId)
    .is("answered_at", null);
  if ((count ?? 0) >= 5) return { error: "You have 5 questions waiting for an answer. Please wait for the team to reply." };
  const { error } = await service.from("academy_questions").insert({ shortlist_id: who.shortlistId, step, question });
  if (error) return { error: "Not sent. Please try again." };
  revalidatePath(`/portal/academy/${step}`);
  revalidatePath("/admin/academy");
  return { ok: "Question sent. The answer will appear here, usually within 3 working days." };
}
