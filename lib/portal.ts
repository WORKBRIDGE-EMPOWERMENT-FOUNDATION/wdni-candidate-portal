import "server-only";
import { redirect } from "next/navigation";
import type { CandidateStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

/** For candidate pages beyond the main file: the signed-in candidate's shortlist row, or a redirect. */
export async function requireCandidate() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: shortlistId } = await supabase.rpc("claim_shortlist");
  if (!shortlistId) redirect("/portal");

  const { data: entry } = await supabase
    .from("shortlist")
    .select("full_name, status")
    .eq("id", shortlistId)
    .single();
  if (!entry) redirect("/portal");

  return {
    supabase,
    user,
    shortlistId: shortlistId as string,
    fullName: entry.full_name as string,
    status: entry.status as CandidateStatus,
  };
}
