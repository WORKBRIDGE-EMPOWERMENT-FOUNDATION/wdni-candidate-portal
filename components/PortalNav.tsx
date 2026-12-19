"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "./SiteHeader";

const LINKS = [
  { href: "/portal", label: "My file", match: (p: string) => p === "/portal" },
  { href: "/portal/sessions", label: "Sessions", match: (p: string) => p.startsWith("/portal/sessions") },
];

/** Header links for candidates. The Sessions link only shows once their file is approved. */
export function PortalNav({ approved }: { approved: boolean }) {
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-1">
      {approved && (
        <nav aria-label="Portal" className="flex items-center gap-1">
          {LINKS.map((l) => {
            const active = l.match(pathname);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-sm font-bold sm:px-4 ${
                  active ? "bg-brand-50 text-brand-dark" : "text-muted hover:bg-mist hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      )}
      <SignOutButton />
    </div>
  );
}
