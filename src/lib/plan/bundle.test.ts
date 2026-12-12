/**
 * Bundle boundary (BP-01 NFR-42, task 050): nothing an investor or member can
 * open imports the plan engine or the Lab. Walks the import graph of every
 * page, layout and route outside /admin and /api/admin, following relative
 * and "@/" imports, type-only ones included.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const rel = (f: string) => relative(src, f).split("\\").join("/");

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(src, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
    const p = base + ext;
    if (/\.(ts|tsx)$/.test(p) && existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

function graph(entries: string[]): Set<string> {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(/(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
      const next = resolveImport(file, m[1] ?? m[2]);
      if (next) walk(next);
    }
  };
  entries.forEach(walk);
  return seen;
}

function entries(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...entries(p));
    else if (/^(page|layout|route|template|default)\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const isPlan = (f: string) => /^(lib\/plan|components\/plan)\//.test(rel(f));

// Business Plan access (Ralph, 2026-12-12): the investor Business Plan page is the one page
// outside the admin area that opens the Lab, read-only and behind the contact's grant. Every
// other page outside it reaches plan code only through the access check (lib/plan/access.ts),
// which the investor workspace uses to decide whether to list the view.
const INVESTOR_PLAN_PAGE = "app/investor/plan/page.tsx";

test("outside the admin area, only the investor Business Plan page opens the Lab; other pages reach the access check only", () => {
  const app = join(src, "app");
  const outside = entries(app).filter((f) => !/^app\/(admin|api\/admin)\//.test(rel(f)) && rel(f) !== INVESTOR_PLAN_PAGE);
  assert.ok(outside.some((f) => rel(f).startsWith("app/investor/")), "the investor area is walked");
  const viaAccess = graph([join(src, "lib/plan/access.ts")]);
  const reached = [...graph(outside)].filter(isPlan);
  assert.deepStrictEqual(reached.filter((f) => !viaAccess.has(f)).map(rel), [], "plan code reached other than through the access check");
  assert.ok(!reached.some((f) => /^components\/plan\//.test(rel(f))), "the Lab is not reached");
  // The workspace imports the access check and nothing else from lib/plan.
  const ws = readFileSync(join(src, "components/engagement/investor-workspace.ts"), "utf8");
  assert.deepStrictEqual([...ws.matchAll(/from\s+["']@\/lib\/plan\/([^"']+)["']/g)].map((m) => m[1]), ["access"]);
});

test("the pages that open the Lab are the admin plan pages and routes and the investor Business Plan page", () => {
  const app = join(src, "app");
  const usesLab = (f: string) => [...graph([f])].some((g) => /^components\/plan\//.test(rel(g)));
  const users = entries(app).filter(usesLab).map(rel);
  assert.ok(users.includes(INVESTOR_PLAN_PAGE) && users.some((f) => f.startsWith("app/admin/plan/")));
  for (const f of users) assert.match(f, /^app\/(admin\/plan\/|api\/admin\/plan\/|investor\/plan\/page\.tsx$)/);
});
