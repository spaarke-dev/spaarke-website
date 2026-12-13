// BP-03 task 063: investor surfaces read the release pointer. Synthetic fixtures and ids only; no figure here is real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AssumptionSet } from "@/lib/scenario/assumption-sets";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { calculate, INVESTOR_V5_ENGINE_VERSION, type InvestorV5Inputs } from "@/lib/scenario/investor-v5";
import type { ServedLab } from "@/lib/scenario/served";
import { pitchExhibitsFor, pitchTile } from "@/lib/engagement/pitch-source";
import { NETWORK_ANNUAL_REVENUE } from "@/lib/engagement/plan-series";
import { InvestorResultsV5 } from "@/components/scenario/investor/ResultsV5";
import { networkAnnualRevenue } from "./exhibits/network-annual-revenue";
import { snapshotBlobName } from "./release-admin";
import { isPinned, isReleasedScenario, pinKey, pinnedFor, releasedIdentity, type LabRelease } from "./release-identity";
import { releasedResult } from "./released";
import { createRelease, memoryReleaseStore, publishRelease, type ReleaseDeps, type ReleaseExhibit } from "./releases";
import { makeSnapshot, outputHash } from "./snapshot";
import type { Principal } from "@/lib/market/principal";

const PROGRAM = "synthetic-program";
const approver: Principal = { userId: "approver1", userDetails: "approver@example.test", identityProvider: "aad", roles: ["admin"] };
const V = networkAnnualRevenue.version;

function deps(): ReleaseDeps & { store: ReturnType<typeof memoryReleaseStore> } {
  let t = Date.UTC(2026, 11, 13, 9);
  return { store: memoryReleaseStore(), isApprover: () => true, now: () => new Date((t += 60_000)) };
}

function record(inputs: InvestorV5Inputs = syntheticV5, engineVersion = INVESTOR_V5_ENGINE_VERSION) {
  const s = makeSnapshot(
    { engine: "investor-v5", engineVersion, inputs, outputs: calculate(inputs) },
    { snapshotId: "set-test-1-synthetic", setId: "test-1", lifecycle: "approved-canonical", tenant: { program: PROGRAM } },
    new Date(Date.UTC(2026, 11, 13, 8)),
  );
  return s;
}

const OUR_PITCH: ReleaseExhibit = { exhibitId: NETWORK_ANNUAL_REVENUE, version: V, variant: "exhibit", rendererVersion: "1", consumer: "our-pitch.network-annual-revenue" };
const LAB: ReleaseExhibit = { exhibitId: NETWORK_ANNUAL_REVENUE, version: V, variant: "interactive", rendererVersion: "1", consumer: "lab.network-annual-revenue" };

/** Store a snapshot (as release-admin does) and publish a release pinning it. */
async function publish(
  d: ReturnType<typeof deps>,
  stored: Record<string, unknown> | null,
  opts: { outputHash?: string; exhibits?: ReleaseExhibit[]; snapshotId?: string } = {},
) {
  if (stored) await d.store.putIfAbsent(snapshotBlobName(PROGRAM, String(stored.snapshotId)), JSON.stringify(stored));
  const release = await createRelease(
    d,
    PROGRAM,
    {
      releaseId: "investor-test-1",
      audience: "investor",
      snapshotId: opts.snapshotId ?? String(stored?.snapshotId ?? "set-test-1-synthetic"),
      outputHash: opts.outputHash ?? String(stored?.outputHash ?? "a".repeat(64)),
      exhibits: opts.exhibits ?? [OUR_PITCH, LAB],
      rationale: "Synthetic release",
      changedParameters: [],
    },
    approver,
  );
  await publishRelease(d, PROGRAM, "investor", release.releaseId, approver);
  return release;
}

test("no release published: null, so surfaces keep their pre-release path", async () => {
  const d = deps();
  assert.equal(await releasedResult(PROGRAM, "investor", { store: d.store }), null);
  // Storage not configured: no release can exist.
  assert.equal(await releasedResult(PROGRAM, "investor", { store: null }), null);
  // A release for another audience does not count.
  await publish(d, record());
  assert.equal(await releasedResult(PROGRAM, "investor-plan", { store: d.store }), null);
});

test("the released result equals the engine run on the snapshot's inputs", async () => {
  const d = deps();
  const s = record();
  const release = await publish(d, s);
  const r = await releasedResult(PROGRAM, "investor", { store: d.store });
  assert.ok(r && r.ok, r && !r.ok ? r.reason : "released");
  assert.equal(r.release.releaseId, release.releaseId);
  assert.equal(r.release.publishedAt !== undefined, true);
  assert.equal(r.snapshot.snapshotId, s.snapshotId);
  assert.deepEqual(r.result, calculate(s.inputs));
  assert.equal(outputHash(r.result), release.outputHash);
});

