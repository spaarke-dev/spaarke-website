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

test("no page outside the admin area imports the plan engine or the Lab", () => {
  const app = join(src, "app");
  const outside = entries(app).filter((f) => !/^app\/(admin|api\/admin)\//.test(rel(f)));
  assert.ok(outside.some((f) => rel(f).startsWith("app/investor/")), "the investor area is walked");
  const reached = [...graph(outside)].filter(isPlan).map(rel);
  assert.deepStrictEqual(reached, []);
});

test("the admin pages that do use it are the plan pages and routes", () => {
  const app = join(src, "app");
  const users = entries(app).filter((f) => [...graph([f])].some(isPlan)).map(rel);
  assert.ok(users.length > 0);
  for (const f of users) assert.match(f, /^app\/(admin\/plan|api\/admin\/plan)\//);
});
