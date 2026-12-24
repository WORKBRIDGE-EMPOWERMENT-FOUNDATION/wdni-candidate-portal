"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/Spinner";
import { saveAttendance } from "./actions";

export type AttendancePerson = { id: string; name: string; email: string | null; phones: string[] };

const clean = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\s]/gu, " ").replace(/\s+/g, " ").trim();
const digits = (s: string) => s.replace(/\D/g, "").slice(-10);

/**
 * Finds people in a pasted attendance list (Google Meet, Zoom, Fireflies, a WhatsApp list or a sign-in
 * sheet). A line matches on email, phone number (last 10 digits) or full name (all name words present,
 * in any order). Each line can match at most one person; unclear lines are reported, not guessed.
 */
function matchList(text: string, people: AttendancePerson[]) {
  const matched = new Set<string>();
  const unmatched: string[] = [];
  const ambiguous: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const lower = line.toLowerCase();
    const lineDigits = (line.match(/\+?\d[\d\s-]{8,}\d/g) ?? []).map(digits).filter((d) => d.length === 10);
    let hits = people.filter(
      (p) => (p.email && lower.includes(p.email.toLowerCase())) || p.phones.some((ph) => lineDigits.includes(ph)),
    );
    if (!hits.length) {
      const words = new Set(clean(line).split(" "));
      hits = people.filter((p) => {
        const parts = clean(p.name).split(" ").filter((w) => w.length > 1);
        return parts.length >= 2 && parts.every((w) => words.has(w));
      });
      if (!hits.length) {
        // Fall back to first + last name only (meeting tools often drop middle names).
        hits = people.filter((p) => {
          const parts = clean(p.name).split(" ").filter((w) => w.length > 1);
          return parts.length >= 2 && words.has(parts[0]) && words.has(parts[parts.length - 1]);
        });
      }
    }
    if (hits.length === 1) matched.add(hits[0].id);
    else if (hits.length > 1) ambiguous.push(line);
    else unmatched.push(line);
  }
  return { matched, unmatched, ambiguous };
}

export function AttendanceEditor({ sessionId, people, initial }: { sessionId: string; people: AttendancePerson[]; initial: string[] }) {
  const [selected, setSelected] = useState(() => new Set(initial));
  const [query, setQuery] = useState("");
  const [paste, setPaste] = useState("");
  const [report, setReport] = useState<{ added: number; unmatched: string[]; ambiguous: string[] } | null>(null);
  const [pending, start] = useTransition();
  const dirty = selected.size !== initial.length || initial.some((id) => !selected.has(id));

  const shown = useMemo(() => {
    const q = clean(query);
    return people.filter((p) => !q || clean(p.name).includes(q));
  }, [people, query]);

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function applyPaste() {
    const { matched, unmatched, ambiguous } = matchList(paste, people);
    const added = [...matched].filter((id) => !selected.has(id)).length;
    setSelected((s) => new Set([...s, ...matched]));
    setReport({ added, unmatched, ambiguous });
  }

  function save() {
    start(async () => {
      const res = await saveAttendance(sessionId, [...selected]);
      if (res.error) toast.error(res.error);
      else toast.success(res.ok);
    });
  }

  return (
    <div className="space-y-4">
      <details className="rounded-lg border border-line bg-mist p-4">
        <summary className="cursor-pointer font-bold">Paste an attendance list</summary>
        <p className="mt-2 text-[13px] text-muted">
          One person per line, from Google Meet, Zoom, Fireflies, a WhatsApp list or a sign-in sheet. Lines are matched on
          email, phone number or full name, then ticked below for you to check before saving.
        </p>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} className="input mt-2 font-mono text-[13px]"
          placeholder={"Amina Bello\nchioma.okafor@example.com\n0803 123 4567"} />
        <button type="button" onClick={applyPaste} disabled={!paste.trim()} className="btn-secondary mt-2">Match and tick</button>
        {report && (
          <div className="mt-3 space-y-2 text-[14px]">
            <p className="font-semibold">Ticked {report.added} more {report.added === 1 ? "person" : "people"}.</p>
            {report.ambiguous.length > 0 && (
              <div>
                <p className="font-semibold text-orange-800">Matches more than one person, so tick by hand ({report.ambiguous.length}):</p>
                <ul className="mt-1 list-disc pl-5 text-muted">{report.ambiguous.map((l, i) => <li key={i}>{l}</li>)}</ul>
              </div>
            )}
            {report.unmatched.length > 0 && (
              <div>
                <p className="font-semibold text-orange-800">Not found among approved candidates ({report.unmatched.length}):</p>
                <ul className="mt-1 list-disc pl-5 text-muted">{report.unmatched.map((l, i) => <li key={i}>{l}</li>)}</ul>
                <p className="mt-1 text-[13px] text-muted">These may be staff, guests, or a nickname. Search for them below if they are candidates.</p>
              </div>
            )}
          </div>
        )}
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names" className="input w-auto min-w-0 flex-1" />
        <span className="text-[14px] font-semibold">{selected.size} of {people.length} attended</span>
      </div>
      <ul className="max-h-[420px] divide-y divide-line overflow-y-auto rounded-lg border border-line bg-white">
        {shown.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[15px] hover:bg-mist">
              <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-brand" />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
            </label>
          </li>
        ))}
        {!shown.length && <li className="px-3 py-3 text-[14px] text-muted">No one matches “{query}”.</li>}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || !dirty} className="btn-primary">
          {pending ? <Spinner label="Saving…" /> : "Save attendance"}
        </button>
        {dirty && !pending && <span className="text-[13px] font-semibold text-orange-800">Unsaved changes</span>}
      </div>
    </div>
  );
}
