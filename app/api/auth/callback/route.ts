import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/libs/supabase/server";
import config from "@/config";

export const dynamic = "force-dynamic";

// Supabase sends users here after an OAuth sign-in or an email link. Exchange
// the code (or verify the email token) for a session, then open the app at
// `config.auth.callbackUrl`.
export async function GET(req: NextRequest): Promise<NextResponse> {
  const requestUrl = new URL(req.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const supabase = await createClient();

  let error: Error | null;
  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && (type === "email" || type === "signup")) {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  } else {
    error = new Error("Missing authentication code");
  }

  if (error) {
    return NextResponse.redirect(requestUrl.origin + "/signin?error=callback");
  }

  return NextResponse.redirect(requestUrl.origin + config.auth.callbackUrl);
}
