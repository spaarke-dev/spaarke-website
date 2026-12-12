/**
 * The report catalogue (BP-01 FR-58; task 056). Every report is a set of
 * plain tables read from one result set (results.ts), so the CSV, the
 * workbook (task 057) and the printed report (task 058) show the same
 * figures. Pure: nothing is recalculated here.
 *
 * Amounts are USD thousands in the statement sign convention: costs and
 * cash outflows negative. Monthly tables have 60 month columns, and
 * statements add the five annual totals.
 */
import { assumptionGroups } from "@/components/plan/assumptions/groups";
import { MEASURES } from "./compare";
import { displayValue, unconfirmedLines } from "./drill";
import { getAt, missingForApproval } from "./edit";
import { CHECK_LABELS, overview } from "./overview";
import { periodLabels } from "./periods";
import type { PlanResultSet } from "./results";
import { planAssurance } from "./assurance";
import { commercialTerms } from "./commercial";
import { ACCOUNTS, accountsFor, isCommercial, type AccountId, type OperatingMonth, type ScheduleLine, type Series, type Statement } from "./types";
import { feeBridge } from "@/lib/scenario/commercial/fees";

export type Cell = string | number | null;
export type ReportTable = { id: string; title: string; columns: string[]; rows: Cell[][]; note?: string };
export type Report = { id: ReportId; title: string; description: string; tables: ReportTable[] };

export const REPORT_CATALOGUE = [
  { id: "summary", title: "Executive summary", description: "The plan's identity, headline figures, annual summary and open points." },
  { id: "assumptions", title: "Assumptions register", description: "Every assumption with its value, the full input snapshot and the scenarios' changes." },
  { id: "schedules", title: "Schedules", description: "The network, workforce, expense, working capital, capex, tax and financing schedules by month." },
  { id: "statements", title: "Financial statements", description: "Income statement, balance sheet and cash flow by month, with annual totals." },
  { id: "funding", title: "Funding", description: "Funding measures, cash by month, funding events and sensitivities." },
  { id: "comparison", title: "Scenario comparison", description: "The scenarios side by side and the bridge from the locked reference." },
  { id: "checks", title: "Checks and warnings", description: "The reconciliation checks and the planning warnings." },
  { id: "approval", title: "Approval status", description: "Status, authors and what approval still needs." },
] as const;
export type ReportId = (typeof REPORT_CATALOGUE)[number]["id"];

const LABEL = new Map<string, string>(ACCOUNTS.map((a) => [a.id, a.label]));
/** Table ids are lowercase words joined by hyphens, as the export route accepts. */
const kebab = (id: string) => id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const total = (xs: readonly number[]) => xs.reduce((s, v) => s + v, 0);
const months = (set: PlanResultSet) => periodLabels("month", set.inputs.fiscalStart);
const years = (set: PlanResultSet) => periodLabels("year", set.inputs.fiscalStart);
const yesNo = (b: boolean) => (b ? "Yes" : "No");
const SCHEDULE_TITLES: Record<string, string> = {
  operating: "Network",
  workforce: "Workforce",
  expenses: "Central expenses",
  workingCapital: "Working capital",
  capex: "Capex",
  tax: "Tax",
  financing: "Financing",
};

export function buildReport(set: PlanResultSet, id: ReportId): Report {
  const meta = REPORT_CATALOGUE.find((r) => r.id === id)!;
  const tables = BUILDERS[id](set);
  return { id, title: meta.title, description: meta.description, tables };
}

export function buildReports(set: PlanResultSet): Report[] {
  return REPORT_CATALOGUE.map((r) => buildReport(set, r.id));
}

/** The one table with this id, across the catalogue. */
export function findTable(set: PlanResultSet, tableId: string): ReportTable | null {
  for (const r of REPORT_CATALOGUE) {
    if (!tableId.startsWith(PREFIX[r.id])) continue;
    const t = BUILDERS[r.id](set).find((x) => x.id === tableId);
    if (t) return t;
  }
  return null;
}

const PREFIX: Record<ReportId, string> = {
  summary: "summary-",
  assumptions: "assumptions-",
  schedules: "schedule-",
  statements: "statement-",
  funding: "funding-",
  comparison: "comparison-",
  checks: "checks-",
  approval: "approval-",
};

