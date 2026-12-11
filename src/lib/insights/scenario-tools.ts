import type { InvestorInputs } from "@/lib/scenario/investor";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { approachCaseV5, currentFiguresV5, fundingRisksV5, LEVER_IDS_V5, LEVERS_V5, runWhatIfV5, type WhatIfChangeV5 } from "@/lib/scenario/what-if-v5";
import {
  approachCase,
  cardText,
  currentFigures,
  fundingRisks,
  LEVER_IDS,
  LEVERS,
  runWhatIf,
  type Approach,
  type WhatIfCard,
  type WhatIfChange,
  type WhatIfOutcome,
} from "@/lib/scenario/what-if";

/**
 * Ask Spaarke's scenario tools (Engagement Method FR-40, task 031): what_if,
 * current_figures, funding_risks and approach_case, over the catalog in
 * src/lib/scenario/what-if.ts and nothing else. The tools run on a copy of the
 * investor's own scenario; the model only chooses a lever and its value. Every
 * figure reaches the investor in a card drawn from the engine's result.
 *
 * The chat and the connector share these definitions and the runner, so the
 * two give the same answers under the same rules.
 *
 * Two editions (BP-02 FR-81): "v4" is v4-only, for programs still served the
 * investor-v4 set; "v5" uses the commercial-v2 catalog (what-if-v5.ts) once
 * the program's v5 set is approved. The edition follows the served set.
 */

export type ScenarioEdition = "v4" | "v5";
/** A published case the approach tool may show: v5 presets marked for investors. */
export type CaseInfo = { id: string; label: string };

export const WHAT_IF_TOOL = "what_if";
export const CURRENT_TOOL = "current_figures";
export const RISKS_TOOL = "funding_risks";
export const APPROACH_TOOL = "approach_case";
export const SCENARIO_TOOL_NAMES = [WHAT_IF_TOOL, CURRENT_TOOL, RISKS_TOOL, APPROACH_TOOL] as const;

/** What-ifs one question may run, so a question cannot walk the model. */
export const MAX_WHAT_IFS_PER_QUESTION = 2;

/** The lever list for a tool description, for one edition. */
export function leverList(edition: ScenarioEdition): string {
  return edition === "v5"
    ? LEVER_IDS_V5.map((id) => `- ${id}: ${LEVERS_V5[id].describe}`).join("\n")
    : LEVER_IDS.map((id) => `- ${id}: ${LEVERS[id].describe}`).join("\n");
}

export const leverIds = (edition: ScenarioEdition): string[] => (edition === "v5" ? LEVER_IDS_V5 : LEVER_IDS);

/** The approach tool's choices: v4 has three fixed cases; v5 has the Standard case and the set's investor presets. */
export function approachChoices(edition: ScenarioEdition, cases: CaseInfo[] = []): string[] {
  return edition === "v5" ? ["base", ...cases.map((c) => c.id).filter((id) => id !== "base")] : ["conservative", "base", "accelerated"];
}

/** Tool descriptions that differ by edition, shared with the connector. */
export function toolText(edition: ScenarioEdition, cases: CaseInfo[] = []) {
  if (edition === "v5") {
    const named = cases.filter((c) => c.id !== "base").map((c) => `${c.id} (${c.label})`);
    return {
      risks: "Which standard cases move the investor's lowest cash balance most, from the lab's sensitivities, largest effect first.",
      approach: `Spaarke's published cases against the investor's own scenario: base (the Standard case, the set as published)${named.length ? `, ${named.join(", ")}` : ""}.`,
    };
  }
  return {
    risks: "Which single assumptions move the investor's 24-month financing most, from the lab's funding sensitivities, largest first.",
    approach: "Spaarke's published conservative, base or accelerated case, against the investor's own scenario.",
  };
}

