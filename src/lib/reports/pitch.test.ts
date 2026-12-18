/**
 * The investor pitch exhibits (owner review, 2026-12-16): recurring revenue,
 * one Firm-MSO's cash recovery, revenue against delivery cost, the member value
 * waterfall and the economics of growth, and the value capture's version 3.
 * Synthetic fixtures only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, type InvestorV5Outputs } from "@/lib/scenario/investor-v5";
import { syntheticV5, syntheticV5Mix } from "@/lib/scenario/commercial/fixtures";
import type { InvestorV5Inputs } from "@/lib/scenario/commercial/types";
import { catalogEntry } from "@/lib/scenario/catalog";
import { exhibitById, reportById } from "./registry";
import type { ExhibitDef } from "./types";
import {
  firstYearSentence,
  LOWER_FROM_DAY_ONE,
  memberScaleEconomics,
  memberScaleEconomicsV2,
  memberScaleEconomicsV3,
  memberValueWaterfall,
  memberValueWaterfallV2,
  msoMemberPayback,
  msoMemberPaybackV2,
  NOT_IN_PLAN,
  PAYBACK_MONTHS,
  PITCH_EXHIBITS,
  oneFirm,
  oneFirmAdjective,
  ONE_FIRM_SERIES,
  primarySize,
  recurringLead,
  revenueRecurring,
  revenueRecurringV2,
  scaleRevenueDelivery,
  scaleRevenueDeliveryV2,
  WATERFALL_BUDGET,
} from "./exhibits/pitch";
import { memberValueCapture, memberValueCaptureV3 } from "./exhibits/member-value-capture";

type R = InvestorV5Outputs;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = ExhibitDef<any>;
const LEVERS = { leverMode: 1, operatingSavings: 20, capabilityPremium: 10, capabilityCostShare: 50, transformationMonths: 12 };
const MEMBER = { newServiceRevenue: 600, newServiceMargin: 30, realizedMarginGain: 90, variableShareBaseline: 60, variableShareMlo: 20, growthPassThrough: 20 };
const plain = calculate(syntheticV5);
const levers = calculate({ ...syntheticV5, ...LEVERS } as InvestorV5Inputs);
const entered = calculate({ ...syntheticV5, ...LEVERS, ...MEMBER } as InvestorV5Inputs);
const mix = calculate({ ...syntheticV5Mix, ...LEVERS, ...MEMBER } as InvestorV5Inputs);
const RESULTS: [string, R][] = [
  ["plain", plain],
  ["levers", levers],
  ["entered", entered],
  ["firm mix", mix],
];
const metric = (e: Any, id: string) => e.metrics.find((m: { metricId: string }) => m.metricId === id)!;
const read = (e: Any, id: string, r: R) => metric(e, id).read(r) as number | null;

/** Resolves an output path such as `metrics.years.crr`; arrays resolve through their first row. */
function resolves(r: R, path: string): boolean {
  let v: unknown = r;
  for (const seg of path.split(".")) {
    if (Array.isArray(v)) v = v[0];
    if (v && typeof v === "object" && !Array.isArray(v) && !(seg in (v as object))) {
      // Records keyed by firm size (metrics.bySize) resolve through their first entry.
      const first = Object.values(v as object)[0];
      if (first && typeof first === "object" && seg in first) v = first;
    }
    if (v === null || typeof v !== "object" || !(seg in (v as object))) return false;
    v = (v as Record<string, unknown>)[seg];
  }
  return true;
}

