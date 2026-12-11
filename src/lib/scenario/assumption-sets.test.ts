import { test } from "node:test";
import assert from "node:assert/strict";
import { isApprovedV5, parseAssumptionSet, presetsFor, servedInvestorSet, SetError } from "./assumption-sets";
import { syntheticV5 } from "./commercial/fixtures";

/** A synthetic investor-v5 set: the four presets, investors see premium and premium stress (spec default). */
const v5Set = {
  engine: "investor-v5",
  engineVersion: "investor-v5",
  version: "2026-12-11",
  status: "unreconciled",
  disclosure: "Synthetic disclosure.",
  defaultPreset: "premium",
  illustrative: ["costPersonnel"],
  presets: [
    { id: "discount", label: "Discount", inputs: { priceAdjustment: -8 } },
    { id: "neutral", label: "Neutral", inputs: { priceAdjustment: 0 } },
    { id: "premium", label: "Premium", inputs: { priceAdjustment: 8 }, investors: true },
    { id: "premium-stress", label: "Premium stress", inputs: { priceAdjustment: 8, activationRamp: 9 }, investors: true },
  ],
  inputs: syntheticV5,
};

const refuse = async (raw: unknown, re: RegExp) => {
  const err = await parseAssumptionSet(raw, "investor-v5").then(() => null, (e: Error) => e);
  assert.ok(err instanceof SetError, `refused: ${re}`);
  assert.match(err.message, re);
  for (const v of [syntheticV5.seedAmount, syntheticV5.costPersonnel]) assert.ok(!err.message.includes(String(v)), "an error never shows a figure");
};

test("a v5 set validates, with presets, the default preset and illustrative flags", async () => {
  const set = await parseAssumptionSet(v5Set, "investor-v5");
  assert.equal(set.engineVersion, "investor-v5");
  assert.equal(set.defaultPreset, "premium");
  assert.deepEqual(set.illustrative, ["costPersonnel"]);
  assert.equal(set.presets!.length, 4);
  assert.equal(isApprovedV5(set), false);
  assert.deepEqual(presetsFor(set, "investor").map((p) => p.id), ["premium", "premium-stress"]);
  assert.equal(presetsFor(set, "staff").length, 4);
});

test("a v5 set is refused with a reason when it is incomplete or inconsistent", async () => {
  const { seedAmount: _drop, ...partial } = syntheticV5;
  void _drop;
  await refuse({ ...v5Set, inputs: partial }, /missing: seedAmount/);
  await refuse({ ...v5Set, inputs: { ...syntheticV5, discount: 5 } }, /unknown fields: discount/);
  await refuse({ ...v5Set, inputs: { ...syntheticV5, baseBilling: 3 } }, /inputs: baseBilling/);
  await refuse({ ...v5Set, engineVersion: "investor-v4" }, /engine version/);
  await refuse({ ...v5Set, defaultPreset: "other" }, /defaultPreset/);
  await refuse({ ...v5Set, illustrative: ["openingCash"] }, /material inputs only/);
  await refuse({ ...v5Set, presets: [{ id: "x", label: "X", inputs: { feeDecline: 1 } }] }, /preset x: unknown or invalid feeDecline/);
  await refuse({ ...v5Set, presets: [{ id: "x", label: "X", inputs: {}, investors: "yes" }] }, /investors must be true or false/);
  await refuse({ ...v5Set, activationCase: "phased" }, /activationCase/);
  await refuse({ ...v5Set, status: "reconciled" }, /flagged illustrative/);
  await refuse({ ...v5Set, status: "reconciled", illustrative: [] }, /needs approvedAt/);
  await refuse({ ...v5Set, approvedAt: "2026-12-11" }, /reconciled sets only/);
  await refuse({ ...v5Set, status: "reconciled", illustrative: [], approvedAt: "11 Dec" }, /approvedAt must look like/);
});

test("only a reconciled v5 set with an approval date and nothing illustrative counts as approved", async () => {
  const approved = await parseAssumptionSet({ ...v5Set, status: "reconciled", illustrative: [], approvedAt: "2026-12-11" }, "investor-v5");
  assert.equal(isApprovedV5(approved), true);
  assert.equal(isApprovedV5(null), false);
});

test("v4 sets are unchanged: the v5 fields are refused on them", async () => {
  for (const f of ["defaultPreset", "illustrative", "approvedAt"]) {
    const err = await parseAssumptionSet({ engine: "investor", engineVersion: "investor-v4", version: "2026-12-11", status: "unreconciled", [f]: "x", inputs: {} }, "investor").then(
      () => null,
      (e: Error) => e,
    );
    assert.match(err!.message, /investor-v5 sets only/);
  }
});

test("without storage an investor is served no v5 set", async () => {
  const keep = process.env.STORAGE_ACCOUNT_CONNECTION;
  delete process.env.STORAGE_ACCOUNT_CONNECTION;
  try {
    const served = await servedInvestorSet("synthetic-program");
    assert.equal(served.engine, "investor");
    assert.equal(served.set, null);
  } finally {
    if (keep !== undefined) process.env.STORAGE_ACCOUNT_CONNECTION = keep;
  }
});
