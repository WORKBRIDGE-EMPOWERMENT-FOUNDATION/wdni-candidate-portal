import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { requireAdmin } from "@/lib/auth";
import { AdminSideNav, AdminTopNav, type Badges } from "./AdminNav";

export const dynamic = "force-dynamic";

function SignOut({ className = "" }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post">
      <button className={`rounded-full px-4 py-1.5 text-sm font-bold text-white/80 hover:bg-white/10 hover:text-white ${className}`}>
        Sign out
      </button>
    </form>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await requireAdmin();

  // Little counters in the menu: files waiting for review, pre-training submissions to check.
  const [{ count: review }, { count: pretraining }, { count: questions }] = await Promise.all([
    supabase.from("shortlist").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("pretraining_requests").select("shortlist_id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("academy_questions").select("id", { count: "exact", head: true }).is("answered_at", null),
  ]);
  const badges: Badges = { review: review ?? 0, pretraining: pretraining ?? 0, academy: questions ?? 0 };

  const brand = (
    <Link href="/admin" className="flex items-center gap-3">
      <BrandMark />
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-bold text-white">WDNI HR console</span>
        <span className="block text-xs text-white/60">Women Drive Nigeria Initiative</span>
      </span>
    </Link>
  );

  return (
    <div className="min-h-screen">
      <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-64 flex-col overflow-y-auto bg-navy-900 px-3 py-5 text-white lg:flex">
        <div className="mb-8 px-2">{brand}</div>
        <AdminSideNav badges={badges} />
        <div className="mt-auto space-y-3 border-t border-white/10 px-2 pt-4">
          <a href="/admin/export" className="flex w-full items-center justify-center rounded-full bg-brand px-4 py-2 text-sm font-extrabold text-white hover:bg-brand-dark">
            Download Excel
          </a>
          <p className="truncate px-1 text-[13px] text-white/55" title={user.email ?? ""}>{user.email}</p>
          <SignOut className="-ml-1" />
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="no-print bg-navy-900 text-white lg:hidden">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            {brand}
            <SignOut />
          </div>
          <div className="border-t border-white/10">
            <AdminTopNav badges={badges} />
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