const BUILDERS: Record<ReportId, (set: PlanResultSet) => ReportTable[]> = {
  summary: (set) => {
    const o = overview(set.inputs, set.result);
    const f = set.result.funding;
    const notes: Cell[][] = [];
    if (o.shortfall) notes.push([`Cash falls below zero in month ${o.shortfall.firstMonth}; the funding schedule leaves a gap, shown and not filled.`]);
    for (const c of o.failedChecks) notes.push([`Check failing: ${CHECK_LABELS[c] ?? c}. Treat the figures as unreliable until it passes.`]);
    for (const u of unconfirmedLines(set.inputs)) notes.push([`${LABEL.get(u.account) ?? u.account}: ${u.reason}`]);
    for (const r of missingForApproval(set.inputs)) notes.push([`Needed for approval: ${r.message}`]);
    if (o.financing.proposed) notes.push(["The funding in cash includes proposed events."]);
    if (f.legacyEstimate !== null) notes.push(["The historical planning estimate is a comparison only, not an approved raise."]);
    return [
      {
        id: "summary-about",
        title: "About this report",
        columns: ["Item", "Value"],
        rows: [
          ["Plan", set.plan.name],
          ["Version", set.plan.version],
          ["Status", set.plan.locked ? "Locked reference" : set.plan.status],
          ["Scenario", set.scenario?.label ?? "Base"],
          ["Units", "USD thousands; costs and cash outflows negative"],
          ["Input hash", set.plan.inputHash],
          ["Result hash", set.resultHash],
          ["Plan engine", set.result.engineVersion],
          ["Operating engine", set.result.operatingEngineVersion],
          ["Seed", set.plan.seed.kind === "reference" ? `Reference ${set.plan.seed.id} ${set.plan.seed.version}` : set.plan.seed.kind === "assumption-set" ? `Assumption set ${set.plan.seed.program} ${set.plan.seed.version}` : set.plan.seed.kind],
          ["Generated", set.generatedAt],
        ],
      },
      { id: "summary-headlines", title: "Headline figures", columns: ["Measure", "Value"], rows: [...MEASURES.map((m) => [m.label, m.value(set.result)]), ["Funding in cash", o.financing.included], ["Central budget, first 24 months", o.central24]] },
      { id: "summary-annual", title: "Annual summary", columns: ["Year", "Revenue", "EBITDA", "Net income", "Closing cash"], rows: o.annual.map((y) => [y.label, y.revenue, y.ebitda, y.netIncome, y.closingCash]) },
      { id: "summary-notes", title: "Open points", columns: ["Note"], rows: notes.length ? notes : [["None."]] },
    ];
  },

  assumptions: (set) => {
    const rows: Cell[][] = [];
    for (const g of assumptionGroups(set.inputs)) {
      for (const f of g.fields) {
        const v = getAt(set.inputs, f.path);
        const shown =
          v === undefined || v === null
            ? "Not set"
            : f.kind === "boolean"
              ? yesNo(Boolean(v))
              : f.kind === "select"
                ? (f.options?.find((o) => o.value === String(v))?.label ?? String(v))
                : Array.isArray(v)
                  ? v.join(", ")
                  : (v as string | number);
        rows.push([g.title, f.label, shown, f.unit ?? "", f.path]);
      }
    }
    const scenarioRows: Cell[][] = [];
    for (const s of set.plan.scenarios) {
      const entries = Object.entries(s.drivers);
      if (!entries.length) scenarioRows.push([s.label, s.kind, "No changes", null]);
      for (const [k, v] of entries) scenarioRows.push([s.label, s.kind, k, v as number]);
    }
    return [
      { id: "assumptions-register", title: "Assumptions register", columns: ["Group", "Assumption", "Value", "Unit", "Input"], rows },
      { id: "assumptions-snapshot", title: "Input snapshot", columns: ["Input", "Value"], rows: flatten(set.inputs), note: "Every saved input, as the engine read it." },
      { id: "assumptions-scenarios", title: "Scenario changes", columns: ["Scenario", "Kind", "Driver", "Value"], rows: scenarioRows },
    ];
  },

  schedules: (set) => {
    const m = months(set);
    const out: ReportTable[] = [];
    const ops = set.result.operating;
    const opRows: [string, (i: number) => number][] = [
      ["Launches", (i) => ops[i].launched],
      ["Live cohorts", (i) => ops[i].active],
      ["Cohorts at full scope", (i) => ops[i].fullScope],
      ["Contracted fees, annualized", (i) => ops[i].contractedFees],
      ["Activated fees, annualized", (i) => ops[i].activatedFees],
      ["Revenue", (i) => ops[i].revenue],
      ["Collected", (i) => ops[i].collected],
      ["Delivery: personnel", (i) => ops[i].delivery.personnel],
      ["Delivery: technology", (i) => ops[i].delivery.technology],
      ["Delivery: other", (i) => ops[i].delivery.other],
      ["Launch: setup", (i) => ops[i].launchExpense.setup],
      ["Launch: transition", (i) => ops[i].launchExpense.transition],
      ["Launch: migration", (i) => ops[i].launchExpense.migration],
    ];
    out.push({ id: "schedule-network-months", title: "Network operating months", columns: ["Line", ...m], rows: opRows.map(([l, f]) => [l, ...ops.map((_, i) => f(i))]), note: "Fees and costs as positive amounts; counts are cohorts." });
    if (isCommercial(set.inputs)) out.push(...commercialTables(set, m));
    for (const [id, sch] of Object.entries(set.result.schedules)) {
      if (!sch) continue;
      const title = SCHEDULE_TITLES[id] ?? id;
      const key = kebab(id);
      if (sch.lines.length) {
        out.push({
          id: `schedule-${key}`,
          title: `${title} schedule`,
          columns: ["Line", "Posts to", "Source", ...m, "Total"],
          rows: sch.lines.map((l: ScheduleLine) => [l.label, LABEL.get(l.account) ?? l.account, `${l.source.kind}: ${l.source.path}`, ...l.values, total(l.values)]),
          note: "Posted amounts in the account's direction: a cost or outflow is positive.",
        });
      }
      if (sch.balances.length) {
        out.push({ id: `schedule-${key}-balances`, title: `${title} balances`, columns: ["Balance", "Account", ...m], rows: sch.balances.map((l) => [l.label, LABEL.get(l.account) ?? l.account, ...l.values]) });
      }
      if (sch.metrics && Object.keys(sch.metrics).length) {
        out.push({ id: `schedule-${key}-metrics`, title: `${title} counts`, columns: ["Measure", ...m], rows: Object.entries(sch.metrics).map(([k, v]: [string, Series]) => [k, ...v]) });
      }
    }
    return out;
  },

  statements: (set) => (["pl", "bs", "cf"] as Statement[]).map((st) => statementTable(set, st)),

  funding: (set) => {
    const f = set.result.funding;
    const m = months(set);
    return [
      {
        id: "funding-measures",
        title: "Funding measures",
        columns: ["Measure", "Value"],
        rows: [
          ["24-month requirement, with reserve", f.requirement24],
          ["60-month requirement, with reserve", f.requirement60],
          ["Reserve target", f.reserveTarget],
          ["Peak deficit before funding", f.peakDeficit],
          ["Lowest cash", f.troughCash],
          ["Month of lowest cash", f.troughMonth],
          ["First month below zero", f.firstBreachMonth ?? "Never"],
          ["Still to fund to stay above zero", f.restoreZero],
          ["Still to fund to keep the reserve", f.restoreReserve],
          ...(f.minimumCash !== undefined
            ? ([
                ["Minimum cash balance", f.minimumCash],
                ["Still to fund to keep the minimum", f.restoreMinimum ?? 0],
              ] as Cell[][])
            : []),
          ["Operating cash positive from month", f.sustainedPositiveCfoMonth ?? "Not within 60 months"],
          ["Historical planning estimate (comparison only)", f.legacyEstimate ?? "None"],
        ],
        note: "The reserve is a level held in cash, never spend. Gaps are shown, not filled.",
      },
      {
        id: "funding-monthly",
        title: "Cash by month",
        columns: ["Line", ...m],
        rows: [
          ["Cumulative cash before funding", ...f.preFinancingCumulative],
          ["Closing cash", ...f.cashAfterFunding],
          ["Reserve target", ...f.cashAfterFunding.map(() => f.reserveTarget)],
          ["Cash above the reserve", ...f.cashAfterFunding.map((c) => c - f.reserveTarget)],
        ],
      },
      {
        id: "funding-events",
        title: "Funding events",
        columns: ["Event", "Instrument", "Month", "Proceeds", "Issuance costs", "Status", "In cash", "Rate %", "Repayments"],
        rows: set.inputs.financing.events.map((e) => [e.label, e.instrument, e.month, e.proceeds, e.issuanceCosts, e.status, yesNo(e.included), e.instrument === "debt" ? (e.ratePct ?? 0) : null, (e.repayments ?? []).map((r) => `M${r.month}: ${r.amount}`).join("; ")]),
      },
      {
        id: "funding-sensitivities",
        title: "Sensitivities, changes from the plan",
        columns: ["Lever", "24-month requirement", "60-month requirement", "Lowest cash", "Still to fund for the reserve", "Note"],
        rows: set.sensitivities.map((s) => (s.result ? [s.label, s.result.delta24, s.result.delta60, s.result.deltaTrough, s.result.deltaRestore, s.note ?? ""] : [s.label, null, null, null, null, s.note ?? ""])),
      },
    ];
  },

  comparison: (set) => {
    const out: ReportTable[] = [
      {
        id: "comparison-scenarios",
        title: "Scenarios side by side",
        columns: ["Measure", ...set.scenarios.map((s) => s.scenario.label)],
        rows: MEASURES.map((m) => [m.label, ...set.scenarios.map((s) => m.value(s.result))]),
      },
    ];
    const ref = set.reference;
    if (ref) {
      out.push({
        id: "comparison-reference",
        title: "This plan against the reference",
        columns: ["Measure", "This plan", ref.name, "Difference"],
        rows: MEASURES.map((m) => [m.label, m.value(set.result), m.value(ref.result), m.value(set.result) - m.value(ref.result)]),
      });
      for (const { measure, bridge } of ref.bridges) {
        const label = MEASURES.find((x) => x.id === measure)!.label;
        out.push({
          id: `comparison-bridge-${kebab(measure)}`,
          title: `Variance bridge from the reference: ${label}`,
          columns: ["Step", "Change"],
          rows: [[ref.name, bridge.start], ...bridge.steps.map((s) => [s.with.length ? `${s.label} (with ${s.with.join(" and ").toLowerCase()})` : s.label, s.delta]), ["This plan", bridge.end]],
          note: "One group of inputs at a time, recalculated after each. Timing and driver changes, not causal attribution: another order would split the total differently.",
        });
      }
    }
    return out;
  },

  checks: (set) => [
    {
      id: "checks-reconciliation",
      title: "Reconciliation checks",
      columns: ["Check", "Status", "Largest difference", "Failing months", "Note"],
      rows: set.result.checks.map((c) => [CHECK_LABELS[c.id] ?? c.id, c.status, c.maxDiff, c.failingMonths.join(" "), c.note ?? ""]),
    },
    {
      id: "checks-warnings",
      title: "Planning warnings",
      columns: ["Code", "Warning", "Months"],
      rows: set.result.warnings.length ? set.result.warnings.map((w) => [w.code, w.message, (w.months ?? []).join(" ")]) : [["", "None.", ""]],
    },
  ],

  approval: (set) => {
    const p = set.plan;
    const failing = set.result.checks.filter((c) => c.status === "fail").length;
    return [
      {
        id: "approval-status",
        title: "Approval status",
        columns: ["Item", "Value"],
        rows: [
          ["Status", p.locked ? "Locked reference" : p.status],
          ["Version", p.version],
          ["Parent version", p.parentVersion ?? "None"],
          ["Created", `${p.createdAt} by ${p.createdBy}`],
          ["Last saved", `${p.updatedAt} by ${p.updatedBy}`],
          ["Submitted", p.submittedAt ? `${p.submittedAt} by ${p.submittedBy}` : "Not submitted"],
          ["Approved", p.approvedAt ? `${p.approvedAt} by ${p.approvedBy}` : "Not approved"],
          ...(p.rejectedBy ? [["Returned", `${p.rejectedAt} by ${p.rejectedBy}`] as Cell[], ["Reason given", p.rejectionReason ?? ""] as Cell[]] : []),
          ...(p.correctivePlan ? [["Corrective plan", p.correctivePlan] as Cell[]] : []),
          ["Failing checks", failing],
        ],
      },
      {
        id: "approval-requirements",
        title: "Needed before approval",
        columns: ["Requirement", "Status"],
        rows: [
          ...missingForApproval(set.inputs).map((r): Cell[] => [r.message, "Missing"]),
          ...unconfirmedLines(set.inputs).map((u): Cell[] => [`${LABEL.get(u.account) ?? u.account}: ${u.reason}`, "Unconfirmed"]),
          ...(failing ? [[`${failing} reconciliation ${failing === 1 ? "check fails" : "checks fail"}.`, "Failing"] as Cell[]] : []),
        ],
      },
    ];
  },
};

