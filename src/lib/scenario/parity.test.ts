/**
 * Parity with the private v07 reference package. Skipped unless
 * SCENARIO_PARITY_PACKAGE names a local folder holding the extracted package
 * (investor/model.ts, member/model.ts, test.cjs, investor/model.test.cjs).
 * Nothing from the package is in git: its defaults and acceptance figures are
 * read from that folder at test time (contract C4).
 *
 * 1. The package's own tests run against these ports, through adapters that
 *    swap in this repository's engines.
 * 2. Thousands of scenarios around the package defaults give the same outputs
 *    from both engines, or both reject them.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as investor from "./investor";
import * as member from "./member";
import { dilution } from "./investor-dilution";
import { previewPatch } from "./types";

const root = process.env.SCENARIO_PARITY_PACKAGE;
const skip = !root ? "SCENARIO_PARITY_PACKAGE is not set" : !existsSync(join(root, "investor", "model.ts")) ? "package not found" : false;

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function load(): Promise<{ pi: Any; pm: Any }> {
  const pi = (await import(pathToFileURL(join(root!, "investor", "model.ts")).href)) as Any;
  const pm = (await import(pathToFileURL(join(root!, "member", "model.ts")).href)) as Any;
  return { pi, pm };
}

/** The package's investor module with this repository's engine swapped in. */
const investorAdapter = (pi: Any): Any => ({
  ...pi,
  annualFee: investor.annualFee,
  budget: investor.budget,
  validate: investor.validate,
  workflow: investor.workflow,
  member: investor.member,
  maturity: investor.maturity,
  portfolio: investor.portfolio,
  central: investor.central,
  launchSchedule: investor.launchSchedule,
  network: investor.network,
  acquisition: investor.acquisition,
  capacity: investor.capacity,
  sensitivities: investor.sensitivities,
  dilution: (a: Any) => dilution({ investorOwnership: a.investorOwnership, memberEquityPool: a.memberEquityPool }),
});

/** Runs a package test script with its requires pointed at the adapters. */
function runScript(file: string, modules: Record<string, unknown>) {
  const src = readFileSync(join(root!, file), "utf8");
  const real = createRequire(import.meta.url);
  const req = (id: string) => (id in modules ? modules[id] : real(id));
  const logs: string[] = [];
  new Function("require", "console", src)(req, { log: (m: string) => logs.push(m) });
  return logs;
}

test("the package's tests pass against the ports", { skip }, async () => {
  const { pi, pm } = await load();
  const adapted = investorAdapter(pi);
  const logs = runScript("test.cjs", {
    "./.test/investor/model.js": adapted,
    "./.test/member/model.js": { ...pm, calculate: member.calculate, validate: member.validate },
    "./.test/shared/scenario.js": { patchNumbers: previewPatch },
  });
  assert.ok(logs.some((l) => /Engagement model tests passed/.test(l)), logs.join("\n"));
  assert.ok(logs.some((l) => /v07 extension tests passed/.test(l)), logs.join("\n"));
  const inherited = runScript(join("investor", "model.test.cjs"), { "./.test-build/model.js": adapted });
  assert.ok(inherited.some((l) => /All financial model tests passed/.test(l)), inherited.join("\n"));
});

/** Deterministic random numbers, so a failure can be reproduced. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function same(x: unknown, y: unknown, path = ""): void {
  if (typeof x === "number" && typeof y === "number") {
    if (Number.isNaN(x) && Number.isNaN(y)) return;
    assert.ok(Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)), `${path}: ${x} != ${y}`);
    return;
  }
  if (Array.isArray(x) && Array.isArray(y)) {
    assert.equal(x.length, y.length, `${path} length`);
    x.forEach((v, i) => same(v, y[i], `${path}[${i}]`));
    return;
  }
  if (x && y && typeof x === "object" && typeof y === "object") {
    // Every output the reference has must match; the ports may add display fields.
    for (const k of Object.keys(y as Any)) same((x as Any)[k], (y as Any)[k], `${path}.${k}`);
    return;
  }
  assert.equal(x, y, path);
}

/** Both engines give the same result, or both throw. Returns whether the scenario was valid. */
function agree(label: string, ours: () => unknown, theirs: () => unknown): boolean {
  let a: unknown, b: unknown, ea: unknown, eb: unknown;
  try {
    a = ours();
  } catch (e) {
    ea = e;
  }
  try {
    b = theirs();
  } catch (e) {
    eb = e;
  }
  assert.equal(!!ea, !!eb, `${label}: one engine threw (${String(ea ?? eb)})`);
  if (!ea) same(a, b, label);
  return !ea;
}

