import { randomBytes } from "node:crypto";
import { getTable, statusOf } from "@/lib/market/tables";
import { sha256 } from "@/lib/market/keys";

/**
 * Transfer codes (Engagement Method FR-06). "Open this page on your phone"
 * shows a QR code of /i/t/<code>, never the personal key. A code is 24 random
 * bytes (32 URL-safe characters, the length telemetry-redact.ts blanks),
 * works once and lasts ten minutes; only its hash is stored.
 *
 *   MaInvestorAlerts  partition: transfer   row key: SHA-256 of the code -> campaign, contact, expiry, used
 *
 * Redeeming marks the row used with its ETag, so two scans racing each other
 * open one session at most. The daily report deletes rows older than a day.
 */

export const TRANSFER_MINUTES = 10;
const PARTITION = "transfer";
const CODE_RE = /^[A-Za-z0-9_-]{32}$/;

type TransferEntity = {
  partitionKey: string;
  rowKey: string;
  slug: string;
  contactId: string;
  keyHash: string;
  expiresAt: string;
  createdAt: string;
  usedAt?: string;
};

export function isTransferCode(value: unknown): value is string {
  return typeof value === "string" && CODE_RE.test(value);
}

/** A fresh code for this member. Null without storage. */
export async function createTransferCode(member: { slug: string; contactId: string; key: string }, now = new Date()): Promise<string | null> {
  const t = await getTable("investorAlerts");
  if (!t) return null;
  const code = randomBytes(24).toString("base64url");
  await t.createEntity<TransferEntity>({
    partitionKey: PARTITION,
    rowKey: sha256(code),
    slug: member.slug,
    contactId: member.contactId,
    // The personal key it was made under: after a key reset, older codes stop (FR-08).
    keyHash: sha256(member.key),
    expiresAt: new Date(now.getTime() + TRANSFER_MINUTES * 60_000).toISOString(),
    createdAt: now.toISOString(),
  });
  return code;
}

/**
 * Use a code once: the member it names, or null when it is unknown, used,
 * expired or lost a race. The caller still checks the member's access.
 */
export async function redeemTransferCode(code: string, now = new Date()): Promise<{ slug: string; contactId: string; keyHash: string } | null> {
  if (!isTransferCode(code)) return null;
  const t = await getTable("investorAlerts");
  if (!t) return null;
  let row: TransferEntity & { etag?: string };
  try {
    row = await t.getEntity<TransferEntity>(PARTITION, sha256(code));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
  if (row.usedAt || row.expiresAt <= now.toISOString()) return null;
  try {
    await t.updateEntity({ partitionKey: PARTITION, rowKey: row.rowKey, usedAt: now.toISOString() }, "Merge", { etag: row.etag });
  } catch (err) {
    if (statusOf(err) === 412) return null;
    throw err;
  }
  return { slug: row.slug, contactId: row.contactId, keyHash: row.keyHash ?? "" };
}

/** Delete codes created more than a day ago. Returns how many. */
export async function purgeTransferCodes(now = new Date()): Promise<number> {
  const t = await getTable("investorAlerts");
  if (!t) return 0;
  const cutoff = new Date(now.getTime() - 86_400_000).toISOString();
  let n = 0;
  for await (const e of t.listEntities<{ partitionKey: string; rowKey: string }>({
    queryOptions: { filter: `PartitionKey eq '${PARTITION}' and createdAt lt '${cutoff}'` },
  })) {
    await t.deleteEntity(e.partitionKey, e.rowKey).catch(() => undefined);
    n += 1;
  }
  return n;
}