/**
 * Commercial mode (BP-02 task 086): earned fees by component, delivery cost
 * by line, billing and contract balances by month, and the year-one fee
 * bridge, all read from the same result as the statements.
 */
function commercialTables(set: PlanResultSet, m: string[]): ReportTable[] {
  const ops = set.result.operating;
  const fee = (f: (x: NonNullable<OperatingMonth["commercial"]>) => number) => ops.map((o) => (o.commercial ? f(o.commercial) : 0));
  const bill = (f: (x: NonNullable<OperatingMonth["billing"]>) => number) => ops.map((o) => (o.billing ? f(o.billing) : 0));
  const row = (label: string, values: number[], withTotal = true): Cell[] => [label, ...values, ...(withTotal ? [total(values)] : [])];
  const tables: ReportTable[] = [
    {
      id: "schedule-commercial-fees",
      title: "Commercial fees earned",
      columns: ["Line", ...m, "Total"],
      rows: [
        row("Base fee", fee((c) => c.fees.base)),
        row("Option fees", fee((c) => c.fees.options)),
        row("Volume above the included units", fee((c) => c.fees.overage)),
        row("Dedicated capacity", fee((c) => c.fees.dedicated)),
        row("Reimbursables", fee((c) => c.fees.reimbursables)),
        row("Credits (deducted)", fee((c) => c.fees.credits)),
        row("Earned revenue", fee((c) => c.fees.total)),
      ],
      note: "Earned as services are delivered, across every live Firm-MSO; credits are shown positive and deducted in earned revenue.",
    },
    {
      id: "schedule-commercial-costs",
      title: "Delivery cost by line",
      columns: ["Line", ...m, "Total"],
      rows: [
        row("Personnel", fee((c) => c.costs.personnel)),
        row("Technology", fee((c) => c.costs.technology)),
        row("Other", fee((c) => c.costs.other)),
        row("Dedicated capacity", fee((c) => c.costs.dedicated)),
        row("Assurance", fee((c) => c.costs.assurance)),
        row("Delivery cost", fee((c) => c.costs.total)),
      ],
      note: "Planned by line; cost never reads price.",
    },
    {
      id: "schedule-commercial-billing",
      title: "Billing and collection",
      columns: ["Line", ...m, "Total"],
      rows: [row("Billed", bill((b) => b.billed)), row("Collected", ops.map((o) => o.collected))],
      note: "Each fee component is invoiced on its own term; billing moves cash and contract balances, never earned revenue.",
    },
    {
      id: "schedule-commercial-billing-balances",
      title: "Contract balances",
      columns: ["Balance", ...m],
      rows: [row("Contract assets (earned, not yet billed)", bill((b) => b.contractAssets), false), row("Contract liabilities (billed in advance)", bill((b) => b.contractLiabilities), false)],
    },
  ];
  if (isCommercial(set.inputs)) {
    const b = feeBridge(commercialTerms(set.inputs.operating.drivers, set.inputs.commercial));
    tables.push({
      id: "schedule-commercial-fee-bridge",
      title: "Fee bridge, year one at full scope (analysis)",
      columns: ["Item", "USD thousands"],
      rows: [
        ["Base fee", b.base],
        ["Option fees", b.options],
        ["Volume above the included units", b.overage],
        ["Dedicated capacity", b.dedicated],
        ["Reimbursables", b.reimbursables],
        ["Credits (deducted)", b.credits],
        ["Contracted fee", b.total],
        ["Comparable baseline", b.comparableBaseline],
        ["VCP against the baseline", b.vcp],
        ["VCP, percent of the baseline", b.vcpPercent ?? "Not defined"],
      ],
      note: "One Firm-MSO in its first contract year. VCP is analysis, never revenue.",
    });
    // Release 2 (task 092): readiness gates and the productivity ledger.
    const as = planAssurance(set.inputs, ops);
    const l = as.ledger;
    tables.push(
      {
        id: "schedule-commercial-assurance",
        title: "Readiness gates",
        columns: ["Line", ...m],
        rows: [
          ["Live Firm-MSOs before readiness acceptance", ...as.notReady],
          ["Accepted, resource exit not yet reached", ...as.accepted],
          ["Past acceptance and the scheduled exit", ...as.retired],
          ["Floor top-up and assurance cost (in delivery cost)", ...as.floorAndAssurance],
        ],
        note: `Cost retires only after readiness acceptance (cohort month ${as.service.acceptanceMonth}) and the scheduled resource exit (cohort month ${as.service.scheduledExitMonth}), with capacity covering the contracted workload.${as.service.projected ? " Readiness is projected, not evidenced." : ""}${as.blockers.length ? ` ${as.blockers.join(" ")}` : ""}`,
      },
      {
        id: "schedule-commercial-productivity",
        title: "Productivity ledger, one process, annual (analysis)",
        columns: ["Measure", "Value"],
        rows: [
          ["Baseline human hours", l.hours.baseline],
          ["Actual human hours, including review", l.hours.actual],
          ["Released hours", l.hours.released],
          ["Retired hours: spend removed", l.allocation.retired],
          ["Unallocated hours", l.allocation.unallocated],
          ["Baseline labor cost, modeled (USD thousands)", l.modeled.baselineCost],
          ["Residual labor plus technology, modeled (USD thousands)", l.modeled.allocated],
          ["Modeled cost reduction, percent (not cash)", l.modeled.reductionPercent ?? "Not defined"],
          ["Projected cash savings after technology (USD thousands)", l.cash.net],
          ["Savings claim withheld for a quality or attorney-burden breach", l.cash.withheld ? "Yes" : "No"],
        ],
        note: "Released hours are allocated once. Cash counts only labor spend actually removed, net of technology cost. None of this is in the statements.",
      },
    );
  }
  return tables;
}

