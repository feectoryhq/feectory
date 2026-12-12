"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/libs/supabase/client";
import { safeNextPath } from "@/libs/safe-redirect";
import logo from "/public/logo.svg";

// Where to go after signing in (e.g. back to an OAuth consent request).
function nextPath(): string {
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}

// The auth callback, carrying `next` through the email link or Google.
function callbackUrl(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  const base = `${window.location.origin}/api/auth/callback`;
  return next ? `${base}?next=${encodeURIComponent(safeNextPath(next))}` : base;
}

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ENABLED === "true";

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("error")) {
      setError("Could not sign you in. Please try again.");
    }
    createClient().auth.getUser().then(({ data: { user } }) => {
      if (user) router.replace(nextPath());
    });
  }, [router]);

  async function signInWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    const { error: signInError } = await createClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callbackUrl() },
    });

    if (signInError) setError(signInError.message);
    else setMessage("Check your email for a sign-in link.");
    setBusy(false);
  }

  async function signInWithGoogle() {
    setBusy(true);
    setError("");
    const { error: signInError } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (signInError) {
      setError(signInError.message);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-white text-[#0B0B0C]">
      <section className="relative flex w-full flex-col justify-center px-6 py-20 sm:px-10 lg:w-1/2 lg:px-16 xl:px-24">
        <Link href="/" className="absolute left-6 top-6 text-sm font-medium text-[#4B4B4F] hover:text-[#6066FA] sm:left-10 lg:left-16 xl:left-24">
          ← Back
        </Link>
        <div className="mx-auto w-full max-w-sm">
          <Image src={logo} alt="Feectory logo" width={34} height={34} priority />
          <span className="mt-8 inline-block rounded-full bg-[#EEEEFF] px-3 py-1 text-xs font-semibold text-[#6066FA]">Early access</span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight">Sign in to Feectory</h1>
          <p className="mt-3 text-sm leading-6 text-[#68686F]">
            Study top app ads and posts, save what works and plan your app&rsquo;s next post.
            During the pilot, access is by invitation.
          </p>
          {googleEnabled && (
            <>
              <button type="button" onClick={signInWithGoogle} disabled={busy}
                className="mt-8 flex w-full items-center justify-center rounded-xl border border-black/15 px-4 py-3 text-sm font-semibold hover:bg-[#F7F7FA] disabled:opacity-50">
                Continue with Google
              </button>
              <div className="my-6 flex items-center gap-3 text-xs text-[#9999A0]">
                <span className="h-px flex-1 bg-black/10" />or use email<span className="h-px flex-1 bg-black/10" />
              </div>
            </>
          )}
          <form onSubmit={signInWithEmail} className={googleEnabled ? "" : "mt-8"}>
            <label htmlFor="signin-email" className="block text-sm font-semibold">Email address</label>
            <input id="signin-email" type="email" autoComplete="email" required
              value={email} onChange={(event) => setEmail(event.target.value)}
              placeholder="you@yourapp.com"
              className="mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-sm outline-hidden focus:border-[#6066FA]" />
            <button type="submit" disabled={busy}
              className="mt-4 w-full rounded-xl bg-[#6066FA] px-4 py-3 text-sm font-semibold text-white hover:bg-[#4F55DE] disabled:opacity-50">
              {busy ? "Please wait…" : "Email me a sign-in link"}
            </button>
          </form>
          {message && <p role="status" className="mt-4 text-sm text-[#277452]">{message}</p>}
          {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
          <p className="mt-8 text-sm text-[#68686F]">
            No invitation yet? <Link href="/#waitlist" className="font-semibold text-[#6066FA]">Join the waitlist</Link>
          </p>
        </div>
      </section>
      <div className="signin-background-pattern hidden min-h-screen flex-1 lg:block" aria-hidden="true" />
    </main>
  );
}
