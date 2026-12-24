import "server-only";
import { chapterByKey, type ChapterKey, type QuizQuestion } from "./content";

// Answer key for the five questions per chapter in the Facilitator & Implementation Guide (section 05).
// Internal: the answer and explanation reach the browser only once a learner has passed or used all
// their attempts; before that, a wrong answer gets a hint that doesn't give the answer away.
// answer: 0 = A, 1 = B, 2 = C.
type Key = { answer: 0 | 1 | 2; why: string; safety?: boolean };

export const ANSWERS: Record<string, Key> = {
  // Chapter 1
  "ch1-q1": { answer: 0, why: "The academy prepares you for professional training and work. It does not award a licence or guarantee a job." },
  "ch1-q2": { answer: 1, why: "Missing a live session is fine. Ask for the recording or support; never share your password." },
  "ch1-q3": { answer: 2, why: "Professional identity is built on honesty, punctuality and responsibility, not claims or other people's details." },
  "ch1-q4": { answer: 1, why: "Completion confirms you finished the readiness course, nothing more. It is not a job or a vehicle." },
  "ch1-q5": { answer: 0, why: "A good goal is small and achievable: complete this week's activity and ask for feedback." },
  // Chapter 2
  "ch2-q1": { answer: 2, why: "Logos can be copied. Trust only official channels you verify yourself, and never a link asking for a PIN." },
  "ch2-q2": { answer: 1, why: "OTPs and passwords are keys to your accounts. Nobody genuine, including WDNI, will ask for them.", safety: true },
  "ch2-q3": { answer: 0, why: "A clear subject, a clear purpose and respectful language make a message professional." },
  "ch2-q4": { answer: 2, why: "AI can make mistakes or exaggerate. Check and correct anything it writes about you before using it.", safety: true },
  "ch2-q5": { answer: 1, why: "Use redacted or fictional samples as evidence. Never share bank statements or ID documents." },
  // Chapter 3
  "ch3-q1": { answer: 0, why: "Set or change navigation only when you are safely stopped. Handling your phone while driving causes crashes.", safety: true },
  "ch3-q2": { answer: 1, why: "A manifest confirms the authorised trip and passengers. It is private and never shared publicly." },
  "ch3-q3": { answer: 2, why: "Confirm with dispatch and record the issue. Ignoring it or closing the trip hides the problem." },
  "ch3-q4": { answer: 0, why: "Practice uses fictional bookings only, never real passengers' documents or numbers." },
  "ch3-q5": { answer: 1, why: "Safety and authorised procedures always come before the schedule or extra bookings.", safety: true },
  // Chapter 4
  "ch4-q1": { answer: 1, why: "₦150,000 − ₦105,000 = ₦45,000." },
  "ch4-q2": { answer: 2, why: "Two verified payments of ₦3,500 make ₦7,000. The third stays pending until it is verified." },
  "ch4-q3": { answer: 0, why: "Screenshots can be faked. Confirm payments with the provider or official account.", safety: true },
  "ch4-q4": { answer: 1, why: "Look at the whole agreement: total cost, insurance, responsibilities and terms, not just the weekly payment." },
  "ch4-q5": { answer: 2, why: "The budget is a fictional learning example. It is not a promise of future pay." },
  // Chapter 5
  "ch5-q1": { answer: 1, why: "Never drive before you are trained and authorised. Decline and report the pressure through the official channel.", safety: true },
  "ch5-q2": { answer: 2, why: "Your profile must show your real experience and actual training status. Never invent skills." },
  "ch5-q3": { answer: 0, why: "Stay calm, acknowledge the complaint and escalate it properly. Never insult or expose a passenger." },
  "ch5-q4": { answer: 1, why: "A good job discussion covers pay, hours, welfare, safety and responsibilities." },
  "ch5-q5": { answer: 2, why: "Put your safety first and use confidential support or reporting. Silence or public posts make it worse.", safety: true },
};

