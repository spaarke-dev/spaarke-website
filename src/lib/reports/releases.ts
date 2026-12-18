/**
 * SERVER-ONLY. Releases and their manifests (BP-03 contract L4, decision T11,
 * task 060).
 *
 * A release pins one snapshot and the exhibit versions every consumer renders
 * from it, for one audience. Releases are immutable; a per-audience pointer
 * names the one surfaces serve, so surfaces never mix versions. The layout
 * follows the assumption sets and deck slides, in the private container:
 *
 *   private-investor/<program>/releases/<audience>/<releaseId>.json   the manifest, written once
 *   private-investor/<program>/releases/<audience>/current.json       { releaseId, publishedAt, history }
 *
 * - A manifest is written with create-if-absent and never rewritten. Writing
 *   the same release id again is refused, even with the same body.
 * - Publishing is one write of `current.json`, guarded by its ETag so two
 *   publishers cannot both win. The pointer carries an append-only history
 *   (every publish and rollback, who and when) for audit and rollback.
 * - `rollback` points current back at the release the current one supersedes.
 *   The newer release stays stored; nothing is deleted.
 * - Only an approver approves, publishes or rolls back (decision M17): the
 *   Business Plan rule, `canApprove` and the `PLAN_APPROVERS` setting
 *   (plan/approval.ts). An unset list approves no one.
 *
 * `publishedAt` is never stored on a manifest (that would rewrite it); it is
 * read from the pointer and added to the release `currentRelease` returns.
 *
 * Storage comes in through `ReleaseStore`, so the rules are unit-testable
 * without Azure; `blobReleaseStore` is the production store. Figures are never
 * logged; a manifest carries hashes and ids, not values.
 */
import { dropCached } from "@/lib/ttl-cache";
import { BlobServiceClient } from "@azure/storage-blob";
import { INVESTOR_CONTAINER } from "@/lib/market/investor-files";
import type { Principal } from "@/lib/market/principal";
import { canApprove } from "@/lib/plan/approval";
import type { Audience, Variant } from "./types";

export const RELEASE_AUDIENCES: readonly Audience[] = ["public", "investor", "investor-plan", "member", "corporate", "staff"];
export const RELEASE_VARIANTS: readonly Variant[] = ["card", "exhibit", "interactive", "detailed", "performance"];

/** One exhibit a release pins, for one consumer. */
export type ReleaseExhibit = {
  exhibitId: string;
  version: number;
  variant: Variant;
  rendererVersion: string;
  /** Hash of the generated artifact (an export image or PDF), when one is staged. */
  artifactHash?: string;
  /** The consumer id from the dependency index (dependencies.ts). */
  consumer: string;
};

export type Release = {
  releaseId: string;
  audience: Audience;
  snapshotId: string;
  outputHash: string;
  exhibits: ReleaseExhibit[];
  approvedBy: string;
  approvedAt: string;
  /** Read from the pointer; never stored on the manifest. */
  publishedAt?: string;
  /** The release this one replaces for its audience; rollback returns to it. */
  supersedes?: string;
  rationale: string;
  changedParameters: string[];
};

/** What a proposer supplies; approval fields and `supersedes` are filled by `createRelease`. */
export type ReleaseDraft = Omit<Release, "approvedBy" | "approvedAt" | "publishedAt" | "supersedes"> & { supersedes?: string };

export type PointerEntry = { action: "publish" | "rollback"; releaseId: string; from: string | null; by: string; at: string };
export type ReleasePointer = { releaseId: string; publishedAt: string; history: PointerEntry[] };

export class ReleaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReleaseError";
  }
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

export type Stored = { body: string; etag: string };

/** The three operations the release rules need. Names are paths inside the container. */
export interface ReleaseStore {
  get(name: string): Promise<Stored | null>;
  /** Writes only when nothing is stored under the name; false when something is. */
  putIfAbsent(name: string, body: string): Promise<boolean>;
  /**
   * Writes the pointer. `ifMatch` is the ETag read before the write, or null
   * when none was stored; false when the stored pointer changed in between.
   */
  put(name: string, body: string, ifMatch: string | null): Promise<boolean>;
}