function statementTable(set: PlanResultSet, st: Statement): ReportTable {
  const titles: Record<Statement, string> = { pl: "Income statement", bs: "Balance sheet", cf: "Cash flow" };
  const res = set.result.statements;
  const rows = accountsFor(set.inputs).filter((a) => a.statement === st).map((a) => {
    const id = a.id as AccountId;
    return [a.label, id, ...res.months.map((p) => displayValue(id, p.values[id])), ...res.years.map((p) => displayValue(id, p.values[id]))];
  });
  return {
    id: `statement-${st}`,
    title: titles[st],
    columns: ["Line", "Account", ...months(set), ...years(set)],
    rows,
    note: st === "bs" ? "Balances at the end of each month and year." : "Flows for each month and year.",
  };
}

/** Every leaf of the inputs as path and value, arrays by index. */
function flatten(value: unknown, path = ""): Cell[][] {
  if (value === null || value === undefined) return [[path, null]];
  if (Array.isArray(value)) {
    if (!value.length) return [[path, "(none)"]];
    return value.flatMap((v, i) => flatten(v, path ? `${path}.${i}` : String(i)));
  }
  if (typeof value === "object") return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => flatten(v, path ? `${path}.${k}` : k));
  return [[path, typeof value === "boolean" ? yesNo(value) : (value as string | number)]];
}
