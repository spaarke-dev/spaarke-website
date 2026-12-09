import { notFound } from "next/navigation";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { OwnAiSection, ViewHeader } from "@/components/engagement/investor-sections";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Use your own AI");

/**
 * Use your own AI (a secondary action, Engagement Method FR-22): the links
 * that open the visitor's own assistant with the material, and the personal
 * connector. When Spaarke's chat is off, the assistant pane holds these.
 */
export default async function InvestorOwnAi() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, shown } = gate.ws;
  if (!shown.ai) notFound();
  return (
    <>
      <ViewHeader
        id="ai-h"
        title="Use your own AI"
        lead="Prefer your own assistant? Each link opens it with a prompt that reads Spaarke’s investor material, prepared for you. Or add Spaarke as a connector."
      />
      <OwnAiSection view={view} />
      <PageNote />
    </>
  );
}
