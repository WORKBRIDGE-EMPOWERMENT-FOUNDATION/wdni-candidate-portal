import { CERT_SIGNATORY_NAME, CERT_SIGNATORY_TITLE } from "@/lib/academy/certificate";
import { BrandMark } from "./BrandMark";

/** The WDNI Pre-Training Completion Certificate (screen and print). */
export function Certificate({ name, date, number }: { name: string; date: string; number: string | null }) {
  const issued = new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
  return (
    <div className="mx-auto aspect-[1.414] w-full max-w-4xl bg-white p-3 shadow-sm print:shadow-none">
      <div className="flex h-full flex-col items-center justify-between border-[6px] border-double border-brand px-6 py-6 text-center sm:px-12 sm:py-10">
        <div className="flex flex-col items-center gap-2">
          <BrandMark size="lg" />
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted sm:text-[13px]">Women Drive Nigeria Initiative · WorkBridge Empowerment Foundation</p>
        </div>
        <div>
          <p className="font-display text-2xl font-extrabold text-navy-900 sm:text-4xl">Certificate of Completion</p>
          <p className="mt-1 text-[12px] font-bold uppercase tracking-widest text-brand-dark sm:text-[14px]">Beyond the Wheel · Pre-Training Readiness Academy</p>
          <p className="mt-4 text-[13px] text-muted sm:mt-6 sm:text-[15px]">This certifies that</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-ink sm:text-5xl">{name}</p>
          <p className="mx-auto mt-3 max-w-xl text-[12px] leading-relaxed text-muted sm:mt-4 sm:text-[15px]">
            has completed the six-week readiness programme: professional mindset, digital skills, transport operations,
            financial literacy, and professionalism &amp; safety.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 items-end gap-6 text-[11px] sm:text-[13px]">
          <div className="text-left">
            <div className="h-8 border-b border-ink/40" />
            {CERT_SIGNATORY_NAME && <p className="mt-1 font-bold">{CERT_SIGNATORY_NAME}</p>}
            <p className="mt-0.5 text-muted">{CERT_SIGNATORY_TITLE}</p>
          </div>
          <div className="text-right">
            <p className="font-bold">Issued {issued}</p>
            {number && <p className="mt-0.5 font-mono text-muted">No. {number}</p>}
          </div>
        </div>
        <p className="mt-3 text-[9px] leading-snug text-muted sm:text-[11px]">
          Confirms completion of this readiness programme only. It is not a driving licence or an NITT or UNITAR qualification,
          and does not guarantee a training place, employment or vehicle financing.
        </p>
      </div>
    </div>
  );
}
