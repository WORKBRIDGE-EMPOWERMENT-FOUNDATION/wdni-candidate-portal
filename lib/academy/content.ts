// Beyond the Wheel: Pre-Training Readiness Academy (2027 proposed edition).
// Course text adapted from the WDNI Participant Course PDF. Safe to import in the browser:
// quiz answer keys live in ./answers.ts (server only).

export type StepKey = "orientation" | "ch1" | "ch2" | "ch3" | "ch4" | "ch5" | "final";
export const STEP_KEYS: StepKey[] = ["orientation", "ch1", "ch2", "ch3", "ch4", "ch5", "final"];
export const CHAPTER_KEYS = ["ch1", "ch2", "ch3", "ch4", "ch5"] as const;
export type ChapterKey = (typeof CHAPTER_KEYS)[number];

export function isStepKey(v: string): v is StepKey {
  return (STEP_KEYS as string[]).includes(v);
}
export function isChapterKey(v: string): v is ChapterKey {
  return (CHAPTER_KEYS as readonly string[]).includes(v);
}

export type Field = {
  key: string;
  label: string;
  hint?: string;
  type: "text" | "textarea" | "choice" | "check" | "rating";
  options?: string[];
  required?: boolean;
  rows?: number;
  placeholder?: string;
};

export type QuizQuestion = { id: string; q: string; options: [string, string, string] };

export type Chapter = {
  key: ChapterKey;
  week: number;
  title: string;
  short: string;
  outcome: string;
  sections: { heading: string; body: string[] }[];
  scenario: string;
  resource: string;
  checkpoint: { title: string; intro: string; fields: Field[] };
  reflection: string;
  quiz: QuizQuestion[];
};

export const COURSE = {
  name: "Beyond the Wheel",
  title: "Pre-Training Readiness Academy",
  tagline: "Take practical steps towards a safe, confident and professional transport career.",
  disclaimer:
    "An independent WDNI preparation programme. It is not a UNITAR or NITT qualification, a driving licence, or a promise of training admission or employment.",
  completionMeaning:
    "A WDNI Pre-Training Completion Certificate confirms you completed this readiness programme only. It does not certify driving competence or guarantee a training place, employment, vehicle financing or a licence.",
  safetyRule:
    "All practice in this course is done while stationary, using fictional or non-sensitive information. The academy does not involve any driving practice.",
  privacyRule:
    "Do not include your NIN, phone or licence numbers, bank details, or real passenger information in any answer.",
};

export const WEEKLY_RHYTHM = [
  { when: "Monday", what: "Chapter opens, with a 45-minute webinar and 15 minutes of questions" },
  { when: "Tuesday–Thursday", what: "Read, practise and ask questions" },
  { when: "Friday by 11:59 pm", what: "Quiz, blueprint section and reflection submitted" },
  { when: "Weekend", what: "Watch the recording, get feedback and catch up" },
];

export const ORIENTATION = {
  title: "Before Chapter 1: Orientation",
  short: "Orientation",
  intro:
    "Tell us where you're starting from. This is private: it helps the team support you and is not scored.",
  fields: [
    { key: "pdf", label: "Can I open a PDF and save it?", type: "choice", options: ["Yes", "With help", "Not yet"], required: true },
    { key: "meeting", label: "Can I join an online meeting?", type: "choice", options: ["Yes", "With help", "Not yet"], required: true },
    { key: "message", label: "Can I write and send a professional message?", type: "choice", options: ["Yes", "With help", "Not yet"], required: true },
    { key: "driving", label: "Do I currently have driving experience?", type: "choice", options: ["None", "Some", "Experienced"], required: true },
    { key: "time", label: "How much time can I give each week?", type: "text", placeholder: "e.g. 3 hours, evenings and Saturday", required: true },
    { key: "support", label: "Do I need accessibility, language, data or device support? (optional)", hint: "Only the WDNI team sees this.", type: "textarea", rows: 2 },
    { key: "agree_honest", label: "I will be honest about my skills, experience and training status.", type: "check", required: true },
    { key: "agree_respect", label: "I will respect my fellow learners and their privacy.", type: "check", required: true },
    { key: "agree_channels", label: "I will use approved course channels and never share passwords, OTPs or sensitive documents in group discussions.", type: "check", required: true },
    { key: "agree_prep", label: "I understand this is preparation; professional instruction and assessment come later.", type: "check", required: true },
    { key: "goal", label: "My learning goal", hint: "What do you want to be able to do by the end of these six weeks?", type: "textarea", rows: 3, required: true },
  ] satisfies Field[],
};

