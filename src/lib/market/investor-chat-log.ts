import { randomBytes } from "node:crypto";
import { recordActivitySafe } from "@/lib/market/activity";
import { listCampaigns } from "@/lib/market/campaigns";
import type { InvestorAccess } from "@/lib/market/investor-access";
import { getTable } from "@/lib/market/tables";

/**
 * Investor chat transcripts (investor raise FR-18, owner decision 3).
 *
 *   MaInvestorChat  partition: contact ID   row key: inverted time + random
 *
 * Each question and answer is kept on the investor's contact, in this table
 * and never in InsightsConversations, so the article assistant's privacy
 * promise is untouched. The contact timeline gets an `investor.chat` entry.
 * Rows go 12 months after their campaign closes (the retention assumption),
 * swept on a sample of writes as the article assistant's purge is.
 */

export const CHAT_PER_DAY = 40;

/**
 * Whether the chat is on. Its privacy section (FR-19) is live, so it is on
 * by default (owner decision, 2026-12-08); INVESTOR_CHAT_ENABLED="false"
 * switches it off. It still needs the assistant's model settings to answer.
 */
export function investorChatEnabled(): boolean {
  return process.env.INVESTOR_CHAT_ENABLED?.trim().toLowerCase() !== "false";
}

/** What the page renders for one answer: prose runs and citation chips, in order. */
export type ChatPart =
  | { type: "text"; text: string; general: boolean }
  | { type: "citation"; citation: { title: string; heading: string; href: string } };
export const RETENTION_MONTHS = 12;
const PURGE_SAMPLE_RATE = 50;
const SUMMARY_MAX = 280;

export type ChatSource = { title: string; href: string };

export type ChatRow = {
  contactId: string;
  id: string;
  campaignSlug: string;
  question: string;
  answer: string;
  provenance: string;
  /** False when the answer handed the question to Ralph: the list for the prepared Q&A. */
  answerable: boolean;
  sources: ChatSource[];
  at: string;
};

type Entity = {
  partitionKey: string;
  rowKey: string;
  campaignSlug: string;
  question: string;
  answer: string;
  provenance: string;
  answerable: boolean;
  sources: string;
  at: string;
  /** What kind of question it was (Engagement Method FR-42): comma-separated topic ids, never text. */
  topics?: string;
};

const MAX_TIME = 9_999_999_999_999;

/** Newest first in a partition scan. */
function rowKeyFor(now: Date): string {
  return `${String(MAX_TIME - now.getTime()).padStart(13, "0")}-${randomBytes(4).toString("hex")}`;
}

