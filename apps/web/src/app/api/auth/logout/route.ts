import { NextResponse } from "next/server";

import { clearSessionCookie } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  // Google sign-in stores a Supabase session in cookies as well. Clearing only
  // the FuRescue cookie leaves the previous person signed in to Google, so the
  // next sign-in can land on their account.
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Supabase isn't required for a local sign-out; the cookie still clears.
  }

  const response = NextResponse.json({ ok: true, data: null });
  clearSessionCookie(response);
  return response;
}
