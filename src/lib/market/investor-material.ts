import { audit } from "@/lib/market/audit";
import { cachedFor, CAMPAIGN_TTL_MS, dropCached } from "@/lib/ttl-cache";
import { getTable, statusOf } from "@/lib/market/tables";
import { opportunityErrors } from "@/lib/engagement/pitch";

/**
 * The investor material (investor raise FR-22, owner clarification on
 * material). Ralph writes each text in the admin area; it lives in Table
 * Storage, never in this repository, which is public.
 *
 *   MaInvestorMaterial  partition: campaign slug   row key: text name
 *
 * A save keeps the previous text on the same row, so one undo is always
 * there. Only admins with the investor role reach the editor and its routes.
 */

export const MATERIAL_NAMES = [
  "tagline",
  "summary",
  "overview",
  "bio",
  "memo",
  "deck_text",
  "qa",
  "disclaimer",
  "questions",
  "share_template",
  "fit_questions",
  "thesis_brief",
  "founder_highlights",
  "opportunity",
] as const;
export type MaterialName = (typeof MATERIAL_NAMES)[number];

/** What each text is, for the editor. */
export const MATERIAL_INFO: Record<MaterialName, { label: string; hint: string; max: number }> = {
  tagline: {
    label: "Tagline",
    hint: "Under \"Welcome, name.\": a headline line, then an optional second line. Empty uses the home page's line.",
    max: 300,
  },
  summary: {
    label: "At a glance",
    hint: "The box at the top of the page: a few lines on what Spaarke is and the round's key terms. Markdown, short.",
    max: 2_000,
  },
  overview: { label: "Overview", hint: "Shown on the page under \"Read the overview\". Markdown.", max: 40_000 },
  bio: { label: "Founder bio", hint: "Ralph's background, for the page and the chat. Markdown.", max: 10_000 },
  memo: { label: "Raise memo", hint: "The full terms, under \"Read the full terms\" in the At a glance box. Markdown.", max: 20_000 },
  deck_text: { label: "Deck text", hint: "The deck's words, so the chat can answer from it. Not shown on the page.", max: 40_000 },
  qa: { label: "Prepared Q&A", hint: "Questions and answers the chat can draw on. Markdown.", max: 40_000 },
  disclaimer: { label: "Disclaimer", hint: "Shown under the full terms and at the foot of the page.", max: 5_000 },
  questions: {
    label: "Suggested questions",
    hint: 'One per line, four or five, shown above the chat. Start a line with a view and a colon to show it on that view first, for example "lab: Which view shows the funding need?". Views: overview, thesis, lab, fit, diligence, meet.',
    max: 2_000,
  },
  share_template: {
    label: "Share invitation",
    hint: "The email a colleague receives. {recipient}, {sharer}, {note}, {link} and {code} are filled in.",
    max: 5_000,
  },
  fit_questions: {
    label: "Fit questions",
    hint: "Optional wording for the Investment Fit questions, one per line as key: text, for example \"interests.ai: AI and enterprise software\" or \"comfort.questions: Open to it\". Keys: interests, stage, range, comfort, timing, objectives, comments, each with .hint and .<option>. The range bands cannot be changed. A key left out keeps the standard text.",
    max: 5_000,
  },
  thesis_brief: {
    label: "The Investment Opportunity",
    hint: "The card grid at the top of Our Pitch. Optional first paragraph of frame lines: heading: the headline; intro: the line under it; footer: link text | where (deck, diligence or lab:<view>). Then one card per paragraph, separated by a blank line: the first line is the headline, the next the text (two sentences at most), and an optional link: line (deck, diligence or lab:member, lab:maturity, lab:scale, lab:network, lab:funding and the lab's other views). Icons follow the order (market, firms, technology, model, scale, economics, plan); start a headline with one in brackets, such as [market], to choose.",
    max: 5_000,
  },
  founder_highlights: {
    label: "Career highlights",
    hint: "Under A Word from Ralph, beside the founder bio and photo: one highlight per line, a few short lines.",
    max: 2_000,
  },
  opportunity: {
    // Not "At a glance": the summary box above has that name (owner, 2026-12-14).
    label: "Investment Proposition tiles",
    hint: "The tiles and cards in Investment Proposition on Our Pitch, one line each as key: value. raise_label: the dark tile's label; raise: the amount; round: the line under it; metric: label | figure | caption | status (six at most; status illustrative adds the label, a figure of pending shows Pending financial plan); strategy_title, strategy, phase: name | line (repeat it) and strategy_note: the capitalization strategy; uses_title, use: category | percentage | amount (repeat it, for the donut) and uses_note: Capital deployment; values_title and value: headline | line (repeat it): Enterprise value creation; note: the footnote under the cards. A card shows only when it has lines. Approved figures only, or marked illustrative or pending.",
    max: 3_000,
  },
};

