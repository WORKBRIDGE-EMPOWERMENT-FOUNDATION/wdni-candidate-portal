import "server-only";
import { chapterByKey, type ChapterKey, type QuizQuestion } from "./content";

// Answer key. Questions 1–5 of each chapter come from the Facilitator & Implementation Guide (section
// 05); 6–10 were added to make a question bank so retakes aren't the same five questions. Internal:
// never sent to the browser before a learner submits. answer: 0 = A, 1 = B, 2 = C.
type Key = { answer: 0 | 1 | 2; why: string; safety?: boolean };

export const ANSWERS: Record<string, Key> = {
  // Chapter 1
  "ch1-q1": { answer: 0, why: "The academy prepares you for professional training and work. It does not award a licence or guarantee a job." },
  "ch1-q2": { answer: 1, why: "Missing a live session is fine. Ask for the recording or support; never share your password." },
  "ch1-q3": { answer: 2, why: "Professional identity is built on honesty, punctuality and responsibility, not claims or other people's details." },
  "ch1-q4": { answer: 1, why: "Completion confirms you finished the readiness course, nothing more. It is not a job or a vehicle." },
  "ch1-q5": { answer: 0, why: "A good goal is small and achievable: complete this week's activity and ask for feedback." },
  "ch1-q6": { answer: 1, why: "Everyone completes the same readiness steps. Driving experience is valuable but doesn't replace verified competency." },
  "ch1-q7": { answer: 2, why: "NITT handles professional driver training, assessment and certification. WDNI coordinates the programme." },
  "ch1-q8": { answer: 0, why: "Short sessions add up, and telling the team early means they can help: recordings, summaries or extra time." },
  "ch1-q9": { answer: 1, why: "FEDAN mobilises participants and supports industry links and employment." },
  "ch1-q10": { answer: 2, why: "Everyone starts from a different place. Respect other learners and keep progress private." },
  // Chapter 2
  "ch2-q1": { answer: 2, why: "Logos can be copied. Trust only official channels you verify yourself, and never a link asking for a PIN." },
  "ch2-q2": { answer: 1, why: "OTPs and passwords are keys to your accounts. Nobody genuine, including WDNI, will ask for them.", safety: true },
  "ch2-q3": { answer: 0, why: "A clear subject, a clear purpose and respectful language make a message professional." },
  "ch2-q4": { answer: 2, why: "AI can make mistakes or exaggerate. Check and correct anything it writes about you before using it.", safety: true },
  "ch2-q5": { answer: 1, why: "Use redacted or fictional samples as evidence. Never share bank statements or ID documents." },
  "ch2-q6": { answer: 1, why: "WDNI will never ask for your BVN, PIN or OTP by message. Urgency is a common scam trick: pause and verify.", safety: true },
  "ch2-q7": { answer: 0, why: "Apps from links or random websites can steal your information. Use the official store." },
  "ch2-q8": { answer: 1, why: "A quick check avoids sending the wrong file or someone's private information." },
  "ch2-q9": { answer: 2, why: "A clear name says what the file is, so you and others can find it later." },
  "ch2-q10": { answer: 0, why: "Public AI tools may keep what you type. Never paste passengers' or anyone's personal records into them.", safety: true },
  // Chapter 3
  "ch3-q1": { answer: 0, why: "Set or change navigation only when you are safely stopped. Handling your phone while driving causes crashes.", safety: true },
  "ch3-q2": { answer: 1, why: "A manifest confirms the authorised trip and passengers. It is private and never shared publicly." },
  "ch3-q3": { answer: 2, why: "Confirm with dispatch and record the issue. Ignoring it or closing the trip hides the problem." },
  "ch3-q4": { answer: 0, why: "Practice uses fictional bookings only, never real passengers' documents or numbers." },
  "ch3-q5": { answer: 1, why: "Safety and authorised procedures always come before the schedule or extra bookings.", safety: true },
  "ch3-q6": { answer: 2, why: "Never handle the phone while moving. Keep going safely and change the route only when stopped somewhere safe.", safety: true },
  "ch3-q7": { answer: 1, why: "Passenger details are confidential. Decline politely, even if they seem to know each other." },
  "ch3-q8": { answer: 0, why: "Confirming vehicle, pickup, destination, time and bookings before you leave prevents most problems." },
  "ch3-q9": { answer: 2, why: "Overloading is unsafe and unlawful. Refuse, and report the instruction to a supervisor.", safety: true },
  "ch3-q10": { answer: 0, why: "Records are updated only when safely stopped. Your attention belongs on the road." , safety: true },
  // Chapter 4
  "ch4-q1": { answer: 1, why: "₦150,000 − ₦105,000 = ₦45,000." },
  "ch4-q2": { answer: 2, why: "Two verified payments of ₦3,500 make ₦7,000. The third stays pending until it is verified." },
  "ch4-q3": { answer: 0, why: "Screenshots can be faked. Confirm payments with the provider or official account.", safety: true },
  "ch4-q4": { answer: 1, why: "Look at the whole agreement: total cost, insurance, responsibilities and terms, not just the weekly payment." },
  "ch4-q5": { answer: 2, why: "The budget is a fictional learning example. It is not a promise of future pay." },
  "ch4-q6": { answer: 1, why: "Gross pay is before deductions. Take-home (net) pay is what reaches you after deductions." },
  "ch4-q7": { answer: 1, why: "₦120,000 − ₦90,000 = ₦30,000." },
  "ch4-q8": { answer: 2, why: "Pressure, personal accounts and “no paperwork” are warning signs. Get everything in writing and verify first.", safety: true },
  "ch4-q9": { answer: 0, why: "Keeping them separate shows you exactly what the work earns and costs, so you can plan." },
  "ch4-q10": { answer: 0, why: "A screenshot isn't proof. Record it as pending until the payment is confirmed.", safety: true },
  // Chapter 5
  "ch5-q1": { answer: 1, why: "Never drive before you are trained and authorised. Decline and report the pressure through the official channel.", safety: true },
  "ch5-q2": { answer: 2, why: "Your profile must show your real experience and actual training status. Never invent skills." },
  "ch5-q3": { answer: 0, why: "Stay calm, acknowledge the complaint and escalate it properly. Never insult or expose a passenger." },
  "ch5-q4": { answer: 1, why: "A good job discussion covers pay, hours, welfare, safety and responsibilities." },
  "ch5-q5": { answer: 2, why: "Put your safety first and use confidential support or reporting. Silence or public posts make it worse.", safety: true },
  "ch5-q6": { answer: 1, why: "Telling people early and honestly is professional. Speeding to make up time is dangerous." },
  "ch5-q7": { answer: 2, why: "Fatigue causes crashes. Stop somewhere safe and tell dispatch or your supervisor.", safety: true },
  "ch5-q8": { answer: 0, why: "Honesty about your training status protects you. Never claim a licence or certificate you don't have." },
  "ch5-q9": { answer: 1, why: "Passenger information is confidential. Don't spread it; report it so it can be dealt with." },
  "ch5-q10": { answer: 1, why: "Employers want to hear your real experience, your goals and that you're ready to learn." },
};

