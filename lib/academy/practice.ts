// Practice exercises for the academy chapters. Not scored or saved: learners try, get instant
// feedback, and can repeat. All names, numbers and messages are fictional.

export type PracticeOption = { label: string; correct: boolean; feedback: string };
export type PracticeItem = {
  id: string;
  prompt: string;
  /** Optional message shown as a chat bubble (for the scam spotter). */
  message?: { from: string; channel: string; text: string };
  options: PracticeOption[];
};
export type Practice = { title: string; intro: string; items: PracticeItem[] };

const trust = (correct: boolean, feedback: string): PracticeOption[] => [
  { label: "Trust it", correct, feedback },
  { label: "Don’t trust it", correct: !correct, feedback },
];

export const SCAM_SPOTTER: Practice = {
  title: "Practice: spot the scam",
  intro: "Six messages a WDNI candidate might receive. Decide whether to trust each one.",
  items: [
    {
      id: "s1",
      prompt: "Would you trust this message?",
      message: { from: "+234 803 000 0000", channel: "SMS", text: "WDNI ALERT: Your training slot will be CANCELLED in 1 hour. Reply with the OTP we just sent you to keep it." },
      options: trust(false, "Scam. Urgency plus a request for an OTP is the classic trick. WDNI will never ask for an OTP, PIN or password."),
    },
    {
      id: "s2",
      prompt: "Would you trust this message?",
      message: { from: "OE Alert", channel: "SMS", text: "WDNI: Chapter 3 is now open. Sign in at portal.wdni.ng to continue your course." },
      options: trust(true, "This looks genuine: it asks for nothing private and points to the official portal. Even so, type portal.wdni.ng yourself rather than tapping unknown links."),
    },
    {
      id: "s3",
      prompt: "Would you trust this message?",
      message: { from: "WDNI Support 🚗", channel: "WhatsApp", text: "Congratulations!! You have been selected for a FREE car. Pay ₦25,000 processing fee to Opay 812xxxxxxx to claim today." },
      options: trust(false, "Scam. WDNI never asks for fees to a personal account, and “free car” offers with deadlines are a warning sign."),
    },
    {
      id: "s4",
      prompt: "Would you trust this message?",
      message: { from: "admin@workbridgefoundation.org", channel: "Email", text: "Hello Amina, the recording of Monday’s webinar is now available under Sessions in your portal." },
      options: trust(true, "Genuine: it comes from the official address you know, asks for nothing, and tells you where to look in the portal."),
    },
    {
      id: "s5",
      prompt: "Would you trust this message?",
      message: { from: "BANK-ALERT", channel: "SMS", text: "Your account has been BLOCKED. Click bit.ly/unblk-acct and enter your BVN and PIN to unblock now." },
      options: trust(false, "Scam. Banks never ask for your PIN or BVN through a link. Call your bank on the number on your card instead."),
    },
    {
      id: "s6",
      prompt: "Would you trust this message?",
      message: { from: "Fellow learner", channel: "WhatsApp group", text: "Pls send me your portal login code, I want to check my quiz from your account 🙏" },
      options: trust(false, "Never share sign-in codes or passwords, even with friends. Your account and results are yours alone."),
    },
  ],
};

export const TRIP_PRACTICE: Practice = {
  title: "Practice: run a mock trip",
  intro: "Fictional trip: Ojota terminal → Ikeja terminal, departing 7:30 am, 10 passengers booked, 10 seats. Choose what you would do.",
  items: [
    {
      id: "t1",
      prompt: "An extra passenger without a booking asks to board. All 10 seats are taken.",
      options: [
        { label: "Let them squeeze in, it’s a short trip", correct: false, feedback: "Overloading is unsafe and unlawful, however short the trip." },
        { label: "Politely decline, and tell dispatch so they can help the person", correct: true, feedback: "Right. Follow the manifest, don’t overload, and let dispatch handle extra demand." },
        { label: "Take cash from them and let them stand", correct: false, feedback: "Unbooked cash fares and standing passengers break procedure and put everyone at risk." },
      ],
    },
    {
      id: "t2",
      prompt: "Dispatch sends you a change of pickup point while you’re driving.",
      options: [
        { label: "Read and reply at the next red light", correct: false, feedback: "A red light is still driving. Handling the phone there is unsafe." },
        { label: "Pull over somewhere safe, then read and confirm", correct: true, feedback: "Right. Phone and records only when safely stopped." },
        { label: "Read it quickly while moving slowly", correct: false, feedback: "Even a quick look takes your eyes off the road. Stop safely first." },
      ],
    },
    {
      id: "t3",
      prompt: "At 7:30 one booked passenger hasn’t arrived.",
      options: [
        { label: "Leave and mark them as boarded", correct: false, feedback: "Never record something that didn’t happen. Records must be accurate." },
        { label: "Wait the agreed time, contact dispatch, then record a no-show", correct: true, feedback: "Right. Follow the agreed waiting time and record the exception honestly." },
        { label: "Wait as long as it takes", correct: false, feedback: "Other passengers are waiting too. Follow the agreed procedure with dispatch." },
      ],
    },
    {
      id: "t4",
      prompt: "A passenger asks to be dropped on the expressway shoulder near their house.",
      options: [
        { label: "Stop on the shoulder to help them", correct: false, feedback: "Unauthorised stops on an expressway are dangerous for everyone." },
        { label: "Explain kindly that you can only stop at safe, authorised points", correct: true, feedback: "Right. Be polite, explain the rule, and suggest the nearest authorised stop." },
        { label: "Ignore the request", correct: false, feedback: "Always respond respectfully, even when the answer is no." },
      ],
    },
  ],
};

