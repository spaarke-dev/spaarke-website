import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { INVESTOR_KEYS } from "./investor";
import { INVESTOR_V5_KEYS } from "./commercial/types";

/**
 * BP-02 FR-81: outside the frozen v4 module, no code reads an investor-v4
 * field that v5 does not keep unless its file says it is v4-only. A file
 * marked "v4-only" serves programs still on the investor-v4 set (or converts
 * from it); everything else works on v5 or on the fields both share.
 */

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ROOTS = [
  "lib/scenario",
  "lib/insights",
  "lib/mcp",
  "lib/engagement",
  "components/scenario/investor",
  "components/engagement",
  "components/admin",
  "app/investor",
  "app/api/investor",
  "app/api/engagement",
  "app/admin/campaigns",
];
/** The frozen v4 engine itself. */
const FROZEN = new Set(["lib/scenario/investor.ts"]);

const V4_ONLY_KEYS = (INVESTOR_KEYS as readonly string[]).filter((k) => !(INVESTOR_V5_KEYS as readonly string[]).includes(k));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

test("v5 drops the v4 pricing and margin fields", () => {
  for (const k of ["transferable", "discount", "feeDecline", "initialMargin", "directLaborShare", "techShare", "portfolioMargin"]) {
    assert.ok(V4_ONLY_KEYS.includes(k), k);
  }
});

test("no unmarked v4 field reference outside the frozen v4 module (BP-02 FR-81)", () => {
  const keys = V4_ONLY_KEYS.join("|");
  const read = new RegExp(`(?:\\.|["'\`])(${keys})\\b|\\b(${keys})\\s*[:?]`);
  const unmarked: string[] = [];
  for (const f of ROOTS.flatMap((r) => walk(join(src, r)))) {
    const rel = relative(src, f).replace(/\\/g, "/");
    if (FROZEN.has(rel)) continue;
    // The member lab has its own `discount` and `feeDecline`, unrelated to the investor model.
    if (/^lib\/scenario\/member|\/member\//.test(rel)) continue;
    const text = readFileSync(f, "utf8");
    if (read.test(text) && !/\bv4-only\b/.test(text)) unmarked.push(rel);
  }
  assert.deepEqual(unmarked, [], `files reading v4-only fields without a "v4-only" note:\n${unmarked.join("\n")}`);
});
