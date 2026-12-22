import Link from "next/link";
import { CONTACT_EMAIL, CONTACT_WHATSAPP } from "@/lib/constants";
import { BrandMark } from "./BrandMark";
import { BottomNav, SideNav } from "./PortalNav";
import { SignOutButton, SiteHeader } from "./SiteHeader";

/**
 * Candidate portal frame. Approved candidates get navigation: a sidebar on desktop and a bottom
 * bar on phones. Everyone else (still registering) only has their file, so just the header.
 */
export function PortalShell({
  approved,
  academy,
  children,
}: {
  approved: boolean;
  academy: boolean;
  children: React.ReactNode;
}) {
  if (!approved) {
    return (
      <>
        <SiteHeader href="/portal" right={<SignOutButton />} />
        {children}
      </>
    );
  }

  return (
    <div className="min-h-screen">
      <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-white px-4 py-5 lg:flex">
        <Link href="/portal" className="mb-8 flex items-center gap-3 px-2">
          <BrandMark />
          <span className="leading-tight">
            <span className="block font-display text-[15px] font-extrabold text-ink">WDNI</span>
            <span className="block text-xs font-semibold text-muted">Candidate portal</span>
          </span>
        </Link>
        <SideNav academy={academy} />
        <div className="mt-auto space-y-3 border-t border-line px-2 pt-4 text-[13px] text-muted">
          <p>
            Need help? <a href={`mailto:${CONTACT_EMAIL}`} className="font-bold text-brand-dark underline [overflow-wrap:anywhere]">{CONTACT_EMAIL}</a>
            <span className="block">WhatsApp {CONTACT_WHATSAPP}</span>
          </p>
          <div className="-ml-4">
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <div className="lg:hidden">
          <SiteHeader href="/portal" right={<SignOutButton />} />
        </div>
        <div className="pb-24 lg:pb-0">{children}</div>
      </div>
      <BottomNav academy={academy} />
    </div>
  );
}
