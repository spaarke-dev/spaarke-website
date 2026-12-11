import { notFound } from "next/navigation";
import { planSeries } from "@/lib/engagement/plan-series";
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
  const { view, shown, lab } = gate.ws;
  if (!hasThesis(shown)) notFound();
  return (
    <>
      {/* The view opens on the brief, so its heading is the brief's (Ralph, 2026-12-11: "Thesis in Brief", no line under it). */}
      <ViewHeader
        id="thesis-h"
        title={shown.brief ? "Thesis in Brief" : "Our Pitch"}
        lead={shown.brief ? undefined : "Why Spaarke, why now, and who is building it."}
      />
      {shown.brief && <ThesisBriefSection view={view} shown={shown} />}
      {shown.deck && <PitchDeckSection view={view} />}
      {shown.founder && <FounderSection view={view} shown={shown} />}
      {/* The tiles drawn from the plan read the set the Scenario Lab shows, so the two always agree. */}
      {/* A v5 lab opens on the set's default case, so the tiles read the same opening inputs. */}
      {shown.opportunity && <OpportunitySection view={view} shown={shown} plan={planSeries(lab ? (lab.edition === "v5" ? { ...lab.set, inputs: lab.opening } : lab.set) : null)} />}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