test("registered (06 at version 2), approved, listed in their reports, with real outputs and catalog parameters", () => {
  for (const e of PITCH_EXHIBITS) {
    assert.equal(exhibitById(e.exhibitId), e, e.exhibitId);
    // member.scale-economics version 2 (2026-12-16): the crossover reads "Lower from day one"; version 1 stays resolvable.
    // revenue.recurring version 2 (2026-12-16): the CRR growth rate and the owner's wording.
    // mso.member-payback version 2 (2026-12-16): recovery in months and CRR / TMI.
    assert.equal(e.version, e === memberScaleEconomicsV3 ? 3 : e === memberScaleEconomicsV2 || e === revenueRecurringV2 || e === msoMemberPaybackV2 || e === scaleRevenueDeliveryV2 || e === memberValueWaterfallV2 ? 2 : 1);
    assert.equal(e.status, "approved");
    assert.equal(e.engine, "investor-v5");
    for (const o of e.dependsOn.outputs) assert.ok(resolves(entered, o), `${e.exhibitId}: output ${o}`);
    for (const p of e.dependsOn.parameters) assert.ok(catalogEntry(p), `${e.exhibitId}: parameter ${p}`);
  }
  assert.ok(reportById("enterprise-scale")?.exhibits.includes("revenue.recurring"));
  assert.ok(reportById("financial-performance")?.exhibits.includes("scale.revenue-delivery"));
  assert.equal(reportById("mso-profitability")?.exhibits[0], "mso.member-payback");
  assert.equal(reportById("member-value")?.exhibits[0], "member.value-waterfall");
  assert.ok(reportById("member-value")?.exhibits.includes("member.scale-economics"));
});

test("series match periods, rows are uniform, figures are numbers or null, and the wording keeps the house rules", () => {
  for (const [name, r] of RESULTS) {
    for (const e of PITCH_EXHIBITS as readonly Any[]) {
      for (const s of e.series) assert.equal(s.values(r).length, e.periods.length, `${name} ${e.exhibitId} ${s.seriesId}`);
      const rows = e.table.rows(r);
      assert.ok(rows.length > 0);
      for (const row of rows) assert.equal(row.cells.length, e.table.columns.length, `${name} ${e.exhibitId} ${row.label}`);
      for (const m of e.metrics) {
        const v = m.read(r);
        assert.ok(v === null || Number.isFinite(v), `${name} ${e.exhibitId} ${m.metricId}`);
        // Money at most one decimal; thousands whole (owner, 2026-12-16).
        if (v !== null && (m.unit === "usd" || m.unit === "usd-k")) assert.match(m.format(v), /^-?\$\d[\d,]*(\.\d)?M$|^-?\$\d+K$/, `${e.exhibitId} ${m.metricId}: ${m.format(v)}`);
      }
      const text = [e.conclusion(r), ...rows.map((x: { label: string }) => x.label)].join(" ");
      assert.doesNotMatch(text, /NaN|undefined|Infinity|—|~|\bpartners?\b|\boffer\b/, `${name} ${e.exhibitId}`);
    }
  }
});

test("01: recurring revenue is the engine's CRR and ARR; the first-year sentence counts members", () => {
  for (const [, r] of RESULTS) {
    assert.deepEqual(revenueRecurring.series[0].values(r), r.metrics.years.map((y) => y.crr));
    assert.deepEqual(revenueRecurring.series[1].values(r), r.metrics.years.map((y) => y.arr));
    assert.equal(read(revenueRecurring, "signed5", r), r.metrics.years[4].signedFirms);
  }
  const y1 = plain.metrics.years[0];
  const one = { ...plain, metrics: { ...plain.metrics, years: [{ ...y1, signedFirms: 1 }, ...plain.metrics.years.slice(1)] } };
  const none = { ...plain, metrics: { ...plain.metrics, years: [{ ...y1, signedFirms: 0 }, ...plain.metrics.years.slice(1)] } };
  assert.match(firstYearSentence(one), /^In the first year we close 1 new Firm-MSO member and generate \$[\d.]+M in contracted ARR \(CARR\)\.$/);
  assert.equal(firstYearSentence(none), "No Firm-MSO member signs in the first year.");
  assert.ok(revenueRecurring.conclusion(plain).endsWith(firstYearSentence(plain)));
});