test("a tampered snapshot gives the error state, never another figure source", async () => {
  // Inputs changed after the hashes were taken.
  {
    const d = deps();
    const s = record();
    await publish(d, { ...s, inputs: { ...s.inputs, launches3: (s.inputs as { launches3: number }).launches3 + 1 } });
    const r = await releasedResult(PROGRAM, "investor", { store: d.store });
    assert.ok(r && !r.ok);
    assert.match(r.reason, /does not reproduce its stored hashes/);
    assert.equal(r.release?.releaseId, "investor-test-1");
    assert.ok(!("result" in r), "no result in the error state");
  }
  // Hashes consistent with each other but not with what the engine produces.
  {
    const d = deps();
    const s = record();
    await publish(d, { ...s, outputHash: "b".repeat(64) });
    const r = await releasedResult(PROGRAM, "investor", { store: d.store });
    assert.ok(r && !r.ok && /does not reproduce/.test(r.reason));
  }
  // The release pins an output hash the stored snapshot does not carry.
  {
    const d = deps();
    await publish(d, record(), { outputHash: "c".repeat(64) });
    const r = await releasedResult(PROGRAM, "investor", { store: d.store });
    assert.ok(r && !r.ok && /output hash/.test(r.reason));
  }
});

test("another engine version or a missing snapshot gives the error state", async () => {
  {
    const d = deps();
    await publish(d, record(syntheticV5, "investor-v5.00.00-old"));
    const r = await releasedResult(PROGRAM, "investor", { store: d.store });
    assert.ok(r && !r.ok);
    assert.match(r.reason, /calculated on engine investor-v5\.00\.00-old/);
  }
  {
    const d = deps();
    await publish(d, null, { snapshotId: "set-missing-1" });
    const r = await releasedResult(PROGRAM, "investor", { store: d.store });
    assert.ok(r && !r.ok && /not stored/.test(r.reason));
  }
  {
    // An unreadable store is an error, not "no release".
    const broken = { get: async () => Promise.reject(new Error("down")), putIfAbsent: async () => false, put: async () => false };
    const r = await releasedResult(PROGRAM, "investor", { store: broken });
    assert.ok(r && !r.ok && r.release === null);
  }
});

test("manifest pins by surface, id, version and variant", () => {
  const release = { releaseId: "r1", snapshotId: "s1", approvedAt: "2026-12-13T09:00:00.000Z", exhibits: [OUR_PITCH, LAB] };
  assert.deepEqual(pinnedFor(release, "our-pitch"), [pinKey(NETWORK_ANNUAL_REVENUE, V, "exhibit")]);
  assert.deepEqual(pinnedFor(release, "lab"), [pinKey(NETWORK_ANNUAL_REVENUE, V, "interactive")]);
  assert.ok(isPinned(release, "our-pitch", NETWORK_ANNUAL_REVENUE, V, "exhibit"));
  assert.ok(!isPinned(release, "our-pitch", NETWORK_ANNUAL_REVENUE, V, "card"), "another variant is not pinned");
  assert.ok(!isPinned(release, "our-pitch", NETWORK_ANNUAL_REVENUE, V + 1, "exhibit"), "another version is not pinned");
  assert.ok(!isPinned(release, "deck", NETWORK_ANNUAL_REVENUE, V, "exhibit"), "another surface is not pinned");
  assert.deepEqual(releasedIdentity(release), { scenarioLabel: "Release r1, approved 2026-12-13", snapshotId: "s1", asOf: "2026-12-13" });
});

// Our Pitch's source and tiles.
const v5Set: AssumptionSet<InvestorV5Inputs> = { engine: "investor-v5", engineVersion: "test", version: "test-1", status: "unreconciled", inputs: syntheticV5 };
const lab = { edition: "v5", engine: { engine: "investor-v5" }, set: v5Set, cases: [], opening: syntheticV5 } as unknown as ServedLab;
const all = () => true;
const exhibitRef = { id: NETWORK_ANNUAL_REVENUE, variant: "exhibit" as const };
const cardRef = { id: NETWORK_ANNUAL_REVENUE, variant: "card" as const };

test("Our Pitch without a release: the served set, as before, with no release identity", () => {
  const p = pitchExhibitsFor(lab, null, all);
  assert.ok(p);
  assert.equal(p.release, undefined, "the footnote stays the standard-plan line");
  assert.equal(p.plan.status, "unreconciled", "and marks the figures illustrative");
  const t = pitchTile(exhibitRef, p);
  assert.ok(t && t !== "pending-release");
  assert.deepEqual(networkAnnualRevenue.series[0].values(t.result as never), networkAnnualRevenue.series[0].values(calculate(syntheticV5)));
  // Every variant renders without a release; nothing is pending release.
  assert.notEqual(pitchTile(cardRef, p), "pending-release");
  assert.equal(pitchExhibitsFor(null, null, all), null);
});