export function isMaterialName(value: unknown): value is MaterialName {
  return typeof value === "string" && (MATERIAL_NAMES as readonly string[]).includes(value);
}

/** Who a text is for (Engagement Method FR-10, contract C6). */
export type MaterialClass = "introductory" | "diligence" | "organization";
export const MATERIAL_CLASSES: readonly MaterialClass[] = ["introductory", "diligence", "organization"];
export type MaterialAudience = { program: "investor" | "member" | "corporate"; class: MaterialClass };

export type MaterialText = {
  name: MaterialName;
  /** The working text: what the editor shows. Live only when approved. */
  text: string;
  /** Rows from before approval existed count as approved. */
  status: "draft" | "approved";
  /** While a draft waits, the text that was last approved, which pages keep showing. */
  approvedText?: string;
  audience: MaterialAudience;
  updatedAt?: string;
  updatedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  /** The text before the last save, for undo. */
  previous?: string;
  previousAt?: string;
};

function isMaterialClass(value: unknown): value is MaterialClass {
  return typeof value === "string" && (MATERIAL_CLASSES as readonly string[]).includes(value);
}

export class MaterialError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "MaterialError";
  }
}

type Entity = {
  partitionKey: string;
  rowKey: string;
  text?: string;
  updatedAt?: string;
  updatedBy?: string;
  previous?: string;
  previousAt?: string;
  status?: string;
  approvedText?: string;
  approvedAt?: string;
  approvedBy?: string;
  audienceProgram?: string;
  audienceClass?: string;
};

const DEFAULT_AUDIENCE: MaterialAudience = { program: "investor", class: "introductory" };

function blank(name: MaterialName): MaterialText {
  return { name, text: "", status: "approved", audience: DEFAULT_AUDIENCE };
}

function fromEntity(e: Entity): MaterialText {
  const draft = e.status === "draft";
  const program = e.audienceProgram === "member" || e.audienceProgram === "corporate" ? e.audienceProgram : "investor";
  return {
    name: e.rowKey as MaterialName,
    text: e.text ?? "",
    status: draft ? "draft" : "approved",
    approvedText: draft && typeof e.approvedText === "string" ? e.approvedText : undefined,
    audience: { program, class: isMaterialClass(e.audienceClass) ? e.audienceClass : "introductory" },
    updatedAt: e.updatedAt || undefined,
    updatedBy: e.updatedBy || undefined,
    approvedAt: e.approvedAt || undefined,
    approvedBy: e.approvedBy || undefined,
    // An empty previous text is a real version (the text was blank), not "none".
    previous: typeof e.previous === "string" ? e.previous : undefined,
    previousAt: e.previousAt || undefined,
  };
}

/**
 * Every text of a campaign as stored, drafts included; a text never written is
 * empty. For the admin editor only: pages, the chat, briefs, emails and the
 * connector read `approvedMaterial`.
 */
export async function getMaterial(slug: string): Promise<Record<MaterialName, MaterialText>> {
  const out = Object.fromEntries(MATERIAL_NAMES.map((n) => [n, blank(n)])) as Record<MaterialName, MaterialText>;
  const t = await getTable("investorMaterial");
  if (!t) return out;
  for await (const e of t.listEntities<Entity>({ queryOptions: { filter: `PartitionKey eq '${slug.replace(/'/g, "''")}'` } })) {
    if (isMaterialName(e.rowKey)) out[e.rowKey] = fromEntity(e);
  }
  return out;
}

