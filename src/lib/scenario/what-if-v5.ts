/**
 * Ask Spaarke's what-if answers on the commercial-v2 model (investor-v5,
 * BP-02 FR-81): the v5 counterpart of what-if.ts. The same rules: each lever
 * is a named rule from one plain input to assumption changes, checked
 * against the lab's own range; the engine computes every figure on a copy of
 * the investor's scenario; the model only picks a lever and its value.
 *
 * The v5 wording: the fee is priced against the comparable baseline (or from
 * a catalog), changes only by an explicit contractual escalation, and
 * delivery cost is planned by line, independent of price. There is no
 * automatic fee decline. A lever proposes a validated patch to the
 * investor's own copy; nothing here approves, publishes or touches the set,
 * the round or its terms (no seed lever).
 *
 * Nothing here logs inputs or figures.
 */
import { investorViewsV5 } from "@/components/scenario/investor/views-v5";
import { millions, money, num, pct } from "@/components/scenario/format";
import type { InvestorV5Inputs, InvestorV5Key } from "./commercial/types";
import { acquisition, contractedFee, maturity, member, network, portfolio, scale, sensitivities, validate, workflow } from "./investor-v5";
import { setCentralBudget, setNetworkSize, CENTRAL_BUDGET_RANGE, LAUNCH_MAX, NETWORK_MAX, type LeverResult } from "./levers";
import type { Approach, CardRow, WhatIfCard, WhatIfOutcome } from "./what-if";

type Card = WhatIfCard<InvestorV5Inputs>;
type Outcome = WhatIfOutcome<InvestorV5Inputs>;
type Result = LeverResult<InvestorV5Inputs>;

// ----- Figures -----

type Engine = { n?: ReturnType<typeof network> };
type FigureDef = { label: string; read: (a: InvestorV5Inputs, e: Engine) => number | null; format: (n: number) => string };

const net = (a: InvestorV5Inputs, e: Engine) => (e.n ??= network(a));

export const FIGURES_V5 = {
  firms5: { label: "Year 5 operating Firm-MSOs", read: (a, e) => net(a, e).annual[4].live, format: num },
  revenue5: { label: "Year 5 recognized revenue", read: (a, e) => net(a, e).annual[4].revenue, format: millions },
  ebitda5: { label: "Year 5 EBITDA", read: (a, e) => net(a, e).annual[4].ebitda, format: millions },
  ebitda1: { label: "Year 1 EBITDA", read: (a, e) => net(a, e).annual[0].ebitda, format: millions },
  margin5: { label: "Year 5 gross margin", read: (a, e) => net(a, e).annual[4].margin, format: (n) => pct(n) },
  raise: { label: "Auto-sized 24-month raise", read: (a, e) => net(a, e).funding.autoRaise24, format: millions },
  trough: { label: "Lowest cash balance with the chosen funding", read: (a, e) => net(a, e).funding.troughCash, format: millions },
  fee: { label: "Year-one contracted fee", read: (a) => contractedFee(a), format: millions },
  vcp: { label: "Value Capture Premium against the baseline, Year 1 (analysis)", read: (a) => member(a)[0].vcp, format: money },
  partnerProfit: { label: "Profit per partner, Year 1", read: (a) => member(a)[0].partnerAfter, format: money },
  msoGross: { label: "Firm-MSO Year 1 gross profit", read: (a) => maturity(a)[0].gross, format: money },
  msoGross5: { label: "Firm-MSO Year 5 gross profit", read: (a) => maturity(a)[4].gross, format: money },
  portfolioFees: { label: "Portfolio annualized fees", read: (a) => portfolio(a).revenue, format: millions },
  portfolioGross: { label: "Portfolio annual gross profit", read: (a) => portfolio(a).gross, format: millions },
  breakEven: { label: "Steady-state break-even Firm-MSOs", read: (a) => scale(a).breakEven, format: num },
  workflowSaving: { label: "Annual savings", read: (a) => workflow(a).saving, format: money },
  workflowRealized: { label: "Realized savings, after the full technology cost", read: (a) => workflow(a).realized, format: money },
  signed: { label: "Expected signed members", read: (a) => acquisition(a).signed, format: num },
} satisfies Record<string, FigureDef>;

