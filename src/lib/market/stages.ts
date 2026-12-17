import { createHash } from "node:crypto";
import { cachedFor, CAMPAIGN_TTL_MS, dropCached } from "@/lib/ttl-cache";
import { audit } from "@/lib/market/audit";
import { listContactActivities, recordActivity } from "@/lib/market/activity";
import { campaignWindow } from "@/lib/market/results";
import { getTable, statusOf } from "@/lib/market/tables";
import type { Campaign, Member } from "@/lib/market/campaigns";
import type { Activity, ActivityType } from "@/lib/market/types";

/**
 * Campaign stages (investor raise FR-13, owner decision 1). A stage is a row
 * on the campaign: a name, the text the investor sees, who it is for, a fixed
 * trigger, an order and an on or off switch. Named "stages" because phase 2
 * already has follow-up "steps" (MaSteps).
 *
 *   MaStages  partition: campaign slug   row key: stage ID (12 hex)
 *
 * Completion is derived from the member's activity log, never stored: there
 * is no state to drift. "Marked by Ralph" is a `stage.marked` activity; an
 * undo is another one, and the latest entry for a stage wins.
 */

export const STAGE_AUDIENCES = ["spaarke", "investor"] as const;
export type StageAudience = (typeof STAGE_AUDIENCES)[number];

export const STAGE_TRIGGERS = [
  "added",
  "coded",
  "invited",
  "first_visit",
  "content_viewed",
  "call_booked",
  "call_held",
  "fit_answered",
  "more_info_answered",
  "marked",
] as const;
export type StageTrigger = (typeof STAGE_TRIGGERS)[number];

/** The activity types that complete a stage, by trigger. Triggers not listed complete from the member row or a mark. */
export const TRIGGER_TYPES: Partial<Record<StageTrigger, readonly ActivityType[]>> = {
  invited: ["email.sent", "investor.invited_by"],
  first_visit: ["investor.visit"],
  content_viewed: ["investor.video", "investor.overview", "investor.deck", "investor.chat", "investor.connector"],
  call_booked: ["meeting.booked", "meeting.rescheduled", "calendar.booked", "calendar.moved", "calendar.held", "meeting.in_person"],
  call_held: ["calendar.held", "meeting.in_person"],
  fit_answered: ["investor.fit"],
};

/** Plain words for the admin pages. */
export const TRIGGER_LABELS: Record<StageTrigger, string> = {
  added: "Added to the campaign",
  coded: "Has a code and a link",
  invited: "Invitation sent",
  first_visit: "First visit",
  content_viewed: "Video, overview, deck, chat or connector",
  call_booked: "Call booked",
  call_held: "Call held, or marked",
  fit_answered: "Fit question answered",
  more_info_answered: "Marked when the request is answered",
  marked: "Marked by Ralph",
};

/** Triggers Ralph can also complete by hand. Every trigger can be marked; these are the ones the pipeline offers. */
export function isMarkable(trigger: StageTrigger): boolean {
  return trigger === "marked" || trigger === "more_info_answered" || trigger === "call_held";
}

export type Stage = {
  campaignSlug: string;
  id: string;
  name: string;
  /** The line the investor sees under the name; empty for Spaarke stages. */
  text: string;
  audience: StageAudience;
  trigger: StageTrigger;
  order: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

const ID_RE = /^[0-9a-f]{12}$/;
const NAME_MAX = 80;
const TEXT_MAX = 400;

export class StageError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "StageError";
  }
}

// ----- The investor template (design.md, "The journey") -----

type TemplateStage = Pick<Stage, "name" | "text" | "audience" | "trigger">;

export const INVESTOR_TEMPLATE: readonly TemplateStage[] = [
  { audience: "spaarke", trigger: "added", name: "Researched", text: "" },
  { audience: "spaarke", trigger: "coded", name: "Ready to invite", text: "" },
  { audience: "spaarke", trigger: "invited", name: "Invited", text: "" },
  {
    audience: "investor",
    trigger: "first_visit",
    name: "You're invited",
    text: "Welcome. This page is yours: everything about Spaarke and the round, in one place.",
  },
  {
    audience: "investor",
    trigger: "content_viewed",
    name: "Get to know Spaarke",
    text: "Watch the video, read the overview, or ask the assistant anything.",
  },
  { audience: "investor", trigger: "call_booked", name: "Meet Ralph", text: "Book a 30-minute intro call when you're ready." },
  { audience: "investor", trigger: "call_held", name: "Intro call", text: "Your intro call with Ralph." },
  {
    audience: "investor",
    trigger: "fit_answered",
    name: "Is this a fit?",
    text: "Tell us whether the round fits what you look for.",
  },
  {
    audience: "investor",
    trigger: "more_info_answered",
    name: "Go deeper",
    text: "Ask for more information or a follow-up conversation.",
  },
  { audience: "investor", trigger: "marked", name: "Review the documents", text: "The SAFE and supporting documents." },
  { audience: "investor", trigger: "marked", name: "Sign", text: "Sign the SAFE." },
  { audience: "investor", trigger: "marked", name: "Welcome aboard", text: "Funds received. Thank you for backing Spaarke." },
];

