import { notFound } from "next/navigation";
import { pitchExhibitsFor } from "@/lib/engagement/pitch-source";
import { audiencesFor, visibleTo } from "@/lib/reports/audience";
import { releasedResult } from "@/lib/reports/released";
import { hasThesis } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { FounderSection, OpportunitySection, PitchDeckSection, ThesisBriefSection, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Our Pitch");

/**
 * Our Pitch (Engagement Method FR-20; Ralph's layout, 2026-12-09): the Thesis
 * TL;DR, The Pitch Deck, A Word from Ralph and The Investment Opportunity.
 * Approved material only; each section appears once it has some. The
 * overview text still informs Ask Spaarke but is no longer shown here.
 */
export default async function InvestorThesis() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, shown, lab, actor } = gate.ws;
  if (!hasThesis(shown)) notFound();
  let exhibits = null;
  if (shown.opportunity || shown.brief) {
    // The investor release when one is published (task 063); before the first release, the set the lab shows.
    const [held, released] = await Promise.all([audiencesFor(actor), releasedResult(actor.access.campaign.slug, "investor")]);
    if (released && !released.ok) console.error(`Our Pitch: the investor release cannot be served: ${released.reason}`);
    // Our Pitch is investor material: the exhibits show only in the variants this participant's audiences admit (contract L5).
    exhibits = pitchExhibitsFor(lab, released, (exhibit, variant) => visibleTo(held, exhibit, variant));
  }
  return (
    <>
      {/* The view opens on the brief, so its heading is the brief's (Ralph, 2026-12-11: "Thesis in Brief", no line under it). */}
      <ViewHeader
        id="thesis-h"
        title={shown.brief ? "Thesis in Brief" : "Our Pitch"}
        lead={shown.brief ? undefined : "Why Spaarke, why now, and who is building it."}
      />
      {shown.brief && <ThesisBriefSection view={view} shown={shown} plan={exhibits} />}
      {shown.deck && <PitchDeckSection view={view} />}
      {shown.founder && <FounderSection view={view} shown={shown} />}
      {/* The exhibit tiles read the investor release, or before the first release the set the Scenario Lab shows. */}
      {shown.opportunity && <OpportunitySection view={view} shown={shown} plan={exhibits} />}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