const changeSchemaFor = (edition: ScenarioEdition) => ({
  type: "object" as const,
  properties: {
    lever: { type: "string", enum: leverIds(edition), description: "The lever, from the list in the tool description." },
    value: { type: "number", description: "The lever's main input, in the unit its description gives. Money is in thousands of dollars ($K): $1.2M is 1200." },
    year: { type: "integer", minimum: 1, maximum: 5, description: "For network-size (default 5) and launch-year." },
    fields: {
      type: "object",
      additionalProperties: { type: "number" },
      description: "For the levers that take several named assumptions (firm-profile, firm-mix, workflow-time, funnel, and delivery-cost on v5): the names and values.",
    },
  },
  required: ["lever"],
});

/** The four tools as the Messages API takes them, for the edition the program is served. */
export function scenarioToolDefinitions(edition: ScenarioEdition = "v4", cases: CaseInfo[] = []) {
  const t = toolText(edition, cases);
  return [
    {
      name: WHAT_IF_TOOL,
      description:
        "Runs Spaarke's model on a copy of the investor's own scenario with one or two changes, and returns the changed assumptions and the " +
        "headline figures before and after. The investor sees the result as a card. Only these levers exist:\n" +
        leverList(edition),
      input_schema: {
        type: "object" as const,
        properties: { changes: { type: "array", minItems: 1, maxItems: 2, items: changeSchemaFor(edition) } },
        required: ["changes"],
      },
    },
    {
      name: CURRENT_TOOL,
      description: "The headline figures of the investor's own scenario as it stands. Changes nothing.",
      input_schema: { type: "object" as const, properties: {} },
    },
    {
      name: RISKS_TOOL,
      description: t.risks,
      input_schema: { type: "object" as const, properties: {} },
    },
    {
      name: APPROACH_TOOL,
      description: t.approach,
      input_schema: {
        type: "object" as const,
        properties: { approach: { type: "string", enum: approachChoices(edition, cases) } },
        required: ["approach"],
      },
    },
  ];
}

export type ScenarioData =
  | {
      /** v4-only: the program is served the investor-v4 set. */
      edition?: "v4";
      /** The investor's working copy, or the plan before their first save. */
      current: InvestorInputs;
      /** The approved set's inputs. */
      plan: InvestorInputs;
      presets?: { id: string; inputs: Partial<InvestorInputs> }[];
    }
  | {
      edition: "v5";
      current: InvestorV5Inputs;
      plan: InvestorV5Inputs;
      /** The set's presets marked for investors only. */
      presets?: { id: string; label?: string; inputs: Partial<InvestorV5Inputs> }[];
    };

export type ScenarioToolResult = { content: string; isError: boolean; card?: WhatIfCard<object>; lever?: string; holdId?: string };

/** What-ifs one participant may run in an hour, across the chat and the connector. */
export const WHAT_IFS_PER_HOUR = 30;

export type RunnerHooks = {
  /** Counts one what-if against the hourly limit; false when over it. Fails open on storage errors. */
  allow?: () => Promise<boolean>;
  /** Holds a card's change for "Open this in the Scenario Lab"; returns the id, or null when holding failed. */
  hold?: (patch: Record<string, number>) => Promise<string | null>;
};

