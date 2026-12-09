import Link from "next/link";
import { homeHero } from "@/content/home/r2";
import { hasThesis, INVESTOR_ROUTES, LEGACY_HASHES } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { RoundSection } from "@/components/engagement/investor-sections";
import { LegacyHash } from "@/components/engagement/LegacyHash";
import { OpenAiOnLoad } from "@/components/investor/AiPane";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Your investor page");

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const ACTION =
  "border-line group flex min-h-[120px] flex-col rounded-2xl border bg-white p-5 hover:border-black focus-visible:ring-cta-blue focus-visible:ring-2 focus-visible:outline-none sm:p-6";

function PrimaryAction({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    <Link href={href} className={ACTION}>
      <span className="text-[17px] font-semibold">
        {title} <span aria-hidden="true" className="text-cta-blue inline-block transition-transform group-hover:translate-x-0.5">→</span>
      </span>
      <span className="text-fg-mid mt-1.5 text-[15px] leading-relaxed">{text}</span>
    </Link>
  );
}

/**
 * The investor workspace's Overview (Engagement Method FR-20, FR-21): a
 * compact greeting, the primary actions, and approved raise information
 * only. The stage card above it (in the layout) carries the next step; the
 * fit questions are a view of their own and nothing here forces them.
 * Without a session, the sign-in page.
 */
export default async function InvestorOverview({ searchParams }: { searchParams: SearchParams }) {
  const gate = await investorGate((await searchParams).link === "unknown");
  if (!gate.ws) return gate.page;

  const { view, shown } = gate.ws;
  const m = view.material;
  // The tagline's first line is the headline, the rest the line under it.
  // Without one, the home page's category and lead say what Spaarke is.
  const [taglineHead, ...taglineRest] = m.tagline.text.trim()
    ? m.tagline.text
        .trim()
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
    : [homeHero.category, homeHero.lead];
  const taglineSub = taglineRest.join(" ");

  return (
    <>
      {shown.chat && <OpenAiOnLoad />}
      <LegacyHash map={LEGACY_HASHES} />
      <header className="pt-8">
        <p className="text-fg-mid text-[13px] font-semibold tracking-[0.08em] uppercase">
          {view.campaignName} · Your private page
        </p>
        <h1 className="font-display mt-3 text-[34px] leading-[1.06] font-medium tracking-[-0.03em] sm:text-[44px]">
          Welcome, {view.firstName}.
        </h1>
        <p className="font-display mt-4 max-w-[760px] text-[21px] leading-snug font-medium tracking-tight sm:text-[25px]">
          {taglineHead}
          {taglineSub && (
            <span className="text-fg-mid mt-1 block text-[17px] leading-relaxed font-normal tracking-normal sm:text-[18px]">{taglineSub}</span>
          )}
        </p>
        <p className="text-fg-low mt-3 text-sm">
          Prepared for <span className="text-fg font-medium">{view.name}</span> ·{" "}
          <Link href={`${INVESTOR_ROUTES.share}#share-self`} className="underline underline-offset-4 hover:text-black">
            Not you? Get your own access
          </Link>
        </p>
      </header>

      <section aria-label="Start here" className="mt-8 grid gap-3 sm:grid-cols-2">
        {hasThesis(shown) && (
          <PrimaryAction
            href={INVESTOR_ROUTES.thesis}
            title="Read the thesis"
            text={view.slides || view.hasDeck ? "The deck, Spaarke in brief, and a word from Ralph." : "Spaarke in brief, and a word from Ralph."}
          />
        )}
        {shown.lab && (
          <PrimaryAction
            // Overview opens the lab in the guided walkthrough (FR-44); the nav's Scenario Lab opens it directly.
            href={`${INVESTOR_ROUTES.lab}?guide=1`}
            title="Try the Scenario Lab"
            text="Build a scenario step by step, then explore the model behind the plan."
          />
        )}
        {/* The informational view (FR-26) leaves out the actions that push the round. */}
        {!shown.informational && (
          <PrimaryAction href={INVESTOR_ROUTES.meet} title="Meet Ralph" text="A 30-minute call on Microsoft Teams, at a time that suits you." />
        )}
      </section>

      {shown.informational && (
        <p className="text-fg-mid mt-6 max-w-2xl text-[15px] leading-relaxed">
          Ralph will keep you posted as Spaarke progresses. Everything in your workspace stays open to you, and you are welcome to get
          in touch at any time.
        </p>
      )}

      {shown.round && <RoundSection view={view} informational={shown.informational} />}

      <PageNote disclaimer={m.disclaimer.text} />
    </>
  );
}
