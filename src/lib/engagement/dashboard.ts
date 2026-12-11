import { createHash } from "node:crypto";
import { isDiligenceOpen } from "@/lib/engagement/authorize";
import { getFitRules, scoreFit, type BandId } from "@/lib/engagement/fit-score";
import { DISPOSITION_LABELS, listEngagements, programType, type Engagement, type ProgramType } from "@/lib/engagement/records";
import { listContactActivities } from "@/lib/market/activity";
import { listAccessRequests } from "@/lib/market/access-requests";
import { loadCalendarStates } from "@/lib/market/calendar-state";
import { listCampaigns, type Campaign } from "@/lib/market/campaigns";
import { dueForHome } from "@/lib/market/followup-admin";
import { fitAnswersOf } from "@/lib/market/investor-answers";
import { chatTopicsSince } from "@/lib/market/investor-chat-log";
import { getMaterial, MATERIAL_INFO, MATERIAL_NAMES } from "@/lib/market/investor-material";
import { listMailboxes } from "@/lib/market/mailboxes";
import { campaignResults, type ResultRow } from "@/lib/market/results";
import { getTable, statusOf } from "@/lib/market/tables";
import type { Activity } from "@/lib/market/types";
import { scenarioUse, type ScenarioUse } from "@/lib/scenario/store";
import { LEVERS } from "@/lib/scenario/what-if";
import { LEVERS_V5 } from "@/lib/scenario/what-if-v5";

/**
 * The staff dashboard (Engagement Method FR-42, task 033): every engagement of
 * every open program by stage and type, recent activity as counts and
 * topics, the to-dos, and fit and interest. Staff only: the one caller is
 * /admin/dashboard, after requireAdmin and the investor role.
 *
 * What it never holds: chat questions or answers, scenario inputs or
 * figures, fit answers (only the score), emails. Person names stay on the
 * page for links and never reach the summary.
 */

// ----- Stage, pure -----

export const DASH_STAGES = ["invited", "active", "fit", "diligence", "meeting"] as const;
export type DashStage = (typeof DASH_STAGES)[number];
export const STAGE_LABELS: Record<DashStage, string> = {
  invited: "Invited",
  active: "Active",
  fit: "Fit answered",
  diligence: "Diligence",
  meeting: "Meeting",
};
export const TYPE_LABELS: Record<ProgramType, string> = { investor: "Investor", member: "Member", corporate: "Corporate" };

export type StageSignals = { visited: boolean; fitAnswered: boolean; diligence: boolean; meeting: boolean };

/** The furthest an engagement has come: any member's step counts for the engagement. */
export function engagementStage(s: StageSignals): DashStage {
  if (s.meeting) return "meeting";
  if (s.diligence) return "diligence";
  if (s.fitAnswered) return "fit";
  if (s.visited) return "active";
  return "invited";
}

const MEETING_TYPES = new Set(["meeting.booked", "meeting.in_person", "calendar.booked", "calendar.held"]);
const VIEW_TYPES = new Set(["investor.overview", "investor.deck", "investor.video"]);

// ----- Topics, pure -----

const READING_LABELS: Record<string, string> = {
  "reading:current": "Their scenario's figures",
  "reading:risks": "What moves the financing",
  "reading:approach": "Conservative, base or accelerated case",
};

/** A chat topic id as staff read it. Unknown ids are "Other". */
export function topicLabel(id: string): string {
  if (id.startsWith("what-if:")) {
    const lever = id.slice(8);
    return lever in LEVERS || lever in LEVERS_V5 ? `What-if: ${lever.replace(/-/g, " ")}` : "What-if";
  }
  return READING_LABELS[id] ?? { refused: "Out of the model's range or scope", ralph: "Handed to Ralph", material: "The material", general: "General" }[id] ?? "Other";
}

// ----- Since you last looked -----

const LOOK_PARTITION = "dashboard-look";
/** Reloads within this keep the same "since", so a refresh does not empty the window. */
const SAME_LOOK_MS = 60 * 60_000;
export const DEFAULT_WINDOW_DAYS = 7;
const MAX_WINDOW_DAYS = 30;

type LookEntity = { partitionKey: string; rowKey: string; lastLooked: string; since: string };

/**
 * The window start for this staff member, and records this look. The row is
 * keyed by a hash of the user id; nothing else about them is stored.
 */
