import Link from "next/link";

/** "Email / SMS these N people": opens the composers with exactly these candidates ticked. */
export function MessageLinks({ ids, label = "Message these" }: { ids: string[]; label?: string }) {
  if (!ids.length) return null;
  const q = ids.join(",");
  return (
    <div className="flex flex-wrap items-center gap-2 text-[14px]">
      <span className="text-muted">{label} ({ids.length})</span>
      <Link href={`/admin/messages?ids=${q}`} className="btn-secondary py-1.5">Email</Link>
      <Link href={`/admin/sms?ids=${q}`} className="btn-secondary py-1.5">SMS</Link>
    </div>
  );
}
