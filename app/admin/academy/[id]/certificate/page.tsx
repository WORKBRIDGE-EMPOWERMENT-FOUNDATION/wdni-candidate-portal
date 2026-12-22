import Link from "next/link";
import { notFound } from "next/navigation";
import { Certificate } from "@/components/Certificate";
import { PrintButton } from "@/components/PrintButton";
import { certificateName } from "@/lib/academy/name";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const [{ data: person }, { data: c }] = await Promise.all([
    supabase.from("shortlist").select("full_name").eq("id", id).maybeSingle(),
    supabase.from("academy_completion").select("status, certificate_no, decided_at").eq("shortlist_id", id).maybeSingle(),
  ]);
  if (!person) notFound();
  return (
    <div className="space-y-6">
      <style>{"@page { size: A4 landscape; margin: 8mm; }"}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/admin/academy/${id}`} className="text-sm font-bold text-brand-dark hover:underline">← {person.full_name}</Link>
          <h1 className="mt-2 text-3xl">Certificate</h1>
        </div>
        {c?.status === "completed" && <PrintButton />}
      </div>
      {c?.status === "completed" ? (
        <Certificate name={await certificateName(supabase, id, person.full_name)} date={c.decided_at} number={c.certificate_no} />
      ) : (
        <p className="panel px-6 py-8 text-[15px] text-muted">Mark this learner as Completed to issue their certificate.</p>
      )}
    </div>
  );
}
