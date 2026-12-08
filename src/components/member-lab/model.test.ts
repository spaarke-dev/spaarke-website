import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  fullYear,
  initialFee,
  model,
  reconciledProfit,
  stressCases,
  validate,
  validateWorkflow,
  workflow,
  workflowDefaults,
  type MemberInputs,
} from "./model";

const law = { ...defaults.law };
const corp = { ...defaults.corp };
const close = (x: number | null, y: number, tol = 1e-6) => {
  assert.ok(x !== null, `expected ${y}, got null`);
  assert.ok(Math.abs(x - y) < tol, `${x} != ${y}`);
};
/** Every service at full scope from month one, transition paid in month one. */
const immediate = (a: MemberInputs) => ({ ...a, goLive: 1, ramp: 1, paymentMonths: 1 });

/** The identities every scenario must satisfy, month by month and year by year. */
function reconciles(a: MemberInputs) {
  const r = model(a);
  let prev = 0;
  for (const m of r.rows) {
    close(m.operating, m.retained + m.residual + m.fee + m.overlap);
    close(m.after, m.operating + m.transition);
    close(m.saving, m.baseline - m.after);
    close(m.cumulative - prev, m.saving);
    prev = m.cumulative;
    // In-scope spend is part of the baseline, never added on top of it.
    assert.ok(m.residual <= m.baseline - m.retained + 1e-9);
  }
  for (const y of r.annual) {
    const months = r.rows.slice((y.year - 1) * 12, y.year * 12);
    for (const k of ["baseline", "retained", "residual", "fee", "overlap", "transition", "after", "saving"] as const)
      close(y[k], months.reduce((s, m) => s + m[k], 0));
    close(y.cumulative, months[11].cumulative);
  }
  close(r.rows.reduce((s, m) => s + m.transition, 0), a.transition);
  return r;
}

test("brief: law firm full-year immediate rollout", () => {
  close(initialFee(law), 2313);
  const f = fullYear(law);
  close(f.recurring, 257);
  close(f.net, 157);
  close(f.perPartnerBefore, 650);
  close(f.perPartnerAfter, 701.4);
  const r = model(immediate(law));
  close(r.annual[0].saving, 157);
  close(r.steady, 257);
  close(r.annual[0].overlap, 0);
});

test("brief: corporate full-year immediate rollout", () => {
  const f = fullYear(corp);
  close(f.recurring, 120);
  close(f.net, 60);
  assert.equal(f.perPartnerAfter, null);
  close(model(immediate(corp)).annual[0].saving, 60);
});

test("default phased model: scope ramps from the go-live month", () => {
  const r = reconciles(law);
  assert.deepEqual(
    r.rows.slice(0, 7).map((m) => m.scope),
    [0, 0, 0.25, 0.5, 0.75, 1, 1],
  );
  // Overlap only while scope is partial: months 3, 4 and 5.
  close(r.annual[0].overlap, 45);
  // Transition paid in month one, before any scope is live.
  close(r.rows[0].saving, -100);
  assert.ok(r.breakEven !== null);
  const be = r.breakEven!;
  assert.ok(r.rows.slice(be - 1).every((m) => m.cumulative >= 0));
  assert.ok(r.rows[be - 2].cumulative < 0);
  assert.equal(r.rows[be - 1].scope, 1);
  close(r.peak, Math.max(...r.rows.map((m) => -m.cumulative)));
  reconciles(corp);
});

test("delayed go-live, partial retirement and a payment spread", () => {
  const a = { ...law, goLive: 12, ramp: 6, retirement: 60, paymentMonths: 24 };
  const r = reconciles(a);
  assert.equal(r.rows[10].scope, 0);
  assert.equal(r.rows[16].scope, 1);
  close(r.rows[0].transition, 100 / 24);
  assert.equal(r.rows[24].transition, 0);
  // 40% of in-scope spend stays as residual cost at full scope.
  close(r.rows[20].residual, (2570 / 12) * 0.4);
  close(r.steady, 2570 * (0.6 - 1 + 0.1));
  // Break-even cannot come before the last transition payment.
  assert.ok(r.breakEven === null || r.breakEven >= 24);
});

