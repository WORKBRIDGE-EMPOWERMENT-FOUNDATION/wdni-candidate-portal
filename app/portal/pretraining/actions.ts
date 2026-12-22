"use server";

import { revalidatePath } from "next/cache";
import { BUCKET } from "@/lib/constants";
import {
  MAX_FILE_BYTES, PRETRAINING_DOCUMENTS, PRETRAINING_FIELDS, toDbRow, validateFields, type Values,
} from "@/lib/form-config";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { DocRecord } from "../actions";

type Result = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string> };

const NAMES = new Set(PRETRAINING_FIELDS.map((f) => f.name));

/** The signed-in candidate, if HR has opened pre-training for them and it's still editable. */
async function openRequest() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Your session has expired. Please sign in again." } as const;
  const { data: shortlistId } = await supabase.rpc("claim_shortlist");
  if (!shortlistId) return { error: "This account isn't on the shortlist." } as const;
  const { data: req } = await supabase
    .from("pretraining_requests")
    .select("status")
    .eq("shortlist_id", shortlistId)
    .maybeSingle();
  if (!req) return { error: "Pre-training documents haven't been requested from you yet." } as const;
  if (req.status !== "requested" && req.status !== "needs_changes") {
    return { error: "You've already submitted these. Contact the WDNI team if something needs changing." } as const;
  }
  return { user, shortlistId: shortlistId as string, service: createAdminClient() };
}

function clean(values: Values): Values {
  const out: Values = {};
  for (const [k, v] of Object.entries(values ?? {})) if (NAMES.has(k) && typeof v === "string") out[k] = v.slice(0, 2000);
  if (out.bank_account_number) out.bank_account_number = out.bank_account_number.replace(/\s/g, "");
  return out;
}

async function save(me: { shortlistId: string; service: ReturnType<typeof createAdminClient> }, v: Values) {
  const { error } = await me.service.from("submissions").update(toDbRow(v, PRETRAINING_FIELDS)).eq("shortlist_id", me.shortlistId);
  return error;
}

export async function savePretraining(values: Values): Promise<Result> {
  const me = await openRequest();
  if ("error" in me) return { ok: false, error: me.error! };
  const v = clean(values);
  const formatErrors = Object.fromEntries(
    Object.entries(validateFields(PRETRAINING_FIELDS, v)).filter(([, m]) => m !== "This field is required."),
  );
  if (Object.keys(formatErrors).length) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: formatErrors };
  if (await save(me, v)) return { ok: false, error: "We couldn't save your changes. Please try again." };
  return { ok: true };
}

export async function recordPretrainingDocument(input: {
  docType: string;
  path: string;
  fileName: string;
  mimeType: string;
  size: number;
}): Promise<{ ok: true; document: DocRecord } | { ok: false; error: string }> {
  const me = await openRequest();
  if ("error" in me) return { ok: false, error: me.error! };
  if (!PRETRAINING_DOCUMENTS.some((d) => d.type === input.docType)) return { ok: false, error: "Unknown document type." };
  if (!input.path.startsWith(`${me.user.id}/`)) return { ok: false, error: "Invalid file location." };
  if (input.size > MAX_FILE_BYTES) return { ok: false, error: "Files must be 5 MB or smaller." };

  const { data: existing } = await me.service
    .from("documents")
    .select("storage_path")
    .eq("shortlist_id", me.shortlistId)
    .eq("doc_type", input.docType)
    .maybeSingle();

  const { data, error } = await me.service
    .from("documents")
    .upsert(
      {
        shortlist_id: me.shortlistId,
        user_id: me.user.id,
        doc_type: input.docType,
        storage_path: input.path,
        file_name: input.fileName.slice(0, 200),
        mime_type: input.mimeType,
        size_bytes: input.size,
        uploaded_at: new Date().toISOString(),
      },
      { onConflict: "shortlist_id,doc_type" },
    )
    .select("doc_type, storage_path, file_name, mime_type, size_bytes, uploaded_at")
    .single();
  if (error || !data) return { ok: false, error: "We couldn't save this document. Please try again." };

  if (existing?.storage_path && existing.storage_path !== input.path) {
    await me.service.storage.from(BUCKET).remove([existing.storage_path]);
  }
  return { ok: true, document: data as DocRecord };
}

export async function submitPretraining(values: Values): Promise<Result> {
  const me = await openRequest();
  if ("error" in me) return { ok: false, error: me.error! };
  const v = clean(values);
  const fieldErrors = validateFields(PRETRAINING_FIELDS, v);
  if (Object.keys(fieldErrors).length) {
    return { ok: false, error: "Some answers are missing or need fixing. Check the highlighted fields.", fieldErrors };
  }
  const { data: docs } = await me.service.from("documents").select("doc_type").eq("shortlist_id", me.shortlistId);
  const have = new Set((docs ?? []).map((d) => d.doc_type as string));
  const missing = PRETRAINING_DOCUMENTS.filter((d) => d.required(v) && !have.has(d.type));
  if (missing.length) return { ok: false, error: `Please upload: ${missing.map((d) => d.label).join(", ")}.` };

  if (await save(me, v)) return { ok: false, error: "We couldn't save your answers. Please try again." };
  const { error } = await me.service
    .from("pretraining_requests")
    .update({ status: "submitted", submitted_at: new Date().toISOString() })
    .eq("shortlist_id", me.shortlistId);
  if (error) return { ok: false, error: "We couldn't submit. Please try again." };

  revalidatePath("/portal");
  revalidatePath("/portal/pretraining");
  revalidatePath("/admin/pretraining");
  return { ok: true };
}
