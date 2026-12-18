/**
 * R1 Member Value: what one member firm spends today, pays the MLO and could
 * gain. Selections of `member`, `bridge` and `alternatives`, with one row per
 * firm size when the scenario has a firm mix (engine 05.04). Every Value
 * Capture Premium and Capability Dividend row is analysis, never revenue.
 */
import { memberAlternativesParameters, memberBridgeParameters, memberValueParameters } from "./params";
import { hasMix, sizeRows, sizesIn } from "../exhibits/firm-sizes";
import { crossoverOf } from "../exhibits/pitch";
import { CONTRACT_YEARS, ENGINE, FIRM_UNITS, ILLUSTRATIVE, INVESTOR_TABLE_AUDIENCES, NOT_ENTERED, NOT_MEANINGFUL, VERSION, row, type InvestorDataTable } from "./common";

const MIX_NOTE = "With a firm mix, the main rows are the mix-weighted average firm and the rows by size show each size on its own terms.";
const ANALYSIS_NOTE = "The Value Capture Premium, the Capability Dividend and the net capability benefit are analysis, not revenue: none of them appears in Spaarke revenue.";

export const memberCostComparison: InvestorDataTable = {
  tableId: "member.cost-comparison",
  version: VERSION,
  reportId: "member-value",
  title: "Comparable operating expenditure, contracted fee and Value Capture Premium by year",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) => [
    row("Comparable operating expenditure: today's baseline spend on the work", "usd-k", r.member.map((y) => y.baseline)),
    row("Contracted fee paid to the MLO", "usd-k", r.member.map((y) => y.fee)),
    row("Value Capture Premium: fee less the baseline (analysis, not revenue)", "usd-k", r.member.map((y) => y.vcp), { emphasis: "total" }),
    ...sizeRows(r, "Comparable baseline spend", "usd-k", (o) => o.member.map((y) => y.baseline)),
    ...sizeRows(r, "Contracted fee", "usd-k", (o) => o.member.map((y) => y.fee)),
    ...sizeRows(r, "Value Capture Premium (analysis, not revenue)", "usd-k", (o) => o.member.map((y) => y.vcp)),
  ],
  dependsOn: {
    outputs: ["member.baseline", "member.fee", "member.vcp", "sizes.bySize.member"],
    parameters: memberValueParameters,
  },
  notes: [ILLUSTRATIVE, FIRM_UNITS, "Contract years count from the member's own launch, not calendar years of the network.", ANALYSIS_NOTE, MIX_NOTE],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const memberFeeBridgeTable: InvestorDataTable = {
  tableId: "member.fee-bridge",
  version: VERSION,
  reportId: "member-value",
  title: "Fee bridge to the contracted fee",
  period: "point",
  columns: () => ["Year 1 at full scope"],
  rows: (r) => {
    const b = r.bridge;
    return [
      row("Comparable baseline spend", "usd-k", [b.comparableBaseline]),
      row(b.basis === "relative" ? "Fee priced against the baseline" : "Managed Operating Capacity base", "usd-k", [b.base]),
      row("Options", "usd-k", [b.options]),
      row("Expected overage (not a contracted minimum)", "usd-k", [b.overage]),
      row("Dedicated capacity", "usd-k", [b.dedicated]),
      row("Reimbursables", "usd-k", [b.reimbursables]),
      row("Less credits", "usd-k", [b.credits]),
      row("Contracted fee", "usd-k", [b.total], { emphasis: "total" }),
      row("Value Capture Premium against the baseline (analysis, not revenue)", "usd-k", [b.vcp]),
      row("Value Capture Premium as a share of the baseline (analysis, not revenue)", "percent", [b.vcpPercent]),
      ...sizeRows(r, "Comparable baseline spend", "usd-k", (o) => [o.bridge.comparableBaseline]),
      ...sizeRows(r, "Contracted fee", "usd-k", (o) => [o.bridge.total]),
    ];
  },
  dependsOn: {
    outputs: ["bridge.basis", "bridge.comparableBaseline", "bridge.base", "bridge.options", "bridge.overage", "bridge.dedicated", "bridge.reimbursables", "bridge.credits", "bridge.total", "bridge.vcp", "bridge.vcpPercent", "sizes.bySize.bridge"],
    parameters: memberBridgeParameters,
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "The contracted fee is one member's annual fee at full scope in its first contract year; network revenue recognizes it as each Firm-MSO activates.",
    "Credits are shown as the engine returns them, as a positive amount subtracted.",
    ANALYSIS_NOTE,
    MIX_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const memberAlternativesTable: InvestorDataTable = {
  tableId: "member.alternatives",
  version: VERSION,
  reportId: "member-value",
  title: "Comparative transformation investment: status quo, internal build and MLO",
  period: "year",
  columns: () => [...CONTRACT_YEARS, "Five-year total"],
  rows: (r) => {
    const x = r.alternatives;
    const build = x.entered.internalBuild ? [...x.years.map((y) => y.internalBuild), x.totals.internalBuild] : [...x.years.map(() => NOT_ENTERED), NOT_ENTERED];
    return [
      row("Status quo: today's comparable spend", "usd-k", [...x.years.map((y) => y.statusQuo), x.totals.statusQuo]),
      row("Internal build: today's spend plus the build", "usd-k", build),
      row("MLO: contracted fee and transition", "usd-k", [...x.years.map((y) => y.mlo), x.totals.mlo]),
      ...sizesIn(r).map((s) => row(`MLO: contracted fee and transition: ${s.label} firms (${Number(s.weight.toFixed(2))}% of the mix)`, "usd-k", [...s.out.alternatives.years.map((y) => y.mlo), s.out.alternatives.totals.mlo])),
    ];
  },
  dependsOn: {
    outputs: ["alternatives.entered", "alternatives.years.statusQuo", "alternatives.years.internalBuild", "alternatives.years.mlo", "alternatives.totals.statusQuo", "alternatives.totals.internalBuild", "alternatives.totals.mlo", "sizes.bySize.alternatives"],
    parameters: memberAlternativesParameters,
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    "The five-year totals are the engine's totals. The internal build reads Not entered until the member enters it; it is never shown as zero.",
    "The MLO line includes the transition cost in Year 1.",
    MIX_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const memberScaleEconomics: InvestorDataTable = {
  tableId: "member.scale-economics",
  version: VERSION,
  reportId: "member-value",
  title: "Scale economics: the scale crossover",
  period: "point",
  columns: () => ["Annual demand growth at which the MLO and today's spend cost the same"],
  rows: (r) => [
    row(
      hasMix(r) ? "Mix-weighted firm" : "One member firm",
      "percent",
      [(hasMix(r) ? crossoverOf(r) : r.alternatives.crossoverGrowth) ?? NOT_MEANINGFUL],
    ),
    ...sizesIn(r).map((s) => row(`${s.label} firms (${Number(s.weight.toFixed(2))}% of the mix)`, "percent", [s.out.alternatives.crossoverGrowth ?? NOT_MEANINGFUL])),
    row("Variable shares entered by the member", "text", [r.alternatives.entered.variableShares ? "Entered" : NOT_ENTERED]),
  ],
  dependsOn: {
    outputs: ["alternatives.crossoverGrowth", "alternatives.entered.variableShares", "sizes.bySize.alternatives.crossoverGrowth"],
    parameters: ["comparableBaseline", "baselineGrowth", "variableShareBaseline", "variableShareMlo", "pricingBasis", "priceAdjustment", "baseFee", "feeEscalation", "mixSmall", "mixMedium", "mixLarge"],
  },
  notes: [
    ILLUSTRATIVE,
    "The crossover is shown only when it lies between 0% and 100%; otherwise it reads Not meaningful.",
    "With a firm mix the main row is the mix-weighted firm (owner, 2026-12-16), its crossover found from its blended spend, fee and variable shares; each size follows on its own.",
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const memberCapabilityDividend: InvestorDataTable = {
  tableId: "member.capability-dividend",
  version: VERSION,
  reportId: "member-value",
  title: "Capability Dividend and net capability benefit",
  period: "year",
  columns: () => CONTRACT_YEARS,
  rows: (r) => {
    const n = r.alternatives.netCapabilityBenefit;
    return [
      row("Capability Dividend: avoided annual investment (analysis, not revenue)", "usd-k", r.member.map((y) => y.capabilityDividend)),
      row("New service contribution (analysis)", "usd-k", n.map((y) => y.newContribution)),
      row("Realized margin gain (analysis)", "usd-k", n.map((y) => y.realizedMarginGain)),
      row("Avoided spend: the Capability Dividend as entered (analysis)", "usd-k", n.map((y) => y.avoidedSpend)),
      row("Less incremental MLO cost", "usd-k", n.map((y) => y.incrementalMloCost)),
      row("Net capability benefit (analysis, not revenue)", "usd-k", n.map((y) => y.net), { emphasis: "total" }),
      ...sizeRows(r, "Net capability benefit (analysis, not revenue)", "usd-k", (o) => o.alternatives.netCapabilityBenefit.map((y) => y.net)),
    ];
  },
  dependsOn: {
    outputs: [
      "member.capabilityDividend",
      "alternatives.netCapabilityBenefit.newContribution",
      "alternatives.netCapabilityBenefit.realizedMarginGain",
      "alternatives.netCapabilityBenefit.avoidedSpend",
      "alternatives.netCapabilityBenefit.incrementalMloCost",
      "alternatives.netCapabilityBenefit.net",
      "sizes.bySize.alternatives.netCapabilityBenefit",
    ],
    parameters: memberAlternativesParameters,
  },
  notes: [
    ILLUSTRATIVE,
    FIRM_UNITS,
    ANALYSIS_NOTE,
    "The net capability benefit counts the avoided spend once, so an internal build never counts twice. An input the member has not entered adds nothing.",
    MIX_NOTE,
  ],
  audiences: INVESTOR_TABLE_AUDIENCES,
  engine: ENGINE,
};

export const MEMBER_TABLES: InvestorDataTable[] = [memberCostComparison, memberFeeBridgeTable, memberAlternativesTable, memberScaleEconomics, memberCapabilityDividend];
