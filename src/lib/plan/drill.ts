/**
 * Statement drill-down and disclosure (BP-01 FR-56, FR-61; task 053). Every
 * statement line is either posted by schedule lines, which the drill-down
 * lists with their sources, or computed by the statement engine from other
 * lines, which it names. Nothing is entered by hand, so there is nothing
 * else for a line to be.
 */

import { signOf } from "./lines";
import { ASSETS, CF_SECTIONS, CLAIMS, type ScheduleRun } from "./statements";
import { ACCOUNTS, type AccountId, type PlanInputs, type ScheduleId, type Series, type SourceRef } from "./types";

export const SCHEDULE_NAMES: Record<ScheduleId, string> = {
  operating: "Network",
  workforce: "Workforce",
  expenses: "Central budget",
  workingCapital: "Working capital",
  capex: "Capex",
  tax: "Tax",
  financing: "Financing",
};

const DEF = new Map<string, (typeof ACCOUNTS)[number]>(ACCOUNTS.map((a) => [a.id, a]));
const statementOf = (id: AccountId) => DEF.get(id)!.statement;

/**
 * A statement value as shown: P&L costs are stored positive and shown as
 * deductions; cash flow and balance sheet values are stored with their sign.
 */
export const displayValue = (id: AccountId, stored: number): number => (statementOf(id) === "pl" ? signOf(id) * stored : stored);

export type DrillLine = { schedule: ScheduleId; id: string; label: string; values: Series; source: SourceRef };

export type Drill =
  | { kind: "posted"; account: AccountId; lines: DrillLine[] }
  | { kind: "computed"; account: AccountId; formula: string; parts: AccountId[] };

const PL = ACCOUNTS.filter((a) => a.statement === "pl").map((a) => a.id as AccountId);

function computed(account: AccountId): { formula: string; parts: AccountId[] } | null {
  const d = DEF.get(account)!;
  if (d.statement === "pl" && "subtotal" in d) {
    const parts = PL.slice(0, PL.indexOf(account)).filter((x) => !("subtotal" in DEF.get(x)!));
    return { formula: "Revenue less every cost above it", parts };
  }
  if (account in CF_SECTIONS) return { formula: "The sum of the lines in its section", parts: CF_SECTIONS[account as keyof typeof CF_SECTIONS] };
  switch (account) {
    case "cf.netChange":
      return { formula: "Operating, investing and financing cash together", parts: ["cf.operating", "cf.investing", "cf.financing"] };
    case "bs.cash":
      return { formula: "Opening cash plus each month's net change in cash", parts: ["cf.netChange"] };
    case "bs.retained":
      return { formula: "Opening retained earnings plus net income, less distributions", parts: ["pl.netIncome", "cf.distributions"] };
    case "bs.totalAssets":
      return { formula: "The sum of the assets", parts: ASSETS };
    case "bs.totalLiabilitiesEquity":
      return { formula: "The sum of liabilities and equity", parts: CLAIMS };
    case "cf.ind.netIncome":
      return { formula: "Net income from the income statement", parts: ["pl.netIncome"] };
    case "cf.ind.da":
      return { formula: "Depreciation, which uses no cash", parts: ["pl.da"] };
    case "cf.ind.ar":
      return { formula: "The decrease in receivables over the month", parts: ["bs.ar"] };
    case "cf.ind.contractAssets":
      return { formula: "The decrease in contract assets (earned, not yet billed) over the month", parts: ["bs.contractAssets"] };
    case "cf.ind.contractLiabilities":
      return { formula: "The increase in contract liabilities (billed in advance) over the month", parts: ["bs.contractLiabilities"] };
    case "cf.ind.otherWC":
      return { formula: "The decrease in other working capital over the month", parts: ["bs.otherWC"] };
    case "cf.ind.ap":
      return { formula: "The increase in payables over the month", parts: ["bs.ap"] };
    case "cf.ind.accruals":
      return { formula: "The increase in accrued tax and interest over the month", parts: ["bs.taxPayable", "bs.interestPayable"] };
    case "cf.ind.debtFees":
      return { formula: "Fees expensed in the income statement but paid in financing", parts: ["pl.interest", "pl.issuance", "cf.issuanceCosts"] };
    case "cf.ind.operating":
      return { formula: "Net income adjusted for noncash items and working capital; it must equal cash from operations", parts: ["cf.ind.netIncome", "cf.ind.da", "cf.ind.ar", "cf.ind.contractAssets", "cf.ind.contractLiabilities", "cf.ind.otherWC", "cf.ind.ap", "cf.ind.accruals", "cf.ind.debtFees", "cf.operating"] };
  }
  return null;
}

/** What is behind one statement line, from the same schedule run that built it. */
export function drillDown(run: ScheduleRun, account: AccountId): Drill {
  const c = computed(account);
  if (c) return { kind: "computed", account, ...c };
  const balance = statementOf(account) === "bs";
  const sign = signOf(account);
  const lines: DrillLine[] = [];
  for (const [schedule, result] of Object.entries(run.results) as [ScheduleId, ScheduleRun["results"][ScheduleId]][]) {
    if (!result) continue;
    for (const l of balance ? result.balances : result.lines) {
      if (l.account !== account) continue;
      lines.push({ schedule, id: l.id, label: l.label, values: l.values.map((v) => sign * v), source: l.source });
    }
  }
  return { kind: "posted", account, lines };
}

export type Unconfirmed = { account: AccountId; reason: string };

/**
 * Lines whose inputs are not confirmed yet (D&A, interest, tax). Net income
 * is not approved net income until they are; the statements say so.
 */
export function unconfirmedLines(inputs: PlanInputs): Unconfirmed[] {
  const out: Unconfirmed[] = [];
  if (!inputs.capex.policyApproved) out.push({ account: "pl.da", reason: "No capitalization policy is approved, so depreciation is not final." });
  const debt = inputs.financing.events.filter((e) => e.included && e.instrument === "debt");
  if (debt.some((e) => e.status === "proposed") || (inputs.openingBalances?.debt ?? 0) > 0) {
    out.push({ account: "pl.interest", reason: "Debt terms are proposed, or opening debt has no terms in the plan." });
  }
  if (!inputs.tax.reviewed) out.push({ account: "pl.tax", reason: "Finance has not reviewed the tax approach." });
  if (out.length) out.push({ account: "pl.netIncome", reason: "Not approved net income until the marked lines are confirmed." });
  return out;
}
