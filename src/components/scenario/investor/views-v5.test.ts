import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INVESTOR_V5_KEYS } from "@/lib/scenario/commercial/types";
import { allInvestorFieldsV5, investorViewsV5 } from "./views-v5";
import { INVESTOR_VIEW_IDS } from "./views";

const here = dirname(fileURLToPath(import.meta.url));

test("the v5 views keep the v4 ids and use only v5 assumptions", () => {
  assert.deepEqual(investorViewsV5.map((v) => v.id), [...INVESTOR_VIEW_IDS]);
  const keys = new Set<string>(INVESTOR_V5_KEYS);
  for (const f of allInvestorFieldsV5) {
    assert.ok(keys.has(f.key), f.key);
    assert.ok(f.min <= f.max, f.key);
  }
  const shown = new Set(allInvestorFieldsV5.map((f) => f.key));
  assert.deepEqual(INVESTOR_V5_KEYS.filter((k) => !shown.has(k)), [], "every v5 assumption has a field");
  // Stepped central capacity is off the lab's views (Ralph, 2026-12-14).
  assert.equal(investorViewsV5.some((v) => v.fields.some((fl) => fl.key === "capacityMode")), false);
});

test("no fee decline, VCP and the Capability Dividend always labeled as analysis", () => {
  // What a reader sees: the code and its strings, without the comments that explain the rule.
  const src = ["ResultsV5.tsx", "views-v5.ts"]
    .map((f) => readFileSync(join(here, f), "utf8"))
    .join(" ")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(src, /fee (decline|reduction)|feeDecline|discount\b/i);
  for (const m of src.matchAll(/"(Value Capture Premium|Capability Dividend)[^"]*"/g)) assert.match(m[0], /analysis/, m[0]);
  assert.doesNotMatch(src, /partners? network|network partners?/i, "members, never partners");
});
