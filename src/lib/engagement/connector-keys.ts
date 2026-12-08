import { createHmac } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { sha256 } from "@/lib/market/keys";
import { getMember, setMemberConnector } from "@/lib/market/campaigns";
import { accessForMember, type InvestorAccess } from "@/lib/market/investor-access";

/**
 * Personal connector keys (Engagement Method FR-07). The connector address is
 * /mcp/i/<connectorKey>, never the personal link's key, so a participant can
 * turn it off, or get a new one, without touching their link.
 *
 * A key is derived, not stored: HMAC-SHA256 under INVESTOR_SESSION_SECRET of
 * the campaign, the contact and a generation number, cut to 24 bytes (32
 * URL-safe characters, the length telemetry-redact.ts blanks). The member row
 * keeps the key's hash, the generation and an off switch; an index row finds
 * the member from a key's hash in one point read:
 *
 *   MaInvestorAlerts  partition: connector   row key: SHA-256 of the key -> campaign, contact
 *
 * A new key raises the generation and removes the old index row, so the old
 * address stops at once. Keys are never logged.
 */

const PARTITION = "connector";
const KEY_RE = /^[A-Za-z0-9_-]{32}$/;

type IndexEntity = { partitionKey: string; rowKey: string; slug: string; contactId: string };

function secret(): string | null {
  const s = process.env.INVESTOR_SESSION_SECRET?.trim();
  return s && s.length >= 32 ? s : null;
}

/** Pure: the key for a member and generation. Null without the secret. */
export function deriveConnectorKey(slug: string, contactId: string, gen: number): string | null {
  const s = secret();
  if (!s) return null;
  return createHmac("sha256", `connector:${s}`).update(`${slug}:${contactId}:${gen}`).digest().subarray(0, 24).toString("base64url");
}

async function index(): Promise<NonNullable<Awaited<ReturnType<typeof getTable>>> | null> {
  return getTable("investorAlerts");
}

async function writeIndex(hash: string, slug: string, contactId: string): Promise<void> {
  const t = await index();
  if (!t) return;
  await t.upsertEntity<IndexEntity>({ partitionKey: PARTITION, rowKey: hash, slug, contactId }, "Replace");
}

async function dropIndex(hash: string | undefined): Promise<void> {
  if (!hash) return;
  const t = await index();
  if (!t) return;
  try {
    await t.deleteEntity(PARTITION, hash);
  } catch (err) {
    if (statusOf(err) !== 404) throw err;
  }
}

/**
 * The member's connector key, made and indexed on first use. Null when they
 * turned it off, or without the secret or storage.
 */
export async function ensureConnectorKey(access: Pick<InvestorAccess, "campaign" | "member">): Promise<string | null> {
  const m = access.member;
  if (m.connectorKeyOff) return null;
  const gen = m.connectorGen ?? 0;
  const key = deriveConnectorKey(access.campaign.slug, m.contactId, gen);
  if (!key) return null;
  const hash = sha256(key);
  if (m.connectorKeyHash !== hash) {
    await dropIndex(m.connectorKeyHash);
    await writeIndex(hash, access.campaign.slug, m.contactId);
    await setMemberConnector(access.campaign.slug, m.contactId, { connectorKeyHash: hash, connectorGen: gen, connectorKeyOff: false });
  }
  return key;
}

/** Turn the connector off: the address stops at once. The personal link is untouched. */
export async function turnOffConnector(access: Pick<InvestorAccess, "campaign" | "member">): Promise<void> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  await dropIndex(m.connectorKeyHash);
  await setMemberConnector(access.campaign.slug, m.contactId, {
    connectorKeyHash: m.connectorKeyHash ?? sha256(`off:${m.contactId}`),
    connectorGen: m.connectorGen ?? 0,
    connectorKeyOff: true,
  });
}

/** A new key (which also turns the connector back on). The old address stops at once. */
export async function newConnectorKey(access: Pick<InvestorAccess, "campaign" | "member">): Promise<string | null> {
  const m = (await getMember(access.campaign.slug, access.member.contactId)) ?? access.member;
  const gen = (m.connectorGen ?? 0) + 1;
  const key = deriveConnectorKey(access.campaign.slug, m.contactId, gen);
  if (!key) return null;
  const hash = sha256(key);
  await dropIndex(m.connectorKeyHash);
  await writeIndex(hash, access.campaign.slug, m.contactId);
  await setMemberConnector(access.campaign.slug, m.contactId, { connectorKeyHash: hash, connectorGen: gen, connectorKeyOff: false });
  return key;
}

/**
 * After a personal key reset (FR-08): the old connector address stops at
 * once, the generation moves on, and the next page load makes the new key.
 * A connector the member turned off stays off.
 */
export async function retireConnectorKey(slug: string, contactId: string): Promise<void> {
  const m = await getMember(slug, contactId);
  if (!m) return;
  const gen = (m.connectorGen ?? 0) + 1;
  await dropIndex(m.connectorKeyHash);
  await setMemberConnector(slug, contactId, {
    connectorKeyHash: sha256(`retired:${contactId}:${gen}`),
    connectorGen: gen,
    connectorKeyOff: m.connectorKeyOff ?? false,
  });
}

/**
 * The member a connector key belongs to: an index row, a member whose current
 * key it is and who has not turned it off, and the same access checks as the
 * personal link. Null otherwise, with nothing said about which part failed.
 */
export async function accessForConnectorKey(key: string): Promise<InvestorAccess | null> {
  if (!KEY_RE.test(key)) return null;
  const t = await index();
  if (!t) return null;
  const hash = sha256(key);
  let row: IndexEntity;
  try {
    row = await t.getEntity<IndexEntity>(PARTITION, hash);
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
  const member = await getMember(row.slug, row.contactId);
  if (!member || member.connectorKeyOff || member.connectorKeyHash !== hash) return null;
  return accessForMember(row.slug, row.contactId);
}
