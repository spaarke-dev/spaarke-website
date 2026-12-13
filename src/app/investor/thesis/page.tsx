import { notFound } from "next/navigation";
import { planResult } from "@/lib/engagement/plan-series";
import { audiencesFor, visibleTo } from "@/lib/reports/audience";
import { versionLabel } from "@/lib/scenario/versions";
import type { ServedLab } from "@/lib/scenario/served";
import { hasThesis } from "@/components/engagement/investor-workspace";
import { investorGate, investorMetadata, PageNote } from "@/components/engagement/investor-gate";
import { FounderSection, OpportunitySection, PitchDeckSection, ThesisBriefSection, ViewHeader, type PitchExhibits } from "@/components/engagement/investor-sections";
import type { Audience } from "@/lib/reports/types";

export const dynamic = "force-dynamic";
export const metadata = investorMetadata("Our Pitch");

/**
 * The exhibits' result, identity and audience check (BP-03 task 012). The
 * result reads the set the Scenario Lab shows, so the two always agree: a v5
 * lab opens on the set's default case, so the exhibits read the same opening
 * inputs. Task 063 moves this onto the investor release pointer.
 */
function pitchExhibits(lab: ServedLab | null, held: ReadonlySet<Audience>): PitchExhibits | null {
  if (!lab) return null;
  const plan = planResult(lab.edition === "v5" ? { ...lab.set, inputs: lab.opening } : lab.set);
  if (!plan) return null;
  const preset = lab.edition === "v5" ? lab.cases.find((c) => c.id === lab.set.defaultPreset)?.label : undefined;
  return {
    plan,
    scenarioLabel: preset ?? "Standard plan",
    asOf: lab.set.approvedAt ?? `set ${lab.set.version}`,
    versionLine: versionLabel(lab.set.engineVersion, lab.set),
    visible: (exhibit, variant) => visibleTo(held, exhibit, variant),
  };
}

/**
 * Our Pitch (Engagement Method FR-20; Ralph's layout, 2026-12-09): the Thesis
 * TL;DR, The Pitch Deck, A Word from Ralph and The Investment Opportunity.
 * Approved material only; each section appears once it has some. The
 * overview text still informs Ask Spaarke but is no longer shown here.
 */
export default async function InvestorThesis() {
  const gate = await investorGate();
  if (!gate.ws) return gate.page;
  const { view, shown, lab, actor } = gate.ws;
  if (!hasThesis(shown)) notFound();
  // Our Pitch is investor material: the exhibits show only in the variants this participant's audiences admit (contract L5).
  const exhibits = shown.opportunity ? pitchExhibits(lab, await audiencesFor(actor)) : null;
  return (
    <>
      {/* The view opens on the brief, so its heading is the brief's (Ralph, 2026-12-11: "Thesis in Brief", no line under it). */}
      <ViewHeader
        id="thesis-h"
        title={shown.brief ? "Thesis in Brief" : "Our Pitch"}
        lead={shown.brief ? undefined : "Why Spaarke, why now, and who is building it."}
      />
      {shown.brief && <ThesisBriefSection view={view} shown={shown} />}
      {shown.deck && <PitchDeckSection view={view} />}
      {shown.founder && <FounderSection view={view} shown={shown} />}
      {/* The exhibit tiles read the set the Scenario Lab shows, so the two always agree. */}
      {shown.opportunity && <OpportunitySection view={view} shown={shown} plan={exhibits} />}
      <PageNote disclaimer={view.material.disclaimer.text} />
    </>
  );
}