export async function lookWindow(userId: string, now = new Date()): Promise<string> {
  const fallback = new Date(now.getTime() - DEFAULT_WINDOW_DAYS * 86_400_000).toISOString();
  const floor = new Date(now.getTime() - MAX_WINDOW_DAYS * 86_400_000).toISOString();
  const t = await getTable("syncState");
  if (!t) return fallback;
  const rowKey = createHash("sha256").update(userId).digest("hex").slice(0, 32);
  let prev: LookEntity | null = null;
  try {
    prev = await t.getEntity<LookEntity>(LOOK_PARTITION, rowKey);
  } catch (err) {
    if (statusOf(err) !== 404) throw err;
  }
  let since = fallback;
  if (prev?.lastLooked) {
    since = now.getTime() - Date.parse(prev.lastLooked) < SAME_LOOK_MS ? prev.since || prev.lastLooked : prev.lastLooked;
  }
  if (since < floor) since = floor;
  await t.upsertEntity<LookEntity>({ partitionKey: LOOK_PARTITION, rowKey, lastLooked: now.toISOString(), since }, "Replace");
  return since;
}

// ----- The dashboard -----

export type DashPerson = { contactId: string; name: string };
export type DashEngagement = {
  programSlug: string;
  programName: string;
  type: ProgramType;
  id: string;
  name: string;
  stage: DashStage;
  people: DashPerson[];
  disposition?: string;
  fit?: { score: number; band: BandId; name: string };
  /** Interest, all time: visit days, views opened, questions, lab use. */
  signals: { visitDays: number; views: number; questions: number; connector: boolean; lab: ScenarioUse | null; diligence: boolean; meetingsBooked: number };
  /** Since the window start. */
  recent: { visits: number; views: number; questions: number; fitAnswers: number; meetings: number; labChanged: number; shared: number };
  lastActivity?: string;
  nextMeeting?: string;
};

export type Todo = {
  kind: "followup" | "material" | "question" | "access" | "meeting";
  title: string;
  detail?: string;
  href: string;
  when?: string;
  overdue?: boolean;
};

export type Dashboard = {
  since: string;
  engagements: DashEngagement[];
  pipeline: { stage: DashStage; byType: Record<ProgramType, number>; total: number }[];
  activity: { visits: number; views: number; questions: number; fitAnswers: number; meetings: number; labChanged: number; shared: number; connector: number };
  topics: { id: string; label: string; count: number }[];
  todos: Todo[];
};

async function mapLimit<T, R>(items: readonly T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

const dayOf = (iso: string) => iso.slice(0, 10);

/** Upcoming meetings by contact, from the synced calendars: the earliest start after now. */
async function upcomingByContact(now: Date): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const iso = now.toISOString();
  for (const box of await listMailboxes().catch(() => [])) {
    for (const s of (await loadCalendarStates(box.id).catch(() => new Map())).values()) {
      if (!s.start || s.start < iso || s.logged.includes("cancelled")) continue;
      for (const c of s.contactIds) if (!out.has(c) || s.start < out.get(c)!) out.set(c, s.start);
    }
  }
  return out;
}

/** The programs staff work: open campaigns that are engagement programs. */
function isOpenProgram(c: Campaign): boolean {
  return programType(c) !== null && !c.closedAt;
}

