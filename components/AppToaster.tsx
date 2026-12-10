"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Toaster, toast } from "sonner";

/** Shows any toast queued by the server with setFlash() (e.g. after a redirect), then clears it. */
function FlashReader() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    const raw = document.cookie.split("; ").find((c) => c.startsWith("flash="))?.slice(6);
    if (!raw) return;
    document.cookie = "flash=; path=/; max-age=0";
    try {
      const { kind, message, description } = JSON.parse(decodeURIComponent(raw)) as {
        kind: "success" | "error" | "info"; message: string; description?: string;
      };
      toast[kind](message, { description });
    } catch {
      /* ignore a malformed cookie */
    }
  }, [pathname, search]);
  return null;
}

/** Patchy mobile data is common: tell people when they go offline, so a failed save isn't a mystery. */
function ConnectionWatcher() {
  useEffect(() => {
    const off = () => toast.warning("You're offline", { id: "net", description: "Your typing is kept. Save once you're back online.", duration: Infinity });
    const on = () => toast.success("Back online", { id: "net", duration: 3000 });
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, []);
  return null;
}

export function AppToaster() {
  return (
    <>
      <Toaster
        position="top-center"
        richColors
        closeButton
        duration={5000}
        toastOptions={{ style: { fontFamily: "var(--font-figtree), system-ui, sans-serif", fontSize: "15px" } }}
      />
      <FlashReader />
      <ConnectionWatcher />
    </>
  );
}
