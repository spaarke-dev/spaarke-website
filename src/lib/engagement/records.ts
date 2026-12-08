import { randomBytes } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { emailDomain, isFreeMailDomain, isSafeKey } from "@/lib/market/keys";
import { isPersonalEmail } from "@/lib/market/shared-inbox";
import { getOrganization, organizationIdForDomain } from "@/lib/market/organizations";
import { getContact } from "@/lib/market/contacts";
import { audit } from "@/lib/market/audit";
import type { Campaign, Member } from "@/lib/market/campaigns";
import type { Contact } from "@/lib/market/types";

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
