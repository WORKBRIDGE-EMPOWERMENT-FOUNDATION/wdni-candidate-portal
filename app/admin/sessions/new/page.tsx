import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { SessionForm } from "../SessionForm";

export default async function NewSessionPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/sessions" className="text-sm font-bold text-brand-dark hover:underline">
          ← Sessions
        </Link>
        <h1 className="mt-2 text-3xl">Add session</h1>
      </div>
      <SessionForm session={null} />
    </div>
  );
}
