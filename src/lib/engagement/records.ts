import { randomBytes } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { emailDomain, isFreeMailDomain, isSafeKey } from "@/lib/market/keys";
import { isPersonalEmail } from "@/lib/market/shared-inbox";
import { getOrganization, organizationIdForDomain } from "@/lib/market/organizations";
import { getContact } from "@/lib/market/contacts";
import { audit } from "@/lib/market/audit";
import type { Campaign, Member } from "@/lib/market/campaigns";
import type { Contact } from "@/lib/market/types";
import {
  applyFeaturePatch,
  featureText,
  parseFeatureText,
  type FeatureSetting,
  type FeatureSettings,
  type WorkspaceFeature,
} from "@/lib/engagement/features";

/**
 * Engagements (Engagement Method FR-01, FR-02; contract C1).
 *
 * Within a program (a campaign of kind raise, member or corporate) the people
 * at one organization share one engagement. The grouping key is the contact's
 * organization, else their email domain; an address at a personal email
 * service is an engagement of one. A person at another domain never joins an
 * engagement by grouping: that takes a staff decision.
 *
 *   MaEngagements  partition: <programSlug>           row key: engagement ID (12 random hex)
 *                  partition: by-key:<programSlug>    row key: organization ID | d:<domain> | c:<contactId> -> { id }
 *
 * The index row is claimed first, so two people at one firm arriving at once
 * end up in the same engagement.
 */

export type ProgramType = "investor" | "member" | "corporate";

/** The program a campaign runs, or null for a campaign that is not an engagement program. */
export function programType(c: Pick<Campaign, "kind">): ProgramType | null {
  switch (c.kind) {
    case "raise":
      return "investor";
    case "member":
      return "member";
    case "corporate":
      return "corporate";
    default:
      return null;
  }
}

export type Disposition = "aligned" | "potentially-aligned" | "deferred" | "not-aligned";

export type Engagement = {
  programSlug: string;
  /** 12 random hex, never derived from a name or domain. */
  id: string;
  type: ProgramType;
  organizationId?: string;
  /** The grouping key when there is no organization; absent for a personal address. */
  domain?: string;
  /** Set for an engagement of one (a personal email service). */
  soloContactId?: string;
  /** Display: organization name, else domain, else the person's name. */
  name: string;
  stage?: string;
  owner?: string;
  disposition?: { state: Disposition; rationale: string; nextAction?: string; by: string; at: string };
  diligence?: { openedAt: string; openedBy: string; reason: string; closedAt?: string; closedBy?: string };
  mloAccess?: ("law" | "corporate")[];
  /** Overrides of the campaign's workspace features (features.ts); a feature left out follows the campaign. */
  features?: FeatureSettings;
  createdAt: string;
  updatedAt: string;
};

export type Participant = { contactId: string; name: string; initials: string; active: boolean };

const ID_RE = /^[0-9a-f]{12}$/;
const INDEX_PREFIX = "by-key:";
const DISPOSITIONS: readonly Disposition[] = ["aligned", "potentially-aligned", "deferred", "not-aligned"];

type EngagementEntity = {
  partitionKey: string;
  rowKey: string;
  type: string;
  organizationId?: string;
  domain?: string;
  soloContactId?: string;
  name: string;
  stage?: string;
  owner?: string;
  /** JSON. */
  disposition?: string;
  /** JSON. */
  diligence?: string;
  /** Comma-separated. */
  mloAccess?: string;
  /** "lab:hide,fit:show" (features.ts). */
  features?: string;
  createdAt: string;
  updatedAt: string;
};

type IndexEntity = { partitionKey: string; rowKey: string; id: string };

export function isEngagementId(value: unknown): value is string {
  return typeof value === "string" && ID_RE.test(value);
}

function stripUndefined<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

function parseJson<T>(value: string | undefined): T | undefined {
  if (!value) return undefined;
  try {
    return JSON.parse(value) as T;
  } catch {
    return undefined;
  }
}

function asProgramType(value: string): ProgramType {
  return value === "member" || value === "corporate" ? value : "investor";
}