test("no savings, negative savings and no break-even", () => {
  const flat = reconciles({ ...law, discount: 0 });
  close(flat.steady, 0);
  const negative = reconciles({ ...law, retirement: 0 });
  assert.ok(negative.steady < 0);
  assert.ok(negative.annual[4].cumulative < 0);
  assert.equal(negative.breakEven, null);
  close(negative.peak, -negative.annual[4].cumulative);
});

test("zero in-scope cost leaves only transition and overlap", () => {
  const r = reconciles({ ...law, eligible: 0 });
  close(r.steady, 0);
  r.rows.forEach((m) => close(m.fee, 0));
  close(r.annual[4].cumulative, -(100 + 3 * 15));
});

test("slow transition and baseline cost increases", () => {
  const slow = reconciles({ ...law, goLive: 24, ramp: 24 });
  assert.equal(slow.rows[45].scope, 23 / 24);
  assert.equal(slow.rows[46].scope, 1);
  const growth = reconciles({ ...law, baselineGrowth: 5 });
  close(growth.annual[1].baseline, 5750 * 1.05);
  close(growth.annual[1].retained, 3180 * 1.05);
  // The fee is set on year-one in-scope spend; growth raises only the baseline it replaces.
  close(growth.annual[2].fee, 2313 * 0.97 ** 2);
  assert.ok(growth.annual[4].cumulative > model(law).annual[4].cumulative);
});

test("stress cases move in the expected direction", () => {
  const [base, slower, faster] = stressCases(law);
  assert.equal(base.result.annual[4].cumulative, model(law).annual[4].cumulative);
  assert.equal(slower.inputs.goLive, 6);
  assert.equal(slower.inputs.retirement, 90);
  close(slower.inputs.transition, 150);
  assert.equal(faster.inputs.ramp, 2);
  assert.ok(slower.result.annual[4].cumulative < base.result.annual[4].cumulative);
  assert.ok(faster.result.annual[4].cumulative > base.result.annual[4].cumulative);
  // Bounds hold at the edges.
  const edge = stressCases({ ...law, goLive: 24, ramp: 1, retirement: 5 });
  assert.equal(edge[1].inputs.goLive, 24);
  assert.equal(edge[1].inputs.retirement, 0);
  assert.equal(edge[2].inputs.ramp, 1);
});

test("validation: invalid and conflicting inputs", () => {
  assert.doesNotThrow(() => validate(law, "law"));
  assert.doesNotThrow(() => validate(corp, "corp"));
  // Corporate departments have no revenue, profit or partners to check.
  assert.throws(() => validate(corp, "law"));
  assert.throws(() => validate({ ...law, eligible: 6000 }, "law"), /cannot exceed/);
  assert.throws(() => validate({ ...law, revenue: 9500 }, "law"), /must equal current partner profit/);
  assert.throws(() => validate({ ...law, partners: 2.5 }, "law"), /whole number/);
  assert.throws(() => validate({ ...law, goLive: 25 }, "law"), /Go-live/);
  assert.throws(() => validate({ ...law, discount: Number.NaN }, "law"));
  assert.throws(() => validate({ ...corp, total: -1 }, "corp"));
  close(reconciledProfit({ ...law, revenue: 9500 }), 3750);
  assert.equal(reconciledProfit({ ...law, revenue: 5000 }), null);
});

test("workflow sensitivity stays separate and realizes only positive savings", () => {
  const w = workflow(workflowDefaults);
  close(w.current, 180);
  close(w.after, 75);
  close(w.laborSaved, 120);
  close(w.realized, 105);
  close(w.hours, 20000 * 8 / 60);
  close(workflow({ ...workflowDefaults, realization: 50 }).realized, 60 - 15);
  // Slower with MLO: the labor increase counts in full, realization does not soften it.
  close(workflow({ ...workflowDefaults, after: 14, realization: 50 }).realized, -30 - 15);
  assert.throws(() => validateWorkflow({ ...workflowDefaults, realization: 101 }));
  assert.throws(() => validateWorkflow({ ...workflowDefaults, hourly: -1 }));
  // Changing the workflow leaves the MLO model untouched.
  const otherWorkflow = { ...law, volume: 1, before: 99 };
  assert.deepEqual(model(otherWorkflow).annual, model(law).annual);
});
