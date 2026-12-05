import type { Metadata } from "next";
import { currentInvestor } from "@/lib/market/investor-session";
import { firstName } from "@/lib/market/investor-access";
import { InvestorSignIn } from "@/components/investor/InvestorSignIn";
import { SessionRenew } from "@/components/investor/SessionRenew";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your investor page",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The investor page (investor raise FR-01 to FR-06). Without a session it
 * shows the email-and-code form; with one, the member's own page.
 */
export default async function InvestorPage({ searchParams }: { searchParams: SearchParams }) {
  const access = await currentInvestor();
  if (!access) {
    const unknownLink = (await searchParams).link === "unknown";
    return (
      <main className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Your investor page</h1>
        <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
          Open the personal link in your invitation, or enter the email and code it gives.
        </p>
        <div className="mt-10">
          <InvestorSignIn recaptchaSiteKey={process.env.RECAPTCHA_SITE_KEY ?? ""} unknownLink={unknownLink} />
        </div>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <SessionRenew />
      <p className="text-fg-mid text-sm">Prepared for {firstName(access.contact)}</p>
      <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome</h1>
    </main>
  );
}
