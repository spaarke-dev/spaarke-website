import { notFound } from "next/navigation";
import { hasThesis } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { BriefSection, FounderSection, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Thesis");

/**
 * Thesis (Engagement Method FR-20): the deck, Spaarke in brief, and the
 * founder. Approved material only; the view appears once there is some.
 */
export default async function InvestorThesis() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, shown } = gate.ws;
  if (!hasThesis(shown)) notFound();
  return (
    <>
      <ViewHeader id="thesis-h" title="Thesis" lead="Why Spaarke, why now, and who is building it." />
      {shown.overview && <BriefSection view={view} />}
      {shown.founder && <FounderSection view={view} shown={shown} />}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
