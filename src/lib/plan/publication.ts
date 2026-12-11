/**
 * Controlled investor publication (BP-01 FR-60; task 060). Pure.
 *
 * An approved plan can become an audience-safe publication built only from
 * the allowlists below: aggregate annual metrics, the headline funding
 * requirement, network and fee assumptions, and fixed disclosures. Nothing
 * else in the plan can reach it: no names, compensation, central budget
 * detail, member data, monthly or internal cash breakdowns, balance sheet
 * lines or financing terms. `assertAllowlisted` checks every publication
 * against the allowlists again before it leaves this module.
 *
 * Publishing is locked in this phase. The investor site keeps reading the
 * uploaded assumption sets, and no investor route reads plans, until Ralph
 * approves the publication contract; unlocking is a reviewed code change to
 * PUBLICATION_LOCKED, not a setting.
 */
import type { InvestorInputs } from "@/lib/scenario/investor";
import { commercialAggregates } from "./commercial";
import { MEASURES } from "./compare";
import { PLAN_ENGINE_VERSION, isCommercial, type ApprovedPublication, type PlanInputs, type PlanRecord, type PlanResult, type SharedDriverKey } from "./types";

export const PUBLICATION_LOCKED = true;
export const LOCKED_REASON = "Publishing is locked until the publication contract is approved. The investor site keeps using the uploaded assumption sets.";

type Result = Pick<PlanResult, "statements" | "funding">;
type Metric = { id: string; label: string; unit: "USD_K" | "percent"; value: (r: Result) => number };
type Assumption = { id: string; label: string; unit: "count" | "USD_K" | "percent" | "months" | "text"; value: (p: PlanInputs) => number | string | null };

const YEARS = [1, 2, 3, 4, 5] as const;
const measure = (id: string) => MEASURES.find((m) => m.id === id)!;

/** Aggregate metrics only: annual totals and the headline funding requirement. */
export const ALLOWED_METRICS: readonly Metric[] = [
  ...YEARS.map((y): Metric => ({ id: `revenue.y${y}`, label: `Year ${y} revenue`, unit: "USD_K", value: (r) => r.statements.years[y - 1].values["pl.revenue.external"] })),
  ...YEARS.map((y): Metric => ({ id: `ebitda.y${y}`, label: `Year ${y} EBITDA`, unit: "USD_K", value: (r) => r.statements.years[y - 1].values["pl.ebitda"] })),
  ...YEARS.map(
    (y): Metric => ({
      id: `grossMargin.y${y}`,
      label: `Year ${y} gross margin`,
      unit: "percent",
      value: (r) => {
        const v = r.statements.years[y - 1].values;
        return v["pl.revenue.external"] === 0 ? 0 : (100 * v["pl.gross"]) / v["pl.revenue.external"];
      },
    }),
  ),
  { id: "ebitda.total", label: measure("ebitdaTotal").label, unit: "USD_K", value: measure("ebitdaTotal").value },
  { id: "requirement.m24", label: measure("req24").label, unit: "USD_K", value: measure("req24").value },
  { id: "requirement.m60", label: measure("req60").label, unit: "USD_K", value: measure("req60").value },
];

const driver = (k: SharedDriverKey) => (p: PlanInputs) => p.operating.drivers[k];
// v4-only: the investor-v4 fee and margin keys, published for legacy-mode plans only.
const legacyDriver = (k: keyof InvestorInputs) => (p: PlanInputs) => (isCommercial(p) ? null : p.operating.drivers[k]);
// Commercial mode (BP-02 task 086): the v5 aggregates replace them; ratios only, never a price or a cost line.
const aggregate = (k: keyof ReturnType<typeof commercialAggregates>) => (p: PlanInputs) => (isCommercial(p) ? commercialAggregates(p)[k] : null);

/** Network and fee assumptions the investor material already discusses; never cost structure or people. */
export const ALLOWED_ASSUMPTIONS: readonly Assumption[] = [
  ...YEARS.map((y): Assumption => ({ id: `launches.y${y}`, label: `New Firm-MSOs in Year ${y}`, unit: "count", value: driver(`launches${y}`) })),
  { id: "discount", label: "Initial fee discount", unit: "percent", value: legacyDriver("discount") },
  { id: "feeDecline", label: "Annual fee reduction", unit: "percent", value: legacyDriver("feeDecline") },
  { id: "initialMargin", label: "Initial gross margin", unit: "percent", value: legacyDriver("initialMargin") },
  { id: "costDecline", label: "Annual delivery cost reduction", unit: "percent", value: legacyDriver("costDecline") },
  { id: "feeVsBaseline", label: "Contracted fee against the comparable baseline", unit: "percent", value: aggregate("feeVsBaseline") },
  { id: "feeEscalation", label: "Annual contractual fee escalation", unit: "percent", value: aggregate("feeEscalation") },
  { id: "fullScopeMargin", label: "Gross margin at full scope, first contract year", unit: "percent", value: aggregate("fullScopeMargin") },
  { id: "deliveryCostChange", label: "Annual delivery cost change (negative falls)", unit: "percent", value: aggregate("deliveryCostChange") },
  { id: "activationRamp", label: "Months for services to reach full scope", unit: "months", value: driver("activationRamp") },
  { id: "collectionLag", label: "Collection lag (receivables)", unit: "months", value: driver("collectionLag") },
  { id: "revenueBasis", label: "Revenue reported", unit: "text", value: (p) => (p.policies.revenueBasis === "unresolved" ? null : p.policies.revenueBasis) },
];

