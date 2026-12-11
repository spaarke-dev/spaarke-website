/**
 * Ask Spaarke's what-if answers (Engagement Method FR-40, task 031): the
 * catalog in projects/engagement-method/notes/what-if-catalog.md, and nothing
 * beyond it. Each lever is a named rule from one plain input to assumption
 * changes; the engine computes every figure on a copy of the investor's
 * scenario. The model only picks a lever and its value; the answer's figures
 * come from here, in a card for the page and a text block for the model and
 * the connector.
 *
 * v4-only: this catalog reads investor-v4 fields (transferable, discount,
 * feeDecline, initialMargin). It serves programs still on the investor-v4
 * set; programs served investor-v5 use what-if-v5.ts. The card types and
 * cardText below are shared by both.
 *
 * Nothing here logs inputs or figures.
 */
import { investorViews } from "@/components/scenario/investor/views";
import { millions, money, num, pct } from "@/components/scenario/format";
import {
  acquisition,
  annualFee,
  maturity,
  member,
  network,
  portfolio,
  scale,
  sensitivities,
  validate,
  workflow,
  type InvestorInputs,
  type InvestorKey,
} from "./investor";
import { setCentralBudget, setNetworkSize, CENTRAL_BUDGET_RANGE, LAUNCH_MAX, NETWORK_MAX, type LeverResult } from "./levers";

// ----- Figures -----

type Engine = { n?: ReturnType<typeof network> };
type FigureDef = { label: string; read: (a: InvestorInputs, e: Engine) => number | null; format: (n: number) => string };

const net = (a: InvestorInputs, e: Engine) => (e.n ??= network(a));

export const FIGURES = {
  firms5: { label: "Year 5 operating Firm-MSOs", read: (a, e) => net(a, e).annual[4].live, format: num },
  revenue5: { label: "Year 5 recognized revenue", read: (a, e) => net(a, e).annual[4].revenue, format: millions },
  operating5: { label: "Year 5 operating contribution", read: (a, e) => net(a, e).annual[4].operating, format: millions },
  operating1: { label: "Year 1 operating contribution", read: (a, e) => net(a, e).annual[0].operating, format: millions },
  margin5: { label: "Year 5 gross margin", read: (a, e) => net(a, e).annual[4].margin, format: (n) => pct(n) },
  financing: { label: "24-month financing", read: (a, e) => net(a, e).raise, format: millions },
  peak: { label: "Peak cash need before financing", read: (a, e) => net(a, e).peak, format: millions },
  fee: { label: "Year-one MLO fee", read: (a) => annualFee(a), format: millions },
  savings: { label: "Annual member savings", read: (a) => member(a)[0].saving, format: money },
  cumulative: { label: "Five-year cumulative savings", read: (a) => member(a)[4].cumulative, format: millions },
  partnerProfit: { label: "Profit per partner, Year 1", read: (a) => member(a)[0].partnerAfter, format: money },
  msoGross: { label: "Firm-MSO Year 1 gross profit", read: (a) => maturity(a)[0].gross, format: money },
  portfolioFees: { label: "Portfolio annualized fees", read: (a) => portfolio(a).revenue, format: millions },
  portfolioGross: { label: "Portfolio annual gross profit", read: (a) => portfolio(a).gross, format: millions },
  breakEven: { label: "Steady-state break-even Firm-MSOs", read: (a) => scale(a).breakEven, format: num },
  workflowSaving: { label: "Annual savings", read: (a) => workflow(a).saving, format: money },
  workflowRealized: { label: "Realized savings, after the full technology cost", read: (a) => workflow(a).realized, format: money },
  signed: { label: "Expected signed members", read: (a) => acquisition(a).signed, format: num },
} satisfies Record<string, FigureDef>;

export type FigureKey = keyof typeof FIGURES;

// ----- Levers -----

const FIELD = new Map(investorViews.flatMap((v) => v.fields.map((f) => [f.key, f] as const)));
const LAUNCH_KEYS = ["launches1", "launches2", "launches3", "launches4", "launches5"] as const;

export type WhatIfChange = {
  lever: LeverId;
  /** The lever's main input (see each lever's description for its unit). */
  value?: number;
  /** For network-size (default 5) and launch-year. */
  year?: number;
  /** Named assumptions, for the levers that take several: firm-profile, firm-mix, workflow-time, funnel. */
  fields?: Record<string, number>;
};

type Ctx = { current: InvestorInputs; plan: InvestorInputs };

