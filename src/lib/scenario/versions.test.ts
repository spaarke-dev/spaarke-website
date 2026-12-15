import { test } from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_ENGINE_VERSION } from "./investor";
import { INVESTOR_V5_ENGINE_VERSION } from "./commercial/types";
import { ENGINE_RELEASES, engineLabel, versionLabel } from "./versions";

test("version labels read engine then model, major.minor (2026-12-12)", () => {
  assert.equal(versionLabel(INVESTOR_V5_ENGINE_VERSION, { modelVersion: "05.01", version: "2026-12-12" }), `Engine v${ENGINE_RELEASES[INVESTOR_V5_ENGINE_VERSION]} | Model v05.01`);
  // Engine release 05.04 (2026-12-13): the firm mix, the launch driver and the top-down check.
  assert.equal(versionLabel(INVESTOR_V5_ENGINE_VERSION, { modelVersion: "05.01" }), "Engine v05.15 | Model v05.01");
  assert.equal(versionLabel(INVESTOR_ENGINE_VERSION, { version: "2026-12-08" }), "Engine v04.00 | Model 2026-12-08", "without a release, the set's version");
  assert.equal(versionLabel(INVESTOR_V5_ENGINE_VERSION, null), engineLabel(INVESTOR_V5_ENGINE_VERSION));
  assert.equal(engineLabel("unknown-v9"), "Engine unknown-v9");
  for (const [engine, r] of Object.entries(ENGINE_RELEASES)) assert.match(r, /^\d{2}\.\d{2}$/, engine);
});

test("a set's modelVersion must read as major.minor", async () => {
  const { parseAssumptionSet } = await import("./assumption-sets");
  const raw = { engine: "investor", engineVersion: INVESTOR_ENGINE_VERSION, version: "2026-12-12", status: "unreconciled", modelVersion: "5.1" };
  await assert.rejects(parseAssumptionSet(raw, "investor"), /modelVersion must look like "05.01"/);
});
