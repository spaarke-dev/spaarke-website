import { randomBytes } from "node:crypto";
import { audit } from "@/lib/market/audit";
import { sendInvestorAlert } from "@/lib/market/alerts";
import { addMember, getMember, type Campaign } from "@/lib/market/campaigns";
import { audienceOf, newBriefKey } from "@/lib/market/campaign-brief";
import { getContact } from "@/lib/market/contacts";
import { sha256 } from "@/lib/market/keys";
import { sendNewLink } from "@/lib/market/investor-signin";
import { sendInvitation } from "@/lib/market/share";
import { getTable, statusOf } from "@/lib/market/tables";
import { deleteBrief, listCampaignBriefRows, putBrief } from "@/lib/private-brief";
import { retireConnectorKey } from "@/lib/engagement/connector-keys";

/**
 * Sharing alert and key reset (Engagement Method FR-08, FR-09).
 *
 * Each browser gets a random device cookie the first time it renews a
 * session. A visit records the device and, when Azure supplies one, the
 * country, against the hash of the personal key:
 *
 *   MaInvestorAlerts  partition: seen:<key hash>   row key: device hash -> countries, first and last seen
 *   MaInvestorAlerts  partition: sharing           row key: <key hash>:<week> -> the once-a-week guard
 *
 * Only hashes are stored, never the key or the cookie. When one key has been
 * used on more than three devices, or from two countries, in seven days,
 * Ralph gets one `sharing` alert for that key in that week. The daily report
 * deletes device rows not seen for seven days.
 *
 * A key reset gives the member a new personal key and emails the new link.
 * The old key's row is deleted, so its link, its sessions (which carry the
 * key), its transfer codes (which carry its hash) and its connector address
 * all stop at once.
 */

export const DEVICE_COOKIE = "inv_d";
const DEVICE_RE = /^[A-Za-z0-9_-]{32}$/;
export const DEVICE_DAYS = 7;
export const MAX_DEVICES = 3;
const DEVICE_MS = DEVICE_DAYS * 86_400_000;
/** A device seen again within the hour is not written again. */
const QUIET_MS = 3_600_000;

type SeenEntity = {
  partitionKey: string;
  rowKey: string;
  slug: string;
  contactId: string;
  countries: string;
  firstSeen: string;
  lastSeen: string;
};

export function isDeviceId(value: unknown): value is string {
  return typeof value === "string" && DEVICE_RE.test(value);
}

/** A new device ID: 24 random bytes, 32 URL-safe characters (the length telemetry redaction blanks). */
export function newDeviceId(): string {
  return randomBytes(24).toString("base64url");
}

/** The device cookie: a year, this site only, never readable by scripts. */
export function deviceCookie(value: string) {
  return { name: DEVICE_COOKIE, value, httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: 365 * 86_400 };
}

/**
 * The visitor's country, when a proxy in front of the site supplies it.
 * Azure Static Web Apps sends none by default; Front Door or Cloudflare can.
 * Without one, only the device count applies.
 */
export function countryOf(headers: Headers): string | null {
  for (const name of ["x-azure-clientipcountry", "cf-ipcountry", "x-country"]) {
    const v = headers.get(name)?.trim().toUpperCase();
    if (v && /^[A-Z]{2}$/.test(v) && v !== "XX" && v !== "T1") return v;
  }
  return null;
}

function seenPartition(key: string): string {
  return `seen:${sha256(key).slice(0, 32)}`;
}

