import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { FitSection, MoreInfoSection, NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Fit");

/**
 * Fit (Engagement Method FR-20, FR-23): six short questions for Ralph,
 * answered by each person for themselves and never a gate. Before the round's information is approved there is nothing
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
        lead="Six short questions for Ralph. Each answer is saved as you give it, so you can stop and come back on any device. Nothing else in your workspace waits on them."
      />
      {shown.round ? <FitSection view={view} /> : <p className={NOT_YET}>The questions open once the round&rsquo;s details are here.</p>}
      <MoreInfoSection view={view} />
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
