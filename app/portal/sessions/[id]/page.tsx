import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PortalShell } from "@/components/PortalShell";
import { academyVisible } from "@/lib/academy/server";
import { requireCandidate } from "@/lib/portal";
import { formatSessionDate, SESSION_BUCKET, SESSION_COLUMNS, toEmbedUrl, type ClassSession } from "@/lib/sessions";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, shortlistId, status } = await requireCandidate();
  if (status !== "approved") redirect("/portal/sessions");
  const academy = await academyVisible(supabase, shortlistId, status);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data } = await supabase.from("class_sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const s = data as ClassSession;

  // Count the visit for HR's engagement view; never block the page on it.
  await supabase.rpc("record_session_view", { p_session: s.id });

  let slidesHref: string | null = s.slides_url;
  if (s.slides_path) {
    const isPdf = s.slides_path.toLowerCase().endsWith(".pdf");
    const { data: signed } = await supabase.storage
      .from(SESSION_BUCKET)
      .createSignedUrl(s.slides_path, 60 * 60 * 4, isPdf ? undefined : { download: s.slides_name ?? true });
    slidesHref = signed?.signedUrl ?? slidesHref;
  }

  const embed = toEmbedUrl(s.recording_url);

  return (
    <>
      <PortalShell approved academy={academy}>
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 lg:pt-8">
        <Link href="/portal/sessions" className="text-sm font-bold text-brand-dark hover:underline">
          ← All sessions
        </Link>
        {s.held_on && (
          <p className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-muted">
            {formatSessionDate(s.held_on)}
          </p>
        )}
        <h1 className="mt-1 text-3xl sm:text-4xl">{s.title}</h1>

        {s.recording_url && (
          <section className="mt-6" aria-label="Recording">
            {embed ? (
              <div className="overflow-hidden rounded-xl bg-navy-950 shadow-sm">
                <iframe
                  src={embed}
                  title={`Recording: ${s.title}`}
                  className="aspect-video w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            ) : null}
            <p className="mt-3 text-[13px] text-muted">
              Video won&apos;t play?{" "}
              <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="font-bold text-brand-dark underline">
                Open the recording in a new tab
              </a>
              . Videos use mobile data, so Wi-Fi is best.
            </p>
          </section>
        )}

        {(slidesHref || s.summary) && (
          <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
            <section className="order-2 md:order-1">
              {s.summary && (
                <>
                  <h2 className="text-xl">What we covered</h2>
                  <div className="mt-3 whitespace-pre-line text-[15px] leading-relaxed">{s.summary}</div>
                </>
              )}
            </section>
            {slidesHref && (
              <aside className="order-1 md:order-2">
                <div className="panel p-5">
                  <h2 className="text-lg">Slides</h2>
                  <p className="mt-1 text-[13px] text-muted [overflow-wrap:anywhere]">
                    {s.slides_name ?? "Presentation from this session"}
                  </p>
                  <a href={slidesHref} target="_blank" rel="noopener noreferrer" className="btn-primary mt-4 w-full">
                    Open slides
                  </a>
                </div>
              </aside>
            )}
          </div>
        )}

        {!s.recording_url && !slidesHref && !s.summary && (
          <p className="panel mt-6 px-6 py-8 text-[15px] text-muted">
            The recording and slides for this session will be posted here soon.
          </p>
        )}
      </main>
        </PortalShell>
    </>
  );
}
