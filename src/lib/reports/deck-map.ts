/**
 * The deck slide map (Update Pitch Deck, owner decision 2026-12-13).
 *
 * The investor deck is stored as slides (investor-files.ts): a manifest with
 * each slide's number and alt text, and no slide ids. Staff say which slide
 * each finance exhibit replaces; the map is stored per campaign as
 * `<campaign>/slides/exhibit-map.json`:
 *
 *   { deckVersion, map: { "<slide n>": "<exhibitId>" } }
 *
 * Only the deck's finance exhibits (`DECK_EXHIBITS`) that the shared registry
 * holds for investors, with an exhibit variant, may be placed. The staff-only
 * R6 exhibits live in their own registry (staff-exhibits.ts), so they are
 * never placeable. Pure: no storage, no node imports, no figures.
 */
import { DECK_EXHIBITS } from "./dependencies";
import { exhibitById } from "./registry";

export type ExhibitMap = { deckVersion: string; map: Record<string, string> };

export class DeckError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 503 = 400,
  ) {
    super(message);
    this.name = "DeckError";
  }
}

/** The slide version rule of the deck viewer (investor-files.ts). */
export const DECK_VERSION_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]{0,20}$/;
/** A version staged from a snapshot ends in `-s` and eight hex characters of the snapshot id. */
const STAGED_SUFFIX_RE = /-s[0-9a-f]{8}$/;
const SLIDE_KEY_RE = /^[0-9]{1,2}$/;
/** The select value that leaves a slide as published. */
export const KEEP = "keep";

export type DeckChoice = { exhibitId: string; title: string; version: number };

/** The exhibits a slide may show, in deck order: investor audience, exhibit variant, shared registry only. */
export function deckMapChoices(): DeckChoice[] {
  return DECK_EXHIBITS.flatMap((id) => {
    const e = exhibitById(id);
    if (!e || !e.audiences.includes("investor") || !e.variants.includes("exhibit") || e.engine !== "investor-v5") return [];
    return [{ exhibitId: e.exhibitId, title: e.title, version: e.version }];
  });
}

export function isDeckChoice(exhibitId: string): boolean {
  return deckMapChoices().some((c) => c.exhibitId === exhibitId);
}

/** The upload a version descends from: a staged version without its `-s<id>` suffix. */
export function deckRoot(version: string): string {
  return version.replace(STAGED_SUFFIX_RE, "");
}

/** True when a map saved for one deck version still fits another: both come from the same upload. */
export function mapApplies(map: Pick<ExhibitMap, "deckVersion">, version: string): boolean {
  return deckRoot(map.deckVersion) === deckRoot(version);
}

/**
 * Check a map against the deck's slides. Keys are slide numbers present in the
 * manifest; values are deck choices, or "keep" (or empty) to leave the slide
 * as published. Throws a DeckError naming the slide; returns the map with the
 * kept slides dropped, in slide order.
 */
export function validateExhibitMap(raw: unknown, slides: readonly { n: number }[], deckVersion: string): ExhibitMap {
  if (typeof deckVersion !== "string" || !DECK_VERSION_RE.test(deckVersion)) throw new DeckError("Invalid deck version");
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!r) throw new DeckError("The map must be an object of slide numbers to exhibit ids");
  const numbers = new Set(slides.map((s) => s.n));
  const out: [number, string][] = [];
  for (const [key, value] of Object.entries(r)) {
    if (!SLIDE_KEY_RE.test(key) || !numbers.has(Number(key))) throw new DeckError(`Slide ${key.slice(0, 10)} is not in deck ${deckVersion}`);
    if (value === null || value === undefined || value === "" || value === KEEP) continue;
    if (typeof value !== "string" || !isDeckChoice(value)) throw new DeckError(`Slide ${key}: ${String(value).slice(0, 60)} cannot be placed on the deck`);
    out.push([Number(key), value]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return { deckVersion, map: Object.fromEntries(out.map(([n, id]) => [String(n), id])) };
}

/** Pure: a stored map read back, checked for shape only (slides are checked when it is used). */
export function parseExhibitMap(raw: unknown): ExhibitMap | null {
  const m = raw as { deckVersion?: unknown; map?: unknown } | null;
  if (!m || typeof m.deckVersion !== "string" || !DECK_VERSION_RE.test(m.deckVersion) || !m.map || typeof m.map !== "object" || Array.isArray(m.map)) return null;
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.map as Record<string, unknown>)) {
    if (SLIDE_KEY_RE.test(k) && typeof v === "string") map[k] = v;
  }
  return { deckVersion: m.deckVersion, map };
}

/**
 * The version a scenario stages: the upload's version plus `-s` and the first
 * eight characters of the snapshot id, within the viewer's version rule.
 */
export function stagedVersionName(current: string, snapshotId: string): string {
  const short = /^[0-9a-f]{8}/.exec(snapshotId)?.[0];
  if (!short) throw new DeckError("The snapshot id must start with eight hex characters");
  const version = `${deckRoot(current).slice(0, 20)}-s${short}`;
  if (!DECK_VERSION_RE.test(version)) throw new DeckError(`Deck version ${current} cannot be extended`);
  return version;
}

/** A slide's alt text from its exhibit: the title and the conclusion, within the viewer's 300 characters. */
export function slideAlt(title: string, conclusion: string): string {
  const t = title.trim().replace(/[.:]+$/, "");
  const c = conclusion.trim();
  return (c ? `${t}. ${c}` : t).slice(0, 300);
}
