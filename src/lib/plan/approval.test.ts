/**
 * Review and approval rules (task 059): who approves, what blocks approval,
 * and what an audit entry may hold. Synthetic fixture only.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Principal } from "@/lib/market/principal";
import { approvalBlockers, approverIds, canApprove, cleanNote, reviewAuditFields, reviewChecklist, type ReferenceState, type ReviewInput } from "./approval";
import { calculatePlan } from "./engine";
import { planFixture } from "./test-fixture";
import type { PlanInputs } from "./types";

const principal = (userId: string, identityProvider = "aad"): Principal => ({ userId, identityProvider, userDetails: `${userId}@example.test`, roles: ["authenticated", "admin", "investor"] });

/** The fixture with every input approval needs. */
const ready = (mutate?: (p: PlanInputs) => void): PlanInputs => {
  const p = structuredClone(planFixture);
  p.fiscalStart = "2027-01";
  p.openingBalances = { cash: 500, ar: 0, otherWC: 0, fixedGross: 100, accumDep: 40, otherAssets: 0, ap: 60, taxPayable: 0, interestPayable: 0, debt: 0, otherLiabilities: 0, paidIn: 1000, retained: -500 };
  p.tax.reviewed = true;
  p.policies.revenueBasis = "gross";
  mutate?.(p);
  return p;
};

const check = (inputs: PlanInputs, record: Partial<ReviewInput["record"]> = {}, reference: ReferenceState = { kind: "current", failingChecks: [] }) => {
  const { schedules: _s, ...result } = calculatePlan(inputs, undefined, "h"); // eslint-disable-line @typescript-eslint/no-unused-vars
  return reviewChecklist({ record: { status: "under-review", locked: false, submittedBy: "planner@example.test", submittedAt: "2026-12-10T00:00:00Z", ...record }, inputs, result, reference });
};

test("only a listed principal approves; an unset list approves no one", () => {
  const list = "aad:ralph-id, dev:dev,not valid,aad:";
  assert.deepStrictEqual([...approverIds(list)], ["aad:ralph-id", "dev:dev"]);
  assert.equal(canApprove(principal("ralph-id"), list), true);
  assert.equal(canApprove(principal("other-admin"), list), false, "another admin");
  assert.equal(canApprove(principal("ralph-id", "github"), list), false, "same id, other provider");
  assert.equal(canApprove(principal("ralph-id"), undefined), false);
  assert.equal(canApprove(principal("ralph-id"), ""), false);
});

test("the seeded fixture is blocked for its missing inputs, named without figures", () => {
  const list = check(structuredClone(planFixture));
  const blockers = approvalBlockers(list);
  assert.deepStrictEqual(
    list.map((i) => [i.id, i.state]),
    [
      ["checks", "attention"], // the opening-balance check is skipped without balances
      ["reference", "pass"],
      ["opening", "blocked"],
      ["policy", "blocked"],
      ["launch", "pass"],
      ["liquidity", "attention"],
      ["status", "pass"],
    ],
  );
  for (const text of ["Set the fiscal start month.", "Enter the opening balances.", "Finance must review the tax approach, on or off.", "Decide whether revenue is reported gross or net."]) {
    assert.ok(blockers.includes(text), text);
  }
  assert.ok(!blockers.some((b) => /\d{3,}/.test(b)), "no amounts in the reasons");
  assert.ok(!blockers.some((b) => /capitalization/.test(b)), "an open capitalization policy is shown, but does not block");
});

test("a complete plan has no blockers; open policies and proposed funding are attention only", () => {
  const list = check(ready());
  assert.deepStrictEqual(approvalBlockers(list), []);
  assert.equal(list.find((i) => i.id === "policy")!.state, "attention", "capitalization policy not approved");
  assert.ok(list.find((i) => i.id === "liquidity")!.reasons.includes("Included funding is proposed, not committed."));
});

test("failing checks block approval with their names", () => {
  const p = ready();
  const { schedules: _s, ...result } = calculatePlan(p, undefined, "h"); // eslint-disable-line @typescript-eslint/no-unused-vars
  const broken = { ...result, checks: result.checks.map((c) => (c.id === "bs-balance" ? { ...c, status: "fail" as const, failingMonths: [7, 8] } : c)) };
  const list = reviewChecklist({ record: { status: "under-review", locked: false }, inputs: p, result: broken, reference: { kind: "current", failingChecks: [] } });
  assert.deepStrictEqual(approvalBlockers(list), ["Balance sheet balances fails in month 7 and later."]);
  const ref = check(ready(), {}, { kind: "current", failingChecks: ["cash-rollforward"] });
  assert.deepStrictEqual(approvalBlockers(ref), ['The reference\'s own check "Cash rolls forward" fails on this engine.']);
  assert.equal(check(ready(), {}, { kind: "missing" }).find((i) => i.id === "reference")!.state, "attention", "a missing reference does not block");
});

test("a funding shortfall blocks approval until a corrective plan is documented", () => {
  const short = ready((p) => (p.financing.events = []));
  const blocked = approvalBlockers(check(short));
  assert.equal(blocked.length, 2);
  assert.match(blocked[0], /^Cash falls below zero in month \d+\.$/);
  assert.match(blocked[1], /No corrective plan is documented/);
  const planned = check(short, { correctivePlan: "Bridge financing agreed in principle." });
  assert.deepStrictEqual(approvalBlockers(planned), []);
  assert.equal(planned.find((i) => i.id === "liquidity")!.state, "attention");
});

test("notes are cleaned and bounded; audit fields carry no note and no figure", () => {
  assert.equal(cleanNote("  first line  \r\nsecond  ", "the reason", true), "first line\nsecond");
  assert.equal(cleanNote(undefined, "the corrective plan", false), "");
  assert.throws(() => cleanNote("", "the reason for returning the plan", true), /Write the reason for returning the plan\./);
  assert.throws(() => cleanNote("x".repeat(2001), "the reason", true), /under 2,000 characters/);
  assert.throws(() => cleanNote("bad\u0007bell", "the reason", true), /cannot be saved/);
  assert.throws(() => cleanNote(42, "the reason", true), /must be text/);
  const fields = reviewAuditFields(3, "under-review", "f".repeat(64), { correctivePlan: true });
  assert.deepStrictEqual(Object.keys(fields).sort(), ["correctivePlan", "inputHash", "status", "version"]);
  assert.equal(fields.correctivePlan, true);
});