type LeverDef = {
  /** For the tool description: what it changes and the input's unit. */
  describe: string;
  /** The lab view that holds these assumptions, for the link. */
  view: string;
  figures: FigureKey[];
  apply: (c: WhatIfChange, ctx: Ctx) => LeverResult;
};

const fail = (reason: string): LeverResult => ({ ok: false, reason });

/** One assumption, checked against the lab's own range for it. */
function setField(key: InvestorKey, value: number | undefined): LeverResult {
  const f = FIELD.get(key);
  if (!f) return fail("That assumption is not available.");
  if (typeof value !== "number" || !Number.isFinite(value)) return fail(`Give a number for ${f.label.toLowerCase()}.`);
  if (value < f.min || value > f.max) {
    const unit = f.unit === "$K" ? " ($K)" : f.unit ? ` ${f.unit}` : "";
    return fail(`The model runs from ${f.min.toLocaleString("en-US")} to ${f.max.toLocaleString("en-US")}${unit} for ${f.label.toLowerCase()}.`);
  }
  return { ok: true, patch: { [key]: value } as Partial<InvestorInputs> };
}

/** Several named assumptions at once, each checked; at least one must be given. */
function setFields(allowed: InvestorKey[], fields: Record<string, number> | undefined): LeverResult {
  const given = Object.entries(fields ?? {}).filter(([k]) => (allowed as string[]).includes(k));
  if (given.length === 0) return fail(`Give at least one of: ${allowed.map((k) => FIELD.get(k)?.label.toLowerCase() ?? k).join(", ")}.`);
  const patch: Partial<InvestorInputs> = {};
  for (const [k, v] of given) {
    const r = setField(k as InvestorKey, v);
    if (!r.ok) return r;
    Object.assign(patch, r.patch);
  }
  return { ok: true, patch };
}

const field = (key: InvestorKey, view: string, figures: FigureKey[], unit: string): LeverDef => ({
  describe: `Sets ${FIELD.get(key)?.label.toLowerCase()} (${unit}).`,
  view,
  figures,
  apply: (c) => setField(key, c.value),
});

const NETWORK_FIGURES: FigureKey[] = ["firms5", "revenue5", "operating5", "financing"];
const FUNDING_FIGURES: FigureKey[] = ["financing", "peak", "firms5"];

