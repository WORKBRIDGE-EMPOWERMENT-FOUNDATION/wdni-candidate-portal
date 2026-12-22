import { PortalTabs } from "./PortalNav";
import { SignOutButton, SiteHeader } from "./SiteHeader";

export function PortalHeader({ approved, academy }: { approved: boolean; academy: boolean }) {
  return (
    <>
      <SiteHeader href="/portal" right={<SignOutButton />} />
      <PortalTabs approved={approved} academy={academy} />
    </>
  );
}