export const QUIZ_LENGTH = 5;

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Five questions for one attempt: up to two safety questions, the rest at random, in a mixed order. */
export function pickQuiz(chapter: ChapterKey): QuizQuestion[] {
  const bank = chapterByKey(chapter)!.quiz;
  const safetyPool = shuffle(bank.filter((q) => ANSWERS[q.id]?.safety));
  const otherPool = shuffle(bank.filter((q) => !ANSWERS[q.id]?.safety));
  const safety = safetyPool.slice(0, 2);
  const rest = otherPool.slice(0, QUIZ_LENGTH - safety.length);
  // Top up from leftover safety questions only if a chapter ever has too few others.
  const fill = safetyPool.slice(2, 2 + Math.max(0, QUIZ_LENGTH - safety.length - rest.length));
  return shuffle([...safety, ...rest, ...fill]);
}

export type QuizResult = {
  score: number;
  total: number;
  safetyMisses: string[];
  results: { id: string; q: string; options: string[]; correct: boolean; answer: number; why: string; safety: boolean }[];
};

/** Marks one attempt. `ids` are the questions the learner was shown, `picked` their answers in the same order. */
export function markQuiz(chapter: ChapterKey, ids: string[], picked: number[]): QuizResult | null {
  const bank = new Map(chapterByKey(chapter)!.quiz.map((q) => [q.id, q]));
  if (ids.length !== QUIZ_LENGTH || new Set(ids).size !== QUIZ_LENGTH || !ids.every((id) => bank.has(id))) return null;
  const results = ids.map((id, i) => {
    const k = ANSWERS[id];
    const q = bank.get(id)!;
    return { id, q: q.q, options: [...q.options], correct: picked[i] === k.answer, answer: k.answer, why: k.why, safety: Boolean(k.safety) };
  });
  return {
    score: results.filter((r) => r.correct).length,
    total: QUIZ_LENGTH,
    safetyMisses: results.filter((r) => r.safety && !r.correct).map((r) => r.id),
    results,
  };
}

export function questionText(id: string) {
  const chapter = id.split("-")[0];
  return chapterByKey(chapter)?.quiz.find((q) => q.id === id)?.q ?? id;
}