/** One question's runner: the data, loaded once, and the per-question what-if count. */
export function scenarioRunner(data: ScenarioData, hooks: RunnerHooks = {}) {
  let whatIfs = 0;
  return async (name: string, input: unknown): Promise<ScenarioToolResult> => {
    let out: WhatIfOutcome<object>;
    let lever: string | undefined;
    if (name === WHAT_IF_TOOL) {
      if (whatIfs >= MAX_WHAT_IFS_PER_QUESTION) {
        return { content: "Not run: one question may run two what-ifs. Answer from the results you have, and point the investor to the Scenario Lab for more.", isError: true };
      }
      whatIfs += 1;
      if (hooks.allow && !(await hooks.allow())) {
        return { content: `Not run: the model has answered ${WHAT_IFS_PER_HOUR} what-ifs for this investor in the last hour. Ask again later, or set the assumptions directly in the Scenario Lab.`, isError: true };
      }
      const changes = (input as { changes?: WhatIfChange[] } | null)?.changes ?? [];
      lever = Array.isArray(changes) ? changes.map((c) => String(c?.lever ?? "")).join("+") : "";
      out = data.edition === "v5" ? runWhatIfV5(changes as unknown as WhatIfChangeV5[], data.current, data.plan) : runWhatIf(changes, data.current, data.plan);
    } else if (name === CURRENT_TOOL) out = data.edition === "v5" ? currentFiguresV5(data.current) : currentFigures(data.current);
    else if (name === RISKS_TOOL) out = data.edition === "v5" ? fundingRisksV5(data.current) : fundingRisks(data.current);
    else if (name === APPROACH_TOOL) {
      const approach = (input as { approach?: Approach } | null)?.approach;
      if (data.edition === "v5") {
        const choices = approachChoices("v5", (data.presets ?? []).map((p) => ({ id: p.id, label: p.label ?? p.id })));
        out = typeof approach === "string" && choices.includes(approach) ? approachCaseV5(approach, data.current, data.plan, data.presets) : { ok: false, reason: `Choose one of: ${choices.join(", ")}.` };
      } else {
        out = approach === "conservative" || approach === "base" || approach === "accelerated" ? approachCase(approach, data.current, data.plan, data.presets) : { ok: false, reason: "Choose conservative, base or accelerated." };
      }
    } else return { content: `There is no tool called ${name}.`, isError: true };
    if (!out.ok) return { content: `Not run: ${out.reason}`, isError: true, lever };
    const patch = out.card.patch as Record<string, number> | undefined;
    const holdId = patch && Object.keys(patch).length && hooks.hold ? ((await hooks.hold(patch).catch(() => null)) ?? undefined) : undefined;
    return { content: cardText(out.card), isError: false, card: out.card, lever, holdId };
  };
}

/**
 * The rules for scenario questions, after the investor instructions. They
 * replace the older line that the assistant never sees the lab's figures:
 * with these tools it may show them, but only from the tools.
 */
/** v4-only: the rules for programs served the investor-v4 set. */
export const SCENARIO_INSTRUCTIONS = `## Scenario questions

The investor has the Scenario Lab, Spaarke's model of the business, with their own saved scenario. You can run the model for them with four tools, and only these: ${WHAT_IF_TOOL} (one or two changes from its list of levers, on a copy of their scenario), ${CURRENT_TOOL} (their scenario's headline figures), ${RISKS_TOOL} (what moves the 24-month financing most) and ${APPROACH_TOOL} (Spaarke's conservative, base or accelerated case). These rules replace the earlier line that you never see the lab's figures.

1. Every figure about the model comes from these tools. Never calculate, estimate or extrapolate one yourself, and never answer a what-if from the material.
2. The investor sees each tool result as a card with the changed assumptions and the figures before and after. Do not repeat the card's figures. Start with the provenance marker ${"[[provenance:corpus]]"}, then write one to three sentences in plain words: which assumptions changed and which way the main figures moved. Give a cause only when it follows directly from the changed assumption; never describe how the model works inside. If you read the question a particular way, say so in a few words, for example "Taking 100 member firms as by the end of Year 5".
3. Reading questions: one member firm is one Firm-MSO. A number of firms or members with no year means by the end of Year 5. A fee with no qualifier is the year-one service fee after the discount. A budget with no qualifier is the central budget. Money in the tools is in thousands of dollars: $1.2M is 1200.
4. If a question has two readings that would give different answers and none of the defaults above settles it, ask one short question instead of running a tool, on the question line.
5. If a tool says "Not run", give its reason in one sentence and point to the Scenario Lab.
6. Three or more changes at once, or "build me a scenario where...": do not run them. Point to the Guided walkthrough in the Scenario Lab, which builds a full scenario step by step, or to setting each assumption in the lab.
7. An assumption that is not one of the levers (for example the delivery floor, capacity steps, indirect costs, technology cost per transaction, partner profit growth): say it is in the Scenario Lab and name the view that holds it if the workspace lists it; do not estimate its effect.
8. Valuation, returns, ownership, dilution, the round's terms, and use of funds beyond what the material says: say that is a conversation for Ralph, with the ${"[[provenance:contact]]"} marker. The page shows a button to book a call, so do not offer to arrange one and ask no question back.
9. Forecasts and likelihood ("will you reach 100 firms?", "how likely is that?"): say the Scenario Lab shows what the assumptions imply and is not a forecast, and point to the Thesis and the Diligence material.
10. Never say you changed their scenario, saved anything, or moved the lab's controls. The card offers to open the change in the Scenario Lab, where they can keep it or discard it.
11. Anything else outside the material and the model: one sentence that you can help with Spaarke's material and the Scenario Lab, and suggest Meet for the rest.`;

