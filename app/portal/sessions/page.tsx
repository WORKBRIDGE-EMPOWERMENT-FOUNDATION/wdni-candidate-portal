import { Icon } from "@/components/Icon";
import Link from "next/link";
import { PortalShell } from "@/components/PortalShell";
import { academyVisible } from "@/lib/academy/server";
import { CONTACT_EMAIL } from "@/lib/constants";
import { requireCandidate } from "@/lib/portal";
import { formatSessionDate, SESSION_COLUMNS, type ClassSession } from "@/lib/sessions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions | WDNI candidate portal" };

export default async function SessionsPage() {
  const { supabase, shortlistId, status } = await requireCandidate();
  const approved = status === "approved";
  const academy = await academyVisible(supabase, shortlistId, status);

  if (!approved) {
    return (
      <>
        <PortalShell approved={false} academy={false}>
        <main className="mx-auto max-w-xl px-6 py-20">
          <h1 className="text-2xl">Sessions open once you&apos;re approved</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Recordings and slides from WDNI sessions are available to candidates whose file has been approved. Finish
            and submit your candidate file, and you&apos;ll see them here once the team has verified it. Questions?
            Email {CONTACT_EMAIL}.
          </p>
          <Link href="/portal" className="btn-primary mt-6">
            Go to my file
          </Link>
        </main>
        </PortalShell>
      </>
    );
  }

  const [{ data: rows }, { data: views }] = await Promise.all([
    supabase
      .from("class_sessions")
      .select(SESSION_COLUMNS)
      .eq("published", true)
      .order("held_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("class_session_views").select("session_id").eq("shortlist_id", shortlistId),
  ]);
  const sessions = (rows ?? []) as ClassSession[];
  const opened = new Set((views ?? []).map((v) => v.session_id as string));

  return (
    <>
      <PortalShell approved academy={academy}>
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:px-6 lg:pt-10">
        <p className="text-[15px] font-semibold text-muted">Pioneer 100</p>
        <h1 className="mt-1 text-3xl sm:text-4xl">Sessions</h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
          Missed a session, or want to go over it again? Watch the recording and download the slides here. New sessions
          are added after each meeting.
        </p>

        {sessions.length === 0 ? (
          <div className="panel mt-8 px-6 py-10 text-center">
            <p className="font-bold">No sessions posted yet</p>
            <p className="mt-1 text-[15px] text-muted">Recordings will appear here after each session.</p>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {sessions.map((s) => {
              const seen = opened.has(s.id);
              const hasSlides = Boolean(s.slides_path || s.slides_url);
              return (
                <li key={s.id}>
                  <Link
                    href={`/portal/sessions/${s.id}`}
                    className="panel group block p-5 transition-colors hover:border-brand sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        {s.held_on && (
                          <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">
                            {formatSessionDate(s.held_on)}
                          </p>
                        )}
                        <h2 className="mt-1 text-xl group-hover:text-brand-dark">{s.title}</h2>
                      </div>
                      {seen ? (
                        <span className="rounded-full bg-mist px-3 py-1 text-[13px] font-bold text-muted">Opened</span>
                      ) : (
                        <span className="rounded-full bg-accent px-3 py-1 text-[13px] font-bold text-navy-950">New</span>
                      )}
                    </div>
                    {s.summary && (
                      <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{s.summary}</p>
                    )}
                    <p className="mt-3 flex flex-wrap gap-2 text-[13px] font-bold text-brand-dark">
                      {s.recording_url && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1"><Icon name="play_circle" />Recording</span>}
                      {hasSlides && <span className="rounded-full bg-brand-50 px-3 py-1">Slides</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
        </PortalShell>
    </>
  );
}