export async function loadDashboard(roles: readonly string[], since: string, now = new Date()): Promise<Dashboard> {
  const programs = (await listCampaigns()).filter(isOpenProgram);
  const upcoming = await upcomingByContact(now);
  const engagements: DashEngagement[] = [];
  const topicCounts = new Map<string, number>();
  const todos: Todo[] = [];
  let connectorUses = 0;

  for (const campaign of programs) {
    const results = await campaignResults(campaign.slug, roles);
    if (!results) continue;
    const type = programType(campaign)!;
    const [list, { rules }, requests, material] = await Promise.all([
      listEngagements(campaign.slug),
      getFitRules(campaign.slug).catch(() => ({ rules: null })),
      listAccessRequests(campaign.slug).catch(() => []),
      getMaterial(campaign.slug).catch(() => null),
    ]);
    const byEngagement = new Map<string, ResultRow[]>();
    for (const r of results.rows) if (r.engagementId) byEngagement.set(r.engagementId, [...(byEngagement.get(r.engagementId) ?? []), r]);

    // One read per member: their activity and their chat topics in the window.
    const rows = results.rows.filter((r) => r.engagementId);
    const perMember = new Map(
      await mapLimit(rows, 8, async (r) => {
        const [acts, chats] = await Promise.all([
          listContactActivities(r.contactId, 1000).catch(() => [] as Activity[]),
          chatTopicsSince(r.contactId, campaign.slug, since).catch(() => []),
        ]);
        return [r.contactId, { acts: acts.filter((a) => !a.campaignSlug || a.campaignSlug === campaign.slug), chats }] as const;
      }),
    );

    for (const e of list as Engagement[]) {
      const members = byEngagement.get(e.id) ?? [];
      // An engagement with no member this user may see is not shown.
      if (!members.length) continue;
      const acts = members.flatMap((m) => perMember.get(m.contactId)?.acts ?? []);
      const chats = members.flatMap((m) => perMember.get(m.contactId)?.chats ?? []);
      const lab = await scenarioUse({ programSlug: campaign.slug, engagementId: e.id }, since).catch(() => null);
      const recentActs = acts.filter((a) => a.occurredAt >= since);
      const fitScores = rules
        ? members.map((m) => scoreFit(fitAnswersOf(m), rules)).filter((s): s is NonNullable<typeof s> => Boolean(s))
        : [];
      const best = fitScores.sort((a, b) => b.score - a.score)[0];
      const meetings = members.map((m) => upcoming.get(m.contactId)).filter((s): s is string => Boolean(s)).sort();
      for (const c of chats) for (const t of c.topics) topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
      connectorUses += recentActs.filter((a) => a.type === "investor.connector").length;

      engagements.push({
        programSlug: campaign.slug,
        programName: campaign.name,
        type,
        id: e.id,
        name: e.name,
        stage: engagementStage({
          visited: acts.some((a) => a.type === "investor.visit"),
          fitAnswered: acts.some((a) => a.type === "investor.fit") || fitScores.length > 0,
          diligence: Boolean(e.diligence),
          meeting: acts.some((a) => MEETING_TYPES.has(a.type)) || meetings.length > 0,
        }),
        people: members.map((m) => ({ contactId: m.contactId, name: m.contactName || "A member" })),
        disposition: e.disposition ? DISPOSITION_LABELS[e.disposition.state] : undefined,
        fit: best ? { score: best.score, band: best.band, name: best.name } : undefined,
        signals: {
          visitDays: new Set(acts.filter((a) => a.type === "investor.visit").map((a) => dayOf(a.occurredAt))).size,
          views: acts.filter((a) => VIEW_TYPES.has(a.type)).length,
          questions: acts.filter((a) => a.type === "investor.chat").length,
          connector: acts.some((a) => a.type === "investor.connector"),
          lab,
          diligence: isDiligenceOpen(e),
          meetingsBooked: acts.filter((a) => a.type === "meeting.booked" || a.type === "calendar.booked").length,
        },
        recent: {
          visits: recentActs.filter((a) => a.type === "investor.visit").length,
          views: recentActs.filter((a) => VIEW_TYPES.has(a.type)).length,
          questions: chats.length,
          fitAnswers: recentActs.filter((a) => a.type === "investor.fit").length,
          meetings: recentActs.filter((a) => MEETING_TYPES.has(a.type)).length,
          labChanged: lab?.changedSince ?? 0,
          shared: lab?.sharedSince ?? 0,
        },
        lastActivity: acts.map((a) => a.occurredAt).sort().pop(),
        nextMeeting: meetings[0],
      });

      // Questions handed to Ralph in the window: one to-do per engagement.
      const handed = chats.filter((c) => !c.answerable).length;
      if (handed) {
        todos.push({
          kind: "question",
          title: `${handed} question${handed === 1 ? "" : "s"} for Ralph from ${e.name}`,
          detail: campaign.name,
          href: `/admin/contacts/${members[0].contactId}`,
          when: chats.filter((c) => !c.answerable).map((c) => c.at).sort().pop(),
        });
      }
      if (meetings[0]) todos.push({ kind: "meeting", title: `Meeting with ${e.name}`, detail: campaign.name, href: `/admin/campaigns/${encodeURIComponent(campaign.slug)}`, when: meetings[0] });
    }

    for (const r of requests.filter((x) => x.status === "pending")) {
      todos.push({ kind: "access", title: "Access request waiting", detail: campaign.name, href: `/admin/campaigns/${encodeURIComponent(campaign.slug)}`, when: r.createdAt });
    }
    if (material) {
      for (const name of MATERIAL_NAMES) {
        if (material[name]?.status !== "draft") continue;
        todos.push({
          kind: "material",
          title: `Approve ${MATERIAL_INFO[name].label.toLowerCase()}`,
          detail: campaign.name,
          href: `/admin/investor-material?campaign=${encodeURIComponent(campaign.slug)}`,
        });
      }
    }
  }

  // Follow-ups due for the program members this user may see.
  const slugs = new Set(programs.map((p) => p.slug));
  for (const f of (await dueForHome(roles, now).catch(() => [])).filter((x) => x.campaignSlug && slugs.has(x.campaignSlug))) {
    todos.push({ kind: "followup", title: f.title, detail: f.contactName || "A contact", href: `/admin/contacts/${f.contactId}`, when: `${f.dueDate}T12:00:00Z`, overdue: f.overdue });
  }

  const pipeline = DASH_STAGES.map((stage) => {
    const byType: Record<ProgramType, number> = { investor: 0, member: 0, corporate: 0 };
    for (const e of engagements) if (e.stage === stage) byType[e.type] += 1;
    return { stage, byType, total: byType.investor + byType.member + byType.corporate };
  });
  const sum = (k: keyof DashEngagement["recent"]) => engagements.reduce((n, e) => n + e.recent[k], 0);
  const ORDER: Record<Todo["kind"], number> = { followup: 0, question: 1, access: 2, material: 3, meeting: 4 };
  todos.sort((a, b) => Number(Boolean(b.overdue)) - Number(Boolean(a.overdue)) || ORDER[a.kind] - ORDER[b.kind] || (a.when ?? "").localeCompare(b.when ?? ""));

  return {
    since,
    engagements: engagements.sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? "")),
    pipeline,
    activity: {
      visits: sum("visits"),
      views: sum("views"),
      questions: sum("questions"),
      fitAnswers: sum("fitAnswers"),
      meetings: sum("meetings"),
      labChanged: sum("labChanged"),
      shared: sum("shared"),
      connector: connectorUses,
    },
    topics: [...topicCounts.entries()].map(([id, count]) => ({ id, label: topicLabel(id), count })).sort((a, b) => b.count - a.count),
    todos,
  };
}

