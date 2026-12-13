import type { Campaign } from "@/lib/market/campaigns";
import { presetsFor, servedInvestorSet, type AssumptionSet } from "./assumption-sets";
import { axisListsFor } from "./axis-options";
import type { InvestorV5Inputs } from "./commercial/types";
import type { InvestorInputs } from "./investor";
import { engineForProgram, type ScenarioEngine } from "./store";

/**
 * The model a program's investors are served (BP-02 FR-80, FR-81): the
 * approved investor-v5 set when there is one, otherwise the investor-v4 set.
 * Every investor-facing reader (the assistant, the connector, held changes)
 * goes through here, so they switch together and only on Ralph's approval.
 * The v5 presets and option lists (profiles, scenarios, investment cases)
 * are filtered to those marked for investors, so a hidden one never reaches
 * an investor's browser.
 */
export type ServedLab =
  | { edition: "v4"; engine: ScenarioEngine; set: AssumptionSet<InvestorInputs>; cases: { id: string; label: string }[] }
  | {
      edition: "v5";
      engine: ScenarioEngine;
      set: AssumptionSet<InvestorV5Inputs>;
      cases: { id: string; label: string }[];
      /** Where a participant starts before their first save: the set with its default case applied (Ralph, 2026-12-10: premium). */
      opening: InvestorV5Inputs;
    };

export async function servedInvestorLab(campaign: Pick<Campaign, "kind" | "slug">, now = new Date()): Promise<ServedLab | null> {
  if (engineForProgram(campaign)?.engine !== "investor") return null;
  const served = await servedInvestorSet(campaign.slug, now);
  if (!served.set) return null;
  if (served.engine === "investor-v5") {
    const set: AssumptionSet<InvestorV5Inputs> = { ...served.set, presets: presetsFor(served.set, "investor"), ...axisListsFor(served.set, "investor") };
    const opening = { ...set.inputs, ...((set.presets ?? []).find((p) => p.id === set.defaultPreset)?.inputs as Partial<InvestorV5Inputs> | undefined) };
    return { edition: "v5", engine: { engine: "investor-v5" }, set, cases: (set.presets ?? []).map((p) => ({ id: p.id, label: p.label })), opening };
  }
  return { edition: "v4", engine: { engine: "investor" }, set: served.set, cases: [] };
}
