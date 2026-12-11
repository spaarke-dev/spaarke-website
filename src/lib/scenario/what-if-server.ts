import { authorize, ownDraft, type ParticipantActor } from "@/lib/engagement/authorize";
import { countersAvailable, countInWindow } from "@/lib/insights/rate-limit-durable";
import { scenarioRunner, WHAT_IFS_PER_HOUR, type ScenarioData } from "@/lib/insights/scenario-tools";
import { sha256 } from "@/lib/market/keys";
import type { InvestorV5Inputs } from "./commercial/types";
import type { InvestorInputs } from "./investor";
import { servedInvestorLab, type ServedLab } from "./served";
import { getWork, heldChange, holdChange, type ScenarioOwner } from "./store";
import { ownerOf } from "./route-context";
import { trackEvent } from "@/lib/logger";

/**
 * The scenario tools' runner for one participant (FR-40, task 031), shared by
 * the investor chat and the personal connector. It runs only for an investor
 * program with a published set, and only for a participant who may read
 * their own working copy (the same authorize as the lab, FR-04). The copy is
 * their saved scenario, or the plan before their first save, on the model the
 * program is served (BP-02 FR-81: investor-v5 once its set is approved).
 *
 * Telemetry gets counts and lever ids only, never values or figures.
 */

const PARTITION = "what-if-hour";

/** Counts one what-if; false over the hourly limit. Open on a storage failure, as the connector's key limits are. */
async function allowWhatIf(owner: ScenarioOwner): Promise<boolean> {
  if (!countersAvailable()) return true;
  try {
    const { count } = await countInWindow(PARTITION, sha256(`${owner.programSlug}:${owner.contactId}`).slice(0, 32), "hour");
    if (count > WHAT_IFS_PER_HOUR) {
      trackEvent("scenario.what_if_limited", {});
      return false;
    }
    return true;
  } catch (err) {
    console.error("[scenario] what-if counter failed, serving anyway:", (err as Error).name);
    return true;
  }
}

export async function participantScenarioRunner(
  actor: ParticipantActor,
  owner: ScenarioOwner,
  lab: ServedLab | null,
): Promise<ReturnType<typeof scenarioRunner> | null> {
  if (!lab) return null;
  if (!authorize(actor, "read", ownDraft(actor))) return null;
  const engine = lab.engine;
  const work = await getWork(owner, engine).catch(() => null);
  const data: ScenarioData =
    lab.edition === "v5"
      ? {
          edition: "v5",
          current: (work?.inputs as InvestorV5Inputs | undefined) ?? lab.opening,
          plan: lab.set.inputs,
          presets: (lab.set.presets ?? []).map((p) => ({ id: p.id, label: p.label, inputs: p.inputs as Partial<InvestorV5Inputs> })),
        }
      : {
          current: (work?.inputs as InvestorInputs | undefined) ?? lab.set.inputs,
          plan: lab.set.inputs,
          presets: lab.set.presets as { id: string; inputs: Partial<InvestorInputs> }[] | undefined,
        };
  return scenarioRunner(data, {
    allow: () => allowWhatIf(owner),
    hold: (patch) => holdChange(owner, engine, patch).catch(() => null),
  });
}

/**
 * The participant's own held change for the lab's "?open=" (FR-40), under the
 * lab's authorize; null when it is unknown, expired, another participant's,
 * or the program has no investor lab.
 */
export async function heldChangeFor(actor: ParticipantActor, id: string, lab?: ServedLab | null): Promise<Record<string, number> | null> {
  if (!authorize(actor, "read", ownDraft(actor))) return null;
  const served = lab === undefined ? await servedInvestorLab(actor.access.campaign).catch(() => null) : lab;
  if (!served) return null;
  // A change held on the other model (before the switch) no longer opens: heldChange checks the engine and its version.
  return heldChange(ownerOf({ access: actor.access, actor, body: null }), served.engine, id).catch(() => null);
}
