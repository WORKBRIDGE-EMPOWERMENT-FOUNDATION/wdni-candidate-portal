"use client";

import { Icon } from "@/components/Icon";
import { useMemo, useState } from "react";
import { BUDGET_DEFAULTS, TICKETS, type Practice } from "@/lib/academy/practice";

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

/** Choose-a-response practice with instant feedback. Nothing is saved or scored. */
export function ScenarioPractice({ practice }: { practice: Practice }) {
  const [picked, setPicked] = useState<Record<string, number>>({});
  const answered = Object.keys(picked).length;
  const right = practice.items.filter((it) => picked[it.id] !== undefined && it.options[picked[it.id]].correct).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] text-muted">{practice.intro}</p>
        {answered > 0 && (
          <span className="rounded-full bg-brand-50 px-3 py-1 text-[13px] font-bold text-brand-dark">
            {right} of {practice.items.length} right
          </span>
        )}
      </div>
      <ol className="space-y-4">
        {practice.items.map((it, i) => {
          const choice = picked[it.id];
          const chosen = choice !== undefined ? it.options[choice] : null;
          return (
            <li key={it.id} className="rounded-lg border border-line bg-white p-4">
              {it.message ? (
                <div className="max-w-md">
                  <p className="text-[12px] font-bold uppercase tracking-wide text-muted">{it.message.channel} · from {it.message.from}</p>
                  <p className="mt-1 rounded-2xl rounded-tl-sm bg-mist px-4 py-3 text-[15px]">{it.message.text}</p>
                </div>
              ) : (
                <p className="font-bold">{i + 1}. {it.prompt}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={it.prompt}>
                {it.options.map((o, j) => {
                  const isChosen = choice === j;
                  return (
                    <button key={j} type="button" onClick={() => setPicked((p) => ({ ...p, [it.id]: j }))} aria-pressed={isChosen}
                      className={`rounded-lg border px-4 py-2.5 text-left text-[15px] font-semibold transition-colors ${
                        isChosen ? (o.correct ? "border-brand bg-brand-50 text-brand-dark" : "border-orange-400 bg-orange-50 text-orange-900")
                          : "border-line bg-white hover:border-muted/50"
                      }`}>
                      {o.label}
                    </button>
                  );
                })}
              </div>
              {chosen && (
                <p role="status" className={`mt-3 text-[15px] ${chosen.correct ? "text-brand-dark" : "text-orange-900"}`}>
                  <strong className="inline-flex items-center gap-1"><Icon name={chosen.correct ? "check" : "x"} />{chosen.correct ? "Good choice." : "Not quite."}</strong>{" "}
                  {chosen.correct ? chosen.feedback : it.options.find((o) => o.correct)!.feedback}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {answered === practice.items.length && (
        <button type="button" onClick={() => setPicked({})} className="btn-secondary">Try again</button>
      )}
    </div>
  );
}

/** Chapter 4: a live budget calculator and the three-ticket payment check. */
export function BudgetPractice() {
  const [income, setIncome] = useState(BUDGET_DEFAULTS.income);
  const [expenses, setExpenses] = useState(BUDGET_DEFAULTS.expenses);
  const [savings, setSavings] = useState(25000);
  const [status, setStatus] = useState<Record<string, "verified" | "pending" | undefined>>({});
  const [checked, setChecked] = useState(false);

  const totalExpenses = useMemo(() => expenses.reduce((s, e) => s + (Number.isFinite(e.amount) ? e.amount : 0), 0), [expenses]);
  const balance = income - totalExpenses;
  const leftAfterSavings = balance - savings;
  const verifiedTotal = TICKETS.filter((t) => status[t.id] === "verified").reduce((s, t) => s + t.amount, 0);
  const allMarked = TICKETS.every((t) => status[t.id]);
  const allRight = TICKETS.every((t) => (status[t.id] === "verified") === t.verified);

  const num = (v: string) => Math.max(0, Number(v.replace(/[^\d]/g, "")) || 0);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
        <h3 className="text-lg">1. Build a monthly budget</h3>
        <p className="mt-1 text-[14px] text-muted">Fictional figures. Change any amount and watch the balance update.</p>
        <label className="mt-4 block max-w-xs">
          <span className="field-label">Monthly take-home income</span>
          <input inputMode="numeric" value={income.toLocaleString("en-NG")} onChange={(e) => setIncome(num(e.target.value))} className="input mt-1" />
        </label>
        <p className="mt-4 field-label">Essential and work expenses</p>
        <ul className="mt-1 space-y-2">
          {expenses.map((e, i) => (
            <li key={i} className="flex gap-2">
              <input value={e.label} aria-label="Expense name" onChange={(ev) => setExpenses((xs) => xs.map((x, k) => (k === i ? { ...x, label: ev.target.value } : x)))} className="input flex-1" />
              <input inputMode="numeric" aria-label={`${e.label} amount`} value={e.amount.toLocaleString("en-NG")}
                onChange={(ev) => setExpenses((xs) => xs.map((x, k) => (k === i ? { ...x, amount: num(ev.target.value) } : x)))} className="input w-32" />
              <button type="button" aria-label={`Remove ${e.label}`} onClick={() => setExpenses((xs) => xs.filter((_, k) => k !== i))} className="px-2 text-muted hover:text-red-700"><Icon name="x" /></button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setExpenses((xs) => [...xs, { label: "Other", amount: 0 }])} className="mt-2 text-[14px] font-bold text-brand-dark hover:underline">+ Add expense</button>
        <label className="mt-4 block max-w-xs">
          <span className="field-label">Savings this month</span>
          <input inputMode="numeric" value={savings.toLocaleString("en-NG")} onChange={(e) => setSavings(num(e.target.value))} className="input mt-1" />
        </label>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Income", naira(income), ""],
            ["Expenses", naira(totalExpenses), ""],
            ["Balance", naira(balance), balance < 0 ? "text-red-700" : "text-brand-dark"],
            ["After savings (emergency / flexible)", naira(leftAfterSavings), leftAfterSavings < 0 ? "text-red-700" : ""],
          ].map(([l, v, cls]) => (
            <div key={l} className="rounded-lg bg-mist p-3">
              <dt className="text-[12px] font-semibold text-muted">{l}</dt>
              <dd className={`text-lg font-extrabold ${cls}`}>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[14px]" role="status">
          {balance < 0
            ? "Your expenses are more than your income. Which costs could you reduce?"
            : leftAfterSavings < 0
              ? "You're saving more than your balance allows. Lower the savings amount."
              : `You keep ${naira(leftAfterSavings)} for emergencies or flexible spending. Saving ${income ? Math.round((savings / income) * 100) : 0}% of income.`}
        </p>
      </section>

      <section className="rounded-lg border border-line bg-white p-4 sm:p-5">
        <h3 className="text-lg">2. Check three ticket payments</h3>
        <p className="mt-1 text-[14px] text-muted">Each ticket is ₦3,500. Mark each payment as verified or pending, then check.</p>
        <ul className="mt-4 space-y-3">
          {TICKETS.map((t) => (
            <li key={t.id} className="rounded-lg bg-mist p-3">
              <p className="font-bold">{t.id} · {naira(t.amount)}</p>
              <p className="text-[14px] text-muted">{t.evidence}</p>
              <div className="mt-2 flex gap-2">
                {(["verified", "pending"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => { setStatus((s) => ({ ...s, [t.id]: v })); setChecked(false); }} aria-pressed={status[t.id] === v}
                    className={`rounded-full border px-3 py-1 text-[14px] font-bold ${status[t.id] === v ? "border-brand bg-brand text-white" : "border-line bg-white"}`}>
                    {v === "verified" ? "Verified" : "Pending"}
                  </button>
                ))}
              </div>
              {checked && (
                <p className={`mt-2 text-[14px] font-semibold ${(status[t.id] === "verified") === t.verified ? "text-brand-dark" : "text-orange-800"}`}>
                  <Icon name={(status[t.id] === "verified") === t.verified ? "check" : "x"} className="mr-1 h-4 w-4 align-[-3px]" />
                  {t.verified ? "Verified: the money is confirmed in an official account." : "Pending: a screenshot alone isn't proof of payment."}
                </p>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" disabled={!allMarked} onClick={() => setChecked(true)} className="btn-primary">Check my answers</button>
          {checked && (
            <p role="status" className="text-[15px]">
              Your verified total: <strong>{naira(verifiedTotal)}</strong>.{" "}
              {allRight ? "Correct: record ₦7,000 verified and ₦3,500 pending." : "The right answer is ₦7,000 verified and ₦3,500 pending."}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
