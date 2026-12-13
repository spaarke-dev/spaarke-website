import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { syntheticV5 } from "@/lib/scenario/commercial/fixtures";
import { calculate, INVESTOR_V5_ENGINE_VERSION } from "@/lib/scenario/investor-v5";
import { DECK_EXHIBITS } from "./dependencies";
import { deckMapChoices, deckRoot, DeckError, mapApplies, slideAlt, stagedVersionName, validateExhibitMap } from "./deck-map";
import { prepareDeckScenario, renderDeckSlide, stageDeckFromScenario, type DeckSet } from "./deck-render";
import {
  deckFileName,
  deckManifestName,
  deckMapName,
  deckPointerName,
  deckStagedName,
  listStagedDecks,
  memoryDeckStore,
  publishDeckVersion,
  publishedDeck,
  readDeckPointer,
  rollbackDeck,
  rollbackTarget,
  saveExhibitMap,
  stageDeckVersion,
  type DeckDeps,
} from "./deck-versions";
import { exhibitById } from "./registry";
import { snapshotBlobName } from "./release-admin";
import { R6_EXHIBIT_IDS } from "./staff-exhibits";
import type { ExhibitDef } from "./types";

// Update Pitch Deck (owner decision 2026-12-13), on synthetic fixtures only.

const SLUG = "synthetic-raise";
const BASE = "2026-01-02";
const approver: Principal = { userId: "approver1", userDetails: "approver@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const other: Principal = { userId: "other1", userDetails: "other@example.test", identityProvider: "aad", roles: ["admin", "investor"] };
const APPROVERS = "aad:approver1";
const SLIDES = [1, 2, 3, 4].map((n) => ({ n, full: `0${n}.webp`, thumb: `0${n}-thumb.webp`, alt: `Synthetic slide ${n}`, ...(n === 4 ? { appendix: true as const } : {}) }));
const SET: DeckSet = { inputs: syntheticV5, version: "2026-01-01-test", modelVersion: "00.00" };

function deps(): DeckDeps & { store: ReturnType<typeof memoryDeckStore> } {
  let t = Date.UTC(2026, 11, 13, 9);
  return { store: memoryDeckStore(), isApprover: (p) => canApprove(p, APPROVERS), now: () => new Date((t += 60_000)) };
}

/** A published synthetic deck: manifest, distinct bytes per file, and the pointer as the upload script writes it. */
async function seed(d: DeckDeps): Promise<void> {
  const put = (name: string, body: Buffer, type = "image/webp") => d.store.putIfAbsent(name, body, type);
  for (const s of SLIDES) {
    await put(deckFileName(SLUG, BASE, s.full), Buffer.from(`full-${s.n}-bytes`));
    await put(deckFileName(SLUG, BASE, s.thumb), Buffer.from(`thumb-${s.n}-bytes`));
  }
  await put(deckManifestName(SLUG, BASE), Buffer.from(JSON.stringify({ version: BASE, slides: SLIDES })), "application/json");
  await d.store.put(deckPointerName(SLUG), Buffer.from(JSON.stringify({ version: BASE })), "application/json", null);
}

const fakeRender = async ({ n, exhibitId }: { n: number; exhibitId: string }) => ({ full: Buffer.from(`new-${n}`), thumb: Buffer.from(`new-thumb-${n}`), alt: `Alt for ${exhibitId}`, exhibitVersion: 1 });
const snap = (id: string) => ({ snapshotId: id, inputHash: "a".repeat(64), outputHash: "b".repeat(64) });

// ----- The map -----

test("the deck choices are the investor finance exhibits of the shared registry, never R6", () => {
  const ids = deckMapChoices().map((c) => c.exhibitId);
  assert.ok(ids.length > 0 && ids.every((id) => (DECK_EXHIBITS as readonly string[]).includes(id)), ids.join(", "));
  for (const id of ids) assert.ok(exhibitById(id)!.audiences.includes("investor"));
  for (const r6 of R6_EXHIBIT_IDS) assert.ok(!ids.includes(r6), `${r6} is offered`);
});

test("map validation refuses unknown exhibits, R6 and slides that are not in the deck", () => {
  const ok = deckMapChoices()[0].exhibitId;
  assert.deepEqual(validateExhibitMap({ "2": ok, "3": "keep", "1": "" }, SLIDES, BASE), { deckVersion: BASE, map: { "2": ok } });
  const refused = (raw: unknown, re: RegExp) => assert.throws(() => validateExhibitMap(raw, SLIDES, BASE), (e: unknown) => e instanceof DeckError && re.test(e.message));
  refused({ "2": "no.such-exhibit" }, /cannot be placed/);
  for (const r6 of R6_EXHIBIT_IDS) refused({ "2": r6 }, /cannot be placed/);
  // An exhibit the registry holds but the deck does not place (Our Pitch's revenue chart).
  refused({ "2": "network.annual-revenue" }, /cannot be placed/);
  refused({ "9": ok }, /not in deck/);
  refused({ "0": ok }, /not in deck/);
  refused({ "-1": ok }, /not in deck/);
  refused({ "2.5": ok }, /not in deck/);
  refused({ "2": 7 }, /cannot be placed/);
  refused(["x"], /must be an object/);
  assert.throws(() => validateExhibitMap({}, SLIDES, "not-a-version"), DeckError);
});

test("versions: a staged version extends its upload; a map applies across one upload's versions", () => {
  assert.equal(stagedVersionName(BASE, "0123abcd99887766"), `${BASE}-s0123abcd`);
  // Staging from a staged version replaces the suffix rather than growing it.
  assert.equal(stagedVersionName(`${BASE}-s0123abcd`, "ffffeeee00001111"), `${BASE}-sffffeeee`);
  assert.equal(deckRoot(`${BASE}-sffffeeee`), BASE);
  assert.ok(mapApplies({ deckVersion: BASE }, `${BASE}-sffffeeee`));
  assert.ok(!mapApplies({ deckVersion: BASE }, "2026-02-01"));
  assert.throws(() => stagedVersionName(BASE, "not-hex"), DeckError);
  assert.equal(slideAlt("Title.", "Conclusion."), "Title. Conclusion.");
  assert.equal(slideAlt("T", "x".repeat(400)).length, 300);
});

test("saving the map checks it against the published deck", async () => {
  const d = deps();
  await assert.rejects(saveExhibitMap(d, SLUG, { "2": deckMapChoices()[0].exhibitId }), /No deck is uploaded/);
  await seed(d);
  await assert.rejects(saveExhibitMap(d, SLUG, { "5": deckMapChoices()[0].exhibitId }), /not in deck/);
  const m = await saveExhibitMap(d, SLUG, { "3": deckMapChoices()[1].exhibitId });
  assert.equal(m.deckVersion, BASE);
  assert.deepEqual(JSON.parse(d.store.raw(deckMapName(SLUG))!.toString()), m);
});

// ----- Staging -----

test("staging copies unmapped slides byte for byte, replaces mapped ones and leaves current.json alone", async () => {
  const d = deps();
  await seed(d);
  const [a, b] = deckMapChoices();
  await saveExhibitMap(d, SLUG, { "2": a.exhibitId, "4": b.exhibitId });
  const pointerBefore = d.store.raw(deckPointerName(SLUG))!;
  const { record, manifest } = await stageDeckVersion(d, { slug: SLUG, snapshot: snap("0123abcd99887766"), scenarioLabel: "Synthetic", rendererVersion: "r1", by: "staff@example.test", render: fakeRender });
  const v = `${BASE}-s0123abcd`;
  assert.equal(record.version, v);
  assert.equal(record.baseVersion, BASE);
  assert.deepEqual(record.exhibits, [
    { slide: 2, exhibitId: a.exhibitId, exhibitVersion: 1 },
    { slide: 4, exhibitId: b.exhibitId, exhibitVersion: 1 },
  ]);
  for (const s of SLIDES) {
    for (const f of [s.full, s.thumb]) {
      const before = d.store.raw(deckFileName(SLUG, BASE, f))!;
      const after = d.store.raw(deckFileName(SLUG, v, f))!;
      if (s.n === 2 || s.n === 4) assert.ok(!before.equals(after), `${f} was replaced`);
      else assert.ok(before.equals(after), `${f} is byte-identical`);
    }
  }
  assert.deepEqual(manifest, {
    version: v,
    slides: [
      { n: 1, full: "01.webp", thumb: "01-thumb.webp", alt: "Synthetic slide 1" },
      { n: 2, full: "02.webp", thumb: "02-thumb.webp", alt: `Alt for ${a.exhibitId}` },
      { n: 3, full: "03.webp", thumb: "03-thumb.webp", alt: "Synthetic slide 3" },
      { n: 4, full: "04.webp", thumb: "04-thumb.webp", alt: `Alt for ${b.exhibitId}`, appendix: true },
    ],
  });
  assert.deepEqual(JSON.parse(d.store.raw(deckManifestName(SLUG, v))!.toString()), manifest);
  // Staged, not published.
  assert.ok(d.store.raw(deckPointerName(SLUG))!.equals(pointerBefore));
  assert.equal((await publishedDeck(d, SLUG))!.manifest.version, BASE);
  assert.equal((await listStagedDecks(d, SLUG))[0].version, v);
});

test("a staged version is write-once, and a failed render writes nothing", async () => {
  const d = deps();
  await seed(d);
  await saveExhibitMap(d, SLUG, { "2": deckMapChoices()[0].exhibitId });
  const input = { slug: SLUG, snapshot: snap("0123abcd99887766"), scenarioLabel: "Synthetic", rendererVersion: "r1", by: "staff", render: fakeRender };
  await stageDeckVersion(d, input);
  const names = d.store.names();
  await assert.rejects(stageDeckVersion(d, input), /already staged and cannot change/);
  // A file already under the new version's name is never overwritten either.
  await d.store.putIfAbsent(deckFileName(SLUG, `${BASE}-s99999999`, "01.webp"), Buffer.from("x"), "image/webp");
  await assert.rejects(stageDeckVersion(d, { ...input, snapshot: snap("99999999aaaa0000") }), /cannot change/);
  const before = d.store.names();
  await assert.rejects(
    stageDeckVersion(d, { ...input, snapshot: snap("77777777aaaa0000"), render: async () => Promise.reject(new Error("render failed")) }),
    /render failed/,
  );
  assert.deepEqual(d.store.names(), before);
  assert.ok(names.every((n) => before.includes(n)));
});

test("staging needs a map made for this deck upload", async () => {
  const d = deps();
  await seed(d);
  const input = { slug: SLUG, snapshot: snap("0123abcd99887766"), scenarioLabel: "S", rendererVersion: "r1", by: "staff", render: fakeRender };
  await assert.rejects(stageDeckVersion(d, input), /slide map is missing/);
  await d.store.put(deckMapName(SLUG), Buffer.from(JSON.stringify({ deckVersion: "2025-01-01", map: { "2": deckMapChoices()[0].exhibitId } })), "application/json", null);
  await assert.rejects(stageDeckVersion(d, input), /another deck upload/);
  // A stored map that names R6 is refused when it is used, even if written by hand.
  const m = await d.store.get(deckMapName(SLUG));
  await d.store.put(deckMapName(SLUG), Buffer.from(JSON.stringify({ deckVersion: BASE, map: { "2": R6_EXHIBIT_IDS[0] } })), "application/json", m!.etag);
  await assert.rejects(stageDeckVersion(d, input), /cannot be placed/);
});

// ----- Publish and roll back -----

test("publishing needs an approver and moves the pointer; rollback returns to the base version", async () => {
  const d = deps();
  await seed(d);
  await saveExhibitMap(d, SLUG, { "2": deckMapChoices()[0].exhibitId });
  const base = { slug: SLUG, scenarioLabel: "S", rendererVersion: "r1", by: "staff", render: fakeRender };
  const { record } = await stageDeckVersion(d, { ...base, snapshot: snap("0123abcd99887766") });
  await assert.rejects(publishDeckVersion(d, SLUG, record.version, other), /Only an approver/);
  await assert.rejects(publishDeckVersion(d, SLUG, record.version, null), /Only an approver/);
  await assert.rejects(rollbackDeck(d, SLUG, other), /Only an approver/);
  assert.equal((await readDeckPointer(d, SLUG))!.pointer.version, BASE);
  await assert.rejects(publishDeckVersion(d, SLUG, "2026-09-09", approver), /not stored/);

  const p = await publishDeckVersion(d, SLUG, record.version, approver);
  assert.equal(p.from, BASE);
  const after = (await readDeckPointer(d, SLUG))!.pointer;
  assert.equal(after.version, record.version);
  assert.equal(after.history!.at(-1)!.by, "approver@example.test");
  // The viewer reads `version` from the pointer, as the upload script writes it.
  assert.equal(JSON.parse(d.store.raw(deckPointerName(SLUG))!.toString()).version, record.version);
  await assert.rejects(publishDeckVersion(d, SLUG, record.version, approver), /already published/);

  // A second staging from the published staged version keeps the upload as its root.
  const second = (await stageDeckVersion(d, { ...base, snapshot: snap("fedcba9876543210") })).record;
  assert.equal(second.baseVersion, record.version);
  assert.equal(second.version, `${BASE}-sfedcba98`);
  await publishDeckVersion(d, SLUG, second.version, approver);
  assert.equal(await rollbackTarget(d, SLUG), record.version);
  assert.equal((await rollbackDeck(d, SLUG, approver)).pointer.version, record.version);
  assert.equal((await rollbackDeck(d, SLUG, approver)).pointer.version, BASE);
  // The upload has no record and its pointer entry replaced nothing earlier: there is nowhere to go.
  await assert.rejects(rollbackDeck(d, SLUG, approver), /no earlier version/);
  // Nothing was deleted.
  assert.ok(d.store.raw(deckManifestName(SLUG, second.version)));
  assert.ok(d.store.raw(deckStagedName(SLUG, record.version)));
});

test("a pointer changed by someone else in between is not overwritten", async () => {
  const d = deps();
  await seed(d);
  await saveExhibitMap(d, SLUG, { "2": deckMapChoices()[0].exhibitId });
  const { record } = await stageDeckVersion(d, { slug: SLUG, snapshot: snap("0123abcd99887766"), scenarioLabel: "S", rendererVersion: "r1", by: "staff", render: fakeRender });
  const realPut = d.store.put.bind(d.store);
  d.store.put = async (name, body, type, ifMatch) => {
    // Someone re-uploads the deck between the read and the write.
    await realPut(name, Buffer.from(JSON.stringify({ version: BASE })), type, ifMatch);
    return realPut(name, body, type, ifMatch);
  };
  await assert.rejects(publishDeckVersion(d, SLUG, record.version, approver), /pointer changed/);
});

// ----- Rendering from a scenario -----

test("a rendered slide is a 1600 x 900 PNG whose identity line carries the snapshot id", async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const exhibit = exhibitById(deckMapChoices()[0].exhibitId) as ExhibitDef<any>;
  const s = await renderDeckSlide({
    exhibit,
    result: calculate(syntheticV5),
    identity: { scenarioLabel: "Synthetic scenario", snapshotId: "0123abcd99887766", asOf: "2026-12-13", versionLine: "Engine test" },
    inputHash: "a".repeat(64),
    outputHash: "b".repeat(64),
    thumbWidth: 480,
  });
  const png = await sharp(s.png).metadata();
  assert.equal(png.format, "png");
  assert.deepEqual([png.width, png.height], [1600, 900]);
  const full = await sharp(s.full).metadata();
  assert.deepEqual([full.format, full.width, full.height], ["webp", 1600, 900]);
  const thumb = await sharp(s.thumb).metadata();
  assert.deepEqual([thumb.format, thumb.width, thumb.height], ["webp", 480, 270]);
  assert.ok(s.svg.includes("Snapshot 0123abcd99887766"), "identity line names the snapshot");
  assert.ok(s.svg.includes("Synthetic scenario"));
  assert.ok(s.alt.startsWith(exhibit.title.replace(/[.:]+$/, "")));
});

