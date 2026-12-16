/**
 * Exhibit `member.value-capture` (BP-03 task 031, report R1 Member Value).
 *
 * The Value Capture Premium (the contracted fee less the comparable
 * baseline) and the Capability Dividend (the investment the firm no longer
 * makes itself), year by year. Both are analysis, never revenue: every label
 * says so and every metric is flagged `analysis`. Pure selection of
 * investor-v5 `member`.
 */
import { money } from "@/components/scenario/format";
import type { InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import type { ExhibitDef, MetricDef } from "../types";
import { MIX_METHODOLOGY, sizeRows, sizesIn, weightedNote, listOf } from "./firm-sizes";

type R = InvestorV5Outputs;

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4", "Year 5"];

const vcp1: MetricDef<R> = {
  metricId: "vcpYear1",
  label: "Value Capture Premium against the baseline, Year 1 (analysis, not revenue)",
  unit: "usd-k",
  period: "year",
  read: (r) => r.member[0].vcp,
  format: money,
  analysis: true,
};
const vcpPercent: MetricDef<R> = {
  metricId: "vcpPercent",
  label: "Value Capture Premium as a share of the baseline, Year 1 (analysis, not revenue)",
  unit: "percent",
  period: "year",
  read: (r) => r.bridge.vcpPercent,
  format: (n) => `${n.toFixed(1)}%`,
  analysis: true,
  empty: "Not defined",
};
const dividend: MetricDef<R> = {
  metricId: "capabilityDividend",
  label: "Capability Dividend: avoided annual investment (analysis, not revenue)",
  unit: "usd-k",
  period: "year",
  read: (r) => r.member[0].capabilityDividend,
  format: money,
  analysis: true,
};

function conclusion(r: R): string {
  const first = r.member[0];
  const last = r.member[4];
  const premium =
    first.vcp > 0
      ? `In Year 1 the contracted fee is ${money(first.vcp)} above the member's comparable baseline: a Value Capture Premium (analysis, not revenue) paid for technology-led capability.`
      : first.vcp < 0
        ? `In Year 1 the contracted fee is below the member's comparable baseline: the Value Capture Premium is negative, ${money(first.vcp)} (analysis, not revenue).`
        : "In Year 1 the contracted fee equals the comparable baseline: there is no Value Capture Premium.";
  const path =
    last.vcp < first.vcp
      ? ` By Year 5 the premium falls to ${money(last.vcp)} as the baseline grows faster than the fee.`
      : last.vcp > first.vcp
        ? ` By Year 5 the premium rises to ${money(last.vcp)}.`
        : "";
  const div =
    first.capabilityDividend > 0
      ? ` The member also avoids ${money(first.capabilityDividend)} a year of its own investment, the Capability Dividend (analysis, not revenue).`
      : " No Capability Dividend is entered for this member.";
  return premium + path + div;
}

/** Version 1 (engine 05.03 and earlier): one firm. Kept so old releases re-render identically. */
export const memberValueCaptureV1: ExhibitDef<R> = {
  exhibitId: "member.value-capture",
  version: 1,
  engine: "investor-v5",
  title: "Value Capture Premium and Capability Dividend (analysis, not revenue)",
  question: "What value does the member capture against what it spends today?",
  conclusion,
  metrics: [vcp1, vcpPercent, dividend],
  periods: YEARS,
  series: [
    { seriesId: "vcp", label: "Value Capture Premium (analysis, not revenue)", unit: "usd-k", kind: "bar", values: (r) => r.member.map((y) => y.vcp) },
    { seriesId: "capabilityDividend", label: "Capability Dividend (analysis, not revenue)", unit: "usd-k", kind: "line", values: (r) => r.member.map((y) => y.capabilityDividend) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => [
      { label: "Comparable baseline", cells: r.member.map((y) => y.baseline), unit: "usd-k" },
      { label: "Contracted fee", cells: r.member.map((y) => y.fee), unit: "usd-k" },
      { label: "Value Capture Premium (analysis, not revenue)", cells: r.member.map((y) => y.vcp), unit: "usd-k" },
      { label: "Capability Dividend (analysis, not revenue)", cells: r.member.map((y) => y.capabilityDividend), unit: "usd-k" },
      { label: "Profit per partner before", cells: r.member.map((y) => y.partnerBefore), unit: "usd-k" },
      { label: "Profit per partner with MLO", cells: r.member.map((y) => y.partnerAfter), unit: "usd-k" },
    ],
  },
  dependsOn: {
    outputs: ["member.baseline", "member.fee", "member.vcp", "member.capabilityDividend", "member.partnerBefore", "member.partnerAfter", "bridge.vcpPercent"],
    parameters: ["comparableBaseline", "baselineGrowth", "avoidedInvestment", "firmRevenue", "partnerProfit", "partners", "pricingBasis", "priceAdjustment", "baseFee", "targetVcpMode", "targetVcp", "feeEscalation"],
  },
  methodology:
    "The Value Capture Premium is the contracted fee less the comparable baseline: the value captured in the agreed fee for technology-led capability. The Capability Dividend is the investment the firm no longer has to make itself, as entered. Both are analysis: neither is added to revenue, and neither is a share of the firm's revenue or profit. Revenue and retained costs are held constant; baseline growth applies only to the comparable baseline.",
  qualifications: [
    "Analysis, not revenue: the Value Capture Premium and the Capability Dividend appear in no Spaarke revenue.",
    "The Capability Dividend is the member's own estimate of avoided investment, not a measured saving.",
    "Illustrative scenario, not a forecast.",
  ],
  variants: ["card", "exhibit", "interactive", "detailed"],
  audiences: ["investor", "investor-plan", "staff"],
  status: "approved",
};

/** Version 2 (engine 05.04): the mix-weighted firm, with the Value Capture Premium of each size in the mix. */
function conclusionV2(r: R): string {
  const sizes = sizesIn(r);
  if (!sizes.length) return conclusion(r);
  const premiums = listOf(sizes.map((x) => `${money(x.out.member[0].vcp)} for ${x.label} firms`));
  const negative = sizes.filter((x) => x.out.member[0].vcp < 0).map((x) => x.label);
  const sign =
    negative.length && negative.length < sizes.length ? ` For ${listOf(negative)} firms the fee is below the comparable baseline, so their premium is negative.` : "";
  return `${conclusion(r)} By firm size, the Year 1 Value Capture Premium (analysis, not revenue) is ${premiums}.${sign}${weightedNote(r)}`;
}

export const memberValueCapture: ExhibitDef<R> = {
  ...memberValueCaptureV1,
  version: 2,
  conclusion: conclusionV2,
  table: {
    columns: memberValueCaptureV1.table.columns,
    rows: (r) => [
      ...memberValueCaptureV1.table.rows(r),
      ...sizeRows(r, "Value Capture Premium (analysis, not revenue)", "usd-k", (o) => o.member.map((y) => y.vcp)),
      ...sizeRows(r, "Profit per partner with MLO", "usd-k", (o) => o.member.map((y) => y.partnerAfter)),
    ],
  },
  dependsOn: {
    outputs: [...memberValueCaptureV1.dependsOn.outputs, "sizes.allMedium", "sizes.weights", "sizes.bySize"],
    parameters: [...memberValueCaptureV1.dependsOn.parameters, "mixSmall", "mixMedium", "mixLarge"],
  },
  methodology: memberValueCaptureV1.methodology + MIX_METHODOLOGY,
};

/**
 * Version 3 (owner review, 2026-12-16): under the three levers the Value
 * Capture Premium is the capability fee (`levers.capabilityPremium`), not the
 * fee less today's spend. That difference, the engine's `member.vcp`, is the
 * member's net fee change: negative when the operating savings exceed the
 * premium, a net saving. Version 2 showed the net change as the premium, so a
 * member that saves read as a negative premium. Without the levers the premium
 * is still the fee less the baseline.
 */
const leversOf = (r: R) => r.levers;
const vcp1V3: MetricDef<R> = { ...vcp1, label: "Value Capture Premium, Year 1 (analysis, not revenue)", read: (r) => leversOf(r)?.capabilityPremium ?? r.member[0].vcp };
const vcpPercentV3: MetricDef<R> = { ...vcpPercent, label: "Value Capture Premium as a share of today's comparable spend, Year 1 (analysis, not revenue)", read: (r) => leversOf(r)?.capabilityPremiumPercent ?? r.bridge.vcpPercent };
const netChange1: MetricDef<R> = {
  metricId: "netChangeYear1",
  label: "Contracted fee less today's comparable spend, Year 1 (analysis, not revenue)",
  unit: "usd-k",
  period: "year",
  read: (r) => r.member[0].vcp,
  format: money,
  analysis: true,
};
const NET_LABEL = "Contracted fee less today's comparable spend (analysis, not revenue)";

function conclusionV3(r: R): string {
  const l = leversOf(r);
  if (!l) return conclusionV2(r);
  const first = r.member[0];
  const pctText = (n: number) => `${n.toFixed(1)}%`;
  const net =
    first.vcp < 0
      ? `the contracted fee is ${money(-first.vcp)} below today's spend, a net saving`
      : first.vcp > 0
        ? `the contracted fee is ${money(first.vcp)} above today's spend`
        : "the contracted fee equals today's spend";
  const div =
    first.capabilityDividend > 0
      ? ` The member also avoids ${money(first.capabilityDividend)} a year of its own investment, the Capability Dividend (analysis, not revenue).`
      : "";
  return `In Year 1 the member saves ${pctText(l.operatingSavingsPercent)} of today's comparable spend on its existing operations (${money(l.operatingSavings)}) and pays a Value Capture Premium of ${pctText(l.capabilityPremiumPercent)} (${money(l.capabilityPremium)}) for capabilities it does not have today: ${net}.${div}${weightedNote(r)}`;
}

export const memberValueCaptureV3: ExhibitDef<R> = {
  ...memberValueCapture,
  version: 3,
  title: "Value Capture Premium and net savings (analysis, not revenue)",
  conclusion: conclusionV3,
  metrics: [vcp1V3, vcpPercentV3, netChange1, dividend],
  series: [
    { seriesId: "netChange", label: NET_LABEL, unit: "usd-k", kind: "bar", values: (r) => r.member.map((y) => y.vcp) },
    { seriesId: "capabilityDividend", label: "Capability Dividend (analysis, not revenue)", unit: "usd-k", kind: "line", values: (r) => r.member.map((y) => y.capabilityDividend) },
  ],
  table: {
    columns: YEARS,
    rows: (r) => {
      const l = leversOf(r);
      const levers = l
        ? [
            { label: "Operating savings, Year 1 (analysis, not revenue)", cells: [l.operatingSavings, null, null, null, null], unit: "usd-k" as const },
            { label: "Value Capture Premium, Year 1 (analysis, not revenue)", cells: [l.capabilityPremium, null, null, null, null], unit: "usd-k" as const },
          ]
        : [];
      return [
        { label: "Comparable baseline", cells: r.member.map((y) => y.baseline), unit: "usd-k" as const },
        { label: "Contracted fee", cells: r.member.map((y) => y.fee), unit: "usd-k" as const },
        ...levers,
        { label: NET_LABEL, cells: r.member.map((y) => y.vcp), unit: "usd-k" as const },
        { label: "Capability Dividend (analysis, not revenue)", cells: r.member.map((y) => y.capabilityDividend), unit: "usd-k" as const },
        { label: "Profit per partner before", cells: r.member.map((y) => y.partnerBefore), unit: "usd-k" as const },
        { label: "Profit per partner with MLO", cells: r.member.map((y) => y.partnerAfter), unit: "usd-k" as const },
        ...sizeRows(r, NET_LABEL, "usd-k", (o) => o.member.map((y) => y.vcp)),
        ...sizeRows(r, "Profit per partner with MLO", "usd-k", (o) => o.member.map((y) => y.partnerAfter)),
      ];
    },
  },
  dependsOn: {
    outputs: [...memberValueCapture.dependsOn.outputs, "levers.operatingSavings", "levers.capabilityPremium", "levers.capabilityPremiumPercent"],
    parameters: [...memberValueCapture.dependsOn.parameters, "leverMode", "operatingSavings", "capabilityPremium"],
  },
  methodology:
    "Under the three levers, the Value Capture Premium is the fee for new capabilities, a share of the member's comparable spend; the operating savings are the share of today's spend the member no longer pays for the same scope; the contracted fee less today's spend is the net of the two, a net saving when negative. Without the levers, the Value Capture Premium is the contracted fee less the comparable baseline. The Capability Dividend is the investment the firm no longer has to make itself, as entered. All are analysis: none is added to revenue." +
    MIX_METHODOLOGY,
};