test("02: the payback lines are each size's cumulative cash from its signing month; the figures are the one-firm basis's", () => {
  for (const [, r] of RESULTS) {
    const e = oneFirm(r)!;
    assert.deepEqual(
      msoMemberPayback.series.find((x) => x.seriesId === ONE_FIRM_SERIES)!.values(r),
      Array.from({ length: PAYBACK_MONTHS }, (_, i) => e.cumulative[e.signMonth - 1 + i] ?? null),
    );
    assert.equal(read(msoMemberPayback, "payback", r), e.paybackAge);
    assert.equal(read(msoMemberPayback, "peakExposure", r), e.peakCash);
    assert.equal(read(msoMemberPayback, "tmi", r), e.tmi);
    for (const s of ["small", "medium", "large"] as const) {
      const econ = r.metrics.bySize[s];
      const values = msoMemberPayback.series.find((x) => x.seriesId === s)!.values(r);
      assert.equal(values.length, PAYBACK_MONTHS);
      if (!econ) assert.ok(values.every((v) => v === null));
      else assert.deepEqual(values, Array.from({ length: PAYBACK_MONTHS }, (_, i) => econ.cumulative[econ.signMonth - 1 + i] ?? null));
    }
  }
});

test("oneFirm (owner, 2026-12-16): the Medium firm when the mix is all Medium, else each size's cash blended by the mix", () => {
  assert.equal(oneFirm(plain)!.basis, "medium");
  assert.equal(oneFirm(plain)!.tmi, plain.metrics.bySize.medium!.tmi);
  const e = oneFirm(mix)!;
  assert.equal(e.basis, "mix");
  assert.equal(oneFirmAdjective(mix), "mix-weighted");
  const w = mix.sizes!.weights as Record<string, number>;
  const present = (["small", "medium", "large"] as const).filter((s) => (w[s] ?? 0) > 0 && mix.metrics.bySize[s]);
  assert.ok(present.length > 1);
  const total = present.reduce((t, s) => t + w[s], 0);
  const blend = (f: (x: NonNullable<R["metrics"]["bySize"]["medium"]>) => number) => present.reduce((t, s) => t + (w[s] / total) * f(mix.metrics.bySize[s]!), 0);
  assert.ok(Math.abs(e.contractedFee - blend((x) => x.contractedFee)) < 1e-6);
  assert.ok(Math.abs(e.launchCost - blend((x) => x.launchCost)) < 1e-6);
  for (const i of [0, 5, 11, 30]) assert.ok(Math.abs(e.cumulative[i] - blend((x) => x.cumulative[i])) < 1e-6);
  // Peak and recovery are read from the blended cash, not averaged.
  assert.equal(e.peakCash, Math.max(0, ...e.cumulative.map((c) => -c)));
  // The member terms the growth exhibit reads are the engine's weighted firm, blended by the same mix.
  assert.ok(Math.abs(mix.member[0].fee - present.reduce((t, s) => t + (w[s] / total) * mix.sizes!.bySize[s]!.member[0].fee, 0)) < 1e-6);
});

test("primarySize: always the Medium firm (owner, 2026-12-16); the largest share of launches only without Medium terms", () => {
  const withWeights = (w: Record<string, number>) => ({ ...plain, sizes: { ...plain.sizes, weights: w } }) as R;
  assert.equal(primarySize(withWeights({ small: 50, medium: 30, large: 20 })), "medium");
  assert.equal(primarySize(withWeights({ small: 0, medium: 0, large: 100 })), "medium");
  const noMedium = (w: Record<string, number>) => {
    const r = withWeights(w);
    const rest = Object.fromEntries(Object.entries(r.metrics.bySize).filter(([k]) => k !== "medium"));
    return { ...r, metrics: { ...r.metrics, bySize: rest } } as unknown as R;
  };
  assert.equal(primarySize(noMedium({ small: 50, medium: 0, large: 20 })), "small");
  assert.equal(primarySize(noMedium({ small: 0, medium: 0, large: 100 })), "large");
});

test("03: margins are derived from the same year's engine figures", () => {
  for (const [, r] of RESULTS) {
    const a = r.network.annual;
    assert.deepEqual(scaleRevenueDelivery.series[0].values(r), a.map((y) => y.revenue));
    assert.deepEqual(scaleRevenueDelivery.series[1].values(r), a.map((y) => y.delivery));
    assert.equal(read(scaleRevenueDelivery, "grossMargin5", r), a[4].revenue > 0 ? (a[4].gross / a[4].revenue) * 100 : null);
    assert.equal(read(scaleRevenueDelivery, "ebitdaMargin5", r), a[4].revenue > 0 ? (a[4].ebitda / a[4].revenue) * 100 : null);
  }
});