const METRIC_IDS = new Set(ALLOWED_METRICS.map((m) => m.id));
const ASSUMPTION_IDS = new Set(ALLOWED_ASSUMPTIONS.map((a) => a.id));
const PUBLICATION_KEYS = ["planId", "planVersion", "engineVersion", "publishedAt", "allowedMetrics", "allowedAssumptions", "disclosures"].sort();

export class PublicationError extends Error {
  constructor(
    readonly code: "NOT_APPROVED" | "LOCKED" | "NOT_ALLOWED",
    message: string,
  ) {
    super(message);
    this.name = "PublicationError";
  }
}

/** Fixed disclosures, plus the plan's own open points, none with figures. */
export function disclosures(record: Pick<PlanRecord, "version">, inputs: PlanInputs): string[] {
  const out = [
    `Management plan figures from approved version ${record.version}, in USD thousands. They are plans, not forecasts or guarantees, and not an offer of securities.`,
    "Annual figures are totals for each plan year. Monthly detail, cash and balance sheet lines are not published.",
    "Funding requirements include the cash reserve; they are planning estimates, not the terms of any raise.",
  ];
  if (inputs.policies.revenueBasis !== "unresolved") out.push(`Revenue is reported ${inputs.policies.revenueBasis}.`);
  if (!inputs.tax.enabled) out.push("Income tax is not modeled.");
  if (isCommercial(inputs)) out.push("Fee and margin ratios are for one Firm-MSO at full scope in its first contract year; the annual figures include the ramp to full scope. Value against the comparable baseline is analysis, not revenue.");
  if (inputs.financing.events.some((e) => e.included && e.status === "proposed")) out.push("The plan includes proposed funding that is not committed.");
  return out;
}

/**
 * The publication of an approved version: allowlisted fields only. Refuses
 * any version that is not approved.
 */
export function buildPublication(record: Pick<PlanRecord, "planId" | "version" | "status" | "engineVersion">, inputs: PlanInputs, result: Result, now = new Date()): ApprovedPublication {
  if (record.status !== "approved") throw new PublicationError("NOT_APPROVED", "Only an approved version can be published.");
  const allowedMetrics: Record<string, number> = {};
  for (const m of ALLOWED_METRICS) allowedMetrics[m.id] = m.value(result);
  const allowedAssumptions: Record<string, number | string> = {};
  for (const a of ALLOWED_ASSUMPTIONS) {
    const v = a.value(inputs);
    if (v !== null && v !== undefined) allowedAssumptions[a.id] = v;
  }
  return assertAllowlisted({
    planId: record.planId,
    planVersion: record.version,
    engineVersion: record.engineVersion || PLAN_ENGINE_VERSION,
    publishedAt: now.toISOString(),
    allowedMetrics,
    allowedAssumptions,
    disclosures: disclosures(record, inputs),
  });
}

/** Throws unless every key is on an allowlist and every value is a finite number or short text. */
export function assertAllowlisted(p: ApprovedPublication): ApprovedPublication {
  const no = (what: string) => {
    throw new PublicationError("NOT_ALLOWED", `${what} is not on the publication allowlist.`);
  };
  const keys = Object.keys(p).sort();
  if (keys.join() !== PUBLICATION_KEYS.join()) no(`Field "${keys.find((k) => !PUBLICATION_KEYS.includes(k)) ?? "?"}"`);
  for (const [k, v] of Object.entries(p.allowedMetrics)) {
    if (!METRIC_IDS.has(k)) no(`Metric "${k}"`);
    if (typeof v !== "number" || !Number.isFinite(v)) no(`A non-numeric value for metric "${k}"`);
  }
  for (const [k, v] of Object.entries(p.allowedAssumptions)) {
    if (!ASSUMPTION_IDS.has(k)) no(`Assumption "${k}"`);
    if (!(typeof v === "number" && Number.isFinite(v)) && !(typeof v === "string" && v.length <= 40)) no(`The value of assumption "${k}"`);
  }
  if (!Array.isArray(p.disclosures) || p.disclosures.some((d) => typeof d !== "string")) no("A disclosure that is not text");
  return p;
}

/** Labels and units for showing a publication to staff. */
export const METRIC_LABELS = new Map(ALLOWED_METRICS.map((m) => [m.id, { label: m.label, unit: m.unit }]));
export const ASSUMPTION_LABELS = new Map(ALLOWED_ASSUMPTIONS.map((a) => [a.id, { label: a.label, unit: a.unit }]));

/** Publishing, refused while the contract is unapproved. */
export function publish(p: ApprovedPublication): never {
  assertAllowlisted(p);
  if (PUBLICATION_LOCKED) throw new PublicationError("LOCKED", LOCKED_REASON);
  throw new PublicationError("LOCKED", "No publication target is configured.");
}
