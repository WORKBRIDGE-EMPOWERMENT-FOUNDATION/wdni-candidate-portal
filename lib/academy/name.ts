import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Name for the certificate: first, middle and surname from their file, else the shortlist name. */
export async function certificateName(supabase: Client, shortlistId: string, fallback: string) {
  const { data } = await supabase
    .from("submissions")
    .select("first_name, middle_name, surname")
    .eq("shortlist_id", shortlistId)
    .maybeSingle();
  const parts = [data?.first_name, data?.middle_name, data?.surname].filter(Boolean) as string[];
  return parts.length >= 2 ? parts.join(" ") : fallback;
}
