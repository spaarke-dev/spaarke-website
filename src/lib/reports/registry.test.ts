import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { FIGURES_V5 } from "@/lib/scenario/what-if-v5";
import { INVESTOR_METRICS } from "./metrics";
import { _resetForTests, exhibitById, exhibitVersions, metricById, registerExhibit, registerReport, reportById } from "./registry";
import type { ExhibitDef } from "./types";

const stub = (id: string, version: number, status: ExhibitDef<unknown>["status"] = "approved"): ExhibitDef<unknown> => ({
  exhibitId: id, version, title: "t", question: "q", conclusion: () => "c", metrics: [], series: [], periods: [],
  table: { columns: [], rows: () => [] }, dependsOn: { outputs: [], parameters: [] }, methodology: "", qualifications: [],
  variants: ["card"], audiences: ["staff"], status, engine: "test",
});

test("exhibit ids are unique per version and old versions resolve", () => {
  _resetForTests();
  registerExhibit(stub("network.test-revenue", 1));
  registerExhibit(stub("network.test-revenue", 2));
  assert.throws(() => registerExhibit(stub("network.test-revenue", 2)), /already registered/);
  assert.equal(exhibitById("network.test-revenue")?.version, 2);
  assert.equal(exhibitById("network.test-revenue", 1)?.version, 1);
  assert.deepEqual(exhibitVersions("network.test-revenue"), [1, 2]);
  _resetForTests();
});

test("retired versions are skipped by default but still resolve by version", () => {
  _resetForTests();
  registerExhibit(stub("funding.test-cash", 1));
  registerExhibit(stub("funding.test-cash", 2, "retired"));
  assert.equal(exhibitById("funding.test-cash")?.version, 1);
  assert.equal(exhibitById("funding.test-cash", 2)?.status, "retired");
  _resetForTests();
});

test("exhibit ids and versions are validated", () => {
  _resetForTests();
  assert.throws(() => registerExhibit(stub("NoDomain", 1)), /domain\.name/);
  assert.throws(() => registerExhibit(stub("a.b", 0)), /positive integer/);
  registerReport({ reportId: "test", version: 1, title: "", question: "", description: "", exhibits: [], evidence: [], methodology: "", disclosures: [], audiences: ["staff"] });
  assert.throws(() => registerReport({ ...reportById("test")!, version: 2 }), /already registered/);
  _resetForTests();
});

test("library metrics equal the lab's figure registry on the same scenario", () => {
  const result = calculate(syntheticV5);
  for (const [id, m] of Object.entries(INVESTOR_METRICS)) {
    const lab = FIGURES_V5[id as keyof typeof FIGURES_V5];
    assert.ok(lab, `${id} exists in FIGURES_V5`);
    assert.equal(m.label, lab.label, `${id} label`);
    assert.equal(m.read(result), lab.read(syntheticV5, {}), `${id} value`);
    assert.equal(metricById(id)?.metricId, id);
  }
  assert.equal(Object.keys(INVESTOR_METRICS).length, Object.keys(FIGURES_V5).length);
});

test("analysis metrics are labeled as analysis", () => {
  for (const m of Object.values(INVESTOR_METRICS)) if ("analysis" in m && m.analysis) assert.match(m.label, /analysis/i);
});

test("the library imports no React, provider or private module", () => {
  const dir = join(process.cwd(), "src/lib/reports");
  const banned = [/from "react/, /scenario\/commercial\/(kernel|fees|costs|billing|assurance|productivity)"/, /investor-dilution/, /assumption-sets/, /node:fs/];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))) {
    const src = readFileSync(join(dir, f), "utf8");
    for (const b of banned) assert.doesNotMatch(src, b, `${f} must not import ${b}`);
  }
});
