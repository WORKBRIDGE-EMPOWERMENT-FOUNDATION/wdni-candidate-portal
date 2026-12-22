"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Tabs under the header for approved candidates: My file · Academy · Sessions. */
export function PortalTabs({ approved, academy }: { approved: boolean; academy: boolean }) {
  const pathname = usePathname();
  if (!approved) return null;
  const links = [
    { href: "/portal", label: "My file", active: pathname === "/portal" },
    ...(academy ? [{ href: "/portal/academy", label: "Academy", active: pathname.startsWith("/portal/academy") }] : []),
    { href: "/portal/sessions", label: "Sessions", active: pathname.startsWith("/portal/sessions") },
  ];
  return (
    <nav aria-label="Portal" className="no-print border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.active ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-3 py-3 text-[15px] font-bold ${
              l.active ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