export type FigureKeyV5 = keyof typeof FIGURES_V5;

// ----- Levers -----

const FIELD = new Map(investorViewsV5.flatMap((v) => v.fields.map((f) => [f.key, f] as const)));
const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;

export type WhatIfChangeV5 = {
  lever: LeverIdV5;
  /** The lever's main input (see each lever's description for its unit). */
  value?: number;
  /** For network-size (default 5) and launch-year. */
  year?: number;
  /** Named assumptions, for the levers that take several. */
  fields?: Record<string, number>;
};

type Ctx = { current: InvestorV5Inputs; plan: InvestorV5Inputs };

type LeverDef = {
  describe: string;
  view: string;
  figures: FigureKeyV5[];
  apply: (c: WhatIfChangeV5, ctx: Ctx) => Result;
};

const fail = (reason: string): Result => ({ ok: false, reason });

function setField(key: InvestorV5Key, value: number | undefined): Result {
  const f = FIELD.get(key);
  if (!f) return fail("That assumption is not available.");
  if (typeof value !== "number" || !Number.isFinite(value)) return fail(`Give a number for ${f.label.toLowerCase()}.`);
  if (value < f.min || value > f.max) {
    const unit = f.unit === "$K" ? " ($K)" : f.unit ? ` ${f.unit}` : "";
    return fail(`The model runs from ${f.min.toLocaleString("en-US")} to ${f.max.toLocaleString("en-US")}${unit} for ${f.label.toLowerCase()}.`);
  }
  return { ok: true, patch: { [key]: value } as Partial<InvestorV5Inputs> };
}

function setFields(allowed: InvestorV5Key[], fields: Record<string, number> | undefined): Result {
  const given = Object.entries(fields ?? {}).filter(([k]) => (allowed as string[]).includes(k));
  if (given.length === 0) return fail(`Give at least one of: ${allowed.map((k) => FIELD.get(k)?.label.toLowerCase() ?? k).join(", ")}.`);
  const patch: Partial<InvestorV5Inputs> = {};
  for (const [k, v] of given) {
    const r = setField(k as InvestorV5Key, v);
    if (!r.ok) return r;
    Object.assign(patch, r.patch);
  }
  return { ok: true, patch };
}

const field = (key: InvestorV5Key, view: string, figures: FigureKeyV5[], unit: string): LeverDef => ({
  describe: `Sets ${FIELD.get(key)?.label.toLowerCase()} (${unit}).`,
  view,
  figures,
  apply: (c) => setField(key, c.value),
});

const NETWORK_FIGURES: FigureKeyV5[] = ["firms5", "revenue5", "ebitda5", "raise", "trough"];
const FUNDING_FIGURES: FigureKeyV5[] = ["raise", "trough", "firms5"];