function fromEntity(e: EngagementEntity): Engagement {
  const disposition = parseJson<Engagement["disposition"]>(e.disposition);
  const mlo = (e.mloAccess ?? "").split(",").filter((a): a is "law" | "corporate" => a === "law" || a === "corporate");
  return {
    programSlug: e.partitionKey,
    id: e.rowKey,
    type: asProgramType(e.type),
    organizationId: e.organizationId || undefined,
    domain: e.domain || undefined,
    soloContactId: e.soloContactId || undefined,
    name: e.name,
    stage: e.stage || undefined,
    owner: e.owner || undefined,
    disposition: disposition && DISPOSITIONS.includes(disposition.state) ? disposition : undefined,
    diligence: parseJson<Engagement["diligence"]>(e.diligence),
    mloAccess: mlo.length ? mlo : undefined,
    features: parseFeatureText(e.features),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function toEntity(e: Engagement): EngagementEntity {
  return stripUndefined({
    partitionKey: e.programSlug,
    rowKey: e.id,
    type: e.type,
    organizationId: e.organizationId,
    domain: e.domain,
    soloContactId: e.soloContactId,
    name: e.name,
    stage: e.stage,
    owner: e.owner,
    disposition: e.disposition ? JSON.stringify(e.disposition) : undefined,
    diligence: e.diligence ? JSON.stringify(e.diligence) : undefined,
    mloAccess: e.mloAccess?.length ? e.mloAccess.join(",") : undefined,
    features: featureText(e.features),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  });
}

export async function getEngagement(programSlug: string, id: string): Promise<Engagement | null> {
  if (!isSafeKey(programSlug) || !isEngagementId(id)) return null;
  const table = await getTable("engagements");
  if (!table) return null;
  try {
    return fromEntity(await table.getEntity<EngagementEntity>(programSlug, id));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

export async function listEngagements(programSlug: string): Promise<Engagement[]> {
  if (!isSafeKey(programSlug) || programSlug.startsWith(INDEX_PREFIX)) return [];
  const table = await getTable("engagements");
  if (!table) return [];
  const out: Engagement[] = [];
  for await (const e of table.listEntities<EngagementEntity>({
    queryOptions: { filter: `PartitionKey eq '${programSlug.replace(/'/g, "''")}'` },
  })) {
    out.push(fromEntity(e));
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** What a contact groups by: the index key, and the fields the engagement records. */
export type Grouping =
  | { key: string; organizationId: string; domain?: undefined; soloContactId?: undefined }
  | { key: string; domain: string; organizationId?: undefined; soloContactId?: undefined }
  | { key: string; soloContactId: string; organizationId?: undefined; domain?: undefined };

/**
 * The grouping rule (contract C1): the contact's organization, else the email
 * domain (following a domain override to its organization), unless the address
 * is at a personal email service, which is an engagement of one.
 */
export async function groupingFor(contact: Pick<Contact, "id" | "email" | "organizationId">): Promise<Grouping> {
  const solo: Grouping = { key: `c:${contact.id}`, soloContactId: contact.id };
  const domain = emailDomain(contact.email);
  if (!domain || isPersonalEmail(contact.email) || isFreeMailDomain(domain)) return solo;
  if (contact.organizationId && isSafeKey(contact.organizationId)) {
    return { key: contact.organizationId, organizationId: contact.organizationId };
  }
  if (!isSafeKey(domain)) return solo;
  const orgId = await organizationIdForDomain(domain);
  if (orgId !== domain || (await getOrganization(orgId))) return { key: orgId, organizationId: orgId };
  return { key: `d:${domain}`, domain };
}

function displayName(c: Pick<Contact, "name" | "email">): string {
  const name = c.name?.replace(/\s+/g, " ").trim();
  return name || c.email.slice(0, c.email.lastIndexOf("@")) || c.email;
}

async function nameFor(g: Grouping, contact: Pick<Contact, "name" | "email">): Promise<string> {
  if (g.organizationId) {
    const org = await getOrganization(g.organizationId);
    return org?.name?.trim() || org?.domain || g.organizationId;
  }
  if (g.domain) return g.domain;
  return displayName(contact);
}

async function readIndex(programSlug: string, key: string): Promise<string | null> {
  const table = (await getTable("engagements"))!;
  try {
    const row = await table.getEntity<IndexEntity>(`${INDEX_PREFIX}${programSlug}`, key);
    return isEngagementId(row.id) ? row.id : null;
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/**
 * Find or create the engagement a contact belongs to in a program, by the
 * grouping rule. Throws for a campaign that is not a program; returns null
 * without storage.
 */
export async function engagementFor(campaign: Campaign, contact: Contact, now = new Date()): Promise<Engagement | null> {
  const type = programType(campaign);
  if (!type) throw new Error(`Campaign ${campaign.slug} is not an engagement program`);
  const table = await getTable("engagements");
  if (!table) return null;

  const programSlug = campaign.slug;
  const g = await groupingFor(contact);
  const indexPartition = `${INDEX_PREFIX}${programSlug}`;

  // Claim the index row first; whoever loses the race uses the winner's ID.
  let id = randomBytes(6).toString("hex");
  let created = false;
  try {
    await table.createEntity<IndexEntity>({ partitionKey: indexPartition, rowKey: g.key, id });
    created = true;
  } catch (err) {
    if (statusOf(err) !== 409) throw err;
    const found = await readIndex(programSlug, g.key);
    if (!found) throw new Error("Engagement index row without an ID");
    id = found;
  }

  if (!created) {
    const existing = await getEngagement(programSlug, id);
    if (existing) return existing;
    // The winner stopped between the index row and the engagement row: finish its work.
  }

  const at = now.toISOString();
  const engagement: Engagement = stripUndefined({
    programSlug,
    id,
    type,
    organizationId: g.organizationId,
    domain: g.domain,
    soloContactId: g.soloContactId,
    name: (await nameFor(g, contact)).slice(0, 200),
    createdAt: at,
    updatedAt: at,
  });
  try {
    await table.createEntity(toEntity(engagement));
  } catch (err) {
    if (statusOf(err) !== 409) throw err;
    return (await getEngagement(programSlug, id))!;
  }
  await audit(
    { who: "system", action: "engagement.create", entity: "engagement", entityId: `${programSlug}/${id}`, after: { type, grouping: g.organizationId ? "organization" : g.domain ? "domain" : "personal" } },
    now,
  );
  return engagement;
}

/**
 * After a member is taken out of a program: drop their engagement when nobody
 * is left in it and staff never acted on it (no disposition, no diligence).
 * Its grouping index rows go too, so a later add starts a fresh engagement.
 * Returns whether it was dropped.
 */
export async function dropEngagementIfEmpty(programSlug: string, id: string, now = new Date()): Promise<boolean> {
  const e = await getEngagement(programSlug, id);
  if (!e || e.disposition || e.diligence) return false;
  const { listMembers } = await import("@/lib/market/campaigns");
  if ((await listMembers(programSlug)).some((m) => m.engagementId === id)) return false;
  const table = (await getTable("engagements"))!;
  const indexPartition = `${INDEX_PREFIX}${programSlug}`;
  for await (const row of table.listEntities<IndexEntity>({
    queryOptions: { filter: `PartitionKey eq '${indexPartition.replace(/'/g, "''")}'` },
  })) {
    if (row.id === id) await table.deleteEntity(indexPartition, row.rowKey).catch((err) => {
      if (statusOf(err) !== 404) throw err;
    });
  }
  await table.deleteEntity(programSlug, id).catch((err) => {
    if (statusOf(err) !== 404) throw err;
  });
  await audit({ who: "system", action: "engagement.drop_empty", entity: "engagement", entityId: `${programSlug}/${id}` }, now);
  return true;
}

/** "Ada Lovelace" -> "AL", "Ada" -> "A"; with no name, the first letter of the email, upper case. */
export function initialsFor(c: Pick<Contact, "name" | "email">): string {
  const words = (c.name ?? "")
    .split(/[\s,]+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  if (words.length === 1) return words[0][0].toUpperCase();
  const first = c.email.replace(/[^\p{L}\p{N}]/gu, "")[0];
  return (first ?? "?").toUpperCase();
}

/**
 * A participant is active once they have opened the workspace (the log shows
 * them engaged) and have not chosen "Not right now".
 */
export function isActiveMember(m: Pick<Member, "reached" | "status" | "notNow">): boolean {
  if (m.notNow) return false;
  return m.reached.includes("engaged") || m.reached.includes("replied") || m.reached.includes("meeting") || m.status === "done";
}

/** The people in an engagement, by name. Reads the program's members once. */
export async function participantsOf(e: Engagement): Promise<Participant[]> {
  const { listMembers } = await import("@/lib/market/campaigns");
  const members = (await listMembers(e.programSlug)).filter((m) => m.engagementId === e.id);
  const out: Participant[] = [];
  for (const m of members) {
    const c = await getContact(m.contactId);
    if (!c) continue;
    out.push({ contactId: c.id, name: displayName(c), initials: initialsFor(c), active: isActiveMember(m) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// ----- Diligence and dispositions (Engagement Method FR-25, FR-26; task 014) -----

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  aligned: "Aligned",
  "potentially-aligned": "Potentially aligned",
  deferred: "Deferred",
  "not-aligned": "Not aligned",
};
export const REASON_MAX = 500;
export const RATIONALE_MAX = 2_000;
export const NEXT_ACTION_MAX = 300;

export class EngagementError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "EngagementError";
  }
}

export function isDisposition(value: unknown): value is Disposition {
  return typeof value === "string" && (DISPOSITIONS as readonly string[]).includes(value);
}

/**
 * Deferred and not aligned switch the workspace to its informational view:
 * no funding prompts, and every view stays open (FR-26).
 */
export function isInformational(e: Pick<Engagement, "disposition">): boolean {
  const s = e.disposition?.state;
  return s === "deferred" || s === "not-aligned";
}

function cleanLine(value: unknown, max: number, what: string, required: boolean): string {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") throw new EngagementError(`${what} must be text`);
  const v = value.replace(/\r\n?/g, "\n").trim();
  if (required && !v) throw new EngagementError(`Give ${what}`);
  if (v.length > max) throw new EngagementError(`${what} is longer than ${max} characters`);
  return v;
}

/** The body of an Open diligence request: `{ reason }`. */
export function parseDiligenceReason(body: unknown): string {
  return cleanLine((body as Record<string, unknown> | null)?.reason, REASON_MAX, "the reason", true);
}

export type DispositionInput = { state: Disposition; rationale: string; nextAction?: string };

/** The body of a Record disposition request: `{ state, rationale, nextAction? }`. */
export function parseDisposition(body: unknown): DispositionInput {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isDisposition(b.state)) throw new EngagementError("Choose aligned, potentially aligned, deferred or not aligned");
  const rationale = cleanLine(b.rationale, RATIONALE_MAX, "the rationale", true);
  const nextAction = cleanLine(b.nextAction, NEXT_ACTION_MAX, "the next action", false);
  return { state: b.state, rationale, nextAction: nextAction || undefined };
}

/**
 * Change one engagement under its ETag, so two admins at once cannot lose a
 * change: the loser reads again and its change is checked against the new
 * state. Returns the engagement before and after.
 */
async function changeEngagement(
  programSlug: string,
  id: string,
  change: (e: Engagement) => Engagement,
  now: Date,
): Promise<{ before: Engagement; after: Engagement }> {
  if (!isSafeKey(programSlug) || !isEngagementId(id)) throw new EngagementError("No such engagement", 404);
  const table = await getTable("engagements");
  if (!table) throw new EngagementError("Storage is not available", 503);
  for (let attempt = 0; attempt < 3; attempt++) {
    let row: EngagementEntity & { etag?: string };
    try {
      row = await table.getEntity<EngagementEntity>(programSlug, id);
    } catch (err) {
      if (statusOf(err) === 404) throw new EngagementError("No such engagement", 404);
      throw err;
    }
    const before = fromEntity(row);
    const after = { ...change(before), updatedAt: now.toISOString() };
    try {
      await table.updateEntity(toEntity(after), "Replace", { etag: row.etag });
      return { before, after };
    } catch (err) {
      if (statusOf(err) !== 412) throw err;
    }
  }
  throw new EngagementError("The engagement changed at the same time. Try again.", 409);
}

/**
 * One activity per person in the engagement, so each timeline shows the
 * change. A failed write is logged by recordActivitySafe and does not undo
 * the change, which the audit already holds.
 */
async function logToParticipants(e: Engagement, kind: { type: "diligence.opened" | "diligence.closed" | "disposition.recorded"; key: string; summary: string }, now: Date): Promise<number> {
  const { listMembers } = await import("@/lib/market/campaigns");
  const { recordActivitySafe } = await import("@/lib/market/activity");
  let n = 0;
  for (const m of (await listMembers(e.programSlug)).filter((x) => x.engagementId === e.id)) {
    const r = await recordActivitySafe({
      type: kind.type,
      source: "engagement",
      sourceId: `${kind.key}:${e.programSlug}:${e.id}:${m.contactId}`,
      occurredAt: now,
      contactId: m.contactId,
      campaignSlug: e.programSlug,
      memberId: m.contactId,
      visibility: "investor",
      summary: kind.summary,
    });
    if (r.status === "recorded" || r.status === "duplicate") n++;
  }
  return n;
}

function clip(text: string, max = 280): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 3)}...` : one;
}

/**
 * Open diligence for an engagement (FR-25): Spaarke's decision, never a
 * stage's or a fit score's. Its participants then read the program's
 * diligence material and files. Opening again after a close starts a new
 * period; the audit keeps the earlier one.
 */
export async function openDiligence(programSlug: string, id: string, reason: string, who: string, now = new Date()): Promise<Engagement> {
  const at = now.toISOString();
  const { before, after } = await changeEngagement(
    programSlug,
    id,
    (e) => {
      if (e.diligence?.openedAt && !e.diligence.closedAt) throw new EngagementError("Diligence is already open", 409);
      return { ...e, diligence: { openedAt: at, openedBy: who, reason } };
    },
    now,
  );
  await audit(
    {
      who,
      action: "engagement.diligence_open",
      entity: "engagement",
      entityId: `${programSlug}/${id}`,
      before: { diligence: before.diligence ? (before.diligence.closedAt ? "closed" : "open") : "never" },
      after: { diligence: "open", reasonCharacters: reason.length },
    },
    now,
  );
  await logToParticipants(after, { type: "diligence.opened", key: `diligence-open:${at}`, summary: clip(`Diligence opened: ${reason}`) }, now);
  return after;
}

/** Close diligence (FR-25): the diligence material and files are refused again at once. */
export async function closeDiligence(programSlug: string, id: string, who: string, now = new Date()): Promise<Engagement> {
  const at = now.toISOString();
  const { after } = await changeEngagement(
    programSlug,
    id,
    (e) => {
      if (!e.diligence?.openedAt || e.diligence.closedAt) throw new EngagementError("Diligence is not open", 409);
      return { ...e, diligence: { ...e.diligence, closedAt: at, closedBy: who } };
    },
    now,
  );
  await audit(
    { who, action: "engagement.diligence_close", entity: "engagement", entityId: `${programSlug}/${id}`, before: { diligence: "open" }, after: { diligence: "closed" } },
    now,
  );
  await logToParticipants(after, { type: "diligence.closed", key: `diligence-close:${at}`, summary: "Diligence closed" }, now);
  return after;
}

/**
 * Record Ralph's disposition (FR-26). The fit score suggests; this decides.
 * Deferred and not aligned switch the workspace to its informational view;
 * no disposition removes access.
 */
export async function recordDisposition(programSlug: string, id: string, input: DispositionInput, who: string, now = new Date()): Promise<Engagement> {
  const at = now.toISOString();
  const { before, after } = await changeEngagement(
    programSlug,
    id,
    (e) => ({ ...e, disposition: stripUndefined({ state: input.state, rationale: input.rationale, nextAction: input.nextAction, by: who, at }) }),
    now,
  );
  await audit(
    {
      who,
      action: "engagement.disposition",
      entity: "engagement",
      entityId: `${programSlug}/${id}`,
      before: { state: before.disposition?.state },
      after: { state: input.state, rationaleCharacters: input.rationale.length, nextAction: input.nextAction ? "set" : undefined },
    },
    now,
  );
  const label = DISPOSITION_LABELS[input.state];
  await logToParticipants(
    after,
    { type: "disposition.recorded", key: `disposition:${at}`, summary: clip(input.nextAction ? `${label}. Next: ${input.nextAction}` : label) },
    now,
  );
  return after;
}

/**
 * Show or hide workspace features for one engagement, over its campaign's
 * settings (Ralph, 2026-12-15). Null clears an override, so the feature
 * follows the campaign again. Audited; nothing is logged on the timeline.
 */
export async function setEngagementFeatures(
  programSlug: string,
  id: string,
  patch: Partial<Record<WorkspaceFeature, FeatureSetting | null>>,
  who: string,
  now = new Date(),
): Promise<Engagement> {
  const { before, after } = await changeEngagement(programSlug, id, (e) => ({ ...e, features: applyFeaturePatch(e.features, patch) }), now);
  await audit(
    {
      who,
      action: "engagement.features",
      entity: "engagement",
      entityId: `${programSlug}/${id}`,
      before: { features: featureText(before.features) ?? "campaign" },
      after: { features: featureText(after.features) ?? "campaign" },
    },
    now,
  );
  return after;
}

export type BackfillCounts = { programs: number; members: number; assigned: number; skipped: number };

/**
 * Give every member of every program an engagement (task 002). Idempotent: a
 * member that has one keeps it. Run by the daily job and by the check suite.
 */
export async function backfillEngagements(now = new Date(), only?: string): Promise<BackfillCounts> {
  const { listCampaigns, listMembers, setMemberEngagement } = await import("@/lib/market/campaigns");
  const counts: BackfillCounts = { programs: 0, members: 0, assigned: 0, skipped: 0 };
  for (const campaign of await listCampaigns()) {
    if (!programType(campaign) || (only && campaign.slug !== only)) continue;
    counts.programs++;
    for (const m of await listMembers(campaign.slug)) {
      counts.members++;
      if (m.engagementId) continue;
      const contact = await getContact(m.contactId);
      const e = contact ? await engagementFor(campaign, contact, now) : null;
      if (!e) {
        counts.skipped++;
        continue;
      }
      await setMemberEngagement(campaign.slug, m.contactId, e.id);
      counts.assigned++;
    }
  }
  return counts;
}
