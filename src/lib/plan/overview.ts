/**
 * The Overview's figures (BP-01 FR-61, U1), read from one plan result. Pure,
 * so the same numbers appear on screen, in reports and in exports.
 */
import type { AccountId, PlanInputs, PlanResult, StatementPeriod } from "./types";

export type PlanView = Omit<PlanResult, "schedules">;

/** Plain names for the reconciliation checks, on screen and in reports. */
export const CHECK_LABELS: Record<string, string> = {
  "bs-balance": "Balance sheet balances",
  "cash-rollforward": "Cash rolls forward",
  "cfo-direct-indirect": "Direct and indirect operating cash agree",
  "ebitda-legacy": "EBITDA reconciles to the legacy contribution",
  "opening-balance": "Opening balances tie",
  "schedule-rollforward": "Receivables and debt roll forward",
  "contract-balances": "Contract assets and liabilities roll forward",
  "no-subtotal-postings": "No postings to totals",
};

const CENTRAL: AccountId[] = ["pl.central.aggregate", "pl.central.payroll", "pl.central.burden", "pl.central.nonpayroll", "pl.central.growth", "pl.central.adjustment"];

export const centralOf = (p: StatementPeriod) => CENTRAL.reduce((s, id) => s + p.values[id], 0);

/** "Year 1" to "Year 5", or fiscal years when the plan has a start month. */
export function yearLabels(fiscalStart: string | null): string[] {
  if (!fiscalStart) return [1, 2, 3, 4, 5].map((y) => `Year ${y}`);
  const [y, m] = fiscalStart.split("-").map(Number);
  // A fiscal year is named for the calendar year it ends in.
  const end = m === 1 ? y : y + 1;
  return [0, 1, 2, 3, 4].map((i) => `FY${end + i}`);
}

export type Overview = {
  year5Revenue: number;
  year5Ebitda: number;
  central24: number;
  financing: { included: number; proposed: boolean; events: number };
  annual: { label: string; revenue: number; ebitda: number; netIncome: number; closingCash: number }[];
  shortfall: { firstMonth: number; year: number; restoreZero: number; restoreReserve: number } | null;
  failedChecks: string[];
};

export function overview(inputs: PlanInputs, result: PlanView): Overview {
  const years = result.statements.years;
  const labels = yearLabels(inputs.fiscalStart);
  const included = inputs.financing.events.filter((e) => e.included && e.month <= 60);
  const f = result.funding;
  return {
    year5Revenue: years[4].values["pl.revenue.external"],
    year5Ebitda: years[4].values["pl.ebitda"],
    central24: centralOf(years[0]) + centralOf(years[1]),
    financing: { included: included.reduce((s, e) => s + e.proceeds, 0), proposed: included.some((e) => e.status === "proposed"), events: included.length },
    annual: years.map((y, i) => ({
      label: labels[i],
      revenue: y.values["pl.revenue.external"],
      ebitda: y.values["pl.ebitda"],
      netIncome: y.values["pl.netIncome"],
      closingCash: y.values["bs.cash"],
    })),
    shortfall:
      f.firstBreachMonth === null
        ? null
        : { firstMonth: f.firstBreachMonth, year: Math.ceil(f.firstBreachMonth / 12), restoreZero: f.restoreZero, restoreReserve: f.restoreReserve },
    failedChecks: result.checks.filter((c) => c.status === "fail").map((c) => c.id),
  };
}
