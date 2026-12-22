"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  academy: "M12 4 2 9l10 5 10-5-10-5Zm-6 7.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v6",
  sessions: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm6 4v6l5-3z",
  file: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zm0 0v5h5M8.5 13h7M8.5 17h5",
} as const;

type Item = { href: string; label: string; icon: keyof typeof ICONS; active: (p: string) => boolean };

function items(academy: boolean): Item[] {
  return [
    { href: "/portal", label: "Home", icon: "home", active: (p) => p === "/portal" },
    ...(academy
      ? [{ href: "/portal/academy", label: "Academy", icon: "academy" as const, active: (p: string) => p.startsWith("/portal/academy") }]
      : []),
    { href: "/portal/sessions", label: "Sessions", icon: "sessions", active: (p) => p.startsWith("/portal/sessions") },
    { href: "/portal/file", label: "My file", icon: "file", active: (p) => p.startsWith("/portal/file") },
  ];
}

function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Desktop: vertical links in the sidebar. */
export function SideNav({ academy }: { academy: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Portal" className="space-y-1">
      {items(academy).map((it) => {
        const active = it.active(pathname);
        return (
          <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-bold transition-colors ${
              active ? "bg-brand-50 text-brand-dark" : "text-muted hover:bg-mist hover:text-ink"
            }`}>
            <Icon name={it.icon} className="h-5 w-5" />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: app-style bar fixed to the bottom of the screen. */
export function BottomNav({ academy }: { academy: boolean }) {
  const pathname = usePathname();
  const list = items(academy);
  return (
    <nav aria-label="Portal"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className={`mx-auto grid max-w-md ${list.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
        {list.map((it) => {
          const active = it.active(pathname);
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[12px] font-bold ${active ? "text-brand-dark" : "text-muted"}`}>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-brand-50" : ""}`}>
                <Icon name={it.icon} className="h-[22px] w-[22px]" />
              </span>
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