export const LEVERS_V5 = {
  "network-size": {
    describe: `Member firms (one member firm is one Firm-MSO) launched by the end of Year N: value is the number of firms, year is N (3, 4 or 5; default 5); up to ${NETWORK_MAX} by Year 5. Scales the yearly launch schedule.`,
    view: "network",
    figures: NETWORK_FIGURES,
    apply: (c, { current }) => setNetworkSize(current, typeof c.value === "number" ? Math.round(c.value) : NaN, c.year ?? 5),
  },
  "launch-pace": {
    describe: "Multiplies every year's new Firm-MSOs by value (0.25 to 4): 2 is twice as fast, 0.5 half as many.",
    view: "network",
    figures: NETWORK_FIGURES,
    apply: (c, { current }) => {
      const k = c.value;
      if (typeof k !== "number" || !(k >= 0.25 && k <= 4)) return fail("The pace runs from a quarter to four times the current launches.");
      const next = LAUNCH_KEYS.map((key) => Math.round(current[key] * k));
      const over = next.findIndex((n, i) => n > LAUNCH_MAX[i]);
      if (over >= 0) return fail(`That needs ${next[over]} launches in Year ${over + 1}; the model allows ${LAUNCH_MAX[over]}.`);
      return { ok: true, patch: Object.fromEntries(LAUNCH_KEYS.map((key, i) => [key, next[i]])) as Partial<InvestorV5Inputs> };
    },
  },
  "launch-year": {
    describe: "Sets one year's new Firm-MSOs: year is 1 to 5, value is the number of launches that year.",
    view: "network",
    figures: NETWORK_FIGURES,
    apply: (c) => {
      if (!c.year || c.year < 1 || c.year > 5 || !Number.isInteger(c.year)) return fail("Give a year from 1 to 5.");
      return setField(LAUNCH_KEYS[c.year - 1], typeof c.value === "number" ? Math.round(c.value) : undefined);
    },
  },
  "launch-delay": field("launchDelay", "funding", FUNDING_FIGURES, "months"),
  "activation-ramp": field("activationRamp", "funding", ["raise", "trough", "ebitda1", "revenue5"], "months"),
  "service-fee": {
    describe:
      "The year-one base fee for one member firm, in $K ($1.2M is 1200). Priced against the comparable baseline, it sets the price adjustment so the base fee is this value; on catalog pricing it sets the catalog base fee.",
    view: "member",
    figures: ["fee", "vcp", "revenue5", "raise", "trough"],
    apply: (c, { current }) => {
      if (typeof c.value !== "number" || !(c.value > 0)) return fail("Give the fee in $K, for example 1200 for $1.2M.");
      if (current.pricingBasis === 1) return setField("baseFee", Math.round(c.value));
      const adjustment = Math.round(((c.value / current.comparableBaseline - 1) * 100) * 2) / 2;
      const r = setField("priceAdjustment", adjustment);
      if (!r.ok) return fail(`That fee is ${adjustment}% against the comparable baseline, outside the model's range. ${r.reason}`);
      return r;
    },
  },
  "price-adjustment": field("priceAdjustment", "member", ["fee", "vcp", "revenue5"], "percent against the comparable baseline; negative is below it"),
  "fee-escalation": field("feeEscalation", "member", ["fee", "msoGross5", "ebitda5"], "percent a year, contractual; 0 keeps the fee flat"),
  "comparable-baseline": field("comparableBaseline", "member", ["fee", "vcp", "partnerProfit"], "$K, what the firm spends on the work today"),
  "firm-profile": {
    describe: "The example member firm: fields firmRevenue ($K), partners (equity partners) and partnerProfit ($K, current annual partner profit); any of the three.",
    view: "member",
    figures: ["partnerProfit", "vcp", "fee"],
    apply: (c) => setFields(["firmRevenue", "partners", "partnerProfit"], c.fields),
  },
  "delivery-cost": {
    describe: "One Firm-MSO's delivery cost by line, independent of the price: fields costPersonnel, costTechnology and costOther ($K a year); any of the three.",
    view: "maturity",
    figures: ["msoGross", "margin5", "ebitda5", "raise", "trough"],
    apply: (c) => setFields(["costPersonnel", "costTechnology", "costOther"], c.fields),
  },
  "cost-reduction": field("costDecline", "maturity", ["msoGross5", "margin5", "ebitda5"], "percent a year from productivity"),
  "central-budget": {
    describe: `The central direct budget for Years 1 and 2, as a percent against the plan (${CENTRAL_BUDGET_RANGE.min} to +${CENTRAL_BUDGET_RANGE.max}; 20 is 20% higher).`,
    view: "budget",
    figures: ["raise", "trough", "ebitda5"],
    apply: (c, { plan }) => setCentralBudget(plan, typeof c.value === "number" ? c.value : NaN),
  },
  "central-growth": field("centralGrowth", "budget", ["ebitda5", "raise", "trough"], "percent a year after Year 2"),
  "launch-expense": field("launchExpense", "funding", FUNDING_FIGURES, "$K per Firm-MSO"),
  "working-capital": field("otherWorkingCapital", "funding", ["raise", "trough"], "$K per Firm-MSO"),
  "collection-lag": field("collectionLag", "funding", ["raise", "trough"], "months"),
  "opening-cash": field("openingCash", "funding", ["raise", "trough"], "$K"),
  "firm-mix": {
    describe: "The steady-state member portfolio: fields small, mid and large (numbers of member firms by size); any of the three. A portfolio illustration, separate from the five-year launches.",
    view: "portfolio",
    figures: ["portfolioFees", "portfolioGross"],
    apply: (c) => setFields(["small", "mid", "large"], c.fields),
  },
  "workflow-time": {
    describe: "One repeatable workflow: fields beforeMinutes and afterMinutes (minutes per transaction) and workflowVolume (transactions a year); any of the three.",
    view: "workflow",
    figures: ["workflowSaving", "workflowRealized"],
    apply: (c) => setFields(["beforeMinutes", "afterMinutes", "workflowVolume"], c.fields),
  },
  funnel: {
    describe: "The acquisition funnel: fields qualified (opportunities), designRate and signRate (percent); any of the three.",
    view: "acquisition",
    figures: ["signed"],
    apply: (c) => setFields(["qualified", "designRate", "signRate"], c.fields),
  },
} satisfies Record<string, LeverDef>;

