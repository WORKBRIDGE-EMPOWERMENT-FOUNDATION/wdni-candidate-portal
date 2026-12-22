"use server";

import { revalidatePath } from "next/cache";
import { markQuiz, type QuizResult } from "@/lib/academy/answers";
import { fieldsFor, isChapterKey, isStepKey, type StepKey } from "@/lib/academy/content";
import { hasAccess, isUnlocked } from "@/lib/academy/progress";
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
  if (!isUnlocked(step, settings)) return { error: "This part of the course hasn't opened yet." };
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

  const picked: number[] = [];
  for (let i = 0; i < 5; i++) {
    const v = String(formData.get(`q${i}`) ?? "");
    if (!/^[0-2]$/.test(v)) return { error: `Choose an answer for question ${i + 1}.` };
    picked.push(Number(v));
  }
  const result = markQuiz(step, picked);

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
      answers: picked,
      score: result.score,
      safety_misses: result.safetyMisses,
    }),
  ]);
  if (error) return { error: "Your answers weren't saved. Check your connection and try again." };

  revalidate(step);
  return { result, picked };
}
