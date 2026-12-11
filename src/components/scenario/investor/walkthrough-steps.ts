/**
 * The Scenario Walkthrough's questions (FR-44, notes/walkthrough-design.md):
 * one approach question, then only the assumptions with a core effect on the
 * model, each explained, each starting at the approach's value. Draft text
 * for Ralph's approval before release (FR-10). No figures here: every value
 * comes from the approved set and the engine.
 *
 * v4-only: these questions read investor-v4 fields (transferable, discount,
 * feeDecline, initialMargin). The v5 lab uses walkthrough-steps-v5.ts.
 */
import type { InvestorKey } from "@/lib/scenario/investor";
import type { HeadlineKey } from "@/lib/scenario/headlines";

export type ApproachId = "conservative" | "base" | "accelerated";

export const APPROACHES: { id: ApproachId; label: string; description: string }[] = [
  { id: "conservative", label: "Conservative", description: "Slower launches, a thinner starting margin and slower cost reductions than the plan." },
  { id: "base", label: "Standard", description: "The plan's own assumptions." },
  { id: "accelerated", label: "Accelerated", description: "Faster launches, a stronger starting margin and a larger central team than the plan." },
];

export const APPROACH_INTRO = {
  title: "How would you like to start?",
  explain:
    "Choose a starting point. Every question that follows begins at its value, so you can keep it and move on. Anything the walkthrough does not ask about stays at this starting point.",
};

export type StepInput =
  | { kind: "fields"; keys: InvestorKey[] }
  | { kind: "network" }
  | { kind: "central" };

export type Step = {
  id: string;
  part: 1 | 2;
  title: string;
  explain: string;
  why: string;
  input: StepInput;
  /** The headline figure this question moves. */
  effect: HeadlineKey[];
};

export const STEPS: Step[] = [
  {
    id: "firm",
    part: 1,
    title: "Meet the example firm",
    explain:
      "Part 1 follows one member firm. Start with its size: its annual revenue, and the number of equity partners who share its profit.",
    why: "Size sets how much each partner gains when the firm's operating costs fall.",
    input: { kind: "fields", keys: ["firmRevenue", "partners"] },
    effect: ["partnerProfit"],
  },
  {
    id: "transferable",
    part: 1,
    title: "How much spend moves to the Firm-MSO?",
    explain:
      "The firm moves defined operating work to its own Firm-MSO, such as matter intake, document production, billing support or knowledge work, along with what that work costs the firm today. That cost is the transferable spend.",
    why: "It sets the size of the deal: the Firm-MSO's fee starts from it.",
    input: { kind: "fields", keys: ["transferable"] },
    effect: ["fee"],
  },
  {
    id: "discount",
    part: 1,
    title: "What discount does the firm get in Year 1?",
    explain:
      "From the first year, the Firm-MSO charges the firm less than the work cost it before. The discount is the firm's first saving.",
    why: "It is the member's first reason to join, and it sets the Firm-MSO's starting revenue.",
    input: { kind: "fields", keys: ["discount"] },
    effect: ["savings"],
  },
  {
    id: "feeDecline",
    part: 1,
    title: "How much does the fee fall each year?",
    explain:
      "As delivery becomes more efficient, part of the gain passes to the member as a lower fee each year.",
    why: "It grows the member's savings over time, and decides how much of the efficiency the member keeps.",
    input: { kind: "fields", keys: ["feeDecline"] },
    effect: ["cumulative"],
  },
  {
    id: "margin",
    part: 1,
    title: "What margin does the Firm-MSO start at?",
    explain:
      "The margin is what remains of the fee after the cost of delivering the work: people, technology and other delivery costs. A new Firm-MSO starts with a thinner margin, which widens as delivery costs fall.",
    why: "It sets what each Firm-MSO contributes from its first year.",
    input: { kind: "fields", keys: ["initialMargin"] },
    effect: ["msoGross"],
  },
  {
    id: "network",
    part: 2,
    title: "How many member firms by Year 5?",
    explain:
      "Part 2 grows the business. Each member firm has its own Firm-MSO, launched over five years. Choose the number of member firms by the end of Year 5; the launches each year follow the current pattern.",
    why: "Network size drives revenue, and the pace of launches drives how much funding the business needs.",
    input: { kind: "network" },
    effect: ["firms5", "revenue5"],
  },
  {
    id: "ramp",
    part: 2,
    title: "How quickly do services reach full scope?",
    explain:
      "A new Firm-MSO does not take over all of its work on the first day. Services move over in stages until the full scope is running.",
    why: "A slower ramp delays revenue while costs are already running, which raises the funding need.",
    input: { kind: "fields", keys: ["activationRamp"] },
    effect: ["financing"],
  },
  {
    id: "central",
    part: 2,
    title: "How large is the central team's budget?",
    explain:
      "A lean central team builds the platform, launches each Firm-MSO and supports the network. Set its budget for the first two years against the plan.",
    why: "Central cost is paid before most of the network's revenue arrives, so it weighs on early funding.",
    input: { kind: "central" },
    effect: ["financing"],
  },
  {
    id: "launch",
    part: 2,
    title: "What does each launch cost?",
    explain:
      "Each new Firm-MSO needs one-time launch work, such as design, setup and transition support, beyond the central budget.",
    why: "Launch cost repeats with every new member firm, so it grows with the pace of launches.",
    input: { kind: "fields", keys: ["launchExpense"] },
    effect: ["financing"],
  },
];

export const HEADLINE_LABELS: Record<HeadlineKey, string> = {
  fee: "Year-one MLO fee",
  savings: "Annual member savings",
  partnerProfit: "Profit per partner, Year 1",
  cumulative: "Five-year cumulative savings",
  msoGross: "Firm-MSO Year 1 gross profit",
  firms5: "Year 5 operating Firm-MSOs",
  revenue5: "Year 5 recognized revenue",
  financing: "24-month financing",
};

export const PART_RESULTS: Record<1 | 2, { title: string; explain: string; figures: HeadlineKey[] }> = {
  1: {
    title: "One member firm",
    explain: "What the firm saves, what each partner earns, and what its Firm-MSO earns, with your choices so far.",
    figures: ["fee", "savings", "partnerProfit", "cumulative", "msoGross"],
  },
  2: {
    title: "Your scenario",
    explain:
      "The five-year network and the funding it needs, with all your choices. The other assumptions stay at your starting point; you can change any of them in the Scenario Lab.",
    figures: ["firms5", "revenue5", "financing", "fee", "savings", "msoGross"],
  },
};
