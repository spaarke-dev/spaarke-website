/**
 * Bundle boundaries (contract C4, spec FR-32 and FR-35):
 * - the member lab's import graph contains no investor code, so it can ship in
 *   its own route bundle to members and, by a separate grant, to investors;
 * - the investor lab's graph does not contain the staff-only dilution code.
 * Follows relative and "@/" imports, type-only imports included.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "..", "..");

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(src, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(base + ext) && !(base + ext).endsWith("/")) {
    const p = base + ext;
    if (/\.(ts|tsx)$/.test(p)) return p;
  }
  return null;
}

function graph(entry: string): string[] {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const next = resolveImport(file, m[1] ?? m[2]);
      if (next) walk(next);
    }
  };
  walk(entry);
  return [...seen].map((f) => relative(src, f).replace(/\\/g, "/"));
}

test("the member lab imports no investor code", () => {
  const files = graph(join(here, "member", "MemberLab.tsx"));
  assert.ok(files.includes("lib/scenario/member.ts"), files.join("\n"));
  const investor = files.filter((f) => /investor/i.test(f));
  assert.deepEqual(investor, [], `investor modules in the member graph:\n${investor.join("\n")}`);
});

test("the member engine imports no investor code", () => {
  const files = graph(join(src, "lib", "scenario", "member.ts"));
  assert.deepEqual(files.filter((f) => /investor/i.test(f)), []);
});

test("the investor lab does not import the dilution illustration", () => {
  const files = graph(join(here, "investor", "InvestorLab.tsx"));
  assert.ok(files.includes("lib/scenario/investor.ts"), files.join("\n"));
  assert.deepEqual(files.filter((f) => /dilution/i.test(f)), []);
});

test("the investor workspace's lab view does not import the dilution illustration (task 015)", () => {
  // The browser bundle: no dilution code at all.
  const client = graph(join(src, "components", "engagement", "InvestorLabWorkspace.tsx"));
  assert.ok(client.includes("components/scenario/investor/InvestorLab.tsx"), client.join("\n"));
  assert.deepEqual(client.filter((f) => /dilution/i.test(f)), [], "dilution modules in the lab's browser bundle");
  // The server page never reaches the dilution view. (The set loader validates a staff
  // dilution set on the server only, by a dynamic import, and never renders or returns it.)
  const page = graph(join(src, "app", "investor", "lab", "page.tsx"));
  assert.ok(page.includes("components/engagement/InvestorLabWorkspace.tsx"), page.join("\n"));
  assert.deepEqual(page.filter((f) => /InvestorDilution|AdminLabPreview/.test(f)), [], "the dilution view in the lab page's graph");
});
