import { NextResponse } from "next/server";
import { getPasswordMode, PASSWORD_PAGE } from "@/lib/password";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return continueTo("/login?notice=auth-link-invalid");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    return continueTo("/login?notice=auth-link-invalid");
  }
  const { data: verified } = await supabase.auth.getClaims(data.session.access_token);
  if (!verified) return continueTo("/login?notice=auth-link-invalid");
  return continueTo(getPasswordMode(verified.claims.amr) === "recovery" ? PASSWORD_PAGE : "/");
}

function continueTo(path: string) {
  // Keep the browser's host so PKCE and session cookies remain on the same origin.
  return new NextResponse(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
