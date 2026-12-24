import type { TransactionAction } from "@azure/data-tables";
import { audit } from "@/lib/market/audit";
import { getTable, statusOf } from "@/lib/market/tables";
import { PackTooLarge, packJson, unpackJson } from "@/lib/scenario/pack";
import { carryForward } from "./edit";
import { feeEnvironment, type FeeEnvironment } from "./environment";
import { BUNDLED_FEES, checkDraft, publishErrors, type FeeDoc } from "./fees";

/**
 * The fee store (admin design, 2026-12-24).
 *
 *   MaFeeConfig         the live site only
 *   MaFeeConfigPreview  pull request previews and local runs
 *     partition: fees:<live | pr-446 | local>
 *     row head        the published version's number; its ETag guards every publish
 *     row draft       the one draft, or an empty row after a publish or discard
 *     row v:<000001>  one published version, never rewritten
 *
 * A save made from an out-of-date copy fails as a conflict. Publishing adds
 * the version, moves the head and clears the draft in one transaction.
 * Previews skip the audit log, because that table is live.
 */

export type FeeStoreErrorCode = "INVALID" | "CONFLICT" | "NOT_FOUND" | "UNAVAILABLE";
export class FeeStoreError extends Error {
  constructor(
    readonly code: FeeStoreErrorCode,
    message: string,
    readonly status: number,
    readonly errors: string[] = [],
  ) {
    super(message);
    this.name = "FeeStoreError";
  }
}

export type VersionInfo = { version: number; configVersion: string; at: string; by: string; note: string; restoredFrom: number | null };
export type StoredVersion = VersionInfo & { doc: FeeDoc };
export type StoredDraft = { doc: FeeDoc; by: string; at: string; restoredFrom: number | null };
/** `etag` is null until a draft row exists, and is what the next save must send. */
export type DraftState = { draft: StoredDraft | null; etag: string | null };

type HeadEntity = { partitionKey: string; rowKey: string; publishedVersion: number; updatedAt: string };
type DraftEntity = { partitionKey: string; rowKey: string; empty: boolean; by: string; at: string; restoredFrom: number } & Record<string, unknown>;
type VersionEntity = { partitionKey: string; rowKey: string; version: number; configVersion: string; at: string; by: string; note: string; restoredFrom: number } & Record<string, unknown>;

const NOTE_MAX = 500;
const REAL_ETAG = /^W\/".+"$/;
const versionRow = (v: number) => `v:${String(v).padStart(6, "0")}`;
const partitionOf = (env: FeeEnvironment) => `fees:${env.name}`;

async function open(env: FeeEnvironment) {
  const t = await getTable(env.live ? "feeConfig" : "feeConfigPreview");
  if (!t) throw new FeeStoreError("UNAVAILABLE", "Fee storage is not available right now", 503);
  return { t, pk: partitionOf(env) };
}

const conflict = () => new FeeStoreError("CONFLICT", "Someone else changed the draft since you opened it. Export yours if you want to keep it, then reload.", 409);
/** A write refused because the row changed, appeared or went away. */
const raced = (err: unknown) => [404, 409, 412].includes(statusOf(err) ?? 0);

