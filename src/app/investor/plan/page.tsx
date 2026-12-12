import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";
import { PlanLab, type LabRecord } from "@/components/plan/PlanLab";
import { audit } from "@/lib/market/audit";
import { contactHasPlanAccess, publishedPlan } from "@/lib/plan/access";
import { calculatePlan } from "@/lib/plan/engine";
import type { PlanView } from "@/lib/plan/overview";
import { planVersionLabel } from "@/lib/plan/version-label";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Business Plan");

const TITLE = "Business Plan";
const LEAD = "Spaarke's approved business plan: the operating plan, the financial statements and the funding, month by month. Read-only.";

/**
 * The business plan for a participant with Business Plan access (Ralph,
 * 2026-12-12): the most recently approved plan, read-only, on the same views
 * staff use. Access is checked on the server against the participant's own
 * contact, each view is audited, and drafts never show. Without access the
 * page says only that it is not available, so it does not reveal a plan.
 */
export default async function InvestorBusinessPlan() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { actor, view } = gate.ws;
  const contactId = actor.access.member.contactId;
  const allowed = await contactHasPlanAccess(contactId);
  const stored = allowed ? await publishedPlan().catch(() => null) : null;
  if (!allowed || !stored) {
    return (
      <>
        <ViewHeader id="plan-h" title={TITLE} />
        <p className={NOT_YET}>The business plan is not available here.</p>
        <PageNote disclaimer={view.material.disclaimer.text} />
      </>
    );
  }

  const { record, inputs } = stored;
  await audit({ who: `contact:${contactId}`, action: "plan.viewed", entity: "plan", entityId: `${record.planId}:v${record.version}` }).catch((err) =>
    console.error("[plan] view audit failed:", (err as Error).name),
  );
  let result: PlanView | null = null;
  let failure: string | null = null;
  try {
    const { schedules: _schedules, ...rest } = calculatePlan(inputs, undefined, record.inputHash); // eslint-disable-line @typescript-eslint/no-unused-vars
    result = rest;
  } catch (err) {
    console.error("[plan] investor calculate failed:", (err as Error).name);
    failure = "The plan could not be calculated right now";
  }
  const lab: LabRecord = {
    planId: record.planId,
    name: record.name,
    version: record.version,
    parentVersion: null,
    latestVersion: record.version,
    status: record.status,
    locked: false,
    seedKind: record.seed.kind,
    scenarios: record.scenarios,
    updatedAt: record.updatedAt,
  };
  const label = await planVersionLabel(record).catch(() => undefined);
  return (
    <>
      <ViewHeader id="plan-h" title={TITLE} lead={LEAD} />
      <div className="mt-8">
        <PlanLab viewer versionLabel={label} record={lab} inputs={inputs} serverView={result} failure={failure} headEtag="" parentInputs={null} originInputs={inputs} referenceHref={null} />
      </div>
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
