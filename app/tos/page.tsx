import type { Metadata } from "next";
import Link from "next/link";
import { getSEOTags } from "@/libs/seo";
import config from "@/config";

export const metadata: Metadata = getSEOTags({
  title: `Terms and Conditions | ${config.appName}`,
  canonicalUrlRelative: "/tos",
});

const TOS = () => {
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
          </svg>
          Back
        </Link>
        <h1 className="text-3xl font-extrabold pb-6">
          Terms and Conditions for {config.appName}
        </h1>

        <pre
          className="leading-relaxed whitespace-pre-wrap"
          style={{ fontFamily: "sans-serif" }}
        >
          {`Last updated: 3 December 2026

These terms govern your use of Feectory, the service at feectory.com, operated by César Álvarez Llaneza, based in Spain ("Feectory", "we", "us"), who you can reach at contact@feectory.com. By creating an account or using the service, you agree to them.

1. The service

Feectory is a curated library of ads and organic posts from consumer apps, with tools to save, organise and plan your own content. During the pilot, access to the workspace is by invitation, and features may change, break or be removed as we develop the product.

2. Open-source code

Feectory's source code is published under the GNU Affero General Public License v3.0, and your rights to the code are set by that licence, not by these terms. These terms cover the hosted service at feectory.com and the content in it. The Feectory name and logo are our trademarks and aren't licensed to you.

3. Your account

Keep your sign-in email secure; you're responsible for what happens under your account. Tell us at contact@feectory.com if you think someone else has accessed it. You must be at least 16 to use Feectory.

4. Content in the library

The ads, posts, apps and media in the library belong to their respective owners. Feectory shows them for study, commentary and analysis, credits the advertiser and links to the original where we can. You may use them for your own research and planning inside Feectory, but you may not copy, download in bulk, republish or resell the library or its media.

If you own content in the library and want it removed, email contact@feectory.com with a link to the item. We'll review it and remove it promptly when the request is valid.

Our own breakdowns, notes and the way the library is selected and organised belong to Feectory.

5. Your content

Collections, projects, briefs and notes you create are yours. You give us permission to store and display them to run the service, including to anyone you share a collection link with. You're responsible for what you put in Feectory and for having the right to use it.

6. Acceptable use

Don't:

- scrape, crawl or automatically extract the library or its media;
- try to get around access controls, sign-in, invitations or usage limits;
- interfere with the service or other users, or probe it for vulnerabilities outside our security policy;
- use Feectory to break the law or infringe anyone's rights.

7. Price

Feectory is free during the pilot. If we introduce paid plans, we'll tell you the price and terms before you're charged, and you'll only pay if you choose a plan.

8. Ending your access

You can stop using Feectory and ask us to delete your account at any time. We may suspend or end your access if you break these terms or if we stop running the pilot, and we'll tell you when we reasonably can.

9. Disclaimers

Feectory is provided "as is" and "as available". We don't promise it will be uninterrupted or error-free, or that any example will work for your app. Nothing in Feectory is legal, financial or marketing advice.

10. Liability

To the extent the law allows, we aren't liable for indirect or consequential losses, or for lost profits, revenue or data, and our total liability is limited to the amount you paid us in the 12 months before the claim (which is zero while the service is free). Nothing in these terms limits liability that can't be limited by law, or your rights as a consumer.

11. Changes to these terms

If we change these terms in a way that matters, we'll update the date above and tell signed-in users before the change takes effect. If you keep using Feectory after that, the new terms apply.

12. Law

These terms are governed by the laws of Spain, and disputes go to the courts of Spain, without affecting any mandatory consumer protections where you live.

13. Contact

contact@feectory.com`}
        </pre>
      </div>
    </main>
  );
};

export default TOS;