async function getText(slug: string, name: MaterialName): Promise<MaterialText | null> {
  const t = await getTable("investorMaterial");
  if (!t) return null;
  try {
    return fromEntity(await t.getEntity<Entity>(slug, name));
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

/** Check a text from a request body. Line endings become \n; the length is capped per text. */
export function parseMaterialText(name: MaterialName, body: unknown): string {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new MaterialError("Expected an object");
  const v = (body as Record<string, unknown>).text;
  if (typeof v !== "string") throw new MaterialError("text must be text");
  const text = v.replace(/\r\n?/g, "\n").trim();
  if (text.length > MATERIAL_INFO[name].max) throw new MaterialError(`The text is longer than ${MATERIAL_INFO[name].max} characters`);
  // An exhibit reference must name a registered exhibit and a view it offers (BP-03 FR-19).
  if (name === "opportunity") {
    const errors = opportunityErrors(text);
    if (errors.length) throw new MaterialError(`Unknown exhibit reference: ${errors.join("; ")}`);
  }
  return text;
}

function toEntity(slug: string, m: MaterialText): Entity {
  const row: Entity = {
    partitionKey: slug,
    rowKey: m.name,
    text: m.text,
    status: m.status,
    audienceProgram: m.audience.program,
    audienceClass: m.audience.class,
    updatedAt: m.updatedAt ?? "",
    updatedBy: m.updatedBy ?? "",
    approvedAt: m.approvedAt ?? "",
    approvedBy: m.approvedBy ?? "",
    previous: m.previous ?? "",
    previousAt: m.previousAt ?? "",
  };
  if (m.status === "draft" && m.approvedText !== undefined) row.approvedText = m.approvedText;
  return row;
}

/** What pages show of a text: the working text when approved, else the last approved one, else nothing. */
export function liveText(m: Pick<MaterialText, "status" | "text" | "approvedText">): string {
  return m.status === "approved" ? m.text : (m.approvedText ?? "");
}

/**
 * Save a text as a draft (Engagement Method FR-10), keeping the one it
 * replaces for undo. Pages keep showing the last approved text until the
 * draft is approved; `approve: true` saves and approves in one step. Saving
 * the same text again changes nothing. The audit holds the length, never the
 * text.
 */
export async function saveMaterial(
  slug: string,
  name: MaterialName,
  text: string,
  who: string,
  now = new Date(),
  opts: { approve?: boolean } = {},
): Promise<MaterialText> {
  const t = await getTable("investorMaterial");
  if (!t) throw new MaterialError("Storage is not configured", 503);
  const before = await getText(slug, name);
  if (before && before.text === text) return opts.approve && before.status === "draft" ? approveMaterial(slug, name, who, now) : before;
  const at = now.toISOString();
  const approve = opts.approve === true;
  const next: MaterialText = {
    name,
    text,
    status: approve ? "approved" : "draft",
    approvedText: approve ? undefined : before ? liveText(before) : undefined,
    audience: before?.audience ?? DEFAULT_AUDIENCE,
    updatedAt: at,
    updatedBy: who,
    approvedAt: approve ? at : before?.approvedAt,
    approvedBy: approve ? who : before?.approvedBy,
    previous: before?.text ?? "",
    previousAt: before?.updatedAt ?? "",
  };
  const row = toEntity(slug, next);
  await t.upsertEntity(row, "Replace");
  dropCached(`material:${slug}:`);
  await audit(
    {
      who,
      action: approve ? "material.save_approve" : "material.save",
      entity: "campaign",
      entityId: `${slug}/${name}`,
      before: { characters: before?.text.length ?? 0, status: before?.status },
      after: { characters: text.length, status: next.status },
    },
    now,
  );
  return fromEntity(row);
}

/** Approve the saved draft: it becomes what pages, the chat and the connector show. */
export async function approveMaterial(slug: string, name: MaterialName, who: string, now = new Date()): Promise<MaterialText> {
  const t = await getTable("investorMaterial");
  if (!t) throw new MaterialError("Storage is not configured", 503);
  const before = await getText(slug, name);
  if (!before) throw new MaterialError("There is no text to approve", 409);
  if (before.status === "approved") return before;
  const at = now.toISOString();
  const row = toEntity(slug, { ...before, status: "approved", approvedText: undefined, approvedAt: at, approvedBy: who });
  await t.upsertEntity(row, "Replace");
  dropCached(`material:${slug}:`);
  await audit({ who, action: "material.approve", entity: "campaign", entityId: `${slug}/${name}`, before: { status: "draft" }, after: { status: "approved", characters: before.text.length } }, now);
  return fromEntity(row);
}

/** Set who a text is for. Only introductory texts reach the page today; diligence texts wait for task 014. */
export async function setMaterialAudience(slug: string, name: MaterialName, cls: MaterialClass, who: string, now = new Date()): Promise<MaterialText> {
  if (!isMaterialClass(cls)) throw new MaterialError("Unknown audience");
  const t = await getTable("investorMaterial");
  if (!t) throw new MaterialError("Storage is not configured", 503);
  const before = (await getText(slug, name)) ?? blank(name);
  if (before.audience.class === cls) return before;
  const row = toEntity(slug, { ...before, audience: { ...before.audience, class: cls } });
  await t.upsertEntity(row, "Replace");
  dropCached(`material:${slug}:`);
  await audit({ who, action: "material.audience", entity: "campaign", entityId: `${slug}/${name}`, before: { audience: before.audience.class }, after: { audience: cls } }, now);
  return fromEntity(row);
}

/**
 * Put the previous text back, as a draft to approve. The text it replaces
 * becomes the new previous, so undo toggles.
 */
export async function undoMaterial(slug: string, name: MaterialName, who: string, now = new Date()): Promise<MaterialText> {
  const before = await getText(slug, name);
  if (!before || before.previous === undefined) throw new MaterialError("There is no earlier version", 409);
  return saveMaterial(slug, name, before.previous, who, now);
}

/**
 * The texts a participant may see (contract C6): for each name, the approved
 * text when the text is for this class, else empty. Pages, the chat, briefs,
 * share emails and the connector read only this.
 */
export async function approvedMaterial(slug: string, cls: MaterialClass = "introductory"): Promise<Record<MaterialName, MaterialText>> {
  // The same for every visitor of the campaign: kept briefly so a tab switch does not wait on storage (ttl-cache.ts).
  const all = await cachedFor(`material:${slug}:all`, CAMPAIGN_TTL_MS, () => getMaterial(slug));
  return Object.fromEntries(
    MATERIAL_NAMES.map((n) => {
      const m = all[n];
      const text = m.audience.class === cls ? liveText(m) : "";
      return [n, { name: n, text, status: "approved", audience: m.audience, updatedAt: m.approvedAt ?? m.updatedAt } satisfies MaterialText];
    }),
  ) as Record<MaterialName, MaterialText>;
}

const QUESTION_VIEW_RE = /^(overview|thesis|lab|fit|diligence|meet):\s*(.+)$/;

function questionLines(m: Pick<Record<MaterialName, MaterialText>, "questions">): { view: string | null; text: string }[] {
  return m.questions.text
    .split("\n")
    .map((q) => q.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)
    .map((q) => {
      const tagged = QUESTION_VIEW_RE.exec(q);
      return tagged ? { view: tagged[1], text: tagged[2].trim() } : { view: null, text: q };
    });
}

/** The general suggested questions (no view prefix), one per line, blanks dropped, at most five. */
export function suggestedQuestions(m: Pick<Record<MaterialName, MaterialText>, "questions">): string[] {
  return questionLines(m)
    .filter((q) => !q.view)
    .map((q) => q.text)
    .slice(0, 5);
}

/**
 * The questions written for one view (Engagement Method FR-28): lines that
 * start with the view and a colon, such as "lab: ...". The assistant shows
 * them first on that view, then the general ones.
 */
export function questionsByView(m: Pick<Record<MaterialName, MaterialText>, "questions">): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const q of questionLines(m)) if (q.view) (out[q.view] ??= []).push(q.text);
  for (const k of Object.keys(out)) out[k] = out[k].slice(0, 5);
  return out;
}

/**
 * The brief a raise member's /brief/<key> serves (FR-20): the overview, bio,
 * raise memo and prepared Q&A, under headings. Empty texts are left out.
 */
export function materialBrief(m: Record<MaterialName, MaterialText>): string {
  const parts: [string, string][] = [
    ["Investor overview", m.overview.text],
    ["About the founder", m.bio.text],
    ["The round", m.memo.text],
    ["Questions and answers", m.qa.text],
  ];
  const body = parts
    .filter(([, text]) => text.trim())
    .map(([h, text]) => `### ${h}\n\n${text.trim()}`)
    .join("\n\n");
  const disclaimer = m.disclaimer.text.trim();
  return [body, disclaimer ? `### Disclaimer\n\n${disclaimer}` : ""].filter(Boolean).join("\n\n");
}
