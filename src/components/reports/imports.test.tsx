import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Task 006 step 5: the renderer stays engine-free and provider-free, so the
// same components render in server pages, client islands and exports.
test("report renderer imports no engine values, providers or private modules", () => {
  const dir = join(process.cwd(), "src/components/reports");
  for (const f of readdirSync(dir).filter((n) => /\.tsx?$/.test(n) && !n.includes(".test."))) {
    const src = readFileSync(join(dir, f), "utf8");
    assert.doesNotMatch(src, /scenario\/commercial\/(kernel|fees|costs|billing)|investor-dilution|assumption-sets|reports\/(audience|releases|snapshot)|node:/, f);
    for (const m of src.matchAll(/import (?!type)[^;]*from "@\/lib\/scenario\/investor-v5"/g)) assert.fail(`${f}: value import from the engine: ${m[0]}`);
  }
});