import { NextResponse, type NextRequest } from "next/server";
import { setFlash } from "@/lib/flash";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await setFlash("info", "You've signed out", "Sign in again any time to continue.");
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