test("05: the waterfall scales the levers to $1M; the premium is positive; value realization only when entered", () => {
  // Without the three levers: no figure, a plain statement.
  for (const id of ["savings", "premium", "netSavings", "valueRealization", "totalBenefit"]) assert.equal(read(memberValueWaterfall, id, plain), null, id);
  assert.match(memberValueWaterfall.conclusion(plain), /needs the three-lever pricing model/);
  for (const r of [levers, entered]) {
    const l = r.levers!;
    const s = read(memberValueWaterfall, "savings", r)!;
    const p = read(memberValueWaterfall, "premium", r)!;
    assert.ok(Math.abs(s - (l.operatingSavings / l.baseline) * WATERFALL_BUDGET) < 1e-9);
    assert.ok(Math.abs(p - (l.capabilityPremium / l.baseline) * WATERFALL_BUDGET) < 1e-9);
    assert.ok(p > 0, "the premium is the capability fee, never the net fee change");
    assert.ok(Math.abs(read(memberValueWaterfall, "netSavings", r)! - (s - p)) < 1e-9);
  }
  assert.equal(read(memberValueWaterfall, "valueRealization", levers), null);
  assert.equal(metric(memberValueWaterfall, "valueRealization").empty, NOT_IN_PLAN);
  assert.match(memberValueWaterfall.conclusion(levers), /not yet in the plan\.$/);
  const rows = memberValueWaterfall.table.rows(levers);
  assert.deepEqual(rows.find((x) => x.label === "Economic value realization")!.cells, [NOT_IN_PLAN]);
  // Entered: the member's new contribution and realized margin gain, scaled the same way.
  const b = entered.alternatives.netCapabilityBenefit[0];
  const v = read(memberValueWaterfall, "valueRealization", entered)!;
  assert.ok(Math.abs(v - ((b.newContribution + b.realizedMarginGain) / entered.levers!.baseline) * WATERFALL_BUDGET) < 1e-9);
  assert.ok(Math.abs(read(memberValueWaterfall, "totalBenefit", entered)! - (read(memberValueWaterfall, "netSavings", entered)! + v)) < 1e-9);
});

test("06: today's cost and the MLO fees grow with their variable shares; nothing is drawn until they are entered", () => {
  for (const r of [plain, levers]) {
    assert.ok(memberScaleEconomics.series.every((s) => s.values(r).every((v) => v === null)));
    assert.equal(read(memberScaleEconomics, "advantage100", r), null);
    assert.match(memberScaleEconomics.conclusion(r), /not yet in the plan/);
  }
  for (const r of [entered, mix]) {
    // The one-firm basis's member terms are the result's own (the mix-weighted firm).
    const m = r.member[0];
    const [conv, mlo] = memberScaleEconomics.series.map((s) => s.values(r));
    assert.ok(Math.abs(conv[0]! - m.baseline) < 1e-9, "today's model at today's demand is the comparable spend");
    assert.ok(Math.abs(mlo[0]! - m.fee) < 1e-9, "the MLO at today's demand is the Year 1 fee");
    assert.ok(Math.abs(read(memberScaleEconomics, "advantage100", r)! - (m.baseline * (1 + 0.6) - m.fee * (1 + 0.2))) < 1e-6);
  }
  assert.deepEqual(entered.alternatives.variableShares, { baseline: 60, mlo: 20 });
});

test("value capture version 3: the premium is the capability fee; version 2 read the net fee change", () => {
  assert.equal(exhibitById("member.value-capture"), memberValueCaptureV3);
  assert.equal(exhibitById("member.value-capture", 2), memberValueCapture);
  const v3 = read(memberValueCaptureV3, "vcpYear1", levers)!;
  assert.equal(v3, levers.levers!.capabilityPremium);
  assert.ok(v3 > 0);
  // With 20% savings and a 10% premium the fee is below today's spend: the net change is negative, and it is labeled as such.
  assert.ok(read(memberValueCapture, "vcpYear1", levers)! < 0);
  assert.equal(read(memberValueCaptureV3, "netChangeYear1", levers), levers.member[0].vcp);
  assert.match(memberValueCaptureV3.conclusion(levers), /Value Capture Premium of [\d.]+% \(\$[\d.]+K\)[^]*below today.s spend, a net saving\./);
  // Without the levers both versions read the same premium.
  assert.equal(read(memberValueCaptureV3, "vcpYear1", plain), read(memberValueCapture, "vcpYear1", plain));
});

