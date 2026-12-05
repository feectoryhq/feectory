import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasPilotAccess } from "@/libs/pilot-access";

// Redirect while keeping any refreshed auth cookies Supabase just set.
function redirectTo(
  request: NextRequest,
  pathname: string,
  supabaseResponse: NextResponse,
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const response = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refreshes the auth token and verifies the user with Supabase.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The workspace is gated here, on every request (including client-side
  // navigations and prefetches), so its pages can be static and prefetched.
  if (request.nextUrl.pathname === "/dashboard" || request.nextUrl.pathname.startsWith("/dashboard/")) {
    if (!user) return redirectTo(request, "/signin", supabaseResponse);
    if (!hasPilotAccess(user)) return redirectTo(request, "/access-pending", supabaseResponse);
  }

  // /admin checks admin rights itself (and 404s for everyone else); signed-out
  // visitors go to sign-in first.
  if ((request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) && !user) {
    return redirectTo(request, "/signin", supabaseResponse);
  }

  return supabaseResponse;
}
