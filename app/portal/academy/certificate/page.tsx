import Link from "next/link";
import { redirect } from "next/navigation";
import { Certificate } from "@/components/Certificate";
import { PortalShell } from "@/components/PortalShell";
import { PrintButton } from "@/components/PrintButton";
import { certificateName } from "@/lib/academy/name";
import { certificatesReleased, formatDay } from "@/lib/academy/progress";
import { getLearner } from "@/lib/academy/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Certificate | WDNI candidate portal" };

export default async function CertificatePage() {
  const { supabase, shortlistId, fullName, allowed, settings } = await getLearner();
  if (!allowed) redirect("/portal/academy");
  const { data: c } = await supabase
    .from("academy_completion")
    .select("status, certificate_no, decided_at")
    .eq("shortlist_id", shortlistId)
    .maybeSingle();
  const released = certificatesReleased(settings);
  const show = c?.status === "completed" && released;

  return (
    <PortalShell approved academy>
      <style>{"@page { size: A4 landscape; margin: 8mm; }"}</style>
      <main className="mx-auto max-w-5xl px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/portal/academy" className="text-sm font-bold text-brand-dark hover:underline">← Course home</Link>
            <h1 className="mt-2 text-3xl">Your certificate</h1>
          </div>
          {show && <PrintButton label="Download / print" />}
        </div>
        {show && c ? (
          <>
            <Certificate name={await certificateName(supabase, shortlistId, fullName)} date={c.decided_at} number={c.certificate_no} />
            <p className="no-print mt-4 text-[13px] text-muted">
              Tip: on a phone, tap “Download / print” and choose “Save as PDF”. Turn your phone sideways to see it larger.
            </p>
          </>
        ) : (
          <p className="panel px-6 py-8 text-[15px] text-muted">
            {c?.status === "completed"
              ? `Well done: you've completed the academy. Certificates are issued to the whole cohort together${settings.certificates_from ? ` on ${formatDay(settings.certificates_from)}` : " at the end of the course"}, and yours will appear here then.`
              : "Your certificate appears here once you've completed the academy and the WDNI team has confirmed it."}
          </p>
        )}
      </main>
    </PortalShell>
  );
}