/** The ISO week an alert belongs to, for the once-a-week guard: the Monday's date. */
export function alertWeek(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Pure: whether a week of use looks like a shared link. */
export function looksShared(devices: number, countries: number): boolean {
  return devices > MAX_DEVICES || countries >= 2;
}

export type DeviceOutcome = "recorded" | "quiet" | "alerted" | "skipped";

type Alert = typeof sendInvestorAlert;

/**
 * Record a visit by this device under this personal key, and alert Ralph
 * once a week when the key looks shared. Never throws: a visit must not fail
 * because the record could not be written.
 */
export async function recordDevice(
  access: { campaign: Pick<Campaign, "slug">; member: { contactId: string }; key: string },
  deviceId: string,
  country: string | null,
  now = new Date(),
  alert: Alert = sendInvestorAlert,
): Promise<DeviceOutcome> {
  try {
    if (!isDeviceId(deviceId)) return "skipped";
    const t = await getTable("investorAlerts");
    if (!t) return "skipped";
    const partitionKey = seenPartition(access.key);
    const rowKey = sha256(deviceId).slice(0, 32);
    const at = now.toISOString();

    let existing: SeenEntity | null = null;
    try {
      existing = await t.getEntity<SeenEntity>(partitionKey, rowKey);
    } catch (err) {
      if (statusOf(err) !== 404) throw err;
    }
    const countries = new Set((existing?.countries ?? "").split(",").filter(Boolean));
    const newCountry = Boolean(country && !countries.has(country));
    if (existing && !newCountry && now.getTime() - Date.parse(existing.lastSeen) < QUIET_MS) return "quiet";
    if (country) countries.add(country);
    await t.upsertEntity<SeenEntity>(
      {
        partitionKey,
        rowKey,
        slug: access.campaign.slug,
        contactId: access.member.contactId,
        countries: [...countries].slice(0, 20).join(","),
        firstSeen: existing?.firstSeen ?? at,
        lastSeen: at,
      },
      "Replace",
    );
    // Only a new device or a new country can change the answer.
    if (existing && !newCountry) return "recorded";

    const since = new Date(now.getTime() - DEVICE_MS).toISOString();
    let devices = 0;
    const seenCountries = new Set<string>();
    for await (const e of t.listEntities<SeenEntity>({ queryOptions: { filter: `PartitionKey eq '${partitionKey}' and lastSeen ge '${since}'` } })) {
      devices += 1;
      for (const c of (e.countries ?? "").split(",").filter(Boolean)) seenCountries.add(c);
    }
    if (!looksShared(devices, seenCountries.size)) return "recorded";

    try {
      await t.createEntity({ partitionKey: "sharing", rowKey: `${partitionKey.slice(5)}:${alertWeek(now)}`, at });
    } catch (err) {
      if (statusOf(err) === 409) return "recorded";
      throw err;
    }
    const where = seenCountries.size >= 2 ? `, from ${seenCountries.size} countries (${[...seenCountries].sort().join(", ")})` : "";
    await alert(
      {
        event: "sharing",
        campaignSlug: access.campaign.slug,
        contactId: access.member.contactId,
        detail: [
          `Their personal link was used on ${devices} devices${where} in the last ${DEVICE_DAYS} days.`,
          "",
          "If it has been passed on, give them a new key on the campaign page: the old link stops and they get the new one by email.",
        ].join("\n"),
      },
      now,
    );
    return "alerted";
  } catch (err) {
    console.error("[investor] device record failed:", (err as Error).message);
    return "skipped";
  }
}

/** Delete device rows not seen for seven days, and week guards over a month old. Returns how many. */
export async function purgeDevices(now = new Date()): Promise<number> {
  const t = await getTable("investorAlerts");
  if (!t) return 0;
  const since = new Date(now.getTime() - DEVICE_MS).toISOString();
  const guardCutoff = new Date(now.getTime() - 31 * 86_400_000).toISOString();
  let n = 0;
  const filters = [
    `PartitionKey ge 'seen:' and PartitionKey lt 'seen;' and lastSeen lt '${since}'`,
    `PartitionKey eq 'sharing' and at lt '${guardCutoff}'`,
  ];
  for (const filter of filters) {
    for await (const e of t.listEntities<{ partitionKey: string; rowKey: string }>({ queryOptions: { filter } })) {
      await t.deleteEntity(e.partitionKey, e.rowKey).catch(() => undefined);
      n += 1;
    }
  }
  return n;
}

// ----- Key reset -----

export type ResetOutcome = { ok: true; emailed: boolean } | { ok: false; reason: "no-member" | "no-link" | "unavailable" };

type Send = typeof sendInvitation;

/**
 * Give a member a new personal key (FR-08). The new link is emailed; the old
 * one, with its sessions, transfer codes and connector address, stops. The
 * key is never logged or audited.
 */
export async function resetMemberKey(
  campaign: Campaign,
  contactId: string,
  who: string,
  base: string,
  now = new Date(),
  send: Send = sendInvitation,
): Promise<ResetOutcome> {
  const member = await getMember(campaign.slug, contactId);
  if (!member) return { ok: false, reason: "no-member" };
  const label = member.briefLabel;
  if (!label) return { ok: false, reason: "no-link" };
  const contact = await getContact(contactId);
  if (!contact) return { ok: false, reason: "no-member" };

  const old = (await listCampaignBriefRows(campaign.slug)).filter((r) => r.label === label);
  const template = old.find((r) => r.active) ?? old[0];
  const key = newBriefKey();
  const written = await putBrief(key, {
    label,
    text: template?.text ?? "",
    active: template?.active ?? true,
    campaign: campaign.slug,
    audience: template?.audience ?? audienceOf(campaign),
  });
  if (!written) return { ok: false, reason: "unavailable" };
  // The member now holds the new key's hash: from here the old key fails the access check.
  const updated = await addMember({ campaignSlug: campaign.slug, contactId, briefKey: key, briefLabel: label }, now);
  if (!updated) return { ok: false, reason: "unavailable" };
  for (const r of old) await deleteBrief(r.key);
  await retireConnectorKey(campaign.slug, contactId);

  const emailed = await sendNewLink({ campaign, member: updated, contact, key }, base, now, send).catch(() => false);
  await audit(
    { who, action: "member.key_reset", entity: "member", entityId: `${campaign.slug}/${contactId}`, after: { emailed, oldLinks: old.length } },
    now,
  );
  return { ok: true, emailed };
}
