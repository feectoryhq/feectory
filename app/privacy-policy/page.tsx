import type { Metadata } from "next";
import Link from "next/link";
import { getSEOTags } from "@/libs/seo";
import config from "@/config";

export const metadata: Metadata = getSEOTags({
  title: `Privacy Policy | ${config.appName}`,
  canonicalUrlRelative: "/privacy-policy",
});

const PrivacyPolicy = () => {
  return (
    <main className="max-w-xl mx-auto">
      <div className="p-5">
        <Link href="/" className="btn btn-ghost">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-5 h-5"
          >
            <path
              fillRule="evenodd"
              d="M15 10a.75.75 0 01-.75.75H7.612l2.158 1.96a.75.75 0 11-1.04 1.08l-3.5-3.25a.75.75 0 010-1.08l3.5-3.25a.75.75 0 111.04 1.08L7.612 9.25h6.638A.75.75 0 0115 10z"
              clipRule="evenodd"
            />
          </svg>{" "}
          Back
        </Link>
        <h1 className="text-3xl font-extrabold pb-6">
          Privacy Policy for {config.appName}
        </h1>

        <pre
          className="leading-relaxed whitespace-pre-wrap"
          style={{ fontFamily: "sans-serif" }}
        >
          {`Last updated: 3 December 2026

This policy explains what personal data Feectory collects, why, who processes it for us, and the choices you have. Feectory is operated by César Álvarez Llaneza, based in Spain ("Feectory", "we", "us"), who you can reach at contact@feectory.com. We are the controller of the personal data described here.

1. What Feectory is

Feectory is a curated library of ads and organic posts from consumer apps, with tools to save, organise and plan your own content. During the pilot, access to the workspace is by invitation.

2. Data we collect

Waitlist. If you join the waitlist, we store your email address and the date you joined.

Account. When you sign in, we store your email address and a user ID. If you sign in with Google, we also receive the name and profile picture on your Google account.

Your workspace. We store what you create in Feectory: the items you save, your collections (names, descriptions and the items in them), your projects (names, status, briefs, the references you add and notes on how you use them) and the apps you follow, along with when you created or changed them.

Technical data. Our hosting and database providers process your IP address, browser details and request logs to deliver the service and keep it secure.

We do not use analytics, advertising or tracking tools, and we do not sell your data.

3. Why we use it, and on what legal basis

- To run your account and the service you asked for: signing you in, storing and showing your workspace (performance of our contract with you).
- To contact you about the waitlist and your access, including when your invitation is ready (your consent, which you can withdraw at any time).
- To keep Feectory secure and working, and to prevent abuse (our legitimate interests).
- To meet legal obligations, where they apply.

4. Shared collections

If you turn on sharing for a collection, anyone with its link can see the collection's name, description and items, without signing in. Turning sharing off disables the link.

5. Cookies and browser storage

We use only cookies that are needed to keep you signed in. Some preferences stay only in your browser's local storage and never reach our servers: notes you write on library items, links you paste with "Add link", and the last hook you picked. Clearing your browser data removes them.

6. Who processes data for us

- Supabase: database, sign-in and authentication emails.
- Vercel: website hosting.
- Our email delivery provider, if we send sign-in links through one.
- Google: only if you choose to sign in with Google.

These providers process data on our instructions. Some of them may process data outside your country, including outside the European Economic Area; where they do, they rely on safeguards such as the European Commission's Standard Contractual Clauses.

7. How long we keep it

- Account and workspace data: until you ask us to delete your account.
- Waitlist emails: until you get access, ask to be removed, or we stop running the waitlist.
- Server logs and backups: for the limited periods our providers keep them.

8. Your rights

You can ask us to access, correct, export or delete your personal data, to restrict or object to how we use it, or to withdraw consent. Email contact@feectory.com and we'll respond within one month. You can also complain to your local data protection authority; in Spain, that is the Agencia Española de Protección de Datos (aepd.es).

9. Children

Feectory is not meant for anyone under 16, and we don't knowingly collect their data. If you think a child has given us data, contact us and we'll delete it.

10. Changes

If we change this policy in a way that matters, we'll update the date above and tell signed-in users before the change takes effect.

11. Contact

Questions about privacy: contact@feectory.com`}
        </pre>
      </div>
    </main>
  );
};

export default PrivacyPolicy;
