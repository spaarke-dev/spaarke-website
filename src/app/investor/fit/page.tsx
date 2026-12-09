import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { FitSection, NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Fit");

/**
 * Fit (Engagement Method FR-20, FR-24): three short questions for Ralph,
 * never a gate. Before the round's information is approved there is nothing
 * to answer against, so the view says so.
 */
export default async function InvestorFit() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, shown } = gate.ws;
  return (
    <>
      <ViewHeader
        id="fit-h"
        title="Is it a fit?"
        lead="Three short questions for Ralph. Each answer is saved as you go, and you can change it at any time. Nothing else in your workspace waits on them."
      />
      {shown.round ? <FitSection view={view} /> : <p className={NOT_YET}>The questions open once the round&rsquo;s details are here.</p>}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
