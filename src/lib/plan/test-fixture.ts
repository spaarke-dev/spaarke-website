/**
 * A synthetic management plan for tests. Every figure is invented and is not
 * an approved assumption, salary or reference value, none of which enter git.
 */
import { fixture as drivers } from "@/lib/scenario/test-fixture";
import { HORIZON_MONTHS, PLAN_SCHEMA_VERSION, type PlanInputsV1, type PlanScenario } from "./types";

export const planFixture: PlanInputsV1 = {
  schemaVersion: PLAN_SCHEMA_VERSION,
  currency: "USD",
  unit: "USD_K",
  horizonMonths: HORIZON_MONTHS,
  fiscalStart: null,
  operating: {
    drivers,
    launches: { mode: "annual" },
    cohortOverrides: [],
    deliverySplit: { personnel: 60, technology: 25, other: 15 },
  },
  centralBudget: {
    mode: "detailed",
    burdenPct: 18,
    roles: [
      { id: "lead", title: "Lead", function: "Leadership", startMonth: 1, endMonth: null, fte: 1, baseSalary: 100, annualIncrease: 3 },
      { id: "eng-1", title: "Engineer 1", function: "Engineering", startMonth: 1, endMonth: null, fte: 1, baseSalary: 90, annualIncrease: 3 },
      { id: "eng-2", title: "Engineer 2", function: "Engineering", startMonth: 13, endMonth: null, fte: 0.5, baseSalary: 80, annualIncrease: 3, burdenPct: 10 },
    ],
    expenses: [
      { id: "cloud", label: "Cloud and software", function: "Engineering", category: "software", startMonth: 1, endMonth: null, amounts: { kind: "annual", byYear: [40, 44] }, growth: 10, paymentLag: 1 },
      { id: "marketing", label: "Marketing", function: "Growth", category: "marketing", startMonth: 1, endMonth: null, amounts: { kind: "monthly", values: Array.from({ length: HORIZON_MONTHS }, () => 2) }, growth: 0, paymentLag: 0 },
    ],
    unallocatedGrowth: 10,
    referenceAdjustment: [0, 0, 0, 0, 0],
  },
  launchCosts: { categories: { setup: 50, transition: 30, migration: 20 } },
  workingCapital: { payableLag: { delivery: 1, nonpayroll: 1, launch: 0 }, otherWCRelease: { mode: "permanent" } },
  capex: { policyApproved: false, events: [] },
  tax: { enabled: false, reviewed: false, ratePct: 21, lossCarryforward: true, paymentMonths: [4] },
  financing: {
    events: [
      { id: "seed", label: "Initial equity", month: 1, instrument: "equity", proceeds: 1000, issuanceCosts: 10, status: "proposed", included: true },
    ],
    distributions: [],
  },
  openingBalances: null,
  reserve: { kind: "percent-of-peak", pct: 10 },
  policies: { revenueBasis: "unresolved", issuanceCosts: "reduce-paid-in" },
};

export const scenarioFixtures: PlanScenario[] = [
  { id: "base", label: "Standard", kind: "base", drivers: {} },
  { id: "downside", label: "Conservative", kind: "downside", drivers: { launchDelay: 3 } },
];
