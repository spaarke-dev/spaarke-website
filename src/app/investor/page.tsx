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

/** The cards' icons, drawn in the site's line style (Ralph's layout, 2026-12-09). */
const ICONS = {
  pitch: "M4 4h16M5 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4M12 15v3m-4 3 4-3 4 3",
  model: "M4 20h16M7 17v-4m4 4V9m4 8v-6m4 6V6M4 11l5-5 4 3 7-6",
  fit: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  talk: "M4 5h11v8H8l-4 3V5Zm11 4h5v9l-3-2h-6v-3",
} as const;

function StartCard({ href, icon, title, text, link }: { href: string; icon: keyof typeof ICONS; title: string; text: string; link: string }) {
  return (
    <Link
      href={href}
      className="border-line group focus-visible:ring-cta-blue flex flex-col rounded-2xl border bg-white p-6 transition-shadow hover:border-black/30 hover:shadow-[0_12px_32px_-16px_rgba(31,53,147,0.35)] focus-visible:ring-2 focus-visible:outline-none sm:p-7"
    >
      <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-[#eef2fd] text-[#2f4bc0]">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d={ICONS[icon]} />
        </svg>
      </span>
      <span className="font-display mt-5 text-[21px] leading-snug font-medium tracking-tight">{title}</span>
      <span className="text-fg-mid mt-2 flex-1 text-[15px] leading-relaxed">{text}</span>
      <span className="text-cta-blue mt-4 text-[15px] font-medium">
        {link} <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
      </span>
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

      <section aria-label="Start here" className="mt-8 grid gap-4 sm:grid-cols-2">
        {hasThesis(shown) && (
          <StartCard
            href={INVESTOR_ROUTES.thesis}
            icon="pitch"
            title="Explore our pitch"
            text="Why the economics of legal services are changing, and how Spaarke intends to capitalize on that change."
            link="Our Pitch"
          />
        )}
        {shown.lab && (
          <StartCard
            // Overview opens the lab in the guided walkthrough (FR-44); the nav's Scenario Lab opens it directly.
            href={`${INVESTOR_ROUTES.lab}?guide=1`}
            icon="model"
            title="Test the business model"
            text="Explore the economics yourself. Change assumptions, test our financial model and see what drives returns."
            link="Scenario Lab"
          />
        )}
        {/* The informational view (FR-26) leaves out the actions that push the round. */}
        {shown.round && !shown.informational && (
          <StartCard
            href={INVESTOR_ROUTES.fit}
            icon="fit"
            title="Explore our investment fit"
            text="See where our opportunity and your investment interests align."
            link="Investment Fit"
          />
        )}
        {!shown.informational && (
          <StartCard
            href={INVESTOR_ROUTES.meet}
            icon="talk"
            title="Let's have a conversation"
            text="Discuss the opportunity, challenge our assumptions and explore what's possible."
            link="Meet Ralph"
          />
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
