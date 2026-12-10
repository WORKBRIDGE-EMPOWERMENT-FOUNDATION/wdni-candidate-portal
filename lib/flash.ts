import "server-only";
import { cookies } from "next/headers";

export type FlashKind = "success" | "error" | "info";

/**
 * Queues a toast for the next page the browser shows. Use it before a redirect (server actions,
 * route handlers), where the current page can't show the toast itself. Read by <AppToaster />.
 */
export async function setFlash(kind: FlashKind, message: string, description?: string) {
  (await cookies()).set("flash", encodeURIComponent(JSON.stringify({ kind, message, description })), {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    httpOnly: false, // the browser reads and clears it
  });
}
