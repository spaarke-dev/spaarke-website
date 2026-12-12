/**
 * The Scenario Walkthrough on the commercial-v2 model (investor-v5, BP-02
 * FR-81): the same shape as walkthrough-steps.ts, in the v5 wording. The fee
 * is priced against the member's comparable baseline spend and changes only
 * by a contractual escalation; there is no automatic fee decline. Delivery
 * cost is planned by line and does not follow the price. The approaches are
 * the Standard case and the set's presets marked for investors. Draft text
 * for Ralph's approval before release (FR-10). No figures here: every value
 * comes from the approved set and the engine.
 */
import { INVESTOR_V5_INTEGER_KEYS, validate } from "@/lib/scenario/investor-v5";
import { INVESTOR_V5_KEYS, type InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { FIGURES_V5, type FigureKeyV5 } from "@/lib/scenario/what-if-v5";
import type { FieldSpec } from "../parts";
import { investorViewsV5 } from "./views-v5";
import type { WalkthroughContent, WalkthroughStep } from "./Walkthrough";

/** The headline figures the v5 walkthrough shows. */
const HEADLINES: FigureKeyV5[] = ["fee", "vcp", "partnerProfit", "msoGross", "msoGross5", "firms5", "revenue5", "ebitda5", "raise", "trough"];

export const STEPS_V5: WalkthroughStep[] = [
  {
    id: "firm",
    part: 1,
    title: "Meet the example firm",
    explain:
      "Part 1 follows one member firm. Start with its size: its annual revenue, and the number of equity partners who share its profit.",
    why: "Size sets how much each partner's profit moves when the firm's operating costs change.",
    input: { kind: "fields", keys: ["firmRevenue", "partners"] },
    effect: ["partnerProfit"],
  },
  {
    id: "baseline",
    part: 1,
    title: "What does the firm spend on this work today?",
    explain:
      "The firm moves defined operating work to its own Firm-MSO, such as matter intake, document production, billing support or knowledge work. What that work costs the firm today is its comparable baseline spend.",
    why: "The fee is priced against this baseline, so it sets the size of the contract.",
    input: { kind: "fields", keys: ["comparableBaseline"] },
    effect: ["fee"],
  },
  {
    id: "price",
    part: 1,
    title: "How is the fee priced against that baseline?",
    explain:
      "The Firm-MSO's fee is set against the comparable baseline: below it, at it, or above it for a broader service. A negative value prices the fee below what the firm spends today.",
    why: "It sets the Firm-MSO's revenue and the Value Capture Premium, the difference between the fee and the baseline, shown as analysis rather than revenue.",
    input: { kind: "fields", keys: ["priceAdjustment"] },
    effect: ["fee", "vcp"],
  },
  {
    id: "escalation",
    part: 1,
    title: "Does the fee change over the contract?",
    explain:
      "The fee changes only by what the contract says: an annual escalation, or none at all. Efficiency gains in delivery do not lower the fee on their own.",
    why: "It decides how the fee moves over five years while delivery cost moves with productivity.",
    input: { kind: "fields", keys: ["feeEscalation"] },
    effect: ["msoGross5"],
  },
  {
    id: "cost",
    part: 1,
    title: "What does delivery cost?",
    explain:
      "Delivery cost is planned line by line: the people who deliver the work, technology and AI, and other delivery costs. It does not follow the price.",
    why: "Together with the fee it sets what each Firm-MSO earns from its first year.",
    input: { kind: "fields", keys: ["costPersonnel", "costTechnology", "costOther"] },
    effect: ["msoGross"],
  },
  {
    id: "network",
    part: 2,
    title: "How many member firms by Year 5?",
    explain:
      "Part 2 grows the business. Each member firm has its own Firm-MSO, launched over five years. Choose the number of member firms by the end of Year 5; the launches each year follow the current pattern.",
    why: "Network size drives revenue, and the pace of launches drives how much cash the business needs.",
    input: { kind: "network" },
    effect: ["firms5", "revenue5"],
  },
  {
    id: "ramp",
    part: 2,
    title: "How quickly do services reach full scope?",
    explain:
      "A new Firm-MSO does not take over all of its work on the first day. Services move over in stages until the full scope is running.",
    why: "A slower ramp delays revenue while costs are already running, which deepens the low point in cash.",
    input: { kind: "fields", keys: ["activationRamp"] },
    effect: ["trough", "raise"],
  },
  {
    id: "central",
    part: 2,
    title: "How large is the central team's budget?",
    explain:
      "A lean central team builds the platform, launches each Firm-MSO and supports the network. Set its budget for the first two years against the plan.",
    why: "Central cost is paid before most of the network's revenue arrives, so it weighs on early cash.",
    input: { kind: "central" },
    effect: ["trough", "raise"],
  },
  {
    id: "launch",
    part: 2,
    title: "What does each launch cost?",
    explain:
      "Each new Firm-MSO needs one-time launch work, such as design, setup and transition support, beyond the central budget.",
    why: "Launch cost repeats with every new member firm, so it grows with the pace of launches.",
    input: { kind: "fields", keys: ["launchExpense"] },
    effect: ["trough", "raise"],
  },
];

export const PART_RESULTS_V5: WalkthroughContent["partResults"] = {
  1: {
    title: "One member firm",
    explain: "The fee against what the firm spends today, what each partner earns, and what its Firm-MSO earns, with your choices so far.",
    figures: ["fee", "vcp", "partnerProfit", "msoGross", "msoGross5"],
  },
  2: {
    title: "Your scenario",
    explain:
      "The five-year network and the cash it needs, with all your choices. The funding view (a fixed seed or the auto-sized raise) stays as published. The other assumptions stay at your starting point; you can change any of them in the Scenario Lab.",
    figures: ["firms5", "revenue5", "ebitda5", "trough", "raise", "fee"],
  },
};

const fields = new Map<string, FieldSpec>(investorViewsV5.flatMap((v) => v.fields.map((f) => [f.key, f] as const)));

/** The v5 walkthrough's content for the set's investor cases (presets marked for investors). */
export function walkthroughV5(cases: { id: string; label: string }[]): WalkthroughContent {
  return {
    approaches: [
      { id: "base", label: "Standard", description: "The published assumptions as they stand." },
      ...cases.filter((c) => c.id !== "base").map((c) => ({ id: c.id, label: c.label, description: "A case Spaarke has published, applied to the same assumptions." })),
    ],
    intro: {
      title: "How would you like to start?",
      explain:
        "Choose a starting point. Every question that follows begins at its value, so you can keep it and move on. Anything the walkthrough does not ask about stays at this starting point.",
    },
    steps: STEPS_V5,
    partResults: PART_RESULTS_V5,
    labels: Object.fromEntries(HEADLINES.map((k) => [k, FIGURES_V5[k].label])),
    headlines: (a) => {
      const inputs = a as unknown as InvestorV5Inputs;
      try {
        validate(inputs);
        const e = {};
        return { ok: true, h: Object.fromEntries(HEADLINES.map((k) => [k, FIGURES_V5[k].read(inputs, e)])) };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    },
    format: Object.fromEntries(HEADLINES.map((k) => [k, FIGURES_V5[k].format])),
    fields,
    integerKeys: INVESTOR_V5_INTEGER_KEYS,
    keys: INVESTOR_V5_KEYS,
  };
}