test("06 version 2: the crossover reads Lower from day one when the MLO already costs no more, a growth when the costs meet, None when they never do", () => {
  assert.equal(exhibitById("member.scale-economics", 2), memberScaleEconomicsV2);
  assert.equal(exhibitById("member.scale-economics", 1), memberScaleEconomics);
  const v2 = metric(memberScaleEconomicsV2, "crossover");
  const v1 = metric(memberScaleEconomics, "crossover");
  // Fee below today's spend (savings 20%, premium 10%): cheaper from the start.
  assert.equal(v2.read(entered), 0);
  assert.equal(v2.format(0), LOWER_FROM_DAY_ONE);
  assert.equal(v1.read(entered), null, "version 1 read no crossover, shown as None");
  // Fee above today's spend: the costs meet at the engine's crossover growth.
  const dearer = calculate({ ...syntheticV5, ...LEVERS, ...MEMBER, capabilityPremium: 30 } as InvestorV5Inputs);
  const x = v2.read(dearer);
  assert.ok(x !== null && x > 0, `crossover ${x}`);
  assert.equal(x, dearer.alternatives.crossoverGrowth);
  assert.match(v2.format(x!), /^\d+\.\d%$/);
  // Fee above today's spend and the MLO fee growing as fast (05.24: the pass-through sets its growth): they never meet.
  const never = calculate({ ...syntheticV5, ...LEVERS, ...MEMBER, capabilityPremium: 30, variableShareMlo: 60, growthPassThrough: 60 } as InvestorV5Inputs);
  assert.equal(v2.read(never), null);
  assert.equal(v2.empty, "None");
  // Not entered: nothing to read.
  assert.equal(v2.read(levers), null);
});

test("01 version 2: the lead sentence, the CRR growth rate and the activated share are the scenario's own figures", () => {
  assert.equal(exhibitById("revenue.recurring"), revenueRecurringV2);
  assert.equal(exhibitById("revenue.recurring", 1), revenueRecurring);
  for (const [, r] of RESULTS) {
    const y1 = r.metrics.years[0];
    const y5 = r.metrics.years[4];
    const cagr = read(revenueRecurringV2, "crrCagr", r);
    if (y1.crr > 0) assert.ok(Math.abs(cagr! - ((y5.crr / y1.crr) ** 0.25 - 1) * 100) < 1e-9);
    else assert.equal(cagr, null);
    assert.ok(Math.abs(read(revenueRecurringV2, "activatedShare5", r)! - (y5.arr / y5.crr) * 100) < 1e-9);
    const lead = recurringLead(r);
    assert.match(lead, new RegExp(`with ${y5.signedFirms} signed and ${y5.liveFirms} operating Firm-MSOs\\.$`));
    if (cagr !== null) assert.ok(lead.includes(`compound annual growth rate of ${Math.round(cagr)}%`));
    // The awaiting-activation figure is CRR less ARR as each is shown, so the three figures add up on the page.
    const c = revenueRecurringV2.conclusion(r);
    const shown = (k: number) => Math.round(k / 100) / 10;
    const gap = shown(y5.crr) - shown(y5.arr);
    if (gap > 0) assert.ok(c.endsWith(`with a further ${"$"}${gap.toFixed(1)}M of CARR awaiting activation.`), c);
  }
  // Counts below ten are written out; one member is singular.
  const y1 = plain.metrics.years[0];
  const withY1 = (n: number) => ({ ...plain, metrics: { ...plain.metrics, years: [{ ...y1, signedFirms: n }, ...plain.metrics.years.slice(1)] } }) as R;
  assert.match(recurringLead(withY1(3)), /^In Year 1, we sign three new Firm-MSO members /);
  assert.match(recurringLead(withY1(1)), /^In Year 1, we sign one new Firm-MSO member and/);
  assert.match(recurringLead(withY1(12)), /^In Year 1, we sign 12 new Firm-MSO members /);
  assert.match(recurringLead(withY1(0)), /^No Firm-MSO member signs in Year 1\./);
  // No Year 1 CRR: no growth rate is claimed.
  const noY1 = { ...plain, metrics: { ...plain.metrics, years: [{ ...y1, signedFirms: 0, crr: 0 }, ...plain.metrics.years.slice(1)] } } as R;
  assert.equal(read(revenueRecurringV2, "crrCagr", noY1), null);
  assert.doesNotMatch(recurringLead(noY1), /compound annual growth/);
});

