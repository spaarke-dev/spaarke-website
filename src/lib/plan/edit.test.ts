/**
 * Editing plan inputs (task 051): paths, refusal by the validator, shares
 * that rebalance, change tracking and what blocks approval. Synthetic
 * fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEdits, changedPaths, getAt, missingForApproval, parseNumber, setAt } from "./edit";
import { planFixture } from "./test-fixture";
import type { PlanInputs, PlanInputsV1 } from "./types";
import { assumptionGroups, groupPaths } from "../../components/plan/assumptions/groups";

const balanced = { cash: 500, ar: 0, otherWC: 0, fixedGross: 100, accumDep: 40, otherAssets: 0, ap: 60, taxPayable: 0, interestPayable: 0, debt: 0, otherLiabilities: 0, paidIn: 1000, retained: -500 };

test("getAt and setAt read and replace one input without touching the original", () => {
  assert.equal(getAt(planFixture, "tax.ratePct"), planFixture.tax.ratePct);
  assert.equal(getAt(planFixture, "openingBalances.cash"), undefined);
  const next = setAt(planFixture, "financing.events.0.month", 3);
  assert.equal(next.financing.events[0].month, 3);
  assert.notEqual(planFixture.financing.events[0].month, 3);
  assert.throws(() => setAt(planFixture, "openingBalances.cash", 1));
});

test("an edit the validator refuses is not applied, and names the rule", () => {
  const r = applyEdits(planFixture, [["financing.events.0.issuanceCosts", planFixture.financing.events[0].proceeds + 1]]);
  assert.equal(r.ok, false);
  assert.match((r as { error: string }).error, /^Cannot exceed the proceeds/);
  const bad = applyEdits(planFixture, [["tax.ratePct", -1]]);
  assert.equal(bad.ok, false);
  const ok = applyEdits(planFixture, [["tax.ratePct", 21]]);
  assert.ok(ok.ok && ok.inputs.tax.ratePct === 21);
});

test("opening balances apply only as a balanced set", () => {
  assert.equal(applyEdits(planFixture, [["openingBalances", { ...balanced, cash: 501 }]]).ok, false);
  const r = applyEdits(planFixture, [["openingBalances", balanced]]);
  assert.ok(r.ok);
  assert.deepEqual(missingForApproval(r.inputs).map((m) => m.path).includes("openingBalances"), false);
});

test("a share edit rebalances the last share of its set", () => {
  const field = assumptionGroups(planFixture)
    .flatMap((g) => g.fields)
    .find((f) => f.path === "operating.deliverySplit.personnel")!;
  const r = applyEdits(planFixture, field.edits!(50, planFixture));
  assert.ok(r.ok);
  const s = (r.inputs as PlanInputsV1).operating.deliverySplit;
  assert.equal(s.personnel + s.technology + s.other, 100);
  assert.equal(s.technology, planFixture.operating.deliverySplit.technology);
});

test("every field path exists in a seeded plan, and paths are unique", () => {
  const withOpening: PlanInputs = { ...planFixture, openingBalances: balanced };
  const paths = assumptionGroups(withOpening).flatMap(groupPaths);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) assert.notEqual(getAt(withOpening, p), undefined, p);
});

test("changes are tracked per field against another version", () => {
  const r = applyEdits(planFixture, [["tax.ratePct", planFixture.tax.ratePct + 2.5]]);
  assert.ok(r.ok);
  const paths = assumptionGroups(r.inputs).flatMap(groupPaths);
  assert.deepEqual(changedPaths(paths, r.inputs, planFixture), ["tax.ratePct"]);
});

test("what blocks approval is listed until it is resolved", () => {
  assert.deepEqual(
    missingForApproval({ ...planFixture, fiscalStart: null, openingBalances: null, tax: { ...planFixture.tax, reviewed: false }, policies: { ...planFixture.policies, revenueBasis: "unresolved" } }).map((m) => m.path),
    ["fiscalStart", "openingBalances", "tax.reviewed", "policies.revenueBasis"],
  );
  assert.deepEqual(missingForApproval({ ...planFixture, fiscalStart: "2027-01", openingBalances: balanced, tax: { ...planFixture.tax, reviewed: true }, policies: { ...planFixture.policies, revenueBasis: "gross" } }), []);
});

test("numbers parse with thousands separators; blanks and words are refused", () => {
  assert.equal(parseNumber("1,250.5"), 1250.5);
  assert.equal(parseNumber(" "), null);
  assert.equal(parseNumber("ten"), null);
});
