import {
  CAPABILITIES,
  LEVELS,
  exampleInput,
  type CapabilityKey,
  type FeeConfig,
  type Level,
  type Linear,
  type MatterInput,
  type MatterResult,
  type MatterType,
  type Provider,
  type ProviderResult,
} from "./engine";
import { hours, money, percent, plain } from "./format";
import type { InHouseResult } from "./inhouse";

/**
 * Writes each calculation out with its real values. The amounts after "=" are
 * the engine's own results. Nothing here works a fee or a cost out again.
 */
export interface Step {
  label: string;
  /** The working, such as "(12 fixed + 0.6 × 20 claims) × 1.0 complexity". */
  working: string;
  /** From the engine, formatted. */
  result: string;
}

const LEVEL_NAMES: Record<Level, string> = { senior: "senior lawyer", mid: "lawyer", junior: "junior or paralegal" };
const CAPABILITY_NAMES: Record<CapabilityKey, string> = {
  expertise: "expertise",
  knowledge: "knowledge",
  success: "success",
  technology: "technology",
};

const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const factor = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : plain(v));
/** Prices per page or per document can be under a cent, so rates keep their digits. */
const rate = (v: number, isMoney: boolean) => (isMoney ? `$${plain(v)}` : plain(v));

function terms(l: Linear, type: MatterType, input: MatterInput, opts: { money: boolean; value: boolean }): string {
  const out: string[] = [];
  if (l.fixed) out.push(`${rate(l.fixed, opts.money)} fixed`);
  l.perSize.forEach((r, i) => {
    if (!r) return;
    const label = lower(type.sizeMeasures[i].label);
    const size = plain(input.sizes[i] ?? 0);
    out.push(`${rate(r, opts.money)} × ${label.includes(",") ? `${size} (${label})` : `${size} ${label}`}`);
  });
  if (opts.value && l.pctOfValue) out.push(`${plain(l.pctOfValue)}% × ${money(input.value)}`);
  return out.length ? out.join(" + ") : "0";
}
const group = (s: string) => (s.includes(" + ") ? `(${s})` : s);

/** `r` is the engine's result. `final` differs from it only when the visitor lowered the margin. */
export function providerSteps(config: FeeConfig, input: MatterInput, result: MatterResult, r: ProviderResult, final: ProviderResult = r): Step[] {
  const type = config.matterTypes.find((m) => m.id === input.matterTypeId)!;
  const p = config.providers.find((q) => q.id === r.providerId)!;
  const a = type.byProvider[p.id];
  const x = `${factor(result.complexityFactor)} complexity`;
  const quotedHours = p.role === "baseline" && !!input.quotedHours;
  const quotedRate = p.role === "baseline" && !!input.quotedRate;
  const mix = (rates: Record<Level, number>) =>
    LEVELS.filter((l) => a.mix[l])
      .map((l) => `${plain(a.mix[l])}% × $${plain(rates[l])} ${LEVEL_NAMES[l]}`)
      .join(" + ");

  const steps: Step[] = [
    {
      label: "Attorney hours",
      working: quotedHours ? `The hours you entered, in place of an estimate of ${hours(r.estimatedHours)}` : `${group(terms(a.hours, type, input, { money: false, value: false }))} × ${x}`,
      result: `${hours(r.hours)} hours`,
    },
    { label: "Cost of an attorney hour", working: mix(p.costRates), result: money(r.costRate) },
    {
      label: "People",
      working: p.assistiveAiPerHour
        ? `${hours(r.hours)} hours × (${money(r.costRate)} + ${money(p.assistiveAiPerHour)} assistive AI)`
        : `${hours(r.hours)} hours × ${money(r.costRate)}`,
      result: money(r.people),
    },
  ];
  if (r.platform) {
    steps.push(
      {
        label: "Platform cost per unit",
        working: `${money(p.platform.annualSpend)} a year × ${plain(p.platform.serviceSharePct)}% ÷ ${plain(p.platform.unitsPerYear)} units`,
        result: money(r.platformUnitCost),
      },
      { label: "Platform units", working: terms(a.platformUnits, type, input, { money: false, value: false }), result: `${hours(r.platformUnits)} units` },
      { label: "Platform", working: `${hours(r.platformUnits)} units × ${money(r.platformUnitCost)}`, result: money(r.platform) },
    );
  }
  if (r.tokens) {
    steps.push(
      { label: "Tokens, thousands", working: terms(a.tokensThousands, type, input, { money: false, value: false }), result: plain(r.tokensThousands) },
      {
        label: "Token cost",
        working: `${plain(r.tokensThousands)} ÷ 1,000 × ${money(p.tokenPricePerMillion)} per million tokens`,
        result: money(r.tokens),
      },
    );
  }
  steps.push(
    { label: "Risk", working: terms(a.risk, type, input, { money: true, value: true }), result: money(r.risk) },
    {
      label: "Cost to deliver",
      working: `${money(r.people)} people + ${money(r.technology)} technology + ${money(r.risk)} risk`,
      result: money(r.cost),
    },
  );
  if (r.billingRate) {
    steps.push({
      label: "Hourly rate",
      working: quotedRate ? "The rate you entered" : mix(p.billingRates),
      result: money(r.billingRate),
    });
  }
  if (r.fee === null) return steps;
  steps.push({ label: final === r ? "Fee" : "Starting fee", working: feeWorking(type, input, result, p, r), result: money(r.fee) });
  if (final !== r) steps.push(loweredStep(final));
  if (final.margin !== null) steps.push({ label: final.margin < 0 ? "Loss" : "Margin", working: `${money(final.fee!)} fee − ${money(r.cost)} cost`, result: money(final.margin) });
  return steps;
}