test("random investor scenarios match the package engine", { skip }, async () => {
  const { pi } = await load();
  const base = pi.defaults as Any;
  const next = rng(20261208);
  const ints = new Set<string>(investor.INVESTOR_INTEGER_KEYS);
  let valid = 0;
  for (let i = 0; i < 1500; i++) {
    const a: Any = { ...base };
    for (const k of investor.INVESTOR_KEYS) {
      if (next() < 0.35) {
        const v = base[k] * (0.4 + next() * 1.4) + (base[k] === 0 ? next() * 10 : 0);
        a[k] = ints.has(k) ? Math.round(v) : v;
      }
    }
    if (next() < 0.5) a.activationRamp = 1 + Math.floor(next() * 8);
    if (next() < 0.3) a.capacityMode = 1;
    if (next() < 0.3) a.deliveryFloor = Math.round(next() * 100);
    a.capacityMode = Math.min(1, a.capacityMode);
    const ours = a as investor.InvestorInputs;
    if (agree(`network #${i}`, () => investor.network(ours), () => pi.network(a))) valid++;
    agree(`member #${i}`, () => investor.member(ours), () => pi.member(a));
    agree(`maturity #${i}`, () => investor.maturity(ours), () => pi.maturity(a));
    agree(`workflow #${i}`, () => investor.workflow(ours), () => pi.workflow(a));
    agree(`portfolio #${i}`, () => investor.portfolio(ours), () => pi.portfolio(a));
    agree(`acquisition #${i}`, () => investor.acquisition(ours), () => pi.acquisition(a));
    agree(`capacity #${i}`, () => investor.capacity(ours, ours.scaleMembers), () => pi.capacity(a, a.scaleMembers));
    if (i % 10 === 0) agree(`sensitivities #${i}`, () => investor.sensitivities(ours), () => pi.sensitivities(a));
  }
  assert.ok(valid >= 500, `only ${valid} valid scenarios`);
});

test("random MLO scenarios match the package engine", { skip }, async () => {
  const { pm } = await load();
  const next = rng(81202026);
  let valid = 0;
  for (let i = 0; i < 1500; i++) {
    const kind = next() < 0.5 ? "law" : "corporate";
    const base = pm.defaults(kind) as Any;
    const a: Any = { ...base, services: base.services.map((s: Any) => ({ ...s })) };
    for (const k of member.MEMBER_KEYS) if (next() < 0.3) a[k] = k === "partners" || k === "selfStart" ? Math.max(1, Math.round(base[k] * (0.5 + next()))) : base[k] * (0.5 + next());
    for (const s of a.services) {
      for (const k of member.SERVICE_KEYS) {
        if (next() < 0.25) {
          const integer = k === "start" || k === "ramp" || k === "retireLag" || k === "paymentMonths";
          const v = k === "scope" || k === "discount" || k === "retirement" ? next() * 100 : s[k] * (0.3 + next() * 2) + (integer ? 1 : 0);
          s[k] = integer ? Math.round(v) : v;
        }
      }
    }
    if (next() < 0.1) a.services = a.services.slice(0, 1 + Math.floor(next() * a.services.length));
    if (agree(`mlo #${i}`, () => member.calculate(a as member.MemberInputs), () => pm.calculate(a))) valid++;
  }
  assert.ok(valid >= 500, `only ${valid} valid scenarios`);
});
