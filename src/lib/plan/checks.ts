/**
 * Reconciliation checks (BP-01 FR-56, task 048). They are results: a failing
 * check is reported, and nothing is adjusted to make it pass. Tolerance is
 * $0.01 (CHECK_TOLERANCE_K).
 */
import { network, type InvestorInputs } from "@/lib/scenario/investor";
import type { MonthlyStatements, ScheduleRun } from "./statements";
import { ACCOUNTS, CHECK_TOLERANCE_K, HORIZON_MONTHS, isCommercial, type AccountId, type CheckId, type PlanInputs, type ReconciliationCheck, type Series } from "./types";
import { openingGap } from "./validate";

const DEF = new Map<string, (typeof ACCOUNTS)[number]>(ACCOUNTS.map((a) => [a.id, a]));

function compare(id: CheckId, diffs: Series, note?: string): ReconciliationCheck {
  const failingMonths = diffs.flatMap((d, i) => (Number.isFinite(d) && Math.abs(d) <= CHECK_TOLERANCE_K ? [] : [i + 1]));
  const maxDiff = diffs.reduce((m, d) => (Number.isFinite(d) ? Math.max(m, Math.abs(d)) : Infinity), 0);
  return { id, status: failingMonths.length ? "fail" : "pass", maxDiff, failingMonths, ...(note ? { note } : {}) };
}

const skip = (id: CheckId, note: string): ReconciliationCheck => ({ id, status: "skip", maxDiff: 0, failingMonths: [], note });
const months = Array.from({ length: HORIZON_MONTHS }, (_, i) => i);

/** True when the operating inputs are those the legacy network() reads. */
const legacyOperating = (inputs: PlanInputs) => inputs.operating.launches.mode === "annual" && inputs.operating.cohortOverrides.length === 0;

export function runChecks(inputs: PlanInputs, run: ScheduleRun, st: MonthlyStatements): ReconciliationCheck[] {
  const a = st.accounts;
  const v = (id: AccountId) => a[id];
  const checks: ReconciliationCheck[] = [];

  checks.push(compare("bs-balance", months.map((i) => v("bs.totalAssets")[i] - v("bs.totalLiabilitiesEquity")[i])));

  const openingCash = inputs.openingBalances?.cash ?? 0;
  checks.push(
    compare(
      "cash-rollforward",
      months.map((i) => (i === 0 ? openingCash : v("bs.cash")[i - 1]) + v("cf.operating")[i] + v("cf.investing")[i] + v("cf.financing")[i] - v("bs.cash")[i]),
    ),
  );

  checks.push(compare("cfo-direct-indirect", months.map((i) => v("cf.operating")[i] - v("cf.ind.operating")[i])));

  // EBITDA against the legacy operating contribution: every difference must
  // be the central budget's, since revenue, delivery and launch come from the
  // same kernel.
  if (isCommercial(inputs)) {
    // Commercial mode has no legacy contribution; its revenue and delivery match the investor-v5 network (tested in commercial.test.ts).
    checks.push(skip("ebitda-legacy", "A commercial-mode plan runs on the investor-v5 providers; the legacy contribution does not apply."));
  } else if (!legacyOperating(inputs)) {
    checks.push(skip("ebitda-legacy", "Launches or cohorts are scheduled beyond the legacy inputs; the legacy contribution does not apply."));
  } else {
    const n = network(run.drivers as InvestorInputs).rows; // a legacy-mode run's drivers are the full v4 inputs
    const central = (i: number) =>
      (["pl.central.aggregate", "pl.central.payroll", "pl.central.burden", "pl.central.nonpayroll", "pl.central.growth", "pl.central.adjustment"] as AccountId[]).reduce((s, id) => s + v(id)[i], 0);
    const detailed = inputs.centralBudget.mode === "detailed";
    checks.push(
      compare(
        "ebitda-legacy",
        months.map((i) => v("pl.ebitda")[i] - (n[i].operating + n[i].central - central(i))),
        detailed ? "The detailed budget times central cost differently from the legacy annual totals; EBITDA differs from the legacy contribution by exactly that central difference." : undefined,
      ),
    );
  }

  if (!inputs.openingBalances) checks.push(skip("opening-balance", "No opening balances: the plan starts from zero until finance supplies them."));
  else checks.push(compare("opening-balance", [openingGap(inputs.openingBalances)], "Opening assets less opening liabilities and equity."));

  // Roll-forwards the schedules must respect: receivables and debt.
  // Opening receivables are collected in month 1, so receivables are revenue less collections to date.
  const op = run.operating;
  // In commercial mode receivables are what was billed and not collected; in legacy mode billed equals earned.
  let ar = 0;
  const arDiff = months.map((i) => (ar += (op[i].billing?.billed ?? op[i].revenue) - op[i].collected) - v("bs.ar")[i]);
  // Debt: the opening plus draws (inflows) plus repayments (outflows, negative).
  let debt = inputs.openingBalances?.debt ?? 0;
  const debtDiff = months.map((i) => (debt += v("cf.debtDraw")[i] + v("cf.debtRepay")[i]) - v("bs.debt")[i]);
  // Contract balances (BP-02 task 084): each month, earned less billed to date equals contract assets less
  // contract liabilities, and legacy mode carries none. No plug: both come from the billing schedule.
  let earnedLessBilled = 0;
  checks.push(
    compare(
      "contract-balances",
      months.map((i) => (earnedLessBilled += op[i].revenue - (op[i].billing?.billed ?? op[i].revenue)) - (v("bs.contractAssets")[i] - v("bs.contractLiabilities")[i])),
      "Earned less billed to date equals contract assets less contract liabilities.",
    ),
  );
  checks.push(compare("schedule-rollforward", months.map((i) => Math.max(Math.abs(arDiff[i]), Math.abs(debtDiff[i]))), "Receivables and debt roll forward from their openings."));

  // No line posts to a subtotal, a bridge account, or the wrong statement.
  const bad = Object.values(run.results).flatMap((r) => [
    ...(r?.lines ?? []).filter((l) => !DEF.has(l.account) || "subtotal" in DEF.get(l.account)! || "bridge" in DEF.get(l.account)! || DEF.get(l.account)!.statement === "bs"),
    ...(r?.balances ?? []).filter((b) => !DEF.has(b.account) || DEF.get(b.account)!.statement !== "bs" || "subtotal" in DEF.get(b.account)! || b.account === "bs.cash" || b.account === "bs.retained"),
  ]);
  checks.push(
    bad.length
      ? { id: "no-subtotal-postings", status: "fail", maxDiff: 0, failingMonths: [], note: `Lines posted where only the engine may: ${bad.map((l) => l.id).join(", ")}` }
      : { id: "no-subtotal-postings", status: "pass", maxDiff: 0, failingMonths: [] },
  );
  return checks;
}
