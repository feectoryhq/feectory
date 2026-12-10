import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { workspaceRedirect } from "@/libs/billing/access";
import { isBillingEnabled } from "@/libs/billing/config";
import { loadOwnSubscription } from "@/libs/billing/subscription";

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
  // With billing on, users outside the pilot list need a working plan; the
  // subscription is only read for them (see libs/billing/access.ts).
  const { pathname } = request.nextUrl;
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    const target = await workspaceRedirect(pathname, {
      user,
      billingEnabled: isBillingEnabled(process.env),
      loadStatus: async () => (user ? (await loadOwnSubscription(supabase, user.id))?.status ?? null : null),
    });
    if (target) return redirectTo(request, target, supabaseResponse);
  }

  // /admin checks admin rights itself (and 404s for everyone else); signed-out
  // visitors go to sign-in first.
  if ((request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) && !user) {
    return redirectTo(request, "/signin", supabaseResponse);
  }

  return supabaseResponse;
}