export const LEVERS = {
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
      return { ok: true, patch: Object.fromEntries(LAUNCH_KEYS.map((key, i) => [key, next[i]])) as Partial<InvestorInputs> };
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
  "activation-ramp": field("activationRamp", "funding", ["financing", "operating1", "revenue5"], "months"),
  "service-fee": {
    describe: "The average year-one service fee after the initial discount, in $K ($1.2M is 1200). Sets the transferable spend so the fee is this value; the discount is unchanged.",
    view: "member",
    figures: ["fee", "savings", "revenue5", "financing"],
    apply: (c, { current }) => {
      if (typeof c.value !== "number" || !(c.value > 0)) return fail("Give the fee in $K, for example 1200 for $1.2M.");
      const transferable = Math.round(c.value / (1 - current.discount / 100));
      const r = setField("transferable", transferable);
      if (!r.ok) return fail(`That fee needs a transferable spend outside the model's range. ${r.reason}`);
      if (current.partnerProfit + transferable > current.firmRevenue) return fail("That fee is larger than the example firm can move to its Firm-MSO; try a larger firm with firm-profile as well.");
      return r;
    },
  },
  "initial-discount": field("discount", "member", ["savings", "fee", "revenue5"], "percent"),
  "fee-reduction": field("feeDecline", "member", ["cumulative", "margin5", "operating5"], "percent a year"),
  "transferable-spend": field("transferable", "member", ["fee", "savings", "partnerProfit"], "$K"),
  "firm-profile": {
    describe: "The example member firm: fields firmRevenue ($K), partners (equity partners) and partnerProfit ($K, current annual partner profit); any of the three.",
    view: "member",
    figures: ["partnerProfit", "savings", "fee"],
    apply: (c) => setFields(["firmRevenue", "partners", "partnerProfit"], c.fields),
  },
  "starting-margin": field("initialMargin", "maturity", ["msoGross", "margin5", "financing"], "percent"),
  "cost-reduction": field("costDecline", "maturity", ["margin5", "operating5"], "percent a year"),
  "central-budget": {
    describe: `The central direct budget for Years 1 and 2, as a percent against the plan (${CENTRAL_BUDGET_RANGE.min} to +${CENTRAL_BUDGET_RANGE.max}; 20 is 20% higher).`,
    view: "budget",
    figures: ["financing", "peak", "operating5"],
    apply: (c, { plan }) => setCentralBudget(plan, typeof c.value === "number" ? c.value : NaN),
  },
  "central-growth": field("centralGrowth", "budget", ["operating5", "financing"], "percent a year after Year 2"),
  "launch-expense": field("launchExpense", "funding", FUNDING_FIGURES, "$K per Firm-MSO"),
  "working-capital": field("otherWorkingCapital", "funding", ["financing", "peak"], "$K per Firm-MSO"),
  "collection-lag": field("collectionLag", "funding", ["financing", "peak"], "months"),
  "opening-cash": field("openingCash", "funding", ["financing"], "$K"),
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

export type LeverId = keyof typeof LEVERS;
export const LEVER_IDS = Object.keys(LEVERS) as LeverId[];

/** The lab view a lever's assumptions live in, by its title, for the link. */
export function viewTitle(id: string): string {
  return investorViews.find((v) => v.id === id)?.title ?? "Scenario Lab";
}

// ----- Results -----

export type CardRow = { label: string; before?: string; after: string };
export type WhatIfCard<T extends object = InvestorInputs> = {
  kind: "what-if" | "current" | "risks" | "approach";
  title: string;
  changes: CardRow[];
  figures: CardRow[];
  /** The lab view to open, by id. */
  view: string;
  /** The changed assumptions, to open in the lab as unsaved changes. Absent for reading cards. */
  patch?: Partial<T>;
};

export const ILLUSTRATIVE = "Illustrative figures from the Spaarke model, not a forecast.";
export type WhatIfOutcome<T extends object = InvestorInputs> = { ok: true; card: WhatIfCard<T> } | { ok: false; reason: string };

function readFigures(keys: FigureKey[], a: InvestorInputs): (string | null)[] {
  const e: Engine = {};
  return keys.map((k) => {
    const v = FIGURES[k].read(a, e);
    return v === null || !Number.isFinite(v) ? "Not reached" : FIGURES[k].format(v);
  });
}

function changeRows(before: InvestorInputs, after: InvestorInputs): CardRow[] {
  const show = (key: InvestorKey, n: number) => {
    const f = FIELD.get(key);
    const v = Number.isInteger(n) ? n.toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    return f?.unit === "$K" ? `$${v}K` : f?.unit === "%" ? `${v}%` : f?.unit ? `${v} ${f.unit}` : v;
  };
  return (Object.keys(after) as InvestorKey[])
    .filter((k) => after[k] !== before[k])
    .map((k) => ({ label: FIELD.get(k)?.label ?? k, before: show(k, before[k]), after: show(k, after[k]) }));
}

/**
 * Apply one or two levers to a copy of the investor's scenario and run the
 * engine. `current` is their working copy (or the plan before their first
 * save); `plan` is the approved set. Never changes either.
 */
export function runWhatIf(changes: WhatIfChange[], current: InvestorInputs, plan: InvestorInputs): WhatIfOutcome {
  if (!Array.isArray(changes) || changes.length === 0) return { ok: false, reason: "Name a change to make." };
  if (changes.length > 2) return { ok: false, reason: "Two changes at most in one answer. The Guided walkthrough builds a full scenario, or set each one in the Scenario Lab." };
  let next = { ...current };
  const figures: FigureKey[] = [];
  // The fee is set through the transferable spend at the final discount, so it goes last.
  const ordered = [...changes].sort((x, y) => Number(x?.lever === "service-fee") - Number(y?.lever === "service-fee"));
  for (const c of ordered) {
    const def = (LEVERS as Record<string, LeverDef>)[c?.lever];
    if (!def) return { ok: false, reason: "That is not a change the assistant can model. The Scenario Lab has every assumption." };
    const r = def.apply(c, { current: next, plan });
    if (!r.ok) return r;
    next = { ...next, ...r.patch };
    for (const f of def.figures) if (!figures.includes(f)) figures.push(f);
  }
  try {
    validate(next);
  } catch (err) {
    return { ok: false, reason: `Those values conflict in the model (${(err as Error).message.toLowerCase()}). Try a smaller change, or adjust it in the Scenario Lab.` };
  }
  const rows = changeRows(current, next);
  if (rows.length === 0) return { ok: false, reason: "That is already the value in this scenario, so nothing changes." };
  const shown = figures.slice(0, 5);
  const before = readFigures(shown, current);
  const after = readFigures(shown, next);
  const first = (LEVERS as Record<string, LeverDef>)[changes[0].lever];
  const patch = Object.fromEntries((Object.keys(next) as InvestorKey[]).filter((k) => next[k] !== current[k]).map((k) => [k, next[k]]));
  return {
    ok: true,
    card: {
      kind: "what-if",
      title: "What if",
      changes: rows,
      figures: shown.map((k, i) => ({ label: FIGURES[k].label, before: before[i] ?? "", after: after[i] ?? "" })),
      view: first.view,
      patch: patch as Partial<InvestorInputs>,
    },
  };
}

const CURRENT: FigureKey[] = ["firms5", "revenue5", "operating5", "financing", "fee", "savings"];

/** Headline figures for comparing two scenarios in the lab (FR-41); null when the inputs conflict. */
export function headlineFigures(a: InvestorInputs): { key: FigureKey; label: string; value: string }[] | null {
  try {
    validate(a);
  } catch {
    return null;
  }
  const values = readFigures(CURRENT, a);
  return CURRENT.map((k, i) => ({ key: k, label: FIGURES[k].label, value: values[i] ?? "" }));
}

/** The investor's own scenario's headline figures; nothing changes. */
export function currentFigures(current: InvestorInputs): WhatIfOutcome {
  try {
    validate(current);
  } catch {
    return { ok: false, reason: "Your scenario has values that conflict; open the Scenario Lab to fix them." };
  }
  const values = readFigures(CURRENT, current);
  return {
    ok: true,
    card: { kind: "current", title: "Your scenario", changes: [], figures: CURRENT.map((k, i) => ({ label: FIGURES[k].label, after: values[i] ?? "" })), view: "network" },
  };
}

/** The lab's funding sensitivities for the investor's scenario, largest effect first. */
export function fundingRisks(current: InvestorInputs): WhatIfOutcome {
  try {
    validate(current);
  } catch {
    return { ok: false, reason: "Your scenario has values that conflict; open the Scenario Lab to fix them." };
  }
  const rows = sensitivities(current)
    .slice()
    .sort((x, y) => y.delta - x.delta)
    .map((r) => ({ label: r.label, after: `${r.delta >= 0 ? "+" : "-"}${millions(Math.abs(r.delta))}` }));
  return { ok: true, card: { kind: "risks", title: "What moves the 24-month financing most", changes: [], figures: rows, view: "sensitivity" } };
}

export type Approach = "conservative" | "base" | "accelerated";

/** An approved starting point (the Walkthrough's approaches) against the investor's scenario. */
export function approachCase(approach: Approach, current: InvestorInputs, plan: InvestorInputs, presets: { id: string; inputs: Partial<InvestorInputs> }[] = []): WhatIfOutcome {
  const preset = approach === "base" ? { inputs: {} } : presets.find((p) => p.id === approach);
  if (!preset) return { ok: false, reason: `Spaarke has not published a ${approach} case yet. The Standard case is the plan; the Guided walkthrough will offer the others once they are set.` };
  const next = { ...plan, ...preset.inputs };
  const keys: FigureKey[] = ["firms5", "revenue5", "operating5", "financing", "fee"];
  const before = readFigures(keys, current);
  const after = readFigures(keys, next);
  return {
    ok: true,
    card: {
      kind: "approach",
      title: `The ${approach} case`,
      changes: [],
      figures: keys.map((k, i) => ({ label: FIGURES[k].label, before: before[i] ?? "", after: after[i] ?? "" })),
      view: "network",
      patch: Object.fromEntries((Object.keys(next) as InvestorKey[]).filter((k) => next[k] !== current[k]).map((k) => [k, next[k]])) as Partial<InvestorInputs>,
    },
  };
}

/** The card as text: the tool result the model reads, and what the connector returns. */
export function cardText(card: WhatIfCard<object>): string {
  const lines = [card.title];
  if (card.changes.length) {
    lines.push("Changed assumptions:");
    for (const r of card.changes) lines.push(`- ${r.label}: ${r.before} -> ${r.after}`);
  }
  lines.push(card.kind === "what-if" || card.kind === "approach" ? "Figures (your scenario -> with the change):" : "Figures:");
  for (const r of card.figures) lines.push(`- ${r.label}: ${r.before !== undefined ? `${r.before} -> ` : ""}${r.after}`);
  lines.push(`Lab view: ${viewTitle(card.view)}.`, ILLUSTRATIVE);
  return lines.join("\n");
}


