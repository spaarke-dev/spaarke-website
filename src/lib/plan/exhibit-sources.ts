/**
 * Sources for shared library exhibits from a plan result (BP-03 task 013).
 *
 * The plan is one surface of the shared financial report library: its
 * figures reach exhibits through these adapters, which select from the
 * plan's own statements and operating months. Revenue comes from the income
 * statement's annual external revenue; counts come from the operating
 * months (launches added within each year, live cohorts at year end).
 */
import type { NetworkAnnualSource } from "@/lib/reports/exhibits/network-annual-revenue";
import type { PlanResult } from "./types";

export function planNetworkSource(result: Pick<PlanResult, "statements" | "operating">): NetworkAnnualSource {
  const years = result.statements.years;
  return {
    network: {
      annual: years.slice(0, 5).map((y, i) => {
        const months = result.operating.slice(i * 12, i * 12 + 12);
        return {
          revenue: y.values["pl.revenue.external"],
          live: months[months.length - 1]?.active ?? 0,
          launches: months.reduce((s, m) => s + m.launched, 0),
        };
      }),
    },
  };
}

/** Plan report tables that are the detailed variant of a shared exhibit. */
export const EXHIBIT_BINDINGS: Readonly<Record<string, string>> = {
  "summary-annual": "network.annual-revenue",
};