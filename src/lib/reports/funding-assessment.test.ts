import { test } from "node:test";
import assert from "node:assert/strict";
import { assessFunding } from "./funding-assessment";
import type { FundingSummary } from "@/lib/scenario/commercial/types";

const base: FundingSummary = {
  mode: "autoRaise",
  seedAmount: 0,
  seedMonth: 1,
  autoRaise24: 5e6,
  autoRaise60: 6e6,
  peak24: 4e6,
  peak60: 5e6,
  troughMonth: 20,
  troughCash: 800e3,
  firstBreachMonth: null,
  gapToZero: 0,
  gapToMinimum: 0,
  minimumBreaches: 0,
  firstSustainedPositiveMonth: 26,
  cash24: 900e3,
  horizonNote: "",
} as unknown as FundingSummary;

test("funded: sustained cash flow and cash kept above the minimum liquidity", () => {
  const a = assessFunding(base, 5e6);
  assert.equal(a.status, "funded");
  assert.match(a.detail, /month 26/);
});

test("positive EBITDA with cash below zero is additional funding, never funded", () => {
  const a = assessFunding({ ...base, firstBreachMonth: 29, troughCash: -2.88e6, gapToZero: 2.88e6, gapToMinimum: 3.38e6, minimumBreaches: 12 }, 6.32e6);
  assert.equal(a.status, "additional-funding");
  assert.equal(a.aboveZero, false);
  assert.match(a.detail, /Positive Year 5 EBITDA, but cash falls below zero in month 29; \$2\.88M/);
});

test("a reserve breach alone is additional funding, with cash still above zero", () => {
  const a = assessFunding({ ...base, troughCash: 100e3, gapToMinimum: 400e3, minimumBreaches: 3 }, 1e6);
  assert.equal(a.status, "additional-funding");
  assert.equal(a.aboveZero, true);
  assert.equal(a.aboveReserve, false);
});

test("no sustained positive cash flow is not sustainable, whatever the EBITDA", () => {
  const a = assessFunding({ ...base, firstSustainedPositiveMonth: null }, 9e6);
  assert.equal(a.status, "not-sustainable");
  assert.equal(a.sustainable, false);
  assert.match(a.detail, /does not by itself/);
});
