import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/market/auth";
import { staffCanReadPlans } from "@/lib/plan/access";
import { isMarketConfigured } from "@/lib/market/tables";
import { calculatePlan } from "@/lib/plan/engine";
import type { PlanView } from "@/lib/plan/overview";
import { getPlan, PlanStoreError } from "@/lib/plan/store";
import { PlanLab, type LabRecord } from "@/components/plan/PlanLab";
import { planVersionLabel } from "@/lib/plan/version-label";

export const dynamic = "force-dynamic";

/** The locked reference's plan id (task 042). */
const REFERENCE_ID = "reference";

export const metadata: Metadata = { title: "Business Planning Lab", robots: { index: false, follow: false } };

/**
 * One plan in the Lab (BP-01 FR-61, task 050). Admins with the investor role
 * only; anyone else gets a 404. The server calculates the saved inputs once
 * and hands the result to the Lab; edits preview in the browser on the same
 * engine until they are saved.
 */
export default async function PlanPage({ params }: { params: Promise<{ planId: string }> }) {
  const { planId } = await params;
  const access = await requireAdmin(`/admin/plan/${encodeURIComponent(planId)}`);
  if (access.status !== "ok") return null;
  if (!isMarketConfigured() || !(await staffCanReadPlans(access.principal))) notFound();

  let stored;
  try {
    stored = await getPlan(planId);
  } catch (err) {
    if (err instanceof PlanStoreError && (err.code === "NOT_FOUND" || err.code === "INVALID")) notFound();
    throw err;
  }
  const { record, inputs, headEtag, latestVersion } = stored;
  let view: PlanView | null = null;
  let failure: string | null = null;
  try {
    const { schedules: _schedules, ...rest } = calculatePlan(inputs, undefined, record.inputHash); // eslint-disable-line @typescript-eslint/no-unused-vars
    view = rest;
  } catch (err) {
    console.error("[plan] calculate failed:", (err as Error).name);
    failure = "The saved inputs could not be calculated on the current engine";
  }

  // The parent and version 1, for the Assumptions view's change and source columns.
  const [parentInputs, originInputs, referenceHref] = await Promise.all([
    record.parentVersion ? getPlan(planId, record.parentVersion).then((p) => p.inputs) : Promise.resolve(null),
    record.version === 1 ? Promise.resolve(inputs) : getPlan(planId, 1).then((p) => p.inputs),
    planId === REFERENCE_ID
      ? Promise.resolve(null)
      : getPlan(REFERENCE_ID).then(
          (p) => (p.record.locked ? `/admin/plan/${REFERENCE_ID}` : null),
          () => null,
        ),
  ]);

  const lab: LabRecord = {
    planId: record.planId,
    name: record.name,
    version: record.version,
    parentVersion: record.parentVersion,
    latestVersion,
    status: record.status,
    locked: record.locked,
    seedKind: record.seed.kind,
    scenarios: record.scenarios,
    updatedAt: record.updatedAt,
  };
  const label = await planVersionLabel(record).catch(() => undefined);
  return <PlanLab versionLabel={label} record={lab} inputs={inputs} serverView={view} failure={failure} headEtag={headEtag} parentInputs={parentInputs} originInputs={originInputs} referenceHref={referenceHref} />;
}
