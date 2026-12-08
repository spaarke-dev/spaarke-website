/**
 * mlo-v3 engine tests on a synthetic fixture. The fixture's figures and
 * service names are invented for testing and are not the approved
 * assumptions, which never enter git (contract C4). Expected values are
 * derived by hand from the fixture. Parity with the private reference package
 * is in parity.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, memberEngine, migrate, previewServicePatch, validate, type MemberInputs, type Service } from "./member";

const svc = (name: string, x: Partial<Service>): Service => ({
  name,
  annualCost: 100,
  scope: 100,
  discount: 10,
  start: 1,
  ramp: 1,
  retireLag: 0,
  retirement: 100,
  transition: 0,
  overlap: 0,
  paymentMonths: 1,
  ...x,
});

const fixture: MemberInputs = {
  kind: "law",
  revenue: 10000,
  partners: 6,
  retained: 3500,
  inflation: 2,
  feeDecline: 2,
  selfInvestment: 100,
  selfAnnualCost: 50,
  selfSavings: 150,
  selfStart: 6,
  services: [
    svc("Service A", { annualCost: 800, discount: 15, start: 2, ramp: 3, retireLag: 1, retirement: 90, transition: 30, overlap: 4, paymentMonths: 3 }),
    svc("Service B", { annualCost: 500, scope: 50, start: 4, ramp: 2, transition: 10, overlap: 2 }),
    svc("Service C", { annualCost: 300, scope: 0, start: 5, transition: 20 }),
  ],
};

/** Every service live in full from month one, no transition, no growth. */
const immediate: MemberInputs = {
  ...fixture,
  inflation: 0,
  services: fixture.services.map((s) => ({ ...s, start: 1, ramp: 1, retireLag: 0, retirement: 100, transition: 0, overlap: 0 })),
};

const close = (x: number, y: number, eps = 1e-6) => assert.ok(Math.abs(x - y) < eps, `${x} != ${y}`);

test("the fixture validates and the engine reports its version", () => {
  validate(fixture);
  assert.equal(memberEngine.ENGINE_VERSION, "mlo-v3");
});

test("monthly rows reconcile to the annual figures", () => {
  const r = calculate(fixture);
  assert.equal(r.rows.length, 60);
  for (const row of r.rows) close(row.cost, row.retained + row.residual + row.fee + row.transition + row.overlap);
  for (const y of r.annual) {
    const months = r.rows.slice((y.year - 1) * 12, y.year * 12);
    close(y.saving, months.reduce((n, m) => n + m.saving, 0));
    close(y.cost, months.reduce((n, m) => n + m.cost, 0));
  }
  close(r.annual[4].cumulative, r.rows[59].cumulative);
  close(r.annual[0].partnerCashChange ?? NaN, r.annual[0].saving / 6);
});

test("at full scope from month one, savings are the fee reduction on what is in scope", () => {
  const r = calculate(immediate);
  // 800 x 15% at full scope, 500 x 10% at half scope, nothing for the service out of scope.
  close(r.annual[0].saving, 120 + 25);
  close(r.rows[0].contractedFees, 680 + 225);
  close(r.rows[0].activatedFees, 680 + 225);
  close(r.rows[0].active, 0.5);
});

test("transition, overlap and scope follow each service's schedule", () => {
  const r = calculate(fixture);
  close(r.rows[0].transition, 0);
  close(r.rows[1].transition, 10); // Service A: 30 over 3 months from month 2
  close(r.rows[3].transition, 20); // A's last payment plus Service B's single payment
  close(r.rows[4].transition, 0); // Service C is out of scope: no transition cost
  close(r.rows[1].overlap, 4); // A is live and ramping
  close(r.rows[0].active, 0);
  close(r.rows[11].active, 0.5); // A at 100%, B at 50%, C at 0%
  assert.equal(r.finish, 5); // A: month 2 + ramp 3 - 1 + lag 1
});

test("no scope means no change; a large transition defers break-even", () => {
  const off = calculate({ ...fixture, services: fixture.services.map((s) => ({ ...s, scope: 0 })) });
  for (const y of off.annual) close(y.saving, 0);
  assert.equal(off.peak, 0);
  const heavy = calculate({ ...fixture, services: fixture.services.map((s) => ({ ...s, transition: 4000 })) });
  assert.equal(heavy.breakEven, null);
  assert.ok(heavy.peak > 0);
});

test("the self-directed alternative is modeled on its own assumptions", () => {
  const r = calculate(fixture);
  close(r.rows[0].baseline - r.rows[0].selfCost, -100);
  close(r.rows[5].selfCost, r.rows[5].baseline + (50 - 150) / 12);
});

test("corporate departments have no revenue or partner figures", () => {
  const corp: MemberInputs = { ...fixture, kind: "corporate", revenue: 0 };
  const r = calculate(corp);
  assert.equal(r.annual[0].partnerCashChange, null);
  assert.throws(() => validate({ ...fixture, revenue: 1000 }), /exceed revenue/);
});

test("validation rejects broken schedules and rates", () => {
  assert.throws(() => validate({ ...fixture, services: [{ ...fixture.services[0], start: 0 }] }), /schedule/);
  assert.throws(() => validate({ ...fixture, services: [{ ...fixture.services[0], scope: 120 }] }), /Percentage/);
  assert.throws(() => validate({ ...fixture, services: [{ ...fixture.services[0], name: " " }] }), /service name/);
  assert.throws(() => validate({ ...fixture, services: [] }), /services/);
  assert.throws(() => validate({ ...fixture, partners: 1.5 }), /partner count/);
  assert.throws(() => validate({ ...fixture, selfSavings: 99999 }), /Self-directed/);
});

test("migrate keeps the baseline's audience and merges services by position", () => {
  const stored = { kind: "corporate", inflation: 3, extra: 1, services: [{ name: "Renamed", scope: 50, nope: 2 }, { annualCost: 600 }] };
  const m = migrate("mlo-v2", stored, fixture);
  assert.equal(m.kind, "law");
  assert.equal(m.inflation, 3);
  assert.equal((m as Record<string, unknown>).extra, undefined);
  assert.equal(m.services.length, 2);
  assert.equal(m.services[0].name, "Renamed");
  assert.equal(m.services[0].scope, 50);
  assert.equal(m.services[0].annualCost, 800);
  assert.equal(m.services[1].name, "Service B");
  assert.equal(m.services[1].annualCost, 600);
  assert.equal((m.services[0] as Record<string, unknown>).nope, undefined);
  assert.deepEqual(migrate("mlo-v3", {}, fixture), fixture);
  assert.throws(() => migrate("mlo-v9", stored, fixture), /Unknown MLO engine version/);
});

test("service patch previews reject names and unknown fields", () => {
  assert.equal(previewServicePatch(fixture, 1, { scope: 75 }).services[1].scope, 75);
  assert.throws(() => previewServicePatch(fixture, 1, { name: 1 }), /Invalid field/);
  assert.throws(() => previewServicePatch(fixture, 9, { scope: 75 }), /Invalid service patch/);
  assert.throws(() => previewServicePatch(fixture, 0, { scope: 150 }), /Percentage/);
});
