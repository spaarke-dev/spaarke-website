import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { OtherDevice, ShareSection, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Share");

/**
 * Share (a secondary action, Engagement Method FR-22): a colleague gets their
 * own access, never this link; and this workspace on another device.
 */
export default async function InvestorShare() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view } = gate.ws;
  return (
    <>
      <ViewHeader
        id="share-h"
        title="Share with a colleague"
        lead="Know someone who should see this? Add them here and they get their own access."
      />
      <div id="share" className="scroll-mt-6">
        <ShareSection view={view} />
      </div>
      <OtherDevice view={view} />
      <PageNote />
    </>
  );
}