/**
 * The rules for scenario questions on the commercial-v2 model (BP-02 FR-81).
 * The same rules as v4, in v5 wording: the fee is priced against the
 * comparable baseline and changes only by a contractual escalation; the
 * funding view is a fixed seed or the auto-sized raise; the AI never sets
 * the funding choice or the seed.
 */
export const SCENARIO_INSTRUCTIONS_V5 = `## Scenario questions

The investor has the Scenario Lab, Spaarke's model of the business, with their own saved scenario. You can run the model for them with four tools, and only these: ${WHAT_IF_TOOL} (one or two changes from its list of levers, on a copy of their scenario), ${CURRENT_TOOL} (their scenario's headline figures), ${RISKS_TOOL} (which standard cases move the lowest cash balance most) and ${APPROACH_TOOL} (Spaarke's published cases). These rules replace the earlier line that you never see the lab's figures.

1. Every figure about the model comes from these tools. Never calculate, estimate or extrapolate one yourself, and never answer a what-if from the material.
2. The investor sees each tool result as a card with the changed assumptions and the figures before and after. Do not repeat the card's figures. Start with the provenance marker ${"[[provenance:corpus]]"}, then write one to three sentences in plain words: which assumptions changed and which way the main figures moved. Give a cause only when it follows directly from the changed assumption; never describe how the model works inside. If you read the question a particular way, say so in a few words, for example "Taking 100 member firms as by the end of Year 5".
3. Reading questions: one member firm is one Firm-MSO. A number of firms or members with no year means by the end of Year 5. A fee with no qualifier is the year-one base fee for one member firm. The fee is priced against the member's comparable baseline spend and changes only by a contractual escalation; the model has no automatic fee decline, so never describe one. Delivery cost is planned by line (personnel, technology and AI, other) and does not follow the price. A budget with no qualifier is the central budget. Money in the tools is in thousands of dollars: $1.2M is 1200.
4. If a question has two readings that would give different answers and none of the defaults above settles it, ask one short question instead of running a tool, on the question line.
5. If a tool says "Not run", give its reason in one sentence and point to the Scenario Lab.
6. Three or more changes at once, or "build me a scenario where...": do not run them. Point to the Guided walkthrough in the Scenario Lab, which builds a full scenario step by step, or to setting each assumption in the lab.
7. An assumption that is not one of the levers (for example billing terms, the delivery floor, capacity steps, indirect costs, assurance cost, the catalog's options and overage): say it is in the Scenario Lab and name the view that holds it if the workspace lists it; do not estimate its effect.
8. The funding view (a fixed seed or the auto-sized raise), the seed, valuation, returns, ownership, dilution, the round's terms, and use of funds beyond what the material says: these are not levers. Say that is a conversation for Ralph, with the ${"[[provenance:contact]]"} marker. The page shows a button to book a call, so do not offer to arrange one and ask no question back.
9. Forecasts and likelihood ("will you reach 100 firms?", "how likely is that?"): say the Scenario Lab shows what the assumptions imply and is not a forecast, and point to the Thesis and the Diligence material.
10. Never say you changed their scenario, saved anything, approved anything or moved the lab's controls. The card offers to open the change in the Scenario Lab, where they can keep it or discard it.
11. Anything else outside the material and the model: one sentence that you can help with Spaarke's material and the Scenario Lab, and suggest Meet for the rest.`;

/** The scenario rules for the edition the program is served. */
export const scenarioInstructions = (edition: ScenarioEdition = "v4") => (edition === "v5" ? SCENARIO_INSTRUCTIONS_V5 : SCENARIO_INSTRUCTIONS);
