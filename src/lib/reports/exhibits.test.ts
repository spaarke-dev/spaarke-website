import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { calculate } from "@/lib/scenario/investor-v5";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { allExhibits, exhibitById } from "./registry";
import { networkAnnualRevenue } from "./exhibits/network-annual-revenue";

const base = calculate(syntheticV5);

test("network.annual-revenue is registered and selects engine outputs only", () => {
  assert.equal(exhibitById("network.annual-revenue")?.version, 1);
  const e = networkAnnualRevenue;
  assert.deepEqual(e.series[0].values(base), base.network.annual.map((y) => y.revenue));
  assert.deepEqual(e.series[1].values(base), base.network.annual.map((y) => y.live));
  assert.equal(e.metrics[0].read(base), base.network.annual[4].revenue);
  const rows = e.table.rows(base);
  assert.deepEqual(rows.map((r) => r.cells.length), [5, 5, 5]);
  for (const s of e.series) assert.equal(s.values(base).length, e.periods.length);
});

test("the conclusion states growth and states a decline plainly", () => {
  assert.match(networkAnnualRevenue.conclusion(base), /Year 5/);
  // A falling result, built by reordering the engine's own annual rows.
  const falling = { ...base, network: { ...base.network, annual: [...base.network.annual].reverse() } };
  assert.match(networkAnnualRevenue.conclusion(falling), /falls/);
  const none = { ...base, network: { ...base.network, annual: base.network.annual.map((y) => ({ ...y, revenue: 0 })) } };
  assert.match(networkAnnualRevenue.conclusion(none), /no recognized revenue/);
});

test("every registered exhibit is complete and pure", () => {
  for (const e of allExhibits()) {
    assert.ok(e.title && e.question && e.methodology, `${e.exhibitId} text`);
    assert.ok(e.qualifications.length > 0, `${e.exhibitId} qualifications`);
    assert.ok(e.audiences.length > 0 && e.variants.length > 0, `${e.exhibitId} audiences and variants`);
    assert.ok(e.dependsOn.outputs.length > 0, `${e.exhibitId} outputs`);
  }
});

test("exhibit modules import no provider, React or private module", () => {
  const dir = join(process.cwd(), "src/lib/reports/exhibits");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts"))) {
    const src = readFileSync(join(dir, f), "utf8");
    assert.doesNotMatch(src, /from "react|scenario\/commercial\/(kernel|fees|costs|billing)|investor-dilution|assumption-sets|node:/, f);
    assert.doesNotMatch(src, /from "@\/lib\/scenario\/investor-v5"(?!;)/, f);
    // Type-only access to the engine: exhibits must not call engine functions.
    for (const m of src.matchAll(/import (?!type)\{[^}]*\} from "@\/lib\/scenario\/investor-v5"/g)) assert.fail(`${f}: value import from the engine: ${m[0]}`);
  }
});
