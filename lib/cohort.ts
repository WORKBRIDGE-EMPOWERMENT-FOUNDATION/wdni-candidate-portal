import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Accepts a WhatsApp group invite link and drops tracking parameters; null if it isn't one. */
export function cleanWhatsAppLink(input: string): string | null {
  const m = input.trim().match(/^https?:\/\/chat\.whatsapp\.com\/([A-Za-z0-9]+)/);
  return m ? `https://chat.whatsapp.com/${m[1]}` : null;
}

/** The cohort WhatsApp group link, readable by approved candidates and admins. Null if unset. */
export async function getWhatsAppGroup(supabase: Client): Promise<{ url: string | null; ready: boolean }> {
  const { data, error } = await supabase.from("cohort_links").select("whatsapp_url").eq("id", 1).maybeSingle();
  if (error) return { url: null, ready: false };
  return { url: (data?.whatsapp_url as string | null) ?? null, ready: true };
}
