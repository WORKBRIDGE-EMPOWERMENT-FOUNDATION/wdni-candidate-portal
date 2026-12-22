import "server-only";
import type { ChapterKey } from "./content";

// Answer key from the Facilitator & Implementation Guide (section 05). Internal: never sent to the
// browser before a learner submits. Indexes are 0 = A, 1 = B, 2 = C.
type Key = { answer: 0 | 1 | 2; why: string; safety?: boolean };

export const ANSWERS: Record<ChapterKey, Key[]> = {
  ch1: [
    { answer: 0, why: "The academy prepares you for professional training and work. It does not award a licence or guarantee a job." },
    { answer: 1, why: "Missing a live session is fine. Ask for the recording or support; never share your password." },
    { answer: 2, why: "Professional identity is built on honesty, punctuality and responsibility, not claims or other people's details." },
    { answer: 1, why: "Completion confirms you finished the readiness course, nothing more. It is not a job or a vehicle." },
    { answer: 0, why: "A good goal is small and achievable: complete this week's activity and ask for feedback." },
  ],
  ch2: [
    { answer: 2, why: "Logos can be copied. Trust only official channels you verify yourself, and never a link asking for a PIN." },
    { answer: 1, why: "OTPs and passwords are keys to your accounts. Nobody genuine, including WDNI, will ask for them.", safety: true },
    { answer: 0, why: "A clear subject, a clear purpose and respectful language make a message professional." },
    { answer: 2, why: "AI can make mistakes or exaggerate. Check and correct anything it writes about you before using it.", safety: true },
    { answer: 1, why: "Use redacted or fictional samples as evidence. Never share bank statements or ID documents." },
  ],
  ch3: [
    { answer: 0, why: "Set or change navigation only when you are safely stopped. Handling your phone while driving causes crashes.", safety: true },
    { answer: 1, why: "A manifest confirms the authorised trip and passengers. It is private and never shared publicly." },
    { answer: 2, why: "Confirm with dispatch and record the issue. Ignoring it or closing the trip hides the problem." },
    { answer: 0, why: "Practice uses fictional bookings only, never real passengers' documents or numbers." },
    { answer: 1, why: "Safety and authorised procedures always come before the schedule or extra bookings.", safety: true },
  ],
  ch4: [
    { answer: 1, why: "₦150,000 − ₦105,000 = ₦45,000." },
    { answer: 2, why: "Two verified payments of ₦3,500 make ₦7,000. The third stays pending until it is verified." },
    { answer: 0, why: "Screenshots can be faked. Confirm payments with the provider or official account.", safety: true },
    { answer: 1, why: "Look at the whole agreement: total cost, insurance, responsibilities and terms, not just the weekly payment." },
    { answer: 2, why: "The budget is a fictional learning example. It is not a promise of future pay." },
  ],
  ch5: [
    { answer: 1, why: "Never drive before you are trained and authorised. Decline and report the pressure through the official channel.", safety: true },
    { answer: 2, why: "Your profile must show your real experience and actual training status. Never invent skills." },
    { answer: 0, why: "Stay calm, acknowledge the complaint and escalate it properly. Never insult or expose a passenger." },
    { answer: 1, why: "A good job discussion covers pay, hours, welfare, safety and responsibilities." },
    { answer: 2, why: "Put your safety first and use confidential support or reporting. Silence or public posts make it worse.", safety: true },
  ],
};

export type QuizResult = {
  score: number;
  total: number;
  safetyMisses: number[];
  results: { correct: boolean; answer: number; why: string; safety: boolean }[];
};

export function markQuiz(chapter: ChapterKey, picked: number[]): QuizResult {
  const key = ANSWERS[chapter];
  const results = key.map((k, i) => ({
    correct: picked[i] === k.answer,
    answer: k.answer,
    why: k.why,
    safety: Boolean(k.safety),
  }));
  return {
    score: results.filter((r) => r.correct).length,
    total: key.length,
    safetyMisses: results.flatMap((r, i) => (r.safety && !r.correct ? [i + 1] : [])),
    results,
  };
}
