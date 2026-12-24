import { CHAPTER_KEYS, STEP_KEYS, type StepKey } from "./content";

export type AcademyMode = "off" | "pilot" | "live";

export type AcademySettings = {
  mode: AcademyMode;
  start_date: string | null; // yyyy-mm-dd, a Monday ideally
  unlock_all: boolean;
  pilot_ids: string[];
  /** Certificates are visible to learners from this date (Lagos). Null = held. */
  certificates_from: string | null;
};

export const DEFAULT_SETTINGS: AcademySettings = { mode: "off", start_date: null, unlock_all: false, pilot_ids: [], certificates_from: null };

/** Certificates go out to the whole cohort together, on the release date HR sets. */
export function certificatesReleased(settings: AcademySettings, today = lagosToday()) {
  return Boolean(settings.certificates_from && settings.certificates_from <= today);
}

export type ProgressRow = {
  shortlist_id: string;
  step: StepKey;
  checkpoint: Record<string, string> | null;
  checkpoint_submitted_at: string | null;
  reflection: string | null;
  reflection_submitted_at: string | null;
  quiz_question_ids: string[] | null;
  quiz_answers: number[] | null;
  quiz_score: number | null;
  quiz_attempts: number;
  quiz_safety_misses: string[] | null;
  quiz_submitted_at: string | null;
  hr_checkpoint_score: number | null;
  hr_reflection_score: number | null;
  hr_feedback: string | null;
  /** Set when HR sends the step back for changes (column added by 2026-12-24-review-changes.sql). */
  changes_requested_at?: string | null;
  reviewed_at: string | null;
  updated_at: string;
};

// "*" so newer columns (such as changes_requested_at) are picked up once their migration runs, and their
// absence before then never breaks the academy.
export const PROGRESS_COLUMNS = "*";

export function hasAccess(settings: AcademySettings, shortlistId: string) {
  if (settings.mode === "live") return true;
  if (settings.mode === "pilot") return settings.pilot_ids.includes(shortlistId);
  return false;
}

/** Today's date in Lagos as yyyy-mm-dd. */
export function lagosToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The date a step opens (yyyy-mm-dd), or null if no start date is set. Orientation and Chapter 1 open on day 1. */
export function unlockDate(step: StepKey, settings: AcademySettings): string | null {
  if (!settings.start_date) return null;
  if (step === "orientation") return settings.start_date;
  if (step === "final") return addDays(settings.start_date, 35);
  const week = Number(step.slice(2));
  return addDays(settings.start_date, 7 * (week - 1));
}

export function isUnlocked(step: StepKey, settings: AcademySettings, today = lagosToday()) {
  if (settings.unlock_all) return true;
  const date = unlockDate(step, settings);
  return date !== null && date <= today;
}

export function formatDay(date: string | null) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });
}

export type StepStatus = "locked" | "not_started" | "in_progress" | "done";

/** A chapter is done when its quiz, blueprint section and reflection are all in. */
export function stepStatus(step: StepKey, row: ProgressRow | undefined, unlocked: boolean): StepStatus {
  if (!unlocked) return "locked";
  if (!row) return "not_started";
  if (step === "orientation" || step === "final") return row.checkpoint_submitted_at ? "done" : "in_progress";
  const parts = [row.quiz_submitted_at, row.checkpoint_submitted_at, row.reflection_submitted_at];
  if (parts.every(Boolean)) return "done";
  return parts.some(Boolean) || row.checkpoint ? "in_progress" : "not_started";
}

export type Access =
  | { open: true }
  | { open: false; reason: "date"; opens: string | null }
  | { open: false; reason: "previous"; needs: StepKey };

/**
 * Can this learner work on `step` now? It must be open by date (or "open all" is on), and every earlier
 * step must be complete: Orientation → Chapter 1 → … → Chapter 5 → Week 6. `needs` is the first
 * unfinished earlier step, so the page can send them there.
 */
export function learnerAccess(step: StepKey, settings: AcademySettings, rows: ProgressRow[], today = lagosToday()): Access {
  if (!isUnlocked(step, settings, today)) return { open: false, reason: "date", opens: unlockDate(step, settings) };
  const byStep = new Map(rows.map((r) => [r.step, r]));
  const needs = STEP_KEYS.slice(0, STEP_KEYS.indexOf(step)).find((k) => stepStatus(k, byStep.get(k), true) !== "done");
  return needs ? { open: false, reason: "previous", needs } : { open: true };
}

/**
 * Facilitator Guide section 04: quizzes 40, blueprint sections 40, reflections 20; pass mark 70.
 * Blueprint (0–4) and reflection (0–2) marks are full on submission unless HR sets a score.
 */
export function computeScore(rows: ProgressRow[]) {
  const byStep = new Map(rows.map((r) => [r.step, r]));
  let quiz = 0, checkpoint = 0, reflection = 0;
  let quizzesDone = 0, sectionsDone = 0, reflectionsDone = 0;
  const safetyOpen: string[] = [];
  let unreviewed = 0;

  for (const key of CHAPTER_KEYS) {
    const r = byStep.get(key);
    if (!r) continue;
    if ((r.checkpoint_submitted_at || r.reflection_submitted_at) && !r.reviewed_at) unreviewed++;
    if (r.quiz_submitted_at) {
      quizzesDone++;
      quiz += r.quiz_score ?? 0;
      if (r.quiz_safety_misses?.length) safetyOpen.push(key);
    }
    if (r.checkpoint_submitted_at) {
      sectionsDone++;
      checkpoint += r.hr_checkpoint_score ?? 4;
    } else if (r.hr_checkpoint_score != null) checkpoint += r.hr_checkpoint_score;
    if (r.reflection_submitted_at) {
      reflectionsDone++;
      reflection += r.hr_reflection_score ?? 2;
    }
  }
  const quizPts = (quiz / 25) * 40;
  const checkpointPts = (checkpoint / 20) * 40;
  const reflectionPts = (reflection / 10) * 20;
  const total = Math.round(quizPts + checkpointPts + reflectionPts);
  const finalDone = Boolean(byStep.get("final")?.checkpoint_submitted_at);

  const gate = {
    score: total >= 70,
    quizzes: quizzesDone === 5,
    sections: sectionsDone === 5,
    final: finalDone,
    safety: safetyOpen.length === 0,
  };
  return {
    total,
    quizPts: Math.round(quizPts),
    checkpointPts: Math.round(checkpointPts),
    reflectionPts: Math.round(reflectionPts),
    quizzesDone,
    sectionsDone,
    reflectionsDone,
    finalDone,
    safetyOpen,
    /** Chapters with written work HR hasn't reviewed: their blueprint/reflection marks are provisional (full). */
    unreviewed,
    gate,
    meetsStandard: Object.values(gate).every(Boolean),
  };
}

export type ReviewState = "not_ready" | "waiting" | "changes" | "approved";

/** Where a step stands in HR review. A step is ready for review once the learner has finished it. */
export function reviewState(step: StepKey, row: ProgressRow | undefined): ReviewState {
  if (!row || step === "orientation") return "not_ready"; // orientation isn't marked
  if (row.reviewed_at) return "approved";
  if (row.changes_requested_at) return "changes";
  return stepStatus(step, row, true) === "done" ? "waiting" : "not_ready";
}

/** A reviewed step locks the quiz too, except while a safety question is still wrong (she must be able to fix it). */
export function quizLocked(row: ProgressRow | undefined) {
  return Boolean(row?.reviewed_at) && !row?.quiz_safety_misses?.length;
}