export const WORKPLACE_PRACTICE: Practice = {
  title: "Practice: workplace situations",
  intro: "Five situations a professional driver may face. Choose the best response.",
  items: [
    {
      id: "w1",
      prompt: "Traffic made you 15 minutes late. The customer shouts at you as you arrive.",
      options: [
        { label: "Shout back: the traffic wasn’t your fault", correct: false, feedback: "Arguing makes it worse. Stay calm and professional." },
        { label: "Stay calm, apologise for the delay and explain briefly", correct: true, feedback: "Right. Acknowledge, apologise, and report it to dispatch if it continues." },
        { label: "Drive off and leave them", correct: false, feedback: "Abandoning a customer is unprofessional. Stay calm and escalate if needed." },
      ],
    },
    {
      id: "w2",
      prompt: "A supervisor asks you to take a vehicle with faulty brakes out “just this once”.",
      options: [
        { label: "Do it to keep your job", correct: false, feedback: "No job is worth a crash. You can refuse unsafe instructions." },
        { label: "Drive it slowly and carefully", correct: false, feedback: "Faulty brakes are unsafe at any speed." },
        { label: "Refuse, explain that it’s unsafe, and report it", correct: true, feedback: "Right. Refuse unsafe instructions and report them through the proper channel." },
      ],
    },
    {
      id: "w3",
      prompt: "A passenger keeps making personal comments that make you uncomfortable.",
      options: [
        { label: "Stay professional, set a clear boundary, and report it", correct: true, feedback: "Right. You don’t have to accept harassment. If you feel in danger, stop somewhere safe and get help." },
        { label: "Say nothing, ever, to protect the programme", correct: false, feedback: "Staying silent doesn’t protect anyone. Use the confidential reporting route." },
        { label: "Post their photo and details online", correct: false, feedback: "Posting someone’s details can put you at risk too. Report it properly instead." },
      ],
    },
    {
      id: "w4",
      prompt: "After a trip, you find a phone left on a seat.",
      options: [
        { label: "Keep it until someone calls", correct: false, feedback: "Lost property must be handed in, not kept." },
        { label: "Report it to dispatch and hand it in as the procedure says", correct: true, feedback: "Right. Honesty with lost property builds trust with passengers and employers." },
        { label: "Give it to the next passenger who says it’s theirs", correct: false, feedback: "You can’t verify that. Hand it in so the owner can be confirmed." },
      ],
    },
    {
      id: "w5",
      prompt: "A company offers you a driving job but won’t say the pay until you start, and wants a “registration fee”.",
      options: [
        { label: "Accept and pay the fee quickly", correct: false, feedback: "Genuine employers don’t charge you to get a job. This is a warning sign." },
        { label: "Ask for pay, hours, insurance and terms in writing first, and don’t pay any fee", correct: true, feedback: "Right. Know the terms before you accept, and never pay to be employed." },
        { label: "Send them your ID and bank details so they can check you", correct: false, feedback: "Don’t share documents or bank details with an unverified employer." },
      ],
    },
  ],
};

export const PRACTICE_BY_CHAPTER: Record<string, Practice | "budget"> = {
  ch2: SCAM_SPOTTER,
  ch3: TRIP_PRACTICE,
  ch4: "budget",
  ch5: WORKPLACE_PRACTICE,
};

export const BUDGET_DEFAULTS = {
  income: 150000,
  expenses: [
    { label: "Rent", amount: 40000 },
    { label: "Food", amount: 30000 },
    { label: "Transport", amount: 20000 },
    { label: "Phone & data", amount: 5000 },
    { label: "Family support", amount: 10000 },
  ],
};

export const TICKETS = [
  { id: "T-101", amount: 3500, evidence: "Payment confirmed in the official booking system", verified: true },
  { id: "T-102", amount: 3500, evidence: "Bank alert received in the company account", verified: true },
  { id: "T-103", amount: 3500, evidence: "Passenger showed a transfer screenshot; nothing received yet", verified: false },
];
