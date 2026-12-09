import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";
import { InvestorLabWorkspace } from "@/components/engagement/InvestorLabWorkspace";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Scenario Lab");

const TITLE = "Scenario Lab";
const LEAD_TEXT =
  "The model behind the plan. Change any assumption and the results follow, view by view, on any device; share a scenario with colleagues in your workspace when you choose.";

/**
 * The Scenario Lab (Engagement Method FR-27): the investor lab on the
 * program's published assumption set, the same views for every investor.
 * The participant's own scenario autosaves privately; sharing with colleagues
 * is one confirmed step. The set comes from the workspace load, under the
 * same authorize as the page; the staff-only dilution view is not here and
 * has no investor address.
 */
export default async function InvestorScenarioLab({ searchParams }: { searchParams: Promise<{ guide?: string }> }) {
  const guide = (await searchParams).guide === "1";
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, actor, lab } = gate.ws;
  return (
    <>
      {lab ? (
        <div>
          <InvestorLabWorkspace
            headingId="lab-h"
            title={TITLE}
            lead={LEAD_TEXT}
            baseline={lab.inputs}
            status={lab.status}
            // The set's own words; without them the lab shows a generic line when activation is phased.
            disclosure={lab.disclosure}
            presets={lab.presets}
            reference={lab.reference}
            startGuided={guide}
            engagementName={actor.engagement.name}
            ownContactId={actor.access.member.contactId}
          />
        </div>
      ) : (
        <>
          <ViewHeader id="lab-h" title={TITLE} lead={LEAD_TEXT} />
          <p className={NOT_YET}>The Scenario Lab opens once Spaarke publishes the model&rsquo;s assumptions.</p>
        </>
      )}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