function fromEntity(e: Entity): ChatRow {
  let sources: ChatSource[] = [];
  try {
    sources = JSON.parse(e.sources || "[]") as ChatSource[];
  } catch {
    sources = [];
  }
  return {
    contactId: e.partitionKey,
    id: e.rowKey,
    campaignSlug: e.campaignSlug,
    question: e.question,
    answer: e.answer,
    provenance: e.provenance,
    answerable: Boolean(e.answerable),
    sources,
    at: e.at,
  };
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** A contact's chat rows, newest first. */
export async function listChats(contactId: string, limit = 200): Promise<ChatRow[]> {
  const t = await getTable("investorChat");
  if (!t) return [];
  const out: ChatRow[] = [];
  for await (const e of t.listEntities<Entity>({ queryOptions: { filter: `PartitionKey eq '${contactId.replace(/'/g, "''")}'` } })) {
    out.push(fromEntity(e));
    if (out.length >= limit) break;
  }
  return out;
}

/** Questions this member asked in this campaign today (UTC), for the daily limit. */
export async function chatsToday(contactId: string, slug: string, now = new Date()): Promise<number> {
  const since = `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
  return (await listChats(contactId, 500)).filter((r) => r.campaignSlug === slug && r.at >= since).length;
}

/**
 * Keep one question and answer: the row, then `investor.chat` on the contact
 * (the question as the subject, the answer clipped as the summary).
 */
export async function saveChat(
  access: InvestorAccess,
  turn: { question: string; answer: string; provenance: string; sources: ChatSource[]; topics?: string[] },
  now = new Date(),
): Promise<ChatRow | null> {
  const t = await getTable("investorChat");
  if (!t) return null;
  const answerable = turn.provenance !== "contact";
  const row: Entity = {
    partitionKey: access.member.contactId,
    rowKey: rowKeyFor(now),
    campaignSlug: access.campaign.slug,
    question: turn.question.slice(0, 2000),
    answer: turn.answer.slice(0, 16_000),
    provenance: turn.provenance,
    answerable,
    sources: JSON.stringify(turn.sources.slice(0, 20)),
    at: now.toISOString(),
    ...(turn.topics?.length ? { topics: chatTopics(turn.topics).join(",") } : {}),
  };
  await t.createEntity(row);
  await recordActivitySafe({
    type: "investor.chat",
    source: "investor-chat",
    sourceId: `${row.partitionKey}:${row.rowKey}`,
    occurredAt: now,
    contactId: access.member.contactId,
    campaignSlug: access.campaign.slug,
    memberId: access.member.contactId,
    visibility: "investor",
    subject: clip(turn.question, SUMMARY_MAX),
    summary: clip(answerable ? turn.answer : `Handed to Ralph. ${turn.answer}`, SUMMARY_MAX),
  });
  await maybePurge(now);
  return fromEntity(row);
}

/**
 * Topic ids for the staff dashboard (FR-42): `what-if:<lever>`, `reading:<tool>`,
 * `refused`, `ralph`, `material`, `general`. Anything else is dropped, so no
 * text can reach the field.
 */
const TOPIC_RE = /^(what-if:[a-z-]{2,30}|reading:(current|risks|approach)|refused|ralph|material|general)$/;
export function chatTopics(topics: readonly string[]): string[] {
  return [...new Set(topics.filter((t) => TOPIC_RE.test(t)))].slice(0, 6);
}

/** One contact's chat topics since `since`, without the questions or answers (FR-42). */
export async function chatTopicsSince(contactId: string, slug: string, since: string): Promise<{ at: string; topics: string[]; answerable: boolean }[]> {
  const t = await getTable("investorChat");
  if (!t) return [];
  const out: { at: string; topics: string[]; answerable: boolean }[] = [];
  const filter = `PartitionKey eq '${contactId.replace(/'/g, "''")}' and campaignSlug eq '${slug.replace(/'/g, "''")}' and at ge '${since}'`;
  for await (const e of t.listEntities<Entity>({ queryOptions: { filter, select: ["at", "topics", "answerable", "provenance"] } })) {
    const topics = e.topics ? chatTopics(e.topics.split(",")) : [e.provenance === "contact" ? "ralph" : e.provenance === "general" ? "general" : "material"];
    out.push({ at: e.at, topics, answerable: Boolean(e.answerable) });
    if (out.length >= 500) break;
  }
  return out;
}

/** Questions the assistant handed to Ralph since `since`, across contacts, for the morning report (task 051). */
export async function unanswerableSince(since: Date): Promise<ChatRow[]> {
  const t = await getTable("investorChat");
  if (!t) return [];
  const iso = since.toISOString();
  const out: ChatRow[] = [];
  for await (const e of t.listEntities<Entity>({ queryOptions: { filter: `answerable eq false and at ge '${iso}'` } })) {
    out.push(fromEntity(e));
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

function monthsBefore(now: Date, months: number): string {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString();
}

/**
 * Delete the transcripts of campaigns closed more than RETENTION_MONTHS ago.
 * Returns how many rows went. Bounded per pass.
 */
export async function purgeClosedCampaignChats(now = new Date(), batch = 500): Promise<number> {
  const t = await getTable("investorChat");
  if (!t) return 0;
  const cutoff = monthsBefore(now, RETENTION_MONTHS);
  const expired = (await listCampaigns()).filter((c) => c.kind === "raise" && c.closedAt && c.closedAt < cutoff).map((c) => c.slug);
  let removed = 0;
  for (const slug of expired) {
    for await (const e of t.listEntities<Entity>({ queryOptions: { filter: `campaignSlug eq '${slug.replace(/'/g, "''")}'` } })) {
      await t.deleteEntity(e.partitionKey, e.rowKey);
      removed += 1;
      if (removed >= batch) return removed;
    }
  }
  return removed;
}

async function maybePurge(now: Date): Promise<void> {
  if (Math.random() >= 1 / PURGE_SAMPLE_RATE) return;
  try {
    const n = await purgeClosedCampaignChats(now);
    if (n > 0) console.log(`[investor] purged ${n} chat row(s) past retention.`);
  } catch (err) {
    console.warn("[investor] chat purge failed:", (err as Error).message);
  }
}

/** Remove every chat row of a contact, for a contact delete. Returns how many went. */
export async function deleteChatsFor(contactId: string): Promise<number> {
  const t = await getTable("investorChat");
  if (!t) return 0;
  let removed = 0;
  for (const r of await listChats(contactId, 100_000)) {
    await t.deleteEntity(contactId, r.id);
    removed += 1;
  }
  return removed;
}

/** Move a contact's chat rows to the survivor of a merge. Returns how many moved. */
export async function moveChats(fromId: string, toId: string): Promise<number> {
  const t = await getTable("investorChat");
  if (!t || fromId === toId) return 0;
  let moved = 0;
  for await (const e of t.listEntities<Entity>({ queryOptions: { filter: `PartitionKey eq '${fromId.replace(/'/g, "''")}'` } })) {
    const { partitionKey: _p, rowKey, ...rest } = e as Entity & Record<string, unknown>;
    void _p;
    const keep = Object.fromEntries(Object.entries(rest).filter(([k]) => !k.startsWith("odata") && k !== "etag" && k !== "timestamp"));
    await t.upsertEntity({ ...keep, partitionKey: toId, rowKey }, "Replace");
    await t.deleteEntity(fromId, rowKey);
    moved += 1;
  }
  return moved;
}
