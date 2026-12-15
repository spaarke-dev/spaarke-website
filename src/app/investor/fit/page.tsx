import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { FitSection, MoreInfoSection, NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Investment Fit");

/**
 * Investment Fit (Engagement Method FR-20, FR-23): six short questions,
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
        title="Investment Fit"
        lead={
          shown.fit === false
            ? "Ask Ralph for anything that would help your decision."
            : shown.informational
            ? "Your answers stay here for reference, and you can change them at any time."
            : "The best investment relationships start with a shared understanding of the opportunity. A few short questions will help us identify where your investment interests and Spaarke's plans align, and where a conversation might be valuable. Entirely optional. Your responses are saved, and you can explore the workspace at any time."
        }
      />
      {/* The informational view (FR-26) keeps Fit reachable, without the prompts that push the round. */}
      {/* An admin can hide Fit for the campaign or the engagement (features.ts); its address then says so. */}
      {shown.fit === false ? (
        <p className={NOT_YET}>Investment Fit is not part of this workspace.</p>
      ) : shown.round ? (
        <FitSection view={view} informational={shown.informational} lab={shown.lab} />
      ) : (
        <p className={NOT_YET}>The questions open once the round&rsquo;s details are here.</p>
      )}
      <MoreInfoSection view={view} />
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
