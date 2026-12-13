/**
 * SERVER-ONLY. Staged investor deck versions (Update Pitch Deck, owner
 * decision 2026-12-13).
 *
 * The deck viewer reads `<campaign>/slides/current.json` and the manifest of
 * the version it names (investor-files.ts). Staging a scenario writes a new
 * version beside the published one and never moves the pointer:
 *
 *   private-investor/<campaign>/slides/<version>/manifest.json      written once
 *   private-investor/<campaign>/slides/<version>/NN.webp, NN-thumb.webp   written once
 *   private-investor/<campaign>/slides/staged/<version>.json         the staging record, written once
 *   private-investor/<campaign>/slides/exhibit-map.json              the slide map (staff edit it)
 *   private-investor/<campaign>/slides/current.json                  { version, publishedAt, history }
 *
 * - Every file of a staged version is written create-if-absent: a version
 *   never changes once written. Unmapped slides are byte copies of the base
 *   version's files; mapped slides are the rendered exhibits.
 * - Publishing is one write of `current.json`, guarded by its ETag, and only
 *   by an approver (`canApprove`, the PLAN_APPROVERS setting). Rollback points
 *   it back at the version the current one was staged from (or the version
 *   it replaced). Nothing is deleted.
 *
 * Storage comes in through `DeckStore`, so the rules are unit-testable
 * without Azure. Ids and hashes only: no figure is logged.
 */
import { BlobSASPermissions, BlobServiceClient } from "@azure/storage-blob";
import { INVESTOR_CONTAINER, LINK_TTL_MS, parseSlideManifest, type SlideManifest } from "@/lib/market/investor-files";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import { DECK_VERSION_RE, DeckError, mapApplies, parseExhibitMap, stagedVersionName, validateExhibitMap, type ExhibitMap } from "./deck-map";

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

export type DeckBlob = { body: Buffer; etag: string };

export interface DeckStore {
  get(name: string): Promise<DeckBlob | null>;
  /** Writes only when nothing is stored under the name; false when something is. */
  putIfAbsent(name: string, body: Buffer, contentType: string): Promise<boolean>;
  /** Writes when the stored ETag is `ifMatch` (null: nothing stored); false when it changed. */
  put(name: string, body: Buffer, contentType: string, ifMatch: string | null): Promise<boolean>;
  /** Names under a prefix, at most `limit`. */
  list(prefix: string, limit?: number): Promise<string[]>;
  /** A short read link, where the store can make one. */
  sign?(name: string, contentType: string, now?: Date): Promise<string | null>;
}

/** An in-memory store for tests and local checks. */
export function memoryDeckStore(): DeckStore & { names(): string[]; raw(name: string): Buffer | null } {
  const data = new Map<string, DeckBlob>();
  let n = 0;
  const tag = () => `"${++n}"`;
  return {
    async get(name) {
      const b = data.get(name);
      return b ? { body: Buffer.from(b.body), etag: b.etag } : null;
    },
    async putIfAbsent(name, body) {
      if (data.has(name)) return false;
      data.set(name, { body: Buffer.from(body), etag: tag() });
      return true;
    },
    async put(name, body, _type, ifMatch) {
      if ((data.get(name)?.etag ?? null) !== ifMatch) return false;
      data.set(name, { body: Buffer.from(body), etag: tag() });
      return true;
    },
    async list(prefix, limit = 500) {
      return [...data.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit);
    },
    names: () => [...data.keys()].sort(),
    raw: (name) => (data.has(name) ? Buffer.from(data.get(name)!.body) : null),
  };
}

