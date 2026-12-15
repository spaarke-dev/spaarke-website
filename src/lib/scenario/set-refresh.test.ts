import { test } from "node:test";
import assert from "node:assert/strict";
import { needsSetFirmTerms, withSetFirmTerms } from "./set-refresh";

const SMALL = { firmRevenue: 10, comparableBaseline: 2 };
const NEW_SMALL = { firmRevenue: 20, comparableBaseline: 4 };

test("a copy saved under an earlier set takes the set's firm terms, pricing and launch costs and keeps the investor's other choices", () => {
  const saved = { firmRevenue: 100, comparableBaseline: 25, costPersonnel: 18, partners: 5, signSmall1: 9, priceAdjustment: 7, targetVcp: 0, launchShareSmall: 0, seedAmount: 3, firmSizes: { small: SMALL } };
  const baseline = { firmRevenue: 200, comparableBaseline: 40, costPersonnel: 30, partners: 8, signSmall1: 2, priceAdjustment: -10, targetVcp: -10, launchShareSmall: 6, seedAmount: 1, firmSizes: { small: NEW_SMALL } };
  const out = withSetFirmTerms(saved, baseline);
  // Firm profile: from the set.
  assert.equal(out.firmRevenue, 200);
  assert.equal(out.comparableBaseline, 40);
  assert.equal(out.costPersonnel, 30);
  assert.equal(out.partners, 8);
  assert.deepEqual(out.firmSizes, { small: NEW_SMALL });
  // Pricing and launch cost: from the set.
  assert.equal(out.priceAdjustment, -10);
  assert.equal(out.targetVcp, -10);
  assert.equal(out.launchShareSmall, 6);
  // Launch plan and funding: the investor's.
  assert.equal(out.signSmall1, 9);
  assert.equal(out.seedAmount, 3);
});

test("a set without size terms clears the copy's old ones", () => {
  const out = withSetFirmTerms({ firmRevenue: 1, firmSizes: { small: SMALL } }, { firmRevenue: 2 });
  assert.equal("firmSizes" in out, false);
  assert.equal(out.firmRevenue, 2);
});

test("only a copy saved under another set, or before sets were recorded, is refreshed", () => {
  assert.equal(needsSetFirmTerms("2026-12-14b", "2026-12-14b"), false);
  assert.equal(needsSetFirmTerms("2026-12-14", "2026-12-14b"), true);
  assert.equal(needsSetFirmTerms(undefined, "2026-12-14b"), true);
});
