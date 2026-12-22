"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type Badges = { review: number; pretraining: number; academy: number };

type Item = { href: string; label: string; badge?: keyof Badges; match: (p: string) => boolean };
const GROUPS: { title?: string; items: Item[] }[] = [
  { items: [{ href: "/admin", label: "Overview", match: (p) => p === "/admin" }] },
  {
    title: "Candidates",
    items: [
      { href: "/admin/candidates", label: "All candidates", badge: "review", match: (p) => p.startsWith("/admin/candidates") },
      { href: "/admin/shortlist", label: "Add to shortlist", match: (p) => p.startsWith("/admin/shortlist") },
      { href: "/admin/pretraining", label: "Pre-training", badge: "pretraining", match: (p) => p.startsWith("/admin/pretraining") },
    ],
  },
  {
    title: "Learning",
    items: [
      { href: "/admin/academy", label: "Academy", badge: "academy", match: (p) => p.startsWith("/admin/academy") },
      { href: "/admin/sessions", label: "Sessions", match: (p) => p.startsWith("/admin/sessions") },
    ],
  },
  {
    title: "Messages",
    items: [
      { href: "/admin/messages", label: "Email candidates", match: (p) => p.startsWith("/admin/messages") },
      { href: "/admin/sms", label: "SMS candidates", match: (p) => p.startsWith("/admin/sms") },
    ],
  },
];

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[11px] font-extrabold text-navy-950">{n}</span>;
}

/** Desktop sidebar. */
export function AdminSideNav({ badges }: { badges: Badges }) {
  const pathname = usePathname();
  return (
    <nav aria-label="HR console" className="space-y-5">
      {GROUPS.map((g, i) => (
        <div key={i}>
          {g.title && <p className="mb-1 px-3 text-[11px] font-extrabold uppercase tracking-wider text-white/45">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.match(pathname);
              return (
                <li key={it.href}>
                  <Link href={it.href} aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors ${
                      active ? "bg-white/12 text-white shadow-[inset_3px_0_0] shadow-accent" : "text-white/70 hover:bg-white/5 hover:text-white"
                    }`}>
                    {it.label}
                    {it.badge && <Badge n={badges[it.badge]} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Phones and tablets: one scrolling row of links under the header. */
export function AdminTopNav({ badges }: { badges: Badges }) {
  const pathname = usePathname();
  return (
    <nav aria-label="HR console" className="flex gap-1 overflow-x-auto px-3">
      {GROUPS.flatMap((g) => g.items).map((it) => {
        const active = it.match(pathname);
        const n = it.badge ? badges[it.badge] : 0;
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
            className={`-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 py-3 text-[14px] font-semibold ${
              active ? "border-accent text-white" : "border-transparent text-white/65"
            }`}>
            {it.label}
            {n > 0 && <span className="rounded-full bg-accent px-1.5 text-[11px] font-extrabold text-navy-950">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
