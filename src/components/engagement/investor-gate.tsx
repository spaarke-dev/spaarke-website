import type { Metadata } from "next";
import type { ReactNode } from "react";
import { currentClaim } from "@/lib/market/investor-session";
import { emailDomain } from "@/lib/market/shared-inbox";
import { InvestorSignIn } from "@/components/investor/InvestorSignIn";
import { EmailLinkForm, RequestAccessForm, SignInFootnote } from "@/components/investor/SignInForms";
import { ClaimForm } from "@/components/investor/ClaimForm";
import { SignOut } from "@/components/investor/SignOut";
import { investorWorkspace, type InvestorWorkspace } from "./investor-workspace";
import { captchaSiteKey } from "./investor-sections";

/** Every investor view is private: never indexed, never sent as a referrer. */
export function investorMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
  };
}

function SignInPage({ unknownLink }: { unknownLink: boolean }) {
  const key = captchaSiteKey();
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Your investor page</h1>
      <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
        Enter your email and we&rsquo;ll send you a link that opens your page. No password needed.
      </p>
      {unknownLink && (
        <p className="text-fg-mid mt-3 max-w-xl text-sm">That link is not active. Enter your email and we&rsquo;ll send you a new one.</p>
      )}
      <div className="mt-10">
        <EmailLinkForm recaptchaSiteKey={key} />
      </div>

      <details className="border-line group mt-12 max-w-md border-t pt-6">
        <summary className="text-fg-mid hover:text-fg cursor-pointer text-[15px] font-medium">Have a code from your invitation?</summary>
        <div className="mt-6">
          <InvestorSignIn recaptchaSiteKey={key} unknownLink={false} footnote={false} />
        </div>
      </details>

      <section id="request" aria-labelledby="request-h" className="border-line mt-12 scroll-mt-28 border-t pt-10">
        <h2 id="request-h" className="text-xl font-semibold tracking-tight">
          Don&rsquo;t have access yet?
        </h2>
        <p className="text-fg-mid mt-2 mb-6 max-w-xl text-[15px] leading-relaxed">
          Tell us who you are and Ralph will be in touch. If someone shared this page with you, let us know who.
        </p>
        <RequestAccessForm recaptchaSiteKey={key} />
      </section>

      <div className="mt-12 max-w-xl">
        <SignInFootnote />
      </div>
    </div>
  );
}

/**
 * A shared inbox's link (investor raise FR-27): the page asks for the
 * person's own work email and shows nothing else.
 */
function ClaimPage({ sharedEmail }: { sharedEmail: string }) {
  const domain = emailDomain(sharedEmail) ?? "yourfirm.com";
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Please use your direct email</h1>
      <p className="text-fg-mid mt-3 max-w-xl text-base leading-relaxed">
        This invitation went to {sharedEmail}, an inbox that several people share. Each person gets their own page, so enter
        your name and work email and we will send you your personal link.
      </p>
      <div className="mt-10">
        <ClaimForm recaptchaSiteKey={captchaSiteKey()} domain={domain} />
      </div>
    </div>
  );
}

/**
 * Every investor view starts here: the workspace when the participant may
 * read the program's introductory material (the check is in
 * `investorWorkspace`, shared with the layout), else the claim page for a
 * shared inbox's link, else the sign-in page. A deep link without a session
 * shows the sign-in page at the same address, so signing in with a code opens
 * that view.
 */
export async function investorGate(unknownLink = false): Promise<{ ws: InvestorWorkspace; page?: undefined } | { ws?: undefined; page: ReactNode }> {
  const ws = await investorWorkspace();
  if (ws) return { ws };
  const claim = await currentClaim();
  if (claim) return { page: <ClaimPage sharedEmail={claim.contact.email} /> };
  return { page: <SignInPage unknownLink={unknownLink} /> };
}

/** The note at the foot of each view: the disclaimer, the link is personal, sign out on a shared computer. */
export function PageNote({ disclaimer }: { disclaimer?: string }) {
  const d = disclaimer?.trim();
  return (
    <footer className="border-line text-fg-low mt-20 border-t pt-8 text-[13px] leading-relaxed">
      {d && <p className="whitespace-pre-line">{d}</p>}
      <p className={d ? "mt-3" : ""}>
        This page and its link are personal to you. Please do not forward the link; use Share instead.
      </p>
      <p className="mt-3">
        On a shared computer? <SignOut />
      </p>
    </footer>
  );
}
