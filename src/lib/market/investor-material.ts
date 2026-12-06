import { audit } from "@/lib/market/audit";
import { getTable, statusOf } from "@/lib/market/tables";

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
  questions: { label: "Suggested questions", hint: "One per line, four or five, shown above the chat.", max: 2_000 },
  share_template: {
    label: "Share invitation",
    hint: "The email a colleague receives. {recipient}, {sharer}, {note}, {link} and {code} are filled in.",
    max: 5_000,
  },
};

export function isMaterialName(value: unknown): value is MaterialName {
  return typeof value === "string" && (MATERIAL_NAMES as readonly string[]).includes(value);
}

export type MaterialText = {
  name: MaterialName;
  text: string;
  updatedAt?: string;
  updatedBy?: string;
  /** The text before the last save, for undo. */
  previous?: string;
  previousAt?: string;
};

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
};

function fromEntity(e: Entity): MaterialText {
  return {
    name: e.rowKey as MaterialName,
    text: e.text ?? "",
    updatedAt: e.updatedAt || undefined,
    updatedBy: e.updatedBy || undefined,
    // An empty previous text is a real version (the text was blank), not "none".
    previous: typeof e.previous === "string" ? e.previous : undefined,
    previousAt: e.previousAt || undefined,
  };
}

/** Every text of a campaign; a text never written is empty. */
export async function getMaterial(slug: string): Promise<Record<MaterialName, MaterialText>> {
  const out = Object.fromEntries(MATERIAL_NAMES.map((n) => [n, { name: n, text: "" }])) as Record<MaterialName, MaterialText>;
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
  return text;
}

/**
 * Save a text, keeping the one it replaces for undo. Saving the same text
 * again changes nothing. The audit holds the length, never the text.
 */
export async function saveMaterial(slug: string, name: MaterialName, text: string, who: string, now = new Date()): Promise<MaterialText> {
  const t = await getTable("investorMaterial");
  if (!t) throw new MaterialError("Storage is not configured", 503);
  const before = await getText(slug, name);
  if (before && before.text === text) return before;
  const at = now.toISOString();
  const row: Entity = {
    partitionKey: slug,
    rowKey: name,
    text,
    updatedAt: at,
    updatedBy: who,
    previous: before?.text ?? "",
    previousAt: before?.updatedAt ?? "",
  };
  await t.upsertEntity(row, "Replace");
  await audit(
    { who, action: "material.save", entity: "campaign", entityId: `${slug}/${name}`, before: { characters: before?.text.length ?? 0 }, after: { characters: text.length } },
    now,
  );
  return fromEntity(row);
}

/** Put the previous text back. The text it replaces becomes the new previous, so undo toggles. */
export async function undoMaterial(slug: string, name: MaterialName, who: string, now = new Date()): Promise<MaterialText> {
  const before = await getText(slug, name);
  if (!before || before.previous === undefined) throw new MaterialError("There is no earlier version", 409);
  return saveMaterial(slug, name, before.previous, who, now);
}

/** The suggested questions, one per line, blanks dropped, at most five. */
export function suggestedQuestions(m: Pick<Record<MaterialName, MaterialText>, "questions">): string[] {
  return m.questions.text
    .split("\n")
    .map((q) => q.replace(/^\s*(?:[-*]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 5);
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