test("02 version 2: recovery in months, CRR over TMI and the owner's wording, all from the scenario", () => {
  assert.equal(exhibitById("mso.member-payback"), msoMemberPaybackV2);
  assert.equal(exhibitById("mso.member-payback", 1), msoMemberPayback);
  for (const [, r] of RESULTS) {
    const e = oneFirm(r)!;
    const ratio = read(msoMemberPaybackV2, "crrToTmi", r);
    // Each figure as the card shows it (owner, 2026-12-16).
    const shownK = (k: number) => (k >= 999.5 ? Math.round(k / 100) * 100 : Math.round(k));
    if (shownK(e.tmi) > 0) assert.ok(Math.abs(ratio! - shownK(e.contractedFee) / shownK(e.tmi)) < 1e-9);
    else assert.equal(ratio, null);
    const m = metric(msoMemberPaybackV2, "payback");
    if (e.paybackAge !== null) assert.equal(m.format(e.paybackAge), `${e.paybackAge} ${e.paybackAge === 1 ? "month" : "months"}`);
    const c = msoMemberPaybackV2.conclusion(r);
    assert.match(c, /^A (mix-weighted|medium) Firm-MSO generates \$[\d.]+M in contracted ARR \(CARR\) against a total member investment of \$\d+(\.\d)?[KM]\. Peak cash exposure is \$\d+(\.\d)?[KM], /);
    assert.ok(c.endsWith(", before Spaarke central operating costs."), c);
    if (e.paybackAge !== null && e.paybackAge < 10) assert.match(c, /with capital recovered within (one month|[a-z]+ months) of signing/);
  }
  assert.equal(metric(msoMemberPaybackV2, "crrToTmi").format(22.2222), "22.2× CARR / TMI");
  // Not recovered within the horizon: said plainly.
  const late = { ...plain, metrics: { ...plain.metrics, oneFirm: { ...oneFirm(plain)!, paybackAge: null } } } as R;
  assert.match(msoMemberPaybackV2.conclusion(late), /its cumulative cash does not recover within 60 months/);
});

test("03 version 2: the gross margin change and the owner's wording, from the scenario", () => {
  assert.equal(exhibitById("scale.revenue-delivery"), scaleRevenueDeliveryV2);
  assert.equal(exhibitById("scale.revenue-delivery", 1), scaleRevenueDelivery);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  for (const [, r] of RESULTS) {
    const a = r.network.annual;
    const g1 = (a[0].gross / a[0].revenue) * 100;
    const g5 = (a[4].gross / a[4].revenue) * 100;
    const gain = read(scaleRevenueDeliveryV2, "grossMarginGain", r)!;
    // The change is taken from the margins as shown, so the cards add up.
    assert.ok(Math.abs(gain - (r1(g5) - r1(g1))) < 1e-9);
    const c = scaleRevenueDeliveryV2.conclusion(r);
    assert.match(c, /^Over five years, revenue grows from \$[\d.]+[MK] to \$[\d.]+[MK], while gross margin /);
    assert.match(c, /\. Combined with central operating leverage, this produces a Year 5 EBITDA margin of -?[\d.]+%\.$/);
    if (gain > 0) assert.ok(c.includes(`gross margin expands by ${gain.toFixed(1)} percentage points, reaching ${r1(g5).toFixed(1)}%`), c);
  }
  assert.equal(metric(scaleRevenueDeliveryV2, "grossMarginGain").format(15.4), "+15.4 pts expansion");
  assert.equal(metric(scaleRevenueDeliveryV2, "grossMarginGain").format(-2), "\u22122.0 pts change");
});

