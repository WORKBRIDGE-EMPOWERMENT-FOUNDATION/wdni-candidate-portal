"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { cleanWhatsAppLink } from "@/lib/cohort";
import type { FormState } from "./actions";

/** Sets or clears the cohort WhatsApp group link shown on approved candidates' home page. */
export async function saveWhatsAppLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireAdmin();
  const raw = String(formData.get("whatsapp_url") ?? "").trim();
  const url = raw ? cleanWhatsAppLink(raw) : null;
  if (raw && !url) return { error: "That isn't a WhatsApp group invite link. It should start with https://chat.whatsapp.com/" };
  const { data, error } = await supabase
    .from("cohort_links")
    .update({ whatsapp_url: url, updated_at: new Date().toISOString(), updated_by: user.email })
    .eq("id", 1)
    .select("id");
  if (error) return { error: `Not saved: ${error.message}` };
  if (!data?.length) return { error: "Not saved: run supabase/migrations/2026-12-24-cohort-links.sql first." };
  revalidatePath("/admin");
  revalidatePath("/portal");
  return { ok: url ? "Saved. Approved candidates now see the join card on their home page." : "Removed. The card is hidden from candidates." };
}