// ----- Store -----

type StageEntity = Omit<Stage, "campaignSlug" | "id"> & { partitionKey: string; rowKey: string };

function fromEntity(e: StageEntity): Stage {
  return {
    campaignSlug: e.partitionKey,
    id: e.rowKey,
    name: e.name,
    text: e.text ?? "",
    audience: (STAGE_AUDIENCES as readonly string[]).includes(e.audience) ? e.audience : "investor",
    trigger: (STAGE_TRIGGERS as readonly string[]).includes(e.trigger) ? e.trigger : "marked",
    order: Number(e.order) || 0,
    enabled: e.enabled !== false,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function toEntity(s: Stage): StageEntity {
  const { campaignSlug, id, ...rest } = s;
  return { partitionKey: campaignSlug, rowKey: id, ...rest };
}

async function table() {
  const t = await getTable("stages");
  if (!t) throw new StageError("Storage is not configured", 503);
  return t;
}

function partitionFilter(slug: string): string {
  return `PartitionKey eq '${slug.replace(/'/g, "''")}'`;
}

/** A campaign's stages in order, switched-off ones included. */
export async function listStages(slug: string): Promise<Stage[]> {
  const t = await getTable("stages");
  if (!t) return [];
  const out: Stage[] = [];
  for await (const e of t.listEntities<StageEntity>({ queryOptions: { filter: partitionFilter(slug) } })) {
    out.push(fromEntity(e));
  }
  return out.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

/** listStages, kept briefly for the investor view (ttl-cache.ts); staff writes on this instance drop it. */
export function listStagesCached(slug: string): Promise<Stage[]> {
  return cachedFor(`stages:${slug}`, CAMPAIGN_TTL_MS, () => listStages(slug));
}

export async function getStage(slug: string, id: string): Promise<Stage | null> {
  if (!ID_RE.test(id)) return null;
  const t = await table();
  try {
    return fromEntity(await t.getEntity<StageEntity>(slug, id));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/**
 * Seed a campaign with the investor template, once. A campaign that already
 * has any stage is left alone, so renames and switches survive, and editing
 * the campaign again never adds a second set. Returns the stages it made.
 */
export async function applyInvestorTemplate(slug: string, who: string, now = new Date()): Promise<Stage[]> {
  const t = await table();
  if ((await listStages(slug)).length) return [];
  const at = now.toISOString();
  const made: Stage[] = INVESTOR_TEMPLATE.map((s, i) => ({
    campaignSlug: slug,
    // Derived from the slug and position, so two quick calls write the same rows, not two sets.
    id: templateId(slug, i),
    ...s,
    order: i,
    enabled: true,
    createdAt: at,
    updatedAt: at,
  }));
  for (const s of made) {
    try {
      await t.createEntity(toEntity(s));
      dropCached(`stages:${slug}`);
    } catch (err) {
      // 409: a concurrent call wrote it first. Same ID, same content.
      if (statusOf(err) !== 409) throw err;
    }
  }
  await audit({ who, action: "stage.template", entity: "campaign", entityId: slug, after: { stages: made.length } }, now);
  return made;
}

/** A stable ID for a template stage: a hash of the slug and position, so a repeat writes the same rows. */
function templateId(slug: string, index: number): string {
  return createHash("sha256").update(`stage:${slug}:${index}`).digest("hex").slice(0, 12);
}

export type StagePatch = { name?: string; text?: string; enabled?: boolean };

/** Check a stage edit. Only name, text and enabled can change; no route adds or changes a trigger. */
export function parseStagePatch(body: unknown): StagePatch {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new StageError("Expected an object");
  const input = body as Record<string, unknown>;
  for (const k of Object.keys(input)) if (!["name", "text", "enabled"].includes(k)) throw new StageError(`${k} cannot be set`);
  const out: StagePatch = {};
  if ("name" in input) {
    const v = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim() : "";
    if (!v) throw new StageError("A stage needs a name");
    if (v.length > NAME_MAX) throw new StageError(`The name is longer than ${NAME_MAX} characters`);
    out.name = v;
  }
  if ("text" in input) {
    if (typeof input.text !== "string") throw new StageError("The text must be text");
    const v = input.text.replace(/\s+/g, " ").trim();
    if (v.length > TEXT_MAX) throw new StageError(`The text is longer than ${TEXT_MAX} characters`);
    out.text = v;
  }
  if ("enabled" in input) {
    if (typeof input.enabled !== "boolean") throw new StageError("enabled must be true or false");
    out.enabled = input.enabled;
  }
  return out;
}

function auditable(s: Stage): Record<string, unknown> {
  return { name: s.name, text: s.text, enabled: s.enabled, order: s.order };
}

/** Change a stage. A change of `enabled` alone is audited as stage.switch. Returns null when there is none. */
export async function editStage(slug: string, id: string, patch: StagePatch, who: string, now = new Date()): Promise<Stage | null> {
  const before = await getStage(slug, id);
  if (!before) return null;
  const after: Stage = { ...before };
  if (patch.name !== undefined) after.name = patch.name;
  if (patch.text !== undefined) after.text = patch.text;
  if (patch.enabled !== undefined) after.enabled = patch.enabled;
  const b = auditable(before);
  const a = auditable(after);
  const changed = Object.keys(a).filter((k) => a[k] !== b[k]);
  if (!changed.length) return before;
  after.updatedAt = now.toISOString();
  await (await table()).updateEntity(toEntity(after), "Replace");
  dropCached(`stages:${slug}`);
  const action = changed.length === 1 && changed[0] === "enabled" ? "stage.switch" : "stage.edit";
  await audit({ who, action, entity: "stage", entityId: `${slug}/${id}`, before: b, after: a }, now);
  return after;
}

/** Put the stages in the order given; the list must name every stage once. */
export async function reorderStages(slug: string, ids: unknown, who: string, now = new Date()): Promise<Stage[]> {
  const stages = await listStages(slug);
  if (!Array.isArray(ids) || ids.length !== stages.length || new Set(ids).size !== ids.length) {
    throw new StageError("Send every stage once, in the new order");
  }
  const byId = new Map(stages.map((s) => [s.id, s]));
  if (!ids.every((id) => typeof id === "string" && byId.has(id))) throw new StageError("Send every stage once, in the new order");
  const t = await table();
  const out: Stage[] = [];
  for (const [i, id] of (ids as string[]).entries()) {
    const s = byId.get(id)!;
    dropCached(`stages:${slug}`);
    if (s.order !== i) await t.updateEntity({ partitionKey: slug, rowKey: id, order: i, updatedAt: now.toISOString() }, "Merge");
    out.push({ ...s, order: i });
  }
  await audit(
    {
      who,
      action: "stage.order",
      entity: "campaign",
      entityId: slug,
      before: { order: stages.map((s) => s.id).join(",") },
      after: { order: ids.join(",") },
    },
    now,
  );
  return out;
}

// ----- Marks -----

export const MARK_SOURCE = "stage-mark";

type Mark = { stageId: string; done: boolean; at: string; seq: number };

/** `<slug>:<stageId>:<seq>:<done|undo>`, the sourceId of a stage.marked entry. */
function parseMark(a: Activity, slug: string): Mark | null {
  if (a.type !== "stage.marked" || a.source !== MARK_SOURCE) return null;
  const parts = a.sourceId.split(":");
  if (parts.length !== 4 || parts[0] !== slug || !ID_RE.test(parts[1])) return null;
  const seq = Number(parts[2]);
  if (!Number.isInteger(seq) || (parts[3] !== "done" && parts[3] !== "undo")) return null;
  return { stageId: parts[1], seq, done: parts[3] === "done", at: a.occurredAt };
}

/** The latest mark for each stage of this campaign. */
function latestMarks(slug: string, activities: readonly Activity[]): Map<string, Mark> {
  const out = new Map<string, Mark>();
  for (const a of activities) {
    const m = parseMark(a, slug);
    if (!m) continue;
    const cur = out.get(m.stageId);
    if (!cur || m.seq > cur.seq) out.set(m.stageId, m);
  }
  return out;
}

/**
 * Mark a stage done for a member, or undo a mark (FR-13). Each call logs a
 * `stage.marked` entry; a call that would not change the latest mark logs
 * nothing, so a double click adds nothing (NFR-03). Returns whether it wrote.
 */
export async function markStage(
  campaign: Pick<Campaign, "slug" | "visibility">,
  member: Pick<Member, "contactId"> & Partial<Pick<Member, "moreInfoAt">>,
  stage: Pick<Stage, "id" | "name"> & Partial<Pick<Stage, "trigger">>,
  done: boolean,
  who: string,
  now = new Date(),
): Promise<boolean> {
  const activities = await listContactActivities(member.contactId, 2000);
  const marks = activities.map((a) => parseMark(a, campaign.slug)).filter((m): m is Mark => m?.stageId === stage.id);
  const latest = marks.sort((a, b) => b.seq - a.seq)[0];
  // A more-information request newer than the "answered" mark reopens the
  // stage (see stageProgress), so marking it answered again must write.
  const stale = done && latest?.done && stage.trigger === "more_info_answered" && isStaleAnswer(latest.at, member.moreInfoAt);
  if ((latest?.done ?? false) === done && !stale) return false;
  const seq = (latest?.seq ?? 0) + 1;
  await recordActivity({
    type: "stage.marked",
    source: MARK_SOURCE,
    sourceId: `${campaign.slug}:${stage.id}:${seq}:${done ? "done" : "undo"}`,
    occurredAt: now,
    contactId: member.contactId,
    campaignSlug: campaign.slug,
    memberId: member.contactId,
    visibility: campaign.visibility,
    summary: `${done ? "Marked done" : "Mark undone"}: ${stage.name}`,
  });
  await audit(
    {
      who,
      action: done ? "stage.mark" : "stage.unmark",
      entity: "member",
      entityId: `${campaign.slug}/${member.contactId}`,
      after: { stageId: stage.id },
    },
    now,
  );
  return true;
}

/** True when a request came after the mark that answered the previous one. */
function isStaleAnswer(markedAt: string, moreInfoAt: string | undefined): boolean {
  return Boolean(moreInfoAt && markedAt < moreInfoAt);
}

// ----- Progress -----

export type StageState = { stage: Stage; done: boolean; at?: string; marked: boolean };

export type Progress = {
  /** Every enabled stage in order, with whether it is done. */
  stages: StageState[];
  /** The first enabled investor stage that is not done; none when all are done. */
  current?: Stage;
  /** Investor stages done, of the enabled ones. */
  investorDone: number;
  investorTotal: number;
};

/** Untagged activities of these kinds count when they fall in the campaign's window, as in results.ts. */
const WINDOWED = new Set<ActivityType>([
  "email.sent",
  "meeting.booked",
  "meeting.rescheduled",
  "meeting.in_person",
  "calendar.booked",
  "calendar.moved",
  "calendar.held",
]);

/** The activities that count toward this member's stages. A different campaign's activity never counts. */
export function stageActivities(
  campaign: Pick<Campaign, "slug" | "startDate" | "endDate">,
  member: Pick<Member, "createdAt">,
  activities: readonly Activity[],
): Activity[] {
  const { from, to } = campaignWindow(campaign, member);
  return activities.filter((a) => {
    // A visit or link open marked as a scanner completes no stage.
    if (a.scanner) return false;
    if (a.campaignSlug) return a.campaignSlug === campaign.slug;
    if (!WINDOWED.has(a.type)) return false;
    return a.occurredAt >= from && (!to || a.occurredAt <= to);
  });
}

function earliest(activities: readonly Activity[], types: readonly ActivityType[]): string | undefined {
  let at: string | undefined;
  for (const a of activities) if (types.includes(a.type) && (!at || a.occurredAt < at)) at = a.occurredAt;
  return at;
}

/**
 * Each enabled stage, done or not, with the date (FR-10, FR-13). Stages can
 * complete out of order: a later one is done when its event happens, and an
 * earlier one stays open. A mark wins over the trigger; an undo falls back to
 * the trigger.
 */
export function stageProgress(
  campaign: Pick<Campaign, "slug" | "startDate" | "endDate">,
  member: Pick<Member, "createdAt" | "code" | "briefLabel"> & Partial<Pick<Member, "moreInfoAt">>,
  activities: readonly Activity[],
  stages: readonly Stage[],
): Progress {
  const counted = stageActivities(campaign, member, activities);
  const marks = latestMarks(campaign.slug, activities);
  const out: StageState[] = [];
  for (const stage of stages) {
    if (!stage.enabled) continue;
    const mark = marks.get(stage.id);
    // "Answered" covers the requests before it; a newer request reopens the stage.
    const reopened = stage.trigger === "more_info_answered" && mark?.done && isStaleAnswer(mark.at, member.moreInfoAt);
    if (mark?.done && !reopened) {
      out.push({ stage, done: true, at: mark.at, marked: true });
      continue;
    }
    let at: string | undefined;
    let done = false;
    switch (stage.trigger) {
      case "added":
        done = true;
        at = member.createdAt;
        break;
      case "coded":
        done = Boolean(member.code && member.briefLabel);
        break;
      case "more_info_answered":
      case "marked":
        break;
      default: {
        at = earliest(counted, TRIGGER_TYPES[stage.trigger] ?? []);
        done = Boolean(at);
      }
    }
    out.push({ stage, done, at, marked: false });
  }
  const investor = out.filter((s) => s.stage.audience === "investor");
  return {
    stages: out,
    current: investor.find((s) => !s.done)?.stage,
    investorDone: investor.filter((s) => s.done).length,
    investorTotal: investor.length,
  };
}