test("05 version 2: the owner's wording, net savings as a share, and the steps in the owner's order", () => {
  assert.equal(exhibitById("member.value-waterfall"), memberValueWaterfallV2);
  assert.equal(exhibitById("member.value-waterfall", 1), memberValueWaterfall);
  assert.deepEqual(memberValueWaterfallV2.periods, ["Operating savings", "Capability investment", "Net operating savings", "Economic value realization"]);
  assert.match(memberValueWaterfallV2.conclusion(plain), /needs the three-lever pricing model/);
  const s = read(memberValueWaterfallV2, "savings", levers)!;
  const p = read(memberValueWaterfallV2, "premium", levers)!;
  const n = s - p;
  const c = memberValueWaterfallV2.conclusion(levers);
  assert.match(c, /^For every \$1M of comparable annual operating expenditure, the member realizes \$\d+K in existing-scope savings and invests \$\d+K in enhanced capabilities through the Value Capture Premium\. /);
  if (n > 0) assert.match(c, /The member gains these capabilities while reducing annual expenditure to \$\d+K\./);
  assert.ok(c.endsWith("Additional economic benefits from the enhanced capabilities are not included in this calculation."), c);
  assert.deepEqual(memberValueWaterfallV2.series[0].values(levers), [s, -p, n, null]);
  // Entered value: stated, and the fourth bar carries it.
  assert.match(memberValueWaterfallV2.conclusion(entered), /The enhanced capabilities add a further \$\d+K of practice contribution\.$/);
  // A premium above the savings: spend rises, said plainly.
  const L = levers.levers!;
  const dear = { ...levers, levers: { ...L, capabilityPremium: L.operatingSavings * 2 } } as R;
  assert.match(memberValueWaterfallV2.conclusion(dear), /while annual expenditure rises to \$/);
});

test("06 version 3: the advantage today, at +50% and doubled, its multiple from shown figures, and the owner's wording", () => {
  assert.equal(exhibitById("member.scale-economics"), memberScaleEconomicsV3);
  assert.equal(exhibitById("member.scale-economics", 2), memberScaleEconomicsV2);
  assert.match(memberScaleEconomicsV3.conclusion(plain), /not yet in the plan/);
  assert.equal(read(memberScaleEconomicsV3, "advantageMultiple", plain), null);
  const a0 = read(memberScaleEconomicsV3, "advantage0", entered)!;
  const a100 = read(memberScaleEconomicsV3, "advantage100", entered)!;
  const m = entered.member[0];
  assert.ok(Math.abs(a0 - (m.baseline - m.fee)) < 1e-6);
  const shownK = (k: number) => (Math.abs(k) >= 999.5 ? Math.round(k / 100) * 100 : Math.round(k));
  const mult = read(memberScaleEconomicsV3, "advantageMultiple", entered);
  if (shownK(a0) > 0 && shownK(a100) > 0) assert.ok(Math.abs(mult! - shownK(a100) / shownK(a0)) < 1e-9);
  const c = memberScaleEconomicsV3.conclusion(entered);
  assert.match(c, /^A (small|medium|large) firm realizes an annual expenditure advantage of \$[\d.]+[KM] at its current level of operating demand\. As demand increases by 50%, the advantage grows to \$[\d.]+[KM], reaching \$[\d.]+[KM] annually when demand doubles/);
  if (mult !== null && mult >= 2) assert.match(c, /, (more than )?[a-z]+ times the initial advantage\.$/);
  assert.doesNotMatch(c, /\u2014/);
  // A fee above today's spend: the extra cost is said plainly, and no multiple is claimed.
  const dearer = calculate({ ...syntheticV5, ...LEVERS, ...MEMBER, capabilityPremium: 30 } as InvestorV5Inputs);
  if (read(memberScaleEconomicsV3, "advantage0", dearer)! < 0) {
    assert.match(memberScaleEconomicsV3.conclusion(dearer), /a year more under the MLO than under today's model\./);
    assert.equal(read(memberScaleEconomicsV3, "advantageMultiple", dearer), null);
  }
});
