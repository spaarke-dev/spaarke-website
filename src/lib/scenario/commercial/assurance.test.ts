/**
 * Managed Capability Assurance (BP-02 FR-79, task 090): retirement gates,
 * suspension, floor and fallback once, capacity blockers and the delayed
 * readiness stress. Synthetic values only; failures name the case.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { assuranceBlockers, assuranceMonth, assuranceSchedule, cohortAssurance, projectedServices, proxyService, readinessAt, readinessCounts, validateAssurance, type ServiceAssurance } from "./assurance";

const service = (over: Partial<ServiceAssurance> = {}): ServiceAssurance => ({
  id: "intake",
  label: "Intake",
  plannedCost: 50,
  plannedReduction: 12,
  requiredFloor: 0,
  fallbackCost: 0,
  fallbackIncluded: false,
  overlapCost: 0,
  pilotMonth: null,
  acceptanceMonth: 4,
  scheduledExitMonth: 6,
  suspensions: [],
  requiredCapacity: 100,
  providedCapacity: 120,
  projected: false,
  ...over,
});

const costs = (s: ServiceAssurance, months = 12) => Array.from({ length: months }, (_, i) => assuranceMonth(s, i + 1).total);

test("no retirement before both acceptance and the scheduled exit", () => {
  const c = costs(service());
  c.slice(0, 5).forEach((v, i) => assert.equal(v, 50, `month ${i + 1}: full cost before the exit`));
  c.slice(5).forEach((v, i) => assert.equal(v, 38, `month ${i + 6}: reduced from the exit`));
  // Exit scheduled before acceptance: retirement waits for acceptance.
  const early = costs(service({ acceptanceMonth: 8, scheduledExitMonth: 3 }));
  assert.deepEqual(early.map((v) => v < 50), [false, false, false, false, false, false, false, true, true, true, true, true]);
  // Accepted but no exit scheduled, or an exit but never accepted: no retirement.
  assert.ok(costs(service({ scheduledExitMonth: null })).every((v) => v === 50), "no exit scheduled");
  assert.ok(costs(service({ acceptanceMonth: null })).every((v) => v === 50), "never accepted");
});

test("a suspension restores the full resource cost, then retirement resumes", () => {
  const s = service({ suspensions: [{ from: 8, to: 9 }] });
  const c = costs(s);
  assert.equal(c[6], 38, "retired in month 7");
  assert.equal(c[7], 50, "restored in month 8");
  assert.equal(c[8], 50, "restored in month 9");
  assert.equal(c[9], 38, "retired again in month 10");
  assert.equal(readinessAt(s, 8), "suspended");
  assert.ok(costs(service({ suspensions: [{ from: 7 }] })).slice(6).every((v) => v === 50), "an open-ended suspension holds the cost");
});

test("the floor binds as max(planned, floor) and fallback is added once", () => {
  const s = service({ plannedCost: 40, plannedReduction: 0, requiredFloor: 44, fallbackCost: 3 });
  const m = assuranceMonth(s, 1);
  assert.equal(m.resource, 44, "the floor raises the resource cost");
  assert.equal(m.floorBinding, true);
  assert.equal(m.total, 47, "separate fallback is added on top");
  assert.equal(assuranceMonth({ ...s, fallbackIncluded: true }, 1).total, 44, "fallback already in the planned cost is not added again");
  // Retirement cannot take cost below the floor.
  const r = service({ plannedCost: 50, plannedReduction: 20, requiredFloor: 42 });
  assert.equal(assuranceMonth(r, 1).resource, 50);
  assert.equal(assuranceMonth(r, 6).resource, 42, "retired cost stops at the floor");
  assert.equal(assuranceMonth(service({ requiredFloor: 30 }), 1).floorBinding, false, "a floor below planned cost does not bind");
});

test("parallel running is added from the pilot until retirement, and never during a suspension", () => {
  const s = service({ pilotMonth: 2, overlapCost: 5, suspensions: [{ from: 9, to: 9 }] });
  const c = costs(s);
  assert.equal(c[0], 50, "no overlap before the pilot");
  for (let m = 2; m <= 5; m++) assert.equal(c[m - 1], 55, `month ${m}: overlap while piloting and accepted, before the exit`);
  assert.equal(c[5], 38, "no overlap once retired");
  assert.equal(c[8], 50, "no overlap during a suspension; the full cost is back");
  assert.equal(readinessAt(s, 2), "pilot");
});

test("insufficient capacity blocks retirement and approval", () => {
  const short = service({ providedCapacity: 90 });
  assert.ok(costs(short).every((v) => v === 50), "no retirement while capacity falls short");
  assert.deepEqual(assuranceBlockers([service(), short]), ["Capacity for Intake is below the contracted workload; fund remediation before approval."]);
  assert.deepEqual(assuranceBlockers([service()]), []);
});

test("delayed readiness raises cost against an otherwise identical case", () => {
  const base = service();
  const delayed = service({ acceptanceMonth: 9, scheduledExitMonth: 10 });
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  assert.ok(sum(assuranceSchedule([delayed], 24)) > sum(assuranceSchedule([base], 24)), "a later readiness costs more");
  assert.ok(assuranceSchedule([delayed], 24).every((v, i) => v >= assuranceSchedule([base], 24)[i]), "and never less in any month");
});

test("cohort months come from the kernel context, and services add up", () => {
  const two = [service(), service({ id: "review", label: "Review", plannedCost: 30, plannedReduction: 0 })];
  const c = cohortAssurance(two, { monthsLive: 0 });
  assert.equal(c.total, 80);
  assert.equal(c.byService.intake.state, "not-ready");
  assert.equal(cohortAssurance(two, { monthsLive: 5 }).byService.intake.retired, true, "monthsLive 5 is cohort month 6");
  assert.deepEqual(projectedServices([service({ projected: true })]), ["Intake"]);
});

test("invalid services are refused, naming the service", () => {
  const refused = (s: Partial<ServiceAssurance>, re: RegExp) => assert.throws(() => validateAssurance([service(s)]), re);
  refused({ plannedReduction: 60 }, /reduction exceeds the planned cost: intake/);
  refused({ requiredFloor: -1 }, /Invalid requiredFloor: intake/);
  refused({ acceptanceMonth: 0 }, /acceptanceMonth must be a whole cohort month/);
  refused({ pilotMonth: 6, acceptanceMonth: 4 }, /pilot starts after acceptance/);
  refused({ suspensions: [{ from: 5, to: 3 }] }, /Invalid suspension/);
  assert.throws(() => validateAssurance([service(), service()]), /Duplicate service ID: intake/);
  validateAssurance([service()]);
});

test("the derived service takes its gates from the lags, and counts cohorts by gate (task 092)", () => {
  const s = proxyService({ readinessLag: 2, retirementLag: 4 });
  assert.deepEqual([s.acceptanceMonth, s.scheduledExitMonth, s.projected], [3, 5, true]);
  assert.deepEqual(assuranceBlockers([s]), [], "no capacity entered: adequate");
  assert.equal(assuranceBlockers([proxyService({ readinessLag: 0, retirementLag: 0 }, { requiredCapacity: 10, providedCapacity: 8, projected: false })]).length, 1);
  // Two cohorts in month 1, one in month 3.
  const c = readinessCounts([2, 0, 1, 0, 0, 0, 0], s);
  assert.deepEqual(c.notReady, [2, 2, 1, 1, 0, 0, 0]);
  assert.deepEqual(c.accepted, [0, 0, 2, 2, 1, 1, 0]);
  assert.deepEqual(c.retired, [0, 0, 0, 0, 2, 2, 3]);
  c.notReady.forEach((n, i) => assert.equal(n + c.accepted[i] + c.retired[i], [2, 2, 3, 3, 3, 3, 3][i], `month ${i + 1}: every live cohort once`));
});
