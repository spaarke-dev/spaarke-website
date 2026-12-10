#!/usr/bin/env -S npx tsx
// Upload the locked historical reference, v06-reference / investor-v4
// (Business Planning Lab task 042). Its figures never go in this repository.
//
//   STORAGE_ACCOUNT_CONNECTION="..." npm run plan:reference-upload -- <inputs.json>
//   npm run plan:reference-upload -- <inputs.json> --check     (check only, no upload)
//
// <inputs.json> is the private package file in
// spaarke-research/2026-12-business-planning-lab/reference/. It is checked
// with the engine, turned into the reference plan and stored once as the
// locked plan "reference" in the plans table. A second upload is refused:
// the reference is immutable. Plans clone from it in the lab.
//
// The connection string comes from the environment only and is never
// printed; nor are figures. Set PLAN_UPLOADED_BY to record who uploaded it.

import { readFile } from "node:fs/promises";

// Dynamic imports: tsx does not link named exports of the site's modules statically.
const { parseReference, referencePlan } = await import("../src/lib/plan/reference");
const { createPlan, PlanStoreError, REFERENCE_PLAN_ID } = await import("../src/lib/plan/store");
const { PlanInputError, validatePlanInputs, validateScenarios } = await import("../src/lib/plan/validate");

function fail(message: string, code = 2): never {
  console.error(`plan-reference-upload: ${message}`);
  process.exit(code);
}

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const [file] = args.filter((a) => a !== "--check");
if (!file) fail("usage: plan-reference-upload <inputs.json> [--check]");

let raw: unknown;
try {
  raw = JSON.parse(await readFile(file, "utf8"));
} catch (err) {
  fail(`could not read ${file} as JSON: ${(err as Error).message}`);
}

try {
  const ref = parseReference(raw);
  const plan = referencePlan(ref);
  const inputs = validatePlanInputs(plan.inputs);
  const scenarios = validateScenarios(plan.scenarios, inputs.operating.drivers);
  if (checkOnly) {
    console.log(`ok: ${ref.id} ${ref.version} passes the ${ref.engineVersion} engine with ${scenarios.length} scenarios. Nothing uploaded.`);
  } else {
    if (!process.env.STORAGE_ACCOUNT_CONNECTION?.trim()) fail("set STORAGE_ACCOUNT_CONNECTION");
    const who = process.env.PLAN_UPLOADED_BY?.trim() || "reference-upload";
    const stored = await createPlan(
      { name: `Historical reference (${ref.id}, ${ref.engineVersion})`, seed: { kind: "reference", id: ref.id, version: ref.version }, inputs, scenarios },
      who,
      { planId: REFERENCE_PLAN_ID, locked: true },
    );
    console.log(`uploaded: ${ref.id} ${ref.version} as the locked plan "${stored.record.planId}", version ${stored.record.version}.`);
  }
} catch (err) {
  if (err instanceof PlanStoreError && err.code === "CONFLICT") fail("the reference is already uploaded and cannot be replaced", 1);
  if (err instanceof PlanInputError) fail(`the reference was not accepted: ${err.path} ${err.message}`, 1);
  fail(`upload failed: ${(err as Error).name}`, 1);
}
