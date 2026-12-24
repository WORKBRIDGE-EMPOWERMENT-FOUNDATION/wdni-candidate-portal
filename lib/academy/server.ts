import "server-only";
import { requireCandidate } from "@/lib/portal";
import type { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, hasAccess, PROGRESS_COLUMNS, type AcademySettings, type ProgressRow } from "./progress";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function getAcademySettings(supabase: Client): Promise<AcademySettings> {
  const { data } = await supabase
    .from("academy_settings")
    .select("*") // "*" so a missing newer column (before its migration runs) never hides the academy
    .eq("id", 1)
    .maybeSingle();
  return data
    ? ({ ...DEFAULT_SETTINGS, ...data, pilot_ids: data.pilot_ids ?? [], certificates_from: data.certificates_from ?? null } as AcademySettings)
    : DEFAULT_SETTINGS;
}

/** Can this candidate see the Academy tab? (approved + academy live, or on the pilot list) */
export async function academyVisible(supabase: Client, shortlistId: string, status: string) {
  if (status !== "approved") return false;
  return hasAccess(await getAcademySettings(supabase), shortlistId);
}

/** For academy pages: the approved learner with access, their settings and progress rows. */
export async function getLearner() {
  const ctx = await requireCandidate();
  const settings = ctx.status === "approved" ? await getAcademySettings(ctx.supabase) : DEFAULT_SETTINGS;
  const allowed = ctx.status === "approved" && hasAccess(settings, ctx.shortlistId);
  let rows: ProgressRow[] = [];
  let completion: { status: string; note: string | null; certificate_no: string | null } | null = null;
  if (allowed) {
    const [{ data }, { data: comp }] = await Promise.all([
      ctx.supabase.from("academy_progress").select(PROGRESS_COLUMNS).eq("shortlist_id", ctx.shortlistId),
      ctx.supabase.from("academy_completion").select("status, note, certificate_no").eq("shortlist_id", ctx.shortlistId).maybeSingle(),
    ]);
    rows = (data ?? []) as ProgressRow[];
    completion = comp ?? null;
  }
  return { ...ctx, settings, allowed, rows, completion };
}