/**
 * The facts the summary is written from: engagement names, stages and counts
 * only. No person names, emails, questions, figures or fit answers.
 */
export function summaryFacts(d: Dashboard): string {
  const lines = [`Window: since ${d.since.slice(0, 10)}.`];
  lines.push(
    `Totals in the window: ${d.activity.visits} visits, ${d.activity.views} views opened, ${d.activity.questions} assistant questions, ${d.activity.fitAnswers} fit answers, ${d.activity.meetings} meeting events, ${d.activity.labChanged} lab scenarios changed, ${d.activity.shared} scenarios shared, ${d.activity.connector} connector uses.`,
  );
  lines.push(`Pipeline now: ${d.pipeline.map((p) => `${STAGE_LABELS[p.stage]} ${p.total}`).join(", ")}.`);
  const moved = d.engagements.filter((e) => Object.values(e.recent).some((n) => n > 0)).slice(0, 15);
  for (const e of moved) {
    const r = e.recent;
    const bits = [
      r.visits && `${r.visits} visits`,
      r.views && `${r.views} views`,
      r.questions && `${r.questions} questions`,
      r.fitAnswers && "answered fit",
      r.meetings && "meeting activity",
      r.labChanged && "changed a lab scenario",
      r.shared && "shared a scenario",
    ].filter(Boolean);
    lines.push(`- ${e.name} (${TYPE_LABELS[e.type]}, ${STAGE_LABELS[e.stage]}${e.fit ? `, fit ${e.fit.name}` : ""}): ${bits.join(", ")}.`);
  }
  if (!moved.length) lines.push("No engagement had activity in the window.");
  if (d.topics.length) lines.push(`Question topics: ${d.topics.slice(0, 8).map((t) => `${t.label} (${t.count})`).join(", ")}.`);
  const open = d.todos.length;
  if (open) lines.push(`To-dos open: ${open} (${d.todos.filter((t) => t.overdue).length} overdue).`);
  return lines.join("\n");
}