/** An in-memory store for tests and local checks. */
export function memoryReleaseStore(): ReleaseStore & { names(): string[] } {
  const data = new Map<string, Stored>();
  let n = 0;
  const tag = () => `"${++n}"`;
  return {
    async get(name) {
      return data.get(name) ?? null;
    },
    async putIfAbsent(name, body) {
      if (data.has(name)) return false;
      data.set(name, { body, etag: tag() });
      return true;
    },
    async put(name, body, ifMatch) {
      const cur = data.get(name);
      if ((cur?.etag ?? null) !== ifMatch) return false;
      data.set(name, { body, etag: tag() });
      return true;
    },
    names: () => [...data.keys()].sort(),
  };
}

/** The production store: the private container the assumption sets use. Null when storage is not configured. */
export function blobReleaseStore(): ReleaseStore | null {
  const cs = process.env.STORAGE_ACCOUNT_CONNECTION?.trim();
  if (!cs) return null;
  let svc: BlobServiceClient;
  try {
    svc = BlobServiceClient.fromConnectionString(cs);
  } catch {
    return null;
  }
  const container = svc.getContainerClient(INVESTOR_CONTAINER);
  const headers = { blobContentType: "application/json", blobCacheControl: "no-store" };
  const status = (err: unknown) => (err as { statusCode?: number }).statusCode;
  let ensured = false;
  const ensure = async () => {
    if (!ensured) await container.createIfNotExists();
    ensured = true;
  };
  return {
    async get(name) {
      try {
        // One download, so the body and the ETag belong to the same write.
        const res = await container.getBlobClient(name).download();
        const chunks: Buffer[] = [];
        for await (const c of res.readableStreamBody ?? []) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c as string));
        return { body: Buffer.concat(chunks).toString("utf8"), etag: res.etag ?? "" };
      } catch (err) {
        if (status(err) === 404) return null;
        throw err;
      }
    },
    async putIfAbsent(name, body) {
      await ensure();
      try {
        await container.getBlockBlobClient(name).upload(body, Buffer.byteLength(body), { blobHTTPHeaders: headers, conditions: { ifNoneMatch: "*" } });
        return true;
      } catch (err) {
        if (status(err) === 409) return false;
        throw err;
      }
    },
    async put(name, body, ifMatch) {
      await ensure();
      try {
        await container.getBlockBlobClient(name).upload(body, Buffer.byteLength(body), {
          blobHTTPHeaders: headers,
          conditions: ifMatch === null ? { ifNoneMatch: "*" } : { ifMatch },
        });
        return true;
      } catch (err) {
        if (status(err) === 409 || status(err) === 412) return false;
        throw err;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Names and validation
// ---------------------------------------------------------------------------

const PROGRAM_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const RELEASE_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,80}$/;
const HASH_RE = /^[0-9a-f]{64}$/;
const TEXT_MAX = 2_000;

function folder(program: string, audience: Audience): string {
  if (!PROGRAM_RE.test(program)) throw new ReleaseError("Invalid program");
  if (!RELEASE_AUDIENCES.includes(audience)) throw new ReleaseError(`Unknown audience ${String(audience)}`);
  return `${program}/releases/${audience}`;
}

export const releaseBlobName = (program: string, audience: Audience, releaseId: string): string => {
  if (!RELEASE_ID_RE.test(releaseId)) throw new ReleaseError("Invalid release id");
  return `${folder(program, audience)}/${releaseId}.json`;
};
export const pointerBlobName = (program: string, audience: Audience): string => `${folder(program, audience)}/current.json`;

/** Pure: checks a draft. Throws a ReleaseError naming the field, never a figure. */
export function validateDraft(d: ReleaseDraft): void {
  if (!d || typeof d !== "object") throw new ReleaseError("The release must be an object");
  if (typeof d.releaseId !== "string" || !RELEASE_ID_RE.test(d.releaseId)) throw new ReleaseError("releaseId must be lowercase letters, digits and hyphens");
  if (!RELEASE_AUDIENCES.includes(d.audience)) throw new ReleaseError(`Unknown audience ${String(d.audience)}`);
  if (typeof d.snapshotId !== "string" || !ID_RE.test(d.snapshotId)) throw new ReleaseError("snapshotId is missing or invalid");
  if (typeof d.outputHash !== "string" || !HASH_RE.test(d.outputHash)) throw new ReleaseError("outputHash must be a SHA-256 hex digest");
  if (!Array.isArray(d.exhibits) || d.exhibits.length === 0) throw new ReleaseError("A release pins at least one exhibit");
  const seen = new Set<string>();
  d.exhibits.forEach((e, i) => {
    const at = `exhibit ${i + 1}`;
    if (!e || typeof e.exhibitId !== "string" || !ID_RE.test(e.exhibitId)) throw new ReleaseError(`${at}: exhibitId is missing`);
    if (!Number.isInteger(e.version) || e.version < 1) throw new ReleaseError(`${at}: version must be a positive integer`);
    if (!RELEASE_VARIANTS.includes(e.variant)) throw new ReleaseError(`${at}: unknown variant`);
    if (typeof e.rendererVersion !== "string" || !ID_RE.test(e.rendererVersion)) throw new ReleaseError(`${at}: rendererVersion is missing`);
    if (e.artifactHash !== undefined && (typeof e.artifactHash !== "string" || !HASH_RE.test(e.artifactHash))) throw new ReleaseError(`${at}: artifactHash must be a SHA-256 hex digest`);
    if (typeof e.consumer !== "string" || !ID_RE.test(e.consumer)) throw new ReleaseError(`${at}: consumer is missing`);
    const k = `${e.consumer}|${e.exhibitId}|${e.variant}`;
    if (seen.has(k)) throw new ReleaseError(`${at}: pinned twice for ${e.consumer}`);
    seen.add(k);
  });
  if (typeof d.rationale !== "string" || !d.rationale.trim() || d.rationale.length > TEXT_MAX) throw new ReleaseError("A release needs a rationale");
  if (!Array.isArray(d.changedParameters) || d.changedParameters.some((p) => typeof p !== "string" || !ID_RE.test(p))) {
    throw new ReleaseError("changedParameters must be a list of parameter ids");
  }
  if (d.supersedes !== undefined && (typeof d.supersedes !== "string" || !RELEASE_ID_RE.test(d.supersedes))) throw new ReleaseError("supersedes must be a release id");
  if (d.supersedes === d.releaseId) throw new ReleaseError("A release cannot supersede itself");
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

export type ReleaseDeps = {
  store: ReleaseStore;
  /** Who approves, publishes and rolls back. Defaults to the plan approver rule. */
  isApprover?: (p: Principal) => boolean;
  now?: () => Date;
};

const approverOf = (deps: ReleaseDeps) => deps.isApprover ?? ((p: Principal) => canApprove(p));
const nowOf = (deps: ReleaseDeps) => (deps.now ?? (() => new Date()))().toISOString();
const who = (p: Principal) => p.userDetails || `${p.identityProvider}:${p.userId}`;

function assertApprover(deps: ReleaseDeps, p: Principal | null, action: string): asserts p is Principal {
  if (!p || !approverOf(deps)(p)) throw new ReleaseError(`Only an approver may ${action} a release`);
}

function parse<T>(s: Stored | null): T | null {
  return s ? (JSON.parse(s.body) as T) : null;
}

export async function readRelease(deps: ReleaseDeps, program: string, audience: Audience, releaseId: string): Promise<Release | null> {
  return parse<Release>(await deps.store.get(releaseBlobName(program, audience, releaseId)));
}

export async function readPointer(deps: ReleaseDeps, program: string, audience: Audience): Promise<ReleasePointer | null> {
  return parse<ReleasePointer>(await deps.store.get(pointerBlobName(program, audience)));
}

/**
 * Approve and store a release. The manifest is written once: a second write
 * under the same id is refused. `supersedes` defaults to the release the
 * audience's pointer names now. Storing does not publish.
 */
export async function createRelease(deps: ReleaseDeps, program: string, draft: ReleaseDraft, approver: Principal | null): Promise<Release> {
  assertApprover(deps, approver, "approve");
  validateDraft(draft);
  const supersedes = draft.supersedes ?? (await readPointer(deps, program, draft.audience))?.releaseId;
  if (supersedes !== undefined && !(await readRelease(deps, program, draft.audience, supersedes))) {
    throw new ReleaseError(`Release ${supersedes} does not exist for ${draft.audience}`);
  }
  const release: Release = {
    releaseId: draft.releaseId,
    audience: draft.audience,
    snapshotId: draft.snapshotId,
    outputHash: draft.outputHash,
    exhibits: draft.exhibits.map((e) => ({ ...e })),
    approvedBy: who(approver),
    approvedAt: nowOf(deps),
    ...(supersedes !== undefined ? { supersedes } : {}),
    rationale: draft.rationale.trim(),
    changedParameters: [...draft.changedParameters],
  };
  const ok = await deps.store.putIfAbsent(releaseBlobName(program, draft.audience, draft.releaseId), JSON.stringify(release));
  if (!ok) throw new ReleaseError(`Release ${draft.releaseId} already exists and cannot change. Give the new release its own id.`);
  return release;
}

async function movePointer(deps: ReleaseDeps, program: string, audience: Audience, to: string, action: PointerEntry["action"], by: Principal): Promise<ReleasePointer> {
  const name = pointerBlobName(program, audience);
  const stored = await deps.store.get(name);
  const prev = parse<ReleasePointer>(stored);
  const at = nowOf(deps);
  const pointer: ReleasePointer = {
    releaseId: to,
    publishedAt: at,
    history: [...(prev?.history ?? []), { action, releaseId: to, from: prev?.releaseId ?? null, by: who(by), at }],
  };
  if (!(await deps.store.put(name, JSON.stringify(pointer), stored?.etag ?? null))) {
    throw new ReleaseError(`The ${audience} pointer changed while this ${action} ran; read it again and retry`);
  }
  dropCached(`release:${program}:${audience}`);
  return pointer;
}

/** Point the audience's `current` at a stored release: one write of the pointer. */
export async function publishRelease(deps: ReleaseDeps, program: string, audience: Audience, releaseId: string, by: Principal | null): Promise<ReleasePointer> {
  assertApprover(deps, by, "publish");
  if (!(await readRelease(deps, program, audience, releaseId))) throw new ReleaseError(`Release ${releaseId} does not exist for ${audience}`);
  return movePointer(deps, program, audience, releaseId, "publish", by);
}

/** Point the audience's `current` back at the release the current one supersedes. */
export async function rollback(deps: ReleaseDeps, program: string, audience: Audience, by: Principal | null): Promise<ReleasePointer> {
  assertApprover(deps, by, "roll back");
  const pointer = await readPointer(deps, program, audience);
  if (!pointer) throw new ReleaseError(`Nothing is published for ${audience}`);
  const current = await readRelease(deps, program, audience, pointer.releaseId);
  if (!current) throw new ReleaseError(`The ${audience} pointer names a release that is not stored`);
  if (!current.supersedes) throw new ReleaseError(`Release ${current.releaseId} supersedes nothing; there is no prior release to return to`);
  if (!(await readRelease(deps, program, audience, current.supersedes))) throw new ReleaseError(`Release ${current.supersedes} is not stored`);
  return movePointer(deps, program, audience, current.supersedes, "rollback", by);
}

/** The release an audience is served, with `publishedAt` from the pointer; null when none is published. */
export async function currentRelease(deps: ReleaseDeps, program: string, audience: Audience): Promise<Release | null> {
  const pointer = await readPointer(deps, program, audience);
  if (!pointer) return null;
  const release = await readRelease(deps, program, audience, pointer.releaseId);
  return release ? { ...release, publishedAt: pointer.publishedAt } : null;
}
