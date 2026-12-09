import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { BookSection, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Let's Meet");

/** Meet (Engagement Method FR-20): the existing booking with Ralph. */
export default async function InvestorMeet() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view } = gate.ws;
  return (
    <>
      <ViewHeader
        id="book-h"
        title="Book an intro call"
        lead="A call with Ralph on Microsoft Teams. Choose a time and you will receive a calendar invitation."
      />
      <div id="book" className="scroll-mt-6">
        <BookSection view={view} />
      </div>
      <PageNote />
    </>
  );
}
