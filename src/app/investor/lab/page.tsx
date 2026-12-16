import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { NOT_YET, ViewHeader } from "@/components/engagement/investor-sections";
import { InvestorLabWorkspace } from "@/components/engagement/InvestorLabWorkspace";
import { FoldAiOnLoad } from "@/components/investor/AiPane";
import { heldChangeFor } from "@/lib/scenario/what-if-server";
import { versionLabel } from "@/lib/scenario/versions";
import { releasedResult } from "@/lib/reports/released";
import { pinnedFor, type LabRelease } from "@/lib/reports/release-identity";
import { participantFeatures } from "@/lib/engagement/features";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Scenario Lab");

const TITLE = "Scenario Lab";
const LEAD_TEXT =
  "Explore Spaarke’s business model, test your own assumptions and understand the economics of member value, enterprise growth and investment potential.";

/**
 * The Scenario Lab (Engagement Method FR-27): the investor lab on the
 * program's published assumption set, the same views for every investor: the
 * investor-v4 set, or the investor-v5 set once Ralph approves it (BP-02).
 * The participant's own scenario autosaves privately; sharing with colleagues
 * is one confirmed step. The set comes from the workspace load, under the
 * same authorize as the page; the staff-only dilution view is not here and
 * has no investor address.
 */
export default async function InvestorScenarioLab({ searchParams }: { searchParams: Promise<{ guide?: string; open?: string }> }) {
  const params = await searchParams;
  const guide = params.guide === "1";
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, actor, lab, shown } = gate.ws;
  // The Scenario Builder only when an admin shows it (features.ts); ?guide=1 then opens the lab without it.
  const builder = shown.builder !== false;
  // A change the assistant modeled (FR-40, task 031): the link carries an id only; the
  // participant's own held change, under 24 hours old, opens as unsaved changes.
  const held = lab && typeof params.open === "string" ? await heldChangeFor(actor, params.open, lab) : null;
  // The investor release (task 063): a v5 lab opens on the released snapshot and names it on its pinned exhibits.
  // Without a release, or when it cannot be verified, the lab opens on the served set as before; it calculates live either way.
  const released = lab?.edition === "v5" ? await releasedResult(actor.access.campaign.slug, "investor") : null;
  if (released && !released.ok) console.error(`Scenario Lab: the investor release cannot be served: ${released.reason}`);
  const labRelease: LabRelease | undefined =
    released?.ok
      ? {
          releaseId: released.release.releaseId,
          snapshotId: released.snapshot.snapshotId,
          approvedAt: released.release.approvedAt,
          pinned: pinnedFor(released.release, "lab"),
          inputs: released.snapshot.inputs as unknown as Record<string, number>,
        }
      : undefined;
  return (
    <>
      {/* Ask Spaarke starts closed every time the lab opens (Ralph, 2026-12-16). */}
      <FoldAiOnLoad />
      {lab ? (
        <div>
          <InvestorLabWorkspace
            headingId="lab-h"
            title={TITLE}
            versionLabel={versionLabel(lab.set.engineVersion, lab.set)}
            // The model served (BP-02 FR-80): v5 only once its set is approved, with the presets marked for investors.
            edition={lab.edition}
            initialPreset={lab.edition === "v5" ? lab.set.defaultPreset : undefined}
            baseline={lab.set.inputs as unknown as Record<string, number>}
            status={lab.set.status}
            // The set's own words; without them the lab shows a generic line when activation is phased.
            disclosure={lab.set.disclosure}
            presets={lab.set.presets as { id: string; label: string; inputs: Record<string, number> }[] | undefined}
            reference={lab.set.reference}
            // The scenario bar's options (BP-03 task 034): v5 only, already filtered to those investors see (served.ts).
            axes={
              lab.edition === "v5"
                ? {
                    profiles: lab.set.profiles ?? [],
                    scenarios: lab.set.scenarios ?? [],
                    investmentCases: lab.set.investmentCases ?? [],
                    // Segments on a firm mix investors may see only (Ralph's UAT, 2026-12-13).
                    ...(lab.set.segments
                      ? { segments: { ...lab.set.segments, options: lab.set.segments.options.filter((s) => lab.set.profiles?.some((p) => p.id === s.profile)) } }
                      : {}),
                  }
                : undefined
            }
            startGuided={guide && builder && !held}
            builder={builder}
            held={held ?? undefined}
            heldMissing={Boolean(lab && params.open && !held)}
            engagementName={actor.engagement.name}
            ownContactId={actor.access.member.contactId}
            released={labRelease}
          />
        </div>
      ) : (
        <>
          <ViewHeader id="lab-h" title={TITLE} lead={LEAD_TEXT} />
          <p className={NOT_YET}>
            {participantFeatures(actor).lab
              ? "The Scenario Lab opens once Spaarke publishes the model\u2019s assumptions."
              : "The Scenario Lab is not part of this workspace."}
          </p>
        </>
      )}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