export type LeverIdV5 = keyof typeof LEVERS_V5;
export const LEVER_IDS_V5 = Object.keys(LEVERS_V5) as LeverIdV5[];

// ----- Results -----

function readFigures(keys: FigureKeyV5[], a: InvestorV5Inputs): string[] {
  const e: Engine = {};
  return keys.map((k) => {
    const v = FIGURES_V5[k].read(a, e);
    return v === null || !Number.isFinite(v) ? "Not reached" : FIGURES_V5[k].format(v);
  });
}

function changeRows(before: InvestorV5Inputs, after: InvestorV5Inputs): CardRow[] {
  const show = (key: InvestorV5Key, n: number) => {
    const f = FIELD.get(key);
    const v = Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return f?.unit === "$K" ? `$${v}K` : f?.unit === "%" ? `${v}%` : f?.unit ? `${v} ${f.unit}` : v;
  };
  return (Object.keys(after) as InvestorV5Key[])
    .filter((k) => after[k] !== before[k])
    .map((k) => ({ label: FIELD.get(k)?.label ?? k, before: show(k, before[k]), after: show(k, after[k]) }));
}

const conflict = (err: unknown) => `Those values conflict in the model (${(err as Error).message.toLowerCase()}). Try a smaller change, or adjust it in the Scenario Lab.`;

/**
 * Apply one or two levers to a copy of the investor's v5 scenario and run the
 * engine. The patch is validated by the v5 engine before any figure is read;
 * neither `current` nor `plan` changes.
 */
export function runWhatIfV5(changes: WhatIfChangeV5[], current: InvestorV5Inputs, plan: InvestorV5Inputs): Outcome {
  if (!Array.isArray(changes) || changes.length === 0) return { ok: false, reason: "Name a change to make." };
  if (changes.length > 2) return { ok: false, reason: "Two changes at most in one answer. Set more of them in the Scenario Lab." };
  let next = { ...current };
  const figures: FigureKeyV5[] = [];
  // The fee is set against the final baseline, so it goes last.
  const ordered = [...changes].sort((x, y) => Number(x?.lever === "service-fee") - Number(y?.lever === "service-fee"));
  for (const c of ordered) {
    const def = (LEVERS_V5 as Record<string, LeverDef>)[c?.lever];
    if (!def) return { ok: false, reason: "That is not a change the assistant can model. The Scenario Lab has every assumption." };
    const r = def.apply(c, { current: next, plan });
    if (!r.ok) return r;
    next = { ...next, ...r.patch };
    for (const f of def.figures) if (!figures.includes(f)) figures.push(f);
  }
  try {
    validate(next);
  } catch (err) {
    return { ok: false, reason: conflict(err) };
  }
  const rows = changeRows(current, next);
  if (rows.length === 0) return { ok: false, reason: "That is already the value in this scenario, so nothing changes." };
  const shown = figures.slice(0, 5);
  const before = readFigures(shown, current);
  const after = readFigures(shown, next);
  const first = (LEVERS_V5 as Record<string, LeverDef>)[changes[0].lever];
  const patch = Object.fromEntries((Object.keys(next) as InvestorV5Key[]).filter((k) => next[k] !== current[k]).map((k) => [k, next[k]]));
  return {
    ok: true,
    card: {
      kind: "what-if",
      title: "What if",
      changes: rows,
      figures: shown.map((k, i) => ({ label: FIGURES_V5[k].label, before: before[i], after: after[i] })),
      view: first.view,
      patch: patch as Partial<InvestorV5Inputs>,
    },
  };
}