/** Shown for a wrong answer while attempts remain. Points the learner back to the idea, not the option. */
export const HINTS: Record<string, string> = {
  "ch1-q1": "Think about what comes after this academy, and what it can and can’t promise.",
  "ch1-q2": "Missing a session is okay. What keeps you learning and your account safe?",
  "ch1-q3": "A professional identity is about how you behave, every day.",
  "ch1-q4": "Re-read what the certificate of completion does and does not mean.",
  "ch1-q5": "A good goal is small, within your control, and helps you improve.",
  "ch2-q1": "Logos are easy to copy. How can you be sure who a message is really from?",
  "ch2-q2": "Some things are keys to your accounts. Those never leave you.",
  "ch2-q3": "Picture the person reading it: what helps them understand quickly and respectfully?",
  "ch2-q4": "AI can get things wrong about you. Who is responsible for what you submit?",
  "ch2-q5": "Evidence should show your skill without exposing anyone’s private documents.",
  "ch3-q1": "Your hands and eyes belong on the road when the vehicle is moving.",
  "ch3-q2": "A manifest is a working record. What does it confirm, and who should see it?",
  "ch3-q3": "When a record is wrong, the right move is to check and keep an honest record.",
  "ch3-q4": "Practice never uses real people’s information.",
  "ch3-q5": "Being on time matters, but one thing always comes first.",
  "ch4-q1": "Work it out: take the expenses away from the income.",
  "ch4-q2": "Count only payments that are verified, then add them up.",
  "ch4-q3": "Images can be edited. What counts as real confirmation of a payment?",
  "ch4-q4": "The weekly amount is only one part of an agreement. What else could cost you?",
  "ch4-q5": "Think about where the example budget’s numbers come from.",
  "ch5-q1": "You drive only once you’re trained and authorised. What do you do when pressured?",
  "ch5-q2": "A profile must be true and must only contain your own information.",
  "ch5-q3": "Stay calm and professional, and use the proper route for complaints.",
  "ch5-q4": "A job is more than the pay. What else affects your safety and wellbeing?",
  "ch5-q5": "Your safety comes first. Is there a private, safe way to get help?",
};

export const QUIZ_LENGTH = 5;
export const MAX_ATTEMPTS = 4;
/** 4 of 5 (80%, above the 70% course pass mark) with every safety question right. */
export const QUIZ_PASS_SCORE = 4;

/** The chapter's quiz: the same five questions, in the same order, for everyone on every attempt. */
export function chapterQuiz(chapter: ChapterKey): QuizQuestion[] {
  return chapterByKey(chapter)!.quiz.slice(0, QUIZ_LENGTH);
}

export function quizPassed(score: number | null | undefined, safetyMisses: string[] | null | undefined) {
  return (score ?? 0) >= QUIZ_PASS_SCORE && !(safetyMisses?.length);
}

export type QuizResult = { score: number; total: number; safetyMisses: string[] };

/** One question in a learner's review. `answer` and `why` are present only once answers are revealed. */
export type ReviewItem = {
  id: string;
  q: string;
  options: string[];
  picked: number;
  correct: boolean;
  safety: boolean;
  answer?: number;
  why?: string;
  hint?: string;
};

/** Marks one attempt. `picked` are the learner's answers in question order; null if malformed. */
export function markQuiz(chapter: ChapterKey, picked: number[]): QuizResult | null {
  const qs = chapterQuiz(chapter);
  if (picked.length !== qs.length || !picked.every((p) => Number.isInteger(p) && p >= 0 && p <= 2)) return null;
  const correct = qs.map((q, i) => picked[i] === ANSWERS[q.id].answer);
  return {
    score: correct.filter(Boolean).length,
    total: qs.length,
    safetyMisses: qs.filter((q, i) => ANSWERS[q.id].safety && !correct[i]).map((q) => q.id),
  };
}

/**
 * The review for a stored attempt. `reveal` adds the correct answers and explanations; otherwise wrong
 * answers get only a hint. Null if the attempt was taken on an older version of the quiz.
 */
export function reviewAttempt(chapter: ChapterKey, ids: string[] | null, picked: number[] | null, reveal: boolean): ReviewItem[] | null {
  const qs = chapterQuiz(chapter);
  if (!ids || !picked || ids.length !== qs.length || !qs.every((q, i) => q.id === ids[i])) return null;
  return qs.map((q, i) => {
    const k = ANSWERS[q.id];
    const correct = picked[i] === k.answer;
    const item: ReviewItem = { id: q.id, q: q.q, options: [...q.options], picked: picked[i], correct, safety: Boolean(k.safety) };
    if (reveal) {
      item.answer = k.answer;
      item.why = k.why;
    } else if (!correct) {
      item.hint = HINTS[q.id];
    }
    return item;
  });
}

export function questionText(id: string) {
  const chapter = id.split("-")[0];
  return chapterByKey(chapter)?.quiz.find((q) => q.id === id)?.q ?? id;
}