/** The production store: the private investor container. Null when storage is not configured. */
export function blobDeckStore(): DeckStore | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  let svc: BlobServiceClient;
  try {
    svc = BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  const status = (err: unknown) => (err as { statusCode?: number }).statusCode;
  // Slide images never change under a name (the upload script's rule); JSON is read fresh.
  const headers = (contentType: string) => ({
    blobContentType: contentType,
    blobCacheControl: contentType === "image/webp" ? "private, max-age=604800, immutable" : "no-store",
  });
  return {
    async get(name) {
      try {
        const res = await container.getBlobClient(name).download();
        const chunks: Buffer[] = [];
        for await (const c of res.readableStreamBody ?? []) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c as string));
        return { body: Buffer.concat(chunks), etag: res.etag ?? "" };
      } catch (err) {
        if (status(err) === 404) return null;
        throw err;
      }
    },
    async putIfAbsent(name, body, contentType) {
      try {
        await container.getBlockBlobClient(name).uploadData(body, { blobHTTPHeaders: headers(contentType), conditions: { ifNoneMatch: "*" } });
        return true;
      } catch (err) {
        if (status(err) === 409) return false;
        throw err;
      }
    },
    async put(name, body, contentType, ifMatch) {
      try {
        await container.getBlockBlobClient(name).uploadData(body, {
          blobHTTPHeaders: headers(contentType),
          conditions: ifMatch === null ? { ifNoneMatch: "*" } : { ifMatch },
        });
        return true;
      } catch (err) {
        if (status(err) === 409 || status(err) === 412) return false;
        throw err;
      }
    },
    async list(prefix, limit = 500) {
      const out: string[] = [];
      try {
        for await (const b of container.listBlobsFlat({ prefix })) {
          out.push(b.name);
          if (out.length >= limit) break;
        }
      } catch (err) {
        if (status(err) !== 404) throw err;
      }
      return out;
    },
    async sign(name, contentType, now = new Date()) {
      try {
        return await container.getBlobClient(name).generateSasUrl({
          permissions: BlobSASPermissions.parse("r"),
          startsOn: new Date(now.getTime() - 5 * 60_000),
          expiresOn: new Date(now.getTime() + LINK_TTL_MS),
          contentType,
        });
      } catch {
        return null;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const SLIDE_FILE_RE = /^[0-9]{2}(-thumb)?\.webp$/;
const JSON_TYPE = "application/json";
const WEBP = "image/webp";

function slides(slug: string): string {
  if (!PROGRAM_RE.test(slug)) throw new DeckError("Invalid campaign");
  return `${slug}/slides`;
}
function checkVersion(version: string): string {
  if (typeof version !== "string" || !DECK_VERSION_RE.test(version)) throw new DeckError("Invalid deck version");
  return version;
}

export const deckPointerName = (slug: string) => `${slides(slug)}/current.json`;
export const deckMapName = (slug: string) => `${slides(slug)}/exhibit-map.json`;
export const deckManifestName = (slug: string, version: string) => `${slides(slug)}/${checkVersion(version)}/manifest.json`;
export const deckStagedName = (slug: string, version: string) => `${slides(slug)}/staged/${checkVersion(version)}.json`;
export function deckFileName(slug: string, version: string, file: string): string {
  if (!SLIDE_FILE_RE.test(file)) throw new DeckError("Invalid slide file");
  return `${slides(slug)}/${checkVersion(version)}/${file}`;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DeckPointerEntry = { action: "publish" | "rollback"; version: string; from: string | null; by: string; at: string };
/** The pointer the viewer reads. The upload script writes `{ version }` alone; publishing adds the rest. */
export type DeckPointer = { version: string; publishedAt?: string; history?: DeckPointerEntry[] };

/** What a staged version records besides its manifest. */
export type StagedDeck = {
  version: string;
  baseVersion: string;
  snapshotId: string;
  inputHash: string;
  outputHash: string;
  scenarioLabel: string;
  exhibits: { slide: number; exhibitId: string; exhibitVersion: number }[];
  rendererVersion: string;
  stagedBy: string;
  stagedAt: string;
};

export type DeckDeps = {
  store: DeckStore;
  /** Who publishes and rolls back. Defaults to the plan approver rule. */
  isApprover?: (p: Principal) => boolean;
  now?: () => Date;
};

const nowOf = (deps: DeckDeps) => (deps.now ?? (() => new Date()))();
export const whoIs = (p: Principal) => p.userDetails || `${p.identityProvider}:${p.userId}`;
const jsonBody = (v: unknown) => Buffer.from(JSON.stringify(v), "utf8");

async function readJson(store: DeckStore, name: string): Promise<{ value: unknown; etag: string } | null> {
  const b = await store.get(name);
  if (!b) return null;
  try {
    return { value: JSON.parse(b.body.toString("utf8")), etag: b.etag };
  } catch {
    return { value: null, etag: b.etag };
  }
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function readDeckPointer(deps: Pick<DeckDeps, "store">, slug: string): Promise<{ pointer: DeckPointer; etag: string } | null> {
  const r = await readJson(deps.store, deckPointerName(slug));
  const p = r?.value as DeckPointer | null;
  if (!r || !p || typeof p.version !== "string" || !DECK_VERSION_RE.test(p.version)) return null;
  return { pointer: { version: p.version, ...(p.publishedAt ? { publishedAt: p.publishedAt } : {}), history: Array.isArray(p.history) ? p.history : [] }, etag: r.etag };
}

export async function readDeckManifest(deps: Pick<DeckDeps, "store">, slug: string, version: string): Promise<SlideManifest | null> {
  const m = parseSlideManifest((await readJson(deps.store, deckManifestName(slug, version)))?.value ?? null);
  return m && m.version === version ? m : null;
}

/** The published deck: the pointer and its manifest, or null when none is uploaded. */
export async function publishedDeck(deps: Pick<DeckDeps, "store">, slug: string): Promise<{ pointer: DeckPointer; manifest: SlideManifest } | null> {
  const p = await readDeckPointer(deps, slug);
  if (!p) return null;
  const manifest = await readDeckManifest(deps, slug, p.pointer.version);
  return manifest ? { pointer: p.pointer, manifest } : null;
}

export async function readExhibitMap(deps: Pick<DeckDeps, "store">, slug: string): Promise<{ map: ExhibitMap; etag: string } | null> {
  const r = await readJson(deps.store, deckMapName(slug));
  const map = r ? parseExhibitMap(r.value) : null;
  return r && map ? { map, etag: r.etag } : null;
}

export async function readStagedDeck(deps: Pick<DeckDeps, "store">, slug: string, version: string): Promise<StagedDeck | null> {
  const v = (await readJson(deps.store, deckStagedName(slug, version)))?.value as StagedDeck | null;
  return v && typeof v === "object" && v.version === version ? v : null;
}

/** The staged versions of a campaign, newest first. */
export async function listStagedDecks(deps: Pick<DeckDeps, "store">, slug: string, limit = 30): Promise<StagedDeck[]> {
  const prefix = `${slides(slug)}/staged/`;
  const names = (await deps.store.list(prefix, 500)).map((n) => n.slice(prefix.length).replace(/\.json$/, "")).filter((v) => DECK_VERSION_RE.test(v));
  const records = await Promise.all(names.map((v) => readStagedDeck(deps, slug, v)));
  return records
    .filter((r): r is StagedDeck => r !== null)
    .sort((a, b) => b.stagedAt.localeCompare(a.stagedAt))
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// The slide map
// ---------------------------------------------------------------------------

/** Save the map for the published deck. Anyone on the staff page may; the map changes nothing investors see. */
export async function saveExhibitMap(deps: Pick<DeckDeps, "store">, slug: string, raw: unknown): Promise<ExhibitMap> {
  const deck = await publishedDeck(deps, slug);
  if (!deck) throw new DeckError("No deck is uploaded for this campaign", 409);
  const map = validateExhibitMap(raw, deck.manifest.slides, deck.manifest.version);
  const prev = await deps.store.get(deckMapName(slug));
  if (!(await deps.store.put(deckMapName(slug), jsonBody(map), JSON_TYPE, prev?.etag ?? null))) {
    throw new DeckError("The slide map changed while you saved it; reload and try again", 409);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Staging
// ---------------------------------------------------------------------------

/** One mapped slide as rendered: the slide and thumbnail images and the new alt text. */
export type RenderedSlide = { full: Buffer; thumb: Buffer; alt: string; exhibitVersion: number };
export type SlideRenderer = (slide: { n: number; exhibitId: string; oldThumb: Buffer | null }) => Promise<RenderedSlide>;

export type StageInput = {
  slug: string;
  snapshot: { snapshotId: string; inputHash: string; outputHash: string };
  scenarioLabel: string;
  rendererVersion: string;
  by: string;
  render: SlideRenderer;
};

/**
 * Stage a new deck version from a snapshot: the published deck's slides, with
 * each mapped slide replaced by its rendered exhibit. Everything is rendered
 * before anything is written, so a render failure writes nothing; every write
 * is create-if-absent, so a version never changes. The pointer is not moved.
 */
export async function stageDeckVersion(deps: DeckDeps, input: StageInput): Promise<{ record: StagedDeck; manifest: SlideManifest }> {
  const { slug, snapshot } = input;
  const deck = await publishedDeck(deps, slug);
  if (!deck) throw new DeckError("No deck is published for this campaign", 409);
  const base = deck.manifest;
  const stored = await readExhibitMap(deps, slug);
  if (!stored || !mapApplies(stored.map, base.version)) {
    throw new DeckError("Map the deck's finance slides on the Pitch deck page first: the slide map is missing or was made for another deck upload", 409);
  }
  // Checked again against today's manifest and registry, so a stale map never places a refused exhibit.
  const map = validateExhibitMap(stored.map.map, base.slides, base.version).map;
  const mapped = base.slides.filter((s) => map[String(s.n)]);
  if (!mapped.length) throw new DeckError("The slide map places no exhibit, so there is nothing to update", 409);

  const version = stagedVersionName(base.version, snapshot.snapshotId);
  if (version === base.version) throw new DeckError("This scenario is the published deck already", 409);
  if (await deps.store.get(deckManifestName(slug, version))) throw new DeckError(`Version ${version} is already staged and cannot change`, 409);

  // Render first: nothing is written until every mapped slide has rendered.
  const rendered = new Map<number, RenderedSlide>();
  for (const s of mapped) {
    const oldThumb = (await deps.store.get(deckFileName(slug, base.version, s.thumb)))?.body ?? null;
    rendered.set(s.n, await input.render({ n: s.n, exhibitId: map[String(s.n)], oldThumb }));
  }

  const write = async (file: string, body: Buffer) => {
    if (!(await deps.store.putIfAbsent(deckFileName(slug, version, file), body, WEBP))) {
      throw new DeckError(`Version ${version} already has ${file} and cannot change`, 409);
    }
  };
  const slidesOut: SlideManifest["slides"] = [];
  for (const s of base.slides) {
    const r = rendered.get(s.n);
    if (r) {
      await write(s.full, r.full);
      await write(s.thumb, r.thumb);
    } else {
      for (const file of [s.full, s.thumb]) {
        const b = await deps.store.get(deckFileName(slug, base.version, file));
        if (!b) throw new DeckError(`Slide ${s.n} of version ${base.version} is missing ${file}`, 409);
        await write(file, b.body);
      }
    }
    slidesOut.push({ n: s.n, full: s.full, thumb: s.thumb, alt: r ? r.alt : s.alt, ...(s.appendix ? { appendix: true as const } : {}) });
  }
  const manifest: SlideManifest = { version, slides: slidesOut };
  if (!parseSlideManifest(manifest)) throw new DeckError("The staged manifest is not valid");
  if (!(await deps.store.putIfAbsent(deckManifestName(slug, version), jsonBody(manifest), JSON_TYPE))) {
    throw new DeckError(`Version ${version} is already staged and cannot change`, 409);
  }
  const record: StagedDeck = {
    version,
    baseVersion: base.version,
    snapshotId: snapshot.snapshotId,
    inputHash: snapshot.inputHash,
    outputHash: snapshot.outputHash,
    scenarioLabel: input.scenarioLabel.slice(0, 200),
    exhibits: mapped.map((s) => ({ slide: s.n, exhibitId: map[String(s.n)], exhibitVersion: rendered.get(s.n)!.exhibitVersion })),
    rendererVersion: input.rendererVersion,
    stagedBy: input.by.slice(0, 200),
    stagedAt: nowOf(deps).toISOString(),
  };
  if (!(await deps.store.putIfAbsent(deckStagedName(slug, version), jsonBody(record), JSON_TYPE))) {
    throw new DeckError(`Version ${version} already has a staging record`, 409);
  }
  return { record, manifest };
}

// ---------------------------------------------------------------------------
// Publishing and rollback
// ---------------------------------------------------------------------------

function assertApprover(deps: DeckDeps, p: Principal | null, action: string): asserts p is Principal {
  const ok = deps.isApprover ?? ((x: Principal) => canApprove(x));
  if (!p || !ok(p)) throw new DeckError(`Only an approver may ${action} the deck`, 403);
}

async function movePointer(deps: DeckDeps, slug: string, to: string, action: DeckPointerEntry["action"], by: Principal): Promise<{ pointer: DeckPointer; from: string | null }> {
  const name = deckPointerName(slug);
  // One read, so the pointer and its ETag belong to the same write.
  const stored = await readJson(deps.store, name);
  const p = stored?.value as DeckPointer | null;
  const prev = p && typeof p.version === "string" && DECK_VERSION_RE.test(p.version) ? { version: p.version, history: Array.isArray(p.history) ? p.history : [] } : null;
  const at = nowOf(deps).toISOString();
  const from = prev?.version ?? null;
  const pointer: DeckPointer = { version: to, publishedAt: at, history: [...(prev?.history ?? []), { action, version: to, from, by: whoIs(by), at }].slice(-200) };
  if (!(await deps.store.put(name, jsonBody(pointer), JSON_TYPE, stored?.etag ?? null))) {
    throw new DeckError(`The deck pointer changed while this ${action} ran; reload and try again`, 409);
  }
  return { pointer, from };
}

/** Point the deck at a stored version: one write of `current.json`. Approvers only. */
export async function publishDeckVersion(deps: DeckDeps, slug: string, version: string, by: Principal | null): Promise<{ pointer: DeckPointer; from: string | null }> {
  assertApprover(deps, by, "publish");
  if (!(await readDeckManifest(deps, slug, version))) throw new DeckError(`Deck version ${version} is not stored`, 404);
  if ((await readDeckPointer(deps, slug))?.pointer.version === version) throw new DeckError(`Version ${version} is already published`, 409);
  return movePointer(deps, slug, version, "publish", by);
}

/**
 * The version a rollback returns to: the one the current version was staged
 * from, or else the version its last publish replaced (a rollback never
 * becomes a target, so rolling back twice does not bounce).
 */
export async function rollbackTarget(deps: Pick<DeckDeps, "store">, slug: string): Promise<string | null> {
  const p = await readDeckPointer(deps, slug);
  if (!p) return null;
  const staged = await readStagedDeck(deps, slug, p.pointer.version);
  if (staged) return staged.baseVersion;
  const last = [...(p.pointer.history ?? [])].reverse().find((h) => h.action === "publish" && h.version === p.pointer.version);
  return last?.from ?? null;
}

/** Point the deck back at the version before. Approvers only; nothing is deleted. */
export async function rollbackDeck(deps: DeckDeps, slug: string, by: Principal | null): Promise<{ pointer: DeckPointer; from: string | null }> {
  assertApprover(deps, by, "roll back");
  if (!(await readDeckPointer(deps, slug))) throw new DeckError("No deck is published for this campaign", 409);
  const target = await rollbackTarget(deps, slug);
  if (!target) throw new DeckError("The published deck has no earlier version to return to", 409);
  if (!(await readDeckManifest(deps, slug, target))) throw new DeckError(`Deck version ${target} is not stored`, 409);
  return movePointer(deps, slug, target, "rollback", by);
}