test("Our Pitch with a release: pinned exhibits read the released result; others are pending release", async () => {
  const d = deps();
  // The released snapshot differs from the served set, so the source is visible in the figures.
  const releasedInputs = { ...syntheticV5, launches3: (syntheticV5 as { launches3: number }).launches3 + 1 } as InvestorV5Inputs;
  await publish(d, record(releasedInputs));
  const r = await releasedResult(PROGRAM, "investor", { store: d.store });
  assert.ok(r && r.ok);
  const p = pitchExhibitsFor(lab, r, all);
  assert.ok(p && p.release);
  assert.equal(p.release.releaseId, "investor-test-1");
  assert.equal(p.snapshotId, "set-test-1-synthetic");
  assert.match(p.scenarioLabel, /^Release investor-test-1, approved 2026-12-13$/);
  const t = pitchTile(exhibitRef, p);
  assert.ok(t && t !== "pending-release", "the pinned exhibit renders");
  for (const s of networkAnnualRevenue.series) assert.deepEqual(s.values(t.result as never), s.values(calculate(releasedInputs)), `${s.seriesId} from the release`);
  assert.notDeepEqual(
    networkAnnualRevenue.series.map((s) => s.values(t.result as never)),
    networkAnnualRevenue.series.map((s) => s.values(calculate(syntheticV5))),
    "not the served set's figures",
  );
  assert.equal(pitchTile(cardRef, p), "pending-release", "a variant the manifest does not pin is pending");
  // The snapshot came from the served set's version, so the set's status carries over.
  assert.equal(p.plan.status, "unreconciled");
  assert.equal(pitchExhibitsFor({ ...lab, set: { ...v5Set, status: "reconciled" } } as ServedLab, r, all)!.plan.status, "reconciled");
  // A participant who may not see the exhibit sees nothing, release or not.
  assert.equal(pitchTile(exhibitRef, pitchExhibitsFor(lab, r, () => false)), null);
});

test("Our Pitch with a release that pins nothing for it, or that cannot be served: pending release", async () => {
  const d = deps();
  await publish(d, record(), { exhibits: [LAB] });
  const r = await releasedResult(PROGRAM, "investor", { store: d.store });
  assert.ok(r && r.ok);
  assert.equal(pitchTile(exhibitRef, pitchExhibitsFor(lab, r, all)), "pending-release");
  const failed = pitchExhibitsFor(lab, { ok: false, release: r.release, reason: "synthetic" }, all);
  assert.ok(failed && failed.release);
  assert.equal(pitchTile(exhibitRef, failed), "pending-release", "never the served set");
  assert.equal(pitchTile(cardRef, failed), "pending-release");
});

test("the lab names the release on its opening scenario only", () => {
  const released: LabRelease = {
    releaseId: "investor-test-1",
    snapshotId: "set-test-1-synthetic",
    approvedAt: "2026-12-13T09:00:00.000Z",
    pinned: [pinKey(NETWORK_ANNUAL_REVENUE, V, "interactive")],
    inputs: syntheticV5 as unknown as Record<string, number>,
  };
  assert.ok(isReleasedScenario(syntheticV5 as unknown as Record<string, unknown>, released));
  const opening = renderToStaticMarkup(createElement(InvestorResultsV5, { view: "network", a: syntheticV5, released }));
  assert.ok(opening.includes("Scenario: Release investor-test-1, approved 2026-12-13"), "release identity");
  assert.ok(opening.includes("Snapshot set-test-1-synthetic"), "snapshot id");
  const edited = { ...syntheticV5, launches3: (syntheticV5 as { launches3: number }).launches3 + 1 } as InvestorV5Inputs;
  assert.ok(!isReleasedScenario(edited as unknown as Record<string, unknown>, released));
  const own = renderToStaticMarkup(createElement(InvestorResultsV5, { view: "network", a: edited, released }));
  assert.ok(own.includes("Scenario: Your scenario") && !own.includes("Snapshot set-test-1-synthetic"), "an edit is the investor's own");
  // Not pinned for the lab: the investor's own identity even on the opening inputs.
  const unpinned = renderToStaticMarkup(createElement(InvestorResultsV5, { view: "network", a: syntheticV5, released: { ...released, pinned: [] } }));
  assert.ok(unpinned.includes("Scenario: Your scenario"));
  // No release: unchanged.
  assert.ok(renderToStaticMarkup(createElement(InvestorResultsV5, { view: "network", a: syntheticV5 })).includes("Scenario: Your scenario"));
});