export const CHAPTERS: Chapter[] = [
  {
    key: "ch1",
    week: 1,
    title: "Women, mobility and professional mindset",
    short: "Professional mindset",
    outcome: "Explain the WDNI journey, identify a career goal and make a realistic learning commitment.",
    sections: [
      {
        heading: "Your career starts with preparation",
        body: [
          "Professional driving is skilled work. It requires learning, punctuality, honesty, responsibility and respect for people.",
          "You may be new to driving or already have experience. Both groups need to learn according to their own starting point.",
        ],
      },
      {
        heading: "Understand the pathway",
        body: [
          "WDNI is building a pathway: register and verify, prepare, train and assess, certify where competent, apply for paid work, and monitor progress.",
          "Joining this course is not a licence or confirmation of a paid job. NITT professional training and employment arrangements will be communicated separately.",
        ],
      },
      {
        heading: "Build confidence through action",
        body: [
          "Choose a small, achievable learning goal, organise time for your studies and ask for support early.",
          "Your lived experience, communication and willingness to learn matter. Respect other candidates and avoid comparing progress publicly.",
        ],
      },
    ],
    scenario:
      "A candidate has never used a laptop and feels she is less qualified than friends who already drive. She can start with mobile learning, ask for support and complete the same core readiness exercises. Existing driving experience does not replace verified competency.",
    resource: "WDNI Digital Readiness Training Manual 2027: Orientation / introduction.",
    checkpoint: {
      title: "Blueprint section 1: My career goal",
      intro: "Together these answers make a 60–100 word introduction about you and your goal.",
      fields: [
        { key: "why", label: "Why I want a transport career", type: "textarea", rows: 3, required: true },
        { key: "role", label: "The role I would prefer", placeholder: "e.g. corporate driver, fleet driver, passenger transport", type: "text", required: true },
        { key: "experience", label: "My current experience", hint: "Be honest: “none yet” is a fine answer.", type: "textarea", rows: 2, required: true },
        { key: "obstacle", label: "One obstacle I may face", type: "textarea", rows: 2, required: true },
        { key: "commitment", label: "My weekly learning commitment", placeholder: "e.g. 2 hours on Tuesday and Thursday evenings", type: "text", required: true },
      ],
    },
    reflection: "What would a stable and dignified transport career mean to you?",
    quiz: [
      { id: "ch1-q1", q: "What is the purpose of this academy?", options: ["To prepare for professional training and work", "To award a driving licence", "To guarantee a job"] },
      { id: "ch1-q2", q: "What should a new learner do if she cannot join the webinar?", options: ["Give up", "Ask for a recording or support", "Share her password with another learner"] },
      { id: "ch1-q3", q: "What makes a professional identity?", options: ["Making unverified claims", "Posting other people’s details", "Honesty, punctuality and responsibility"] },
      { id: "ch1-q4", q: "What does course completion guarantee?", options: ["Immediate employment", "Readiness course completion only", "Automatic vehicle ownership"] },
      { id: "ch1-q5", q: "Which is a useful learning goal?", options: ["Complete this week’s activity and request feedback", "Compete with every candidate", "Avoid practising difficult tasks"] },
      { id: "ch1-q6", q: "You already drive for a living. What does this course mean for you?", options: ["You can skip the parts you know", "You still complete it: experience doesn’t replace verified competency", "You will be certified as a professional driver"] },
      { id: "ch1-q7", q: "Who provides professional driver training, assessment and certification in this programme?", options: ["WDNI", "Your former employer", "NITT"] },
      { id: "ch1-q8", q: "You’re struggling to find time to study this week. What is the best step?", options: ["Plan short study sessions and tell the team early", "Stop the course quietly", "Copy another learner’s answers"] },
      { id: "ch1-q9", q: "What is FEDAN’s role in the programme?", options: ["Issuing driving licences", "Mobilising participants and supporting employment", "Paying stipends"] },
      { id: "ch1-q10", q: "Which is true about comparing yourself with other candidates?", options: ["Post everyone’s scores so people try harder", "Only experienced drivers should finish the course", "Respect others and avoid comparing progress publicly"] },
    ],
  },
  {
    key: "ch2",
    week: 2,
    title: "Digital intelligence and responsible AI",
    short: "Digital skills & AI",
    outcome: "Use a smartphone for study and work, communicate professionally and protect personal information.",
    sections: [
      {
        heading: "Your smartphone is a learning tool",
        body: [
          "Join a class through the official link. Save the handbook in a “WDNI Learning” folder, name files clearly and check your internet connection.",
          "Use a screen lock and download apps only from official stores. Review before sending any attachment.",
        ],
      },
      {
        heading: "Professional online communication",
        body: [
          "Write a clear subject and a respectful message. In a work group, introduce yourself, state the purpose and avoid forwarding unverified messages.",
          "Never share passwords, PINs, OTPs, bank details or sensitive identification in a public group.",
        ],
      },
      {
        heading: "Using AI wisely",
        body: [
          "AI can help draft an interview introduction, explain a new idea or practise customer-service messages. Give it a clear request, then check the response for truth, accuracy and tone.",
          "Do not put personal or passenger records into public AI tools, and do not let AI claim experience you do not have.",
        ],
      },
    ],
    scenario:
      "Someone messages you that your training place will be withdrawn unless you send an OTP. Do not send it. Verify through the official WDNI contact. If a message looks convincing but urgent, pause and ask before acting.",
    resource: "WDNI Digital Readiness Training Manual 2027: sessions 01, 02 and 08.",
    checkpoint: {
      title: "Blueprint section 2: My digital skills",
      intro:
        "Create a “WDNI Learning” folder on your phone, save a fictional sample file in it, and draft a professional email to your facilitator. Then record what you did here, in text only.",
      fields: [
        { key: "folder", label: "I created a “WDNI Learning” folder and saved a sample file in it", type: "check", required: true },
        { key: "skills", label: "Two digital skills I can now demonstrate", type: "textarea", rows: 2, required: true },
        { key: "email", label: "My professional sample email (subject and message)", hint: "Write it to your facilitator. Use a fictional attachment name.", placeholder: "Subject: …\n\nDear …", type: "textarea", rows: 6, required: true },
        { key: "privacy", label: "One privacy practice I follow", type: "textarea", rows: 2, required: true },
        { key: "ai", label: "Optional: how I used AI to improve my introduction, and how I checked it stayed truthful", type: "textarea", rows: 3 },
      ],
    },
    reflection: "Which digital task is now easier, and where do you still need help?",
    quiz: [
      { id: "ch2-q1", q: "Which message should you trust?", options: ["Any message with a logo", "A link that asks for a bank PIN", "An official channel you independently verify"] },
      { id: "ch2-q2", q: "What must never be shared in a group?", options: ["A course question", "An OTP or password", "A fictional exercise"] },
      { id: "ch2-q3", q: "A strong professional email should have:", options: ["Clear subject, purpose and respectful language", "No subject and unrelated details", "A password attached"] },
      { id: "ch2-q4", q: "AI generates a statement about your driving experience. What next?", options: ["Submit without reading", "Share your ID to make it better", "Verify and correct it before use"] },
      { id: "ch2-q5", q: "Which learning evidence is appropriate?", options: ["Bank statement", "Redacted sample file or observed demonstration", "Passport displayed to the group"] },
      { id: "ch2-q6", q: "A WhatsApp message says: “WDNI: confirm your training place. Send your BVN to this number.” What do you do?", options: ["Send it quickly so you don’t lose your place", "Don’t send it; check through the official WDNI contact", "Forward it to the group to ask"] },
      { id: "ch2-q7", q: "Where should you download apps from?", options: ["The official app store on your phone", "A link in a text message", "Any website that offers it free"] },
      { id: "ch2-q8", q: "What should you do before sending an attachment?", options: ["Send it fast and check later", "Check it’s the right file and has no private information", "Rename it to “file”"] },
      { id: "ch2-q9", q: "Which is the clearest file name?", options: ["IMG_2034.jpg", "file(3).pdf", "WDNI_Ch2_Sample_Amina.pdf"] },
      { id: "ch2-q10", q: "Can you paste a passenger’s phone number and address into a public AI tool to help write a message?", options: ["No, never put personal records into public AI tools", "Yes, if the message is polite", "Yes, but only at night"] },
    ],
  },
  {
    key: "ch3",
    week: 3,
    title: "Smart transportation and service operations",
    short: "Transport operations",
    outcome: "Describe a scheduled transport workflow and use digital navigation and booking information safely.",
    sections: [
      {
        heading: "From booking to completed service",
        body: [
          "In a terminal-to-terminal service, dispatch assigns a trip. The driver confirms vehicle readiness, pickup and destination, scheduled time and authorised booking details.",
          "Boarding is verified, and the trip status and any exception are recorded. Use fictional passenger records for practice.",
        ],
      },
      {
        heading: "Navigation and planning",
        body: [
          "While stationary, find the correct terminal, compare routes and estimated travel time, and plan ahead. Set navigation before departure.",
          "Do not handle your phone or update trip records while driving. If you need to change settings, stop in a safe place first.",
        ],
      },
      {
        heading: "Customer service and exceptions",
        body: [
          "A professional driver confirms information calmly, respects passengers and promptly reports discrepancies to dispatch.",
          "Never ignore unauthorised stops, overloading, incidents or unsafe orders. Do not disclose passenger lists or private trip information. Follow approved procedures and put safety first.",
        ],
      },
    ],
    scenario:
      "A mock trip shows 10 bookings; an extra passenger asks to board without a booking. Confirm the manifest with dispatch, do not overload, and follow the authorised process. Update records only when stationary.",
    resource: "WDNI Digital Readiness Training Manual 2027: sessions 03 and 04.",
    checkpoint: {
      title: "Blueprint section 3: My transport readiness",
      intro:
        "Prepare a mock trip sheet between two public terminals or fictional locations. No real bookings, payments, driving or passenger data.",
      fields: [
        { key: "origin", label: "Origin", placeholder: "e.g. Ojota terminal", type: "text", required: true },
        { key: "destination", label: "Destination", type: "text", required: true },
        { key: "travel_time", label: "Expected travel time", placeholder: "e.g. 45 minutes", type: "text", required: true },
        { key: "departure", label: "Scheduled departure", placeholder: "e.g. 7:30 am", type: "text", required: true },
        { key: "bookings", label: "Bookings on the manifest (fictional)", placeholder: "e.g. 10 passengers", type: "text", required: true },
        { key: "checkin", label: "How I will check passengers in", type: "textarea", rows: 3, required: true },
        { key: "exception", label: "One exception that could happen, and how I would report it", type: "textarea", rows: 3, required: true },
        { key: "navigation", label: "How I set up navigation safely before the trip", type: "textarea", rows: 2, required: true },
      ],
    },
    reflection: "What is one decision that protects both a passenger and a driver?",
    quiz: [
      { id: "ch3-q1", q: "When should navigation be set or changed?", options: ["While safely stationary", "While driving through traffic", "Whenever a passenger asks, even while moving"] },
      { id: "ch3-q2", q: "What is a manifest used for?", options: ["Personal advertisement", "Confirming authorised trip/passenger details", "Sharing passenger records publicly"] },
      { id: "ch3-q3", q: "If the booking record is wrong:", options: ["Ignore it", "Mark the trip complete immediately", "Confirm with dispatch and record the issue"] },
      { id: "ch3-q4", q: "What information is safe for a class simulation?", options: ["Fictional bookings", "Passenger identity documents", "A real passenger’s confidential number"] },
      { id: "ch3-q5", q: "What should take priority over punctuality?", options: ["Completing a dashboard", "Safety and authorised procedures", "Getting additional bookings"] },
      { id: "ch3-q6", q: "Your map app shows a faster route while you’re driving. What do you do?", options: ["Tap to change it quickly", "Read the details while driving slowly", "Keep driving safely and only change it when stopped somewhere safe"] },
      { id: "ch3-q7", q: "A passenger asks for another passenger’s phone number. You:", options: ["Give it, they’re travelling together", "Politely decline; passenger information is private", "Post the manifest so they can find it"] },
      { id: "ch3-q8", q: "Before departure, what should a driver confirm?", options: ["Vehicle readiness, pickup, destination, time and booking details", "Only the destination", "Nothing: dispatch handles everything"] },
      { id: "ch3-q9", q: "Dispatch asks you to carry three more passengers than there are seats. You:", options: ["Do it to keep everyone happy", "Ask passengers to squeeze in", "Refuse to overload, and report it"] },
      { id: "ch3-q10", q: "When should you update the trip record after an incident?", options: ["Only when safely stopped", "While driving, so you don’t forget", "Never: it’s not your job"] },
    ],
  },
  {
    key: "ch4",
    week: 4,
    title: "Financial literacy and economic independence",
    short: "Money & independence",
    outcome: "Tell gross and net income apart, build a simple monthly budget and recognise suspicious payments and finance terms.",
    sections: [
      {
        heading: "Understand earnings",
        body: [
          "Gross pay is the amount before deductions. Take-home pay is what actually reaches you after deductions.",
          "Money left after essentials and work costs is available for saving or other purposes. Keep personal expenses separate from operating money and record what you spend.",
        ],
      },
      {
        heading: "Build a budget and savings habit",
        body: [
          "Example: fictional monthly income of ₦150,000 and essential/work expenses of ₦105,000 leave a balance of ₦45,000. You might put ₦25,000 into savings and ₦20,000 into an emergency or flexible fund.",
          "This is a learning example, not a promised WDNI salary or personal financial advice.",
        ],
      },
      {
        heading: "Payments and vehicle finance",
        body: [
          "Check a payment with the approved provider or official account, not a transfer screenshot alone. Never send PINs or OTPs.",
          "Know whether a vehicle arrangement is a lease, hire purchase or an employment role. Check the total cost, insurance, deductions, downtime, who owns the vehicle and what happens if a payment is missed, and ask for independent advice.",
        ],
      },
    ],
    scenario:
      "Three fictional tickets cost ₦3,500 each. Only two payments are verified. Verified receipts total ₦7,000, not ₦10,500. Record the pending payment and follow the approved reconciliation procedure. Never invent a receipt.",
    resource: "WDNI Digital Readiness Training Manual 2027: sessions 05 and 06.",
    checkpoint: {
      title: "Blueprint section 4: My financial plan",
      intro: "Use fictional figures only. Do not enter real bank or salary details.",
      fields: [
        { key: "income", label: "Monthly income (fictional)", placeholder: "₦", type: "text", required: true },
        { key: "expenses", label: "Essential and work expenses, listed", placeholder: "Rent ₦…, transport ₦…, food ₦…", type: "textarea", rows: 3, required: true },
        { key: "balance", label: "Balance left after expenses", placeholder: "₦", type: "text", required: true },
        { key: "savings", label: "How much I would save", placeholder: "₦", type: "text", required: true },
        { key: "emergency", label: "My emergency provision", placeholder: "₦", type: "text", required: true },
        { key: "questions", label: "Three questions I would ask an employer or vehicle provider", type: "textarea", rows: 4, required: true },
        { key: "reconcile", label: "Reconcile the three mock tickets: what is verified, what is pending, and what I record", type: "textarea", rows: 3, required: true },
      ],
    },
    reflection: "How could tracking your income and costs help you make independent decisions?",
    quiz: [
      { id: "ch4-q1", q: "₦150,000 minus ₦105,000 equals:", options: ["₦25,000", "₦45,000", "₦255,000"] },
      { id: "ch4-q2", q: "How much is verified for two ₦3,500 payments?", options: ["₦10,500", "₦3,500", "₦7,000"] },
      { id: "ch4-q3", q: "A transfer screenshot alone is:", options: ["Not sufficient confirmation", "Always proof of payment", "A verified bank statement"] },
      { id: "ch4-q4", q: "Before entering a vehicle finance agreement, check:", options: ["Only the colour", "Total cost, insurance, responsibilities and terms", "Only the weekly payment"] },
      { id: "ch4-q5", q: "Does the example budget guarantee your future pay?", options: ["Yes", "Only for some candidates", "No, it is fictional"] },
      { id: "ch4-q6", q: "Gross pay is:", options: ["Pay after deductions", "Pay before deductions", "The money you save"] },
      { id: "ch4-q7", q: "Fictional income ₦120,000, expenses ₦90,000. What is the balance?", options: ["₦210,000", "₦30,000", "₦20,000"] },
      { id: "ch4-q8", q: "Someone offers you a car with “no paperwork, just pay a deposit to my personal account today”. You:", options: ["Pay quickly before someone else does", "Send your card PIN to reserve it", "Get the terms in writing, verify the company and get independent advice"] },
      { id: "ch4-q9", q: "Why keep personal money separate from operating money?", options: ["So you can see clearly what you earn and spend", "So you pay less tax", "There is no reason"] },
      { id: "ch4-q10", q: "A passenger shows a transfer screenshot but the money hasn’t arrived. You:", options: ["Record it as pending and follow the verification procedure", "Record it as paid", "Argue with the passenger"] },
    ],
  },
  {
    key: "ch5",
    week: 5,
    title: "Professionalism, safety and employability",
    short: "Professionalism & safety",
    outcome: "Prepare a truthful employment profile and show safe, respectful responses to workplace situations.",
    sections: [
      {
        heading: "Professional conduct",
        body: [
          "Arrive on time, dress appropriately for work, communicate delays honestly and treat every passenger and colleague with respect.",
          "Confirm your assignment and escalate issues calmly; do not argue or discriminate. Protect confidential information.",
        ],
      },
      {
        heading: "Safety and safeguarding",
        body: [
          "Professional work should never require you to accept unsafe conditions, harassment or unlawful instructions. Do not drive without proper training, licensing and authorisation.",
          "If you are tired or feel unsafe, stop in a safe location and inform dispatch or a supervisor. Know the confidential reporting route; in immediate danger, put your personal safety first and get emergency help.",
        ],
      },
      {
        heading: "Employment preparation",
        body: [
          "Create a brief profile with your actual experience and training status. Prepare a two-minute interview introduction and questions about pay, shifts, welfare, insurance and reporting.",
          "Never invent a licence or certification. Share real identity documents only through consented, approved secure channels.",
        ],
      },
    ],
    scenario:
      "A supervisor tells a trainee to take a vehicle onto a public road before she is properly qualified. She should decline and explain that practical driving happens only within an authorised, supervised training process, and report the pressure through the official safeguarding channel.",
    resource: "WDNI Digital Readiness Training Manual 2027: sessions 07 and 08.",
    checkpoint: {
      title: "Blueprint section 5: My professional profile",
      intro: "Do not include your NIN, phone number, licence number or any real passenger information.",
      fields: [
        { key: "profile", label: "My short professional profile", hint: "Your real experience and current training status, in 3–5 sentences.", type: "textarea", rows: 4, required: true },
        { key: "questions", label: "Three questions I would ask an employer", type: "textarea", rows: 4, required: true },
        { key: "scenario", label: "How I would respond to an unsafe request or a customer complaint", type: "textarea", rows: 4, required: true },
        { key: "intro", label: "My interview introduction (60–90 seconds when spoken)", type: "textarea", rows: 5, required: true },
      ],
    },
    reflection: "How will you protect yourself, passengers and colleagues at work?",
    quiz: [
      { id: "ch5-q1", q: "If asked to drive before you are qualified:", options: ["Accept to prove commitment", "Decline and report through the approved channel", "Ask a friend to pretend to supervise"] },
      { id: "ch5-q2", q: "A professional profile should include:", options: ["Invented skills", "Other people’s private records", "Accurate experience and actual training status"] },
      { id: "ch5-q3", q: "If a passenger complains:", options: ["Acknowledge and escalate appropriately", "Insult them", "Publish their details online"] },
      { id: "ch5-q4", q: "A good employment discussion covers:", options: ["Salary only", "Pay, hours, welfare, safety and responsibilities", "Social media popularity"] },
      { id: "ch5-q5", q: "What is the right response to harassment or danger?", options: ["Keep silent to protect the programme", "Post sensitive details publicly", "Prioritise safety and use confidential support/reporting"] },
      { id: "ch5-q6", q: "You are running 20 minutes late for an assignment. You:", options: ["Say nothing and drive faster", "Tell dispatch or the customer honestly and early", "Cancel without telling anyone"] },
      { id: "ch5-q7", q: "You feel very tired during a shift. You:", options: ["Keep driving to finish quickly", "Drink something sweet and push on", "Stop somewhere safe and tell dispatch or your supervisor"] },
      { id: "ch5-q8", q: "In an interview you’re asked if you have a licence, and you don’t yet. You:", options: ["Tell the truth about your training status", "Say yes and sort it out later", "Show a friend’s licence"] },
      { id: "ch5-q9", q: "A colleague posts a passenger’s private details in a group chat. You:", options: ["Forward it to more people", "Don’t share it further, and report it through the right channel", "Reply with more details"] },
      { id: "ch5-q10", q: "A good interview introduction includes:", options: ["Only how much pay you want", "Your actual experience, your goals and your readiness to learn", "Stories about other candidates"] },
    ],
  },
];

