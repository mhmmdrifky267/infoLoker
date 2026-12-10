import { NextResponse, type NextRequest } from "next/server";
import { getSiteUrl, getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const errorCode = request.nextUrl.searchParams.get("error_code");
  if (errorCode === "otp_expired") {
    return NextResponse.redirect(new URL("/daftar?error=verification-expired", getSiteUrl()));
  }

  if (request.nextUrl.searchParams.has("error")) {
    return NextResponse.redirect(new URL("/daftar?error=verification-failed", getSiteUrl()));
  }

  const code = request.nextUrl.searchParams.get("code");
  const config = getSupabasePublicConfig();

  if (!code || !config) {
    return NextResponse.redirect(new URL("/masuk?error=callback-failed", getSiteUrl()));
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/masuk?error=callback-failed", getSiteUrl()));
  }

  return NextResponse.redirect(new URL("/dashboard/pelamar", getSiteUrl()));
}