test("Update Pitch Deck end to end: inputs checked and recalculated, snapshot stored, slides rendered, pointer unchanged", async () => {
  const d = deps();
  await seed(d);
  const ex = deckMapChoices()[0].exhibitId;
  await saveExhibitMap(d, SLUG, { "3": ex });
  // Unknown keys and outputs sent by a browser are ignored; the server recalculates.
  const raw = { ...syntheticV5, outputs: { fake: 1 } };
  const { record, scenario } = await stageDeckFromScenario(d, { slug: SLUG, set: SET, rawInputs: raw, rawSelection: { profile: "nope" }, staff: "staff@example.test" });
  assert.equal(scenario.snapshot.engineVersion, INVESTOR_V5_ENGINE_VERSION);
  assert.deepEqual(scenario.selection, { profile: null, scenario: null, investment: null });
  assert.equal(record.snapshotId, scenario.snapshot.snapshotId);
  assert.equal(record.version, stagedVersionName(BASE, scenario.snapshot.snapshotId));
  const stored = JSON.parse(d.store.raw(snapshotBlobName(SLUG, record.snapshotId))!.toString());
  assert.equal(stored.outputHash, record.outputHash);
  const slide = d.store.raw(deckFileName(SLUG, record.version, "03.webp"))!;
  const meta = await sharp(slide).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ["webp", 1600, 900]);
  assert.ok(d.store.raw(deckFileName(SLUG, record.version, "01.webp"))!.equals(d.store.raw(deckFileName(SLUG, BASE, "01.webp"))!));
  assert.equal((await readDeckPointer(d, SLUG))!.pointer.version, BASE);
  assert.throws(() => prepareDeckScenario({ slug: SLUG, set: SET, rawInputs: { ...syntheticV5, seedMonth: 0 }, rawSelection: null, staff: "s" }), /not valid/);
});