export const CONFIDENCE_ITEMS = [
  { key: "c_class", label: "Attend a virtual class or access a recording" },
  { key: "c_message", label: "Write a professional digital message" },
  { key: "c_journey", label: "Plan a mock journey safely" },
  { key: "c_budget", label: "Create a monthly budget and verify payment evidence" },
  { key: "c_intro", label: "Prepare a professional introduction" },
];

export const FINAL = {
  title: "Week 6: Personal Driver Readiness Blueprint",
  short: "My Blueprint",
  intro:
    "Your five blueprint sections are combined below. Check them, write your final reflection and submit. Week 6 is also catch-up week: finish anything you missed, retake quizzes, and ask for help if technology or access held you back.",
  fields: [
    {
      key: "reflection",
      label: "Final reflection (100–150 words)",
      hint: "What changed since you started? Which skill are you most proud of? What do you need to practise before professional training?",
      type: "textarea",
      rows: 7,
      required: true,
    },
    ...CONFIDENCE_ITEMS.flatMap((c) => [
      { key: `${c.key}_before`, label: `${c.label}: before the course`, type: "rating", required: true },
      { key: `${c.key}_after`, label: `${c.label}: now`, type: "rating", required: true },
    ]),
    { key: "needs", label: "My remaining learning needs", type: "textarea", rows: 3 },
    { key: "chk_sections", label: "All five sections are present and complete.", type: "check", required: true },
    { key: "chk_own", label: "My work reflects my actual experience; example records are fictional.", type: "check", required: true },
    { key: "chk_sensitive", label: "I removed sensitive data and corrected any safety-critical mistakes.", type: "check", required: true },
    { key: "chk_not_test", label: "I understand the blueprint is not a test of driving competence.", type: "check", required: true },
  ] as Field[],
};

export function chapterByKey(key: string) {
  return CHAPTERS.find((c) => c.key === key) ?? null;
}

export function stepTitle(step: StepKey) {
  if (step === "orientation") return ORIENTATION.short;
  if (step === "final") return FINAL.short;
  const c = chapterByKey(step)!;
  return `Chapter ${c.week}: ${c.short}`;
}

export function fieldsFor(step: StepKey, part: "checkpoint" | "reflection"): Field[] {
  if (step === "orientation") return part === "checkpoint" ? ORIENTATION.fields : [];
  if (step === "final") return part === "checkpoint" ? FINAL.fields : [];
  const c = chapterByKey(step)!;
  return part === "checkpoint"
    ? c.checkpoint.fields
    : [{ key: "text", label: c.reflection, type: "textarea", rows: 4, required: true }];
}