/** The headline figures on the v5 model: the walkthrough, the comparison and the assistant's "your scenario" card. */
export const HEADLINES_V5: FigureKeyV5[] = ["firms5", "revenue5", "ebitda5", "raise", "trough", "fee"];

/** Headline figures for comparing two v5 scenarios in the lab; null when the inputs conflict. */
export function headlineFiguresV5(a: InvestorV5Inputs): { key: FigureKeyV5; label: string; value: string }[] | null {
  try {
    validate(a);
  } catch {
    return null;
  }
  const values = readFigures(HEADLINES_V5, a);
  return HEADLINES_V5.map((k, i) => ({ key: k, label: FIGURES_V5[k].label, value: values[i] }));
}

const CONFLICTED: Outcome = { ok: false, reason: "Your scenario has values that conflict; open the Scenario Lab to fix them." };

/** The investor's own v5 scenario's headline figures; nothing changes. */
export function currentFiguresV5(current: InvestorV5Inputs): Outcome {
  const h = headlineFiguresV5(current);
  if (!h) return CONFLICTED;
  return { ok: true, card: { kind: "current", title: "Your scenario", changes: [], figures: h.map((x) => ({ label: x.label, after: x.value })), view: "network" } };
}

/** The lab's v5 sensitivities: how each standard case moves the lowest cash balance, largest effect first. */
export function fundingRisksV5(current: InvestorV5Inputs): Outcome {
  try {
    validate(current);
  } catch {
    return CONFLICTED;
  }
  const base = network(current).funding.troughCash;
  const rows = sensitivities(current)
    .map((r) => ({ label: r.label, delta: r.troughCash - base }))
    .sort((x, y) => x.delta - y.delta)
    .map((r) => ({ label: r.label, after: `${r.delta >= 0 ? "+" : "-"}${millions(Math.abs(r.delta))}` }));
  return { ok: true, card: { kind: "risks", title: "What moves the lowest cash balance most", changes: [], figures: rows, view: "sensitivity" } };
}

/**
 * An approved case for investors (the set's presets marked for investors)
 * against the investor's scenario. `base` is the set's own inputs.
 */
export function approachCaseV5(
  approach: Approach | string,
  current: InvestorV5Inputs,
  plan: InvestorV5Inputs,
  presets: { id: string; label?: string; inputs: Partial<InvestorV5Inputs> }[] = [],
): Outcome {
  const preset = approach === "base" ? { id: "base", label: "Standard", inputs: {} } : presets.find((p) => p.id === approach);
  if (!preset) return { ok: false, reason: `Spaarke has not published that case. The cases available are: Standard${presets.map((p) => `, ${p.label ?? p.id}`).join("")}.` };
  const next = { ...plan, ...preset.inputs };
  const keys: FigureKeyV5[] = ["firms5", "revenue5", "ebitda5", "raise", "trough", "fee"];
  const before = readFigures(keys, current);
  const after = readFigures(keys, next);
  return {
    ok: true,
    card: {
      kind: "approach",
      title: `The ${(preset.label ?? preset.id).toLowerCase()} case`,
      changes: [],
      figures: keys.map((k, i) => ({ label: FIGURES_V5[k].label, before: before[i], after: after[i] })),
      view: "network",
      patch: Object.fromEntries((Object.keys(next) as InvestorV5Key[]).filter((k) => next[k] !== current[k]).map((k) => [k, next[k]])) as Partial<InvestorV5Inputs>,
    },
  };
}

export type { Card as WhatIfCardV5 };
