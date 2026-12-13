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

test("investor routes reach a set only through the served lab, so v5 shows only once approved (BP-02 tasks 080, 082)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  // Every investor-facing file: the workspace, its pages and API routes, the scenario routes, and the assistant's tools.
  const roots = [
    join(src, "app", "investor"),
    join(src, "app", "api", "investor"),
    join(src, "app", "api", "engagement"),
    join(src, "components", "engagement"),
    join(src, "lib", "mcp"),
    join(src, "lib", "insights"),
  ];
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts") ? [p] : [];
    });
  const files = roots.flatMap(walk);
  assert.ok(files.length > 10, "the investor routes were found");
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    // Never an investor set read directly: servedInvestorLab (lib/scenario/served.ts) applies the approval gate.
    assert.doesNotMatch(text, /currentSet\s*(<[^>]*>)?\s*\([^)]*["']investor(-v5)?["']/, `${f} reads an investor set directly`);
    assert.doesNotMatch(text, /servedInvestorSet\s*\(/, `${f} bypasses servedInvestorLab`);
    assert.doesNotMatch(text, /AdminLabPreviewV5|edition="v5"/, `${f} hard-codes the v5 lab`);
  }
  // The pages and the assistant take the edition from the served lab.
  const read = (...p: string[]) => readFileSync(join(src, ...p), "utf8");
  assert.match(read("app", "investor", "lab", "page.tsx"), /edition=\{lab\.edition\}/);
  assert.match(read("app", "api", "investor", "chat", "route.ts"), /servedInvestorLab\(/);
  assert.match(read("lib", "mcp", "investor.ts"), /servedInvestorLab\(/);
  assert.match(read("components", "engagement", "investor-workspace.ts"), /servedInvestorLab\(/);
});

test("no client component reaches the server-only audience policy (BP-03 task 003)", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts") ? [p] : [];
    });
  const isClient = (f: string) => /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(readFileSync(f, "utf8"));
  const components = walk(join(src, "components"));
  const clients = [...components, ...walk(join(src, "app"))].filter(isClient);
  assert.ok(clients.length > 10, "the client components were found");
  // Nothing under components imports it at all, client or not.
  // Tests run on the server and may use them.
  for (const f of components.filter((p) => !/\.test\.tsx?$/.test(p)))
    assert.doesNotMatch(readFileSync(f, "utf8"), /["'](?:@\/lib\/reports|[./]+(?:lib\/)?reports)\/(?:audience|releases|released|snapshot|deck-versions|deck-render)["']/, `${relative(src, f)} imports a server-only report module`);
  // No client component's import graph contains it.
  // releases (task 060), released (task 063) and snapshot (node:crypto) are server-only too.
  // 2026-12-13 (Update Pitch Deck): deck-versions (storage, canApprove) and deck-render (snapshot, sharp) are server-only too.
  for (const target of ["lib/reports/audience.ts", "lib/reports/releases.ts", "lib/reports/released.ts", "lib/reports/snapshot.ts", "lib/reports/deck-versions.ts", "lib/reports/deck-render.ts"]) for (const f of clients) assert.ok(!graph(f).includes(target), `${relative(src, f)} reaches ${target}`);
});

test("the staff-only investment module (R6) reaches no component, investor route or client graph (BP-03 task 070)", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const target = "lib/scenario/investment.ts";
  const importsIt = /["'](?:@\/lib\/scenario|[./]+(?:lib\/)?scenario|\.)\/investment["']/;
  // Nothing under components or the investor routes imports it at all (staff consumers arrive in task 071).
  const direct = [...walk(join(src, "components")), ...walk(join(src, "app", "investor")), ...walk(join(src, "app", "api", "investor"))];
  assert.ok(direct.length > 10, "the components and investor routes were found");
  for (const f of direct) assert.doesNotMatch(readFileSync(f, "utf8"), importsIt, `${relative(src, f)} imports the investment module`);
  // No investor route's graph and no client component's graph reaches it.
  const isClient = (f: string) => /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(readFileSync(f, "utf8"));
  const clients = [...walk(join(src, "components")), ...walk(join(src, "app"))].filter(isClient);
  for (const f of [...walk(join(src, "app", "investor")), ...walk(join(src, "app", "api", "investor")), ...clients])
    assert.ok(!graph(f).includes(target), `${relative(src, f)} reaches ${target}`);
  // The guard itself would see an import.
  assert.match('import { investment } from "@/lib/scenario/investment";', importsIt);
  assert.match('import { investment } from "./investment";', importsIt);
});

test("the R6 exhibits (staff registry) reach no component, investor route, client graph or shared registry (BP-03 task 071)", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const r6 = readdirSync(join(src, "lib", "reports", "r6")).filter((n) => n.endsWith(".ts")).map((n) => `lib/reports/r6/${n}`);
  const targets = ["lib/scenario/investment.ts", "lib/reports/staff-exhibits.ts", ...r6];
  assert.ok(r6.includes("lib/reports/r6/valuation-matrix.ts") && r6.includes("lib/reports/r6/ownership-proceeds.ts"), r6.join("\n"));
  // The staff page does reach them (so the walk would see a leak).
  const staffPage = graph(join(src, "app", "admin", "reports", "preview", "page.tsx"));
  for (const t of targets) assert.ok(staffPage.includes(t), `the staff preview reaches ${t}`);
  // The shared registry, the lab's report screens, Our Pitch and the view context never do.
  const shared = [
    join(src, "lib", "reports", "registry.ts"),
    join(src, "lib", "reports", "exhibits", "index.ts"),
    join(src, "components", "reports", "ReportView.tsx"),
    join(src, "lib", "engagement", "pitch.ts"),
    join(src, "lib", "engagement", "pitch-source.ts"),
    join(src, "lib", "engagement", "view-context.ts"),
  ];
  const isClient = (f: string) => /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(readFileSync(f, "utf8"));
  const clients = [...walk(join(src, "components")), ...walk(join(src, "app"))].filter(isClient);
  const investorRoutes = [...walk(join(src, "app", "investor")), ...walk(join(src, "app", "api", "investor")), ...walk(join(src, "app", "api", "engagement"))];
  for (const f of [...shared, ...investorRoutes, ...clients]) {
    const reached = graph(f).filter((g) => targets.includes(g));
    assert.deepEqual(reached, [], `${relative(src, f)} reaches the R6 modules`);
  }
});

test("the deck staging modules reach no investor route or client graph (Update Pitch Deck, 2026-12-13)", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const targets = ["lib/reports/deck-versions.ts", "lib/reports/deck-render.ts"];
  // The staff route does reach them (so the walk would see a leak).
  const route = graph(join(src, "app", "api", "admin", "reports", "deck", "route.ts"));
  for (const t of targets) assert.ok(route.includes(t), `the staff route reaches ${t}`);
  const isClient = (f: string) => /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(readFileSync(f, "utf8"));
  const clients = [...walk(join(src, "components")), ...walk(join(src, "app"))].filter(isClient);
  const investorRoutes = [...walk(join(src, "app", "investor")), ...walk(join(src, "app", "api", "investor")), ...walk(join(src, "app", "api", "engagement"))];
  assert.ok(clients.some((f) => f.endsWith("UpdatePitchDeck.tsx")), "the lab button is a client component");
  for (const f of [...investorRoutes, ...clients]) {
    const reached = graph(f).filter((g) => targets.includes(g));
    assert.deepEqual(reached, [], `${relative(src, f)} reaches the deck staging modules`);
  }
});