/** The whole matter done in the department, from the engine, then the part kept and the part sent out. */
export function inHouseSteps(config: FeeConfig, input: MatterInput, result: MatterResult, r: InHouseResult): Step[] {
  const steps = providerSteps(r.config, input, result, r.whole);
  if (!r.outsideFee || r.kept === 1) return steps;
  const sent = plain(r.assumptions.outsideCounselPct);
  const firm = config.providers.find((p) => p.id === r.outsideFee!.providerId)!;
  const inside = r.total - r.outside;
  return [
    ...steps.slice(0, -1),
    { ...steps[steps.length - 1], label: "Cost of the whole matter" },
    { label: "Kept in-house", working: `${money(r.whole.cost)} × (100% − ${sent}% sent out)`, result: money(inside) },
    { label: "Outside counsel", working: `${sent}% × the ${firm.shortName} fee of ${money(r.outsideFee.fee)}`, result: money(r.outside) },
    { label: "In-house total", working: `${money(inside)} + ${money(r.outside)}`, result: money(r.total) },
  ];
}

const loweredStep = (final: ProviderResult): Step => ({
  label: "Fee",
  working: `${money(final.cost)} cost ÷ (100% − ${plain(Math.round(final.marginPct! * 100) / 100)}% margin you chose)`,
  result: money(final.fee!),
});

function feeWorking(type: MatterType, input: MatterInput, result: MatterResult, p: Provider, r: ProviderResult): string {
  if (p.role === "baseline" && input.currentFee) return "The fee you entered";
  if (r.feeMethod === "hourly") return `${hours(r.hours)} hours × ${money(r.billingRate)}`;
  if (r.feeMethod === "list")
    return `${group(terms(type.byProvider[p.id].listPrice, type, input, { money: true, value: true }))} × ${factor(result.complexityFactor)} complexity`;
  return "Priced on capability and value, as shown below";
}

/** The provider's fee comes from the pricing model, so modelSteps explains it. */
export const usesModel = (input: MatterInput, p: Provider, r: ProviderResult): boolean =>
  r.fee !== null && r.feeMethod === "model" && !(p.role === "baseline" && !!input.currentFee);