async function row<T extends object>(env: FeeEnvironment, rowKey: string): Promise<(T & { etag: string }) | null> {
  const { t, pk } = await open(env);
  try {
    return (await t.getEntity<T>(pk, rowKey)) as unknown as T & { etag: string };
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

function packed(doc: FeeDoc) {
  try {
    return packJson("doc", doc);
  } catch (err) {
    if (err instanceof PackTooLarge) throw new FeeStoreError("INVALID", "The configuration is too large to save", 413);
    throw err;
  }
}

const info = (e: VersionEntity): VersionInfo => ({
  version: e.version,
  configVersion: e.configVersion,
  at: e.at,
  by: e.by,
  note: e.note,
  restoredFrom: e.restoredFrom || null,
});

async function record(env: FeeEnvironment, who: string, action: string, id: string, after: Record<string, unknown>, now: Date) {
  if (env.live) await audit({ who, action, entity: "fees", entityId: id, after }, now);
}

export async function getVersion(version: number, env = feeEnvironment()): Promise<StoredVersion> {
  const e = Number.isInteger(version) && version > 0 ? await row<VersionEntity>(env, versionRow(version)) : null;
  const doc = e && (unpackJson("doc", e) as FeeDoc | null);
  if (!e || !doc) throw new FeeStoreError("NOT_FOUND", "No such version", 404);
  return { ...info(e), doc };
}

/** Null before the first publish. */
export async function getPublished(env = feeEnvironment()): Promise<StoredVersion | null> {
  const head = await row<HeadEntity>(env, "head");
  return head ? getVersion(head.publishedVersion, env) : null;
}

export async function getDraft(env = feeEnvironment()): Promise<DraftState> {
  const e = await row<DraftEntity>(env, "draft");
  if (!e) return { draft: null, etag: null };
  const doc = e.empty ? null : (unpackJson("doc", e) as FeeDoc | null);
  return { draft: doc && { doc, by: e.by, at: e.at, restoredFrom: e.restoredFrom || null }, etag: e.etag };
}

async function writeDraft(env: FeeEnvironment, doc: FeeDoc | null, etag: string | null, who: string, restoredFrom: number | null, now: Date): Promise<DraftState> {
  // "*" or an empty tag would skip the check for someone else's change.
  if (etag !== null && !REAL_ETAG.test(etag)) throw conflict();
  const { t, pk } = await open(env);
  const at = now.toISOString();
  const entity: DraftEntity = { partitionKey: pk, rowKey: "draft", empty: !doc, by: who, at, restoredFrom: restoredFrom ?? 0, ...(doc ? packed(doc) : {}) };
  try {
    const res = etag === null ? await t.createEntity(entity) : await t.updateEntity(entity, "Replace", { etag });
    return { draft: doc && { doc, by: who, at, restoredFrom }, etag: res.etag ?? null };
  } catch (err) {
    if (raced(err)) throw conflict();
    throw err;
  }
}

export async function saveDraft(raw: unknown, etag: string | null, who: string, env = feeEnvironment(), now = new Date()): Promise<DraftState> {
  const check = checkDraft(raw);
  if (!check.ok) throw new FeeStoreError("INVALID", "The draft was not saved", 400, check.errors.slice(0, 20));
  const before = await getDraft(env);
  const saved = await writeDraft(env, check.value, etag, who, before.draft?.restoredFrom ?? null, now);
  await record(env, who, "fees.save", "draft", { saved: true }, now);
  return saved;
}

export async function discardDraft(etag: string, who: string, env = feeEnvironment(), now = new Date()): Promise<DraftState> {
  const cleared = await writeDraft(env, null, etag, who, null, now);
  await record(env, who, "fees.discard", "draft", { discarded: true }, now);
  return cleared;
}

/** Publish the saved draft that `etag` names. */
export async function publish(etag: string, rawNote: unknown, who: string, env = feeEnvironment(), now = new Date()): Promise<VersionInfo> {
  const note = typeof rawNote === "string" ? rawNote.replace(/\s+/g, " ").trim() : "";
  if (!note || note.length > NOTE_MAX) throw new FeeStoreError("INVALID", `Say what changed, in at most ${NOTE_MAX} characters`, 400);
  const { t, pk } = await open(env);
  const [head, state, live] = await Promise.all([row<HeadEntity>(env, "head"), getDraft(env), getPublished(env)]);
  if (!state.draft) throw new FeeStoreError("NOT_FOUND", "There is no saved draft to publish", 404);
  if (!etag || state.etag !== etag) throw conflict();
  const check = checkDraft(state.draft.doc);
  const errors = check.ok ? publishErrors(check.value, live?.doc ?? BUNDLED_FEES) : check.errors;
  if (!check.ok || errors.length) throw new FeeStoreError("INVALID", "The draft cannot be published yet", 400, errors);

  const version = (head?.publishedVersion ?? 0) + 1;
  const at = now.toISOString();
  const configVersion = `${at.slice(0, 10)}.v${version}`;
  const doc: FeeDoc = { ...check.value, config: { ...check.value.config, version: configVersion } };
  const entity: VersionEntity = { partitionKey: pk, rowKey: versionRow(version), version, configVersion, at, by: who, note, restoredFrom: state.draft.restoredFrom ?? 0, ...packed(doc) };
  const nextHead: HeadEntity = { partitionKey: pk, rowKey: "head", publishedVersion: version, updatedAt: at };
  const cleared: DraftEntity = { partitionKey: pk, rowKey: "draft", empty: true, by: who, at, restoredFrom: 0 };
  const actions: TransactionAction[] = [
    ["create", entity],
    head ? ["update", nextHead, "Replace", { etag: head.etag }] : ["create", nextHead],
    ["update", cleared, "Replace", { etag }],
  ];
  try {
    await t.submitTransaction(actions);
  } catch (err) {
    if (raced(err)) throw conflict();
    throw err;
  }
  // The version row already says who, when and why, so a failed audit entry must not report a failed publish.
  await record(env, who, "fees.publish", `v${version}`, { configVersion, restoredFrom: entity.restoredFrom || null }, now).catch((err) =>
    console.error("[fees] audit of a publish failed:", (err as Error).name),
  );
  return info(entity);
}

/** Newest first. */
export async function listVersions(env = feeEnvironment()): Promise<VersionInfo[]> {
  const { t, pk } = await open(env);
  const out: VersionInfo[] = [];
  const query = t.listEntities<VersionEntity>({
    queryOptions: { filter: `PartitionKey eq '${pk}' and RowKey ge 'v:' and RowKey lt 'v;'`, select: ["version", "configVersion", "at", "by", "note", "restoredFrom"] },
  });
  for await (const e of query) out.push(info(e));
  return out.reverse();
}

/** Put an old version in the draft, to be checked and published as usual. */
export async function restore(version: number, etag: string | null, who: string, env = feeEnvironment(), now = new Date()): Promise<DraftState> {
  const [old, live] = await Promise.all([getVersion(version, env), getPublished(env)]);
  const doc = live ? carryForward(old.doc, live.doc) : old.doc;
  const saved = await writeDraft(env, doc, etag, who, version, now);
  await record(env, who, "fees.restore", `v${version}`, { toDraft: true }, now);
  return saved;
}
