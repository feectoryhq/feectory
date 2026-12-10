import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { workspaceRedirect } from "@/libs/billing/access";
import { isBillingEnabled } from "@/libs/billing/config";
import { loadOwnSubscription } from "@/libs/billing/subscription";
import { signInPath } from "@/libs/safe-redirect";

// Redirect while keeping any refreshed auth cookies Supabase just set.
function redirectTo(
  request: NextRequest,
  pathname: string,
  supabaseResponse: NextResponse,
  search = "",
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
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
    const target = await workspaceRedirect({
      user,
      billingEnabled: isBillingEnabled(process.env),
      loadStatus: async () => (user ? (await loadOwnSubscription(supabase, user.id))?.status ?? null : null),
    });
    if (target) return redirectTo(request, target, supabaseResponse);
  }

  // The OAuth consent page needs a signed-in user; sign-in brings them back
  // with the authorization request (`?authorization_id=…`) intact.
  if (pathname === "/oauth/consent" && !user) {
    const [signIn, query] = signInPath(`${pathname}${request.nextUrl.search}`).split("?");
    return redirectTo(request, signIn, supabaseResponse, `?${query}`);
  }

  // /admin checks admin rights itself (and 404s for everyone else); signed-out
  // visitors go to sign-in first.
  if ((request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) && !user) {
    return redirectTo(request, "/signin", supabaseResponse);
  }

  return supabaseResponse;
}