export function modelSteps(config: FeeConfig, input: MatterInput, result: MatterResult, r: ProviderResult, final: ProviderResult = r, split: MatterResult["subject"] = result.subject): Step[] {
  const type = config.matterTypes.find((m) => m.id === input.matterTypeId)!;
  const p = config.providers.find((q) => q.id === r.providerId)!;
  const a = type.byProvider[p.id];
  const feeLabel = final === r ? "Fee" : "Starting fee";
  const fromCost = type.referenceSource === "cost";
  const subject = config.providers.find((q) => q.active && q.role === "subject")!;
  const subjectCost = result.providers.find((q) => q.providerId === subject.id)!.cost;
  const weights = CAPABILITIES.filter((k) => type.capabilityWeights[k]);
  const { method, valueParticipationPct } = type.terms;

  const steps: Step[] = [
    {
      label: "Reference price",
      working: fromCost
        ? `${money(subjectCost)} ${lower(subject.shortName)} cost ÷ (100% − ${plain(Math.min(type.targetMarginPct, 95))}% target margin)`
        : terms(type.referencePrice, type, input, { money: true, value: true }),
      result: money(result.referencePrice),
    },
    {
      label: "Capability index",
      working: weights.map((k) => `${plain(type.capabilityWeights[k])}% × ${factor(a.capability[k])} ${CAPABILITY_NAMES[k]}`).join(" + "),
      result: plain(Math.round(r.capabilityIndex * 1000) / 1000),
    },
    {
      label: "Capability price",
      working: fromCost
        ? `${money(result.referencePrice)} × ${plain(Math.round(r.capabilityIndex * 1000) / 1000)} capability index. The cost already includes complexity`
        : `${money(result.referencePrice)} × ${factor(result.complexityFactor)} complexity × ${plain(Math.round(r.capabilityIndex * 1000) / 1000)} capability index`,
      result: money(r.capabilityPrice),
    },
  ];
  if (r.valuePrice === null) {
    steps.push({ label: feeLabel, working: "This provider is the client's alternative, so it is priced on capability alone", result: money(r.modelFee) });
    if (final !== r) steps.push(loweredStep(final));
    return steps;
  }
  if (method !== "capability") {
    const v = type.value;
    const alt = type.alternative;
    const altProvider = alt.kind === "provider" ? config.providers.find((q) => q.id === alt.providerId) : undefined;
    const shares = ([["gained", v.gainPct], ["loss avoided", v.lossAvoidedPct], ["time", v.timePct], ["certainty", v.certaintyPct]] as const).filter(([, n]) => n);
    const tapered = v.taper.enabled && v.taper.startsAt > 0 && input.value > v.taper.startsAt;
    steps.push(
      {
        label: "Client's alternative",
        working: altProvider
          ? `The ${altProvider.shortName} fee`
          : alt.kind === "other"
            ? `Another provider: ${group(terms(type.otherProviderPrice, type, input, { money: true, value: true }))} × ${factor(result.complexityFactor)} complexity`
            : "No comparable service",
        result: money(result.alternativePrice),
      },
      {
        label: "Extra value of a better result",
        working: input.knownExtraValue
          ? "The figure you entered"
          : `${money(input.value)}${tapered ? `, tapered above ${money(v.taper.startsAt)},` : ""} × ${group(shares.map(([n, s]) => `${plain(s)}% ${n}`).join(" + ") || "0%")}`,
        result: money(result.extraValue),
      },
      {
        label: "Share of extra value",
        working: `${money(result.extraValue)} × ${plain(v.attributionPct)}% due to the firm × ${plain(v.confidencePct)}% confidence × ${plain(v.sharePct)}% firm's share`,
        result: money(result.extraValueShare),
      },
      {
        label: "Value price",
        working: `${money(result.alternativePrice)} + ${money(result.extraValueShare)} × ${plain(a.valueDeliveredPct)}% of value delivered`,
        result: money(r.valuePrice),
      },
    );
  }
  const capped = method === "combined" && r.valuePrice < r.capabilityPrice;
  steps.push({
    label: feeLabel,
    working:
      method === "capability"
        ? "The capability price"
        : method === "value"
          ? "The value price"
          : capped
            ? `Limited to the value price, because it is below the capability price of ${money(r.capabilityPrice)}`
            : `${money(r.capabilityPrice)} + ${plain(Math.min(valueParticipationPct, 100))}% × (${money(r.valuePrice)} − ${money(r.capabilityPrice)})`,
    result: money(r.modelFee),
  });
  if (final !== r) steps.push(loweredStep(final));
  if (p.role === "subject" && split && split.outcomeFeeAtTarget) {
    const s = split;
    const atRisk = plain(Math.min(type.terms.atRiskPct, 100));
    steps.push(
      { label: "Fixed part", working: `${money(final.fee!)} less the ${atRisk}% that depends on the result`, result: money(s.fixedFee) },
      { label: "Outcome part, at target", working: `${atRisk}% × ${money(final.fee!)}`, result: money(s.outcomeFeeAtTarget) },
      {
        label: `Total at ${percent(input.resultAchievedPct ?? 100)} of target`,
        working: `${money(s.fixedFee)} + ${money(s.outcomeFeeAtTarget)} × ${plain(s.outcomeMultiple)}`,
        result: money(s.totalAtResult),
      },
    );
  }
  return steps;
}

/** What the engine would use for each optional fact if it were left blank. */
export interface Estimates {
  currentFee: number | null;
  quotedRate: number;
  quotedHours: number;
  knownExtraValue: number;
}

export function estimates(calculate: (i: MatterInput) => MatterResult, input: MatterInput, baselineId: string | undefined): Estimates {
  const { matterTypeId, value, sizes, complexityId, volumePerYear, quotedRate, quotedHours } = input;
  const bare: MatterInput = { matterTypeId, value, sizes, complexityId, volumePerYear };
  const blank = calculate(bare);
  const b = blank.providers.find((p) => p.providerId === baselineId);
  const withQuotes = calculate({ ...bare, quotedRate, quotedHours }).providers.find((p) => p.providerId === baselineId);
  return { currentFee: withQuotes?.fee ?? null, quotedRate: b?.billingRate ?? 0, quotedHours: b?.hours ?? 0, knownExtraValue: blank.extraValue };
}

export type RateStatus = { kind: "supported" } | { kind: "above"; pct: number } | { kind: "times"; times: number };

/** Build brief, dashboard section 5: up to 1.005 supported, then up to 1.5 above by N%, then N times. */
export function rateStatus(ratio: number): RateStatus {
  if (ratio <= 1.005) return { kind: "supported" };
  return ratio <= 1.5 ? { kind: "above", pct: (ratio - 1) * 100 } : { kind: "times", times: ratio };
}

/** The first active matter type's saved example. */
export function firstExample(config: FeeConfig): MatterInput {
  return exampleInput(activeTypes(config)[0]);
}
export const activeTypes = (config: FeeConfig): MatterType[] => config.matterTypes.filter((m) => m.active).sort((a, b) => a.order - b.order);
