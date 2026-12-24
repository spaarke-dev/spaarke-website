import type { FeeConfig, MatterInput } from "./engine";
import { IN_HOUSE_KEYS, IN_HOUSE_MAX, type InHouseChanges } from "./inhouse";
import type { Margins } from "./margin";

/**
 * A matter in a link. It goes in the URL fragment, which browsers never send
 * to the server. The page also takes it out of the address bar before any
 * analytics script loads (LINK_CAPTURE_SCRIPT), because those read the full URL.
 */
const PREFIX = "#m=1&";
const OPTIONAL = ["currentFee", "quotedRate", "quotedHours", "knownExtraValue", "resultAchievedPct"] as const;

export function encodeMatter(input: MatterInput, margins: Margins = {}, inHouse: InHouseChanges = {}): string {
  const q = new URLSearchParams({
    type: input.matterTypeId,
    value: String(input.value),
    sizes: input.sizes.join(","),
    complexity: input.complexityId,
    volume: String(input.volumePerYear),
  });
  for (const k of OPTIONAL) if (input[k] !== undefined) q.set(k, String(input[k]));
  for (const [id, pct] of Object.entries(margins)) q.append("margin", `${id}:${pct}`);
  for (const [key, v] of Object.entries(inHouse)) q.append("inhouse", `${key}:${v}`);
  return PREFIX + q.toString();
}

const amount = (s: string | null): number | null => {
  if (!s) return null;
  const v = Number(s);
  return Number.isFinite(v) && v >= 0 ? v : null;
};

/** Null when the link does not fit the current configuration. */
export function decodeMatter(hash: string, config: FeeConfig): MatterInput | null {
  if (!hash.startsWith(PREFIX)) return null;
  const q = new URLSearchParams(hash.slice(PREFIX.length));
  const type = config.matterTypes.find((m) => m.active && m.id === q.get("type"));
  const level = config.complexityLevels.find((c) => c.id === q.get("complexity"));
  const value = amount(q.get("value"));
  const volumePerYear = amount(q.get("volume"));
  const sizes = (q.get("sizes") ?? "").split(",").map(amount);
  if (!type || !level || value === null || volumePerYear === null) return null;
  if (sizes.length !== type.sizeMeasures.length || sizes.some((s) => s === null)) return null;
  const input: MatterInput = { matterTypeId: type.id, value, sizes: sizes as number[], complexityId: level.id, volumePerYear };
  for (const k of OPTIONAL) {
    const v = amount(q.get(k));
    if (v !== null) input[k] = v;
  }
  return input;
}

/** Lowered margins in a link. Anything that does not fit is left out. */
export function decodeMargins(hash: string, config: FeeConfig): Margins {
  const out: Margins = {};
  if (!hash.startsWith(PREFIX)) return out;
  for (const entry of new URLSearchParams(hash.slice(PREFIX.length)).getAll("margin")) {
    const at = entry.lastIndexOf(":");
    const id = entry.slice(0, at);
    const pct = amount(entry.slice(at + 1));
    if (at > 0 && pct !== null && pct < 100 && config.providers.some((p) => p.active && p.id === id)) out[id] = pct;
  }
  return out;
}

/** Changed in-house assumptions in a link. Anything that does not fit is left out. */
export function decodeInHouse(hash: string): InHouseChanges {
  const out: InHouseChanges = {};
  if (!hash.startsWith(PREFIX)) return out;
  for (const entry of new URLSearchParams(hash.slice(PREFIX.length)).getAll("inhouse")) {
    const [name, text] = entry.split(":");
    const key = IN_HOUSE_KEYS.find((k) => k === name);
    const v = amount(text ?? null);
    if (key && v !== null && v <= IN_HOUSE_MAX[key]) out[key] = v;
  }
  return out;
}

const HELD = "__feeCalculatorLink";
/** A scenario in a link (scenario-link.ts), held back from analytics the same way. */
export const SCENARIO_PREFIX = "#s=1&";
const PREFIXES = [PREFIX, SCENARIO_PREFIX];

/** Runs while the page is parsed, before the analytics scripts. */
export const LINK_CAPTURE_SCRIPT = `(function(){var h=location.hash;if(${JSON.stringify(PREFIXES)}.some(function(p){return h.indexOf(p)===0})){window.${HELD}=location.pathname+h;history.replaceState(history.state,"",location.pathname+location.search)}})()`;

/**
 * The same, for a link opened while the page is already open: only the fragment
 * changes then, so the page is not parsed again. False when there is none.
 */
export function captureLink(): boolean {
  const { hash, pathname, search } = window.location;
  if (!PREFIXES.some((p) => hash.startsWith(p))) return false;
  (window as unknown as Record<string, string | undefined>)[HELD] = pathname + hash;
  window.history.replaceState(window.history.state, "", pathname + search);
  return true;
}

/** The link captured on this page; one held for another view is not returned. It stays available, because React may run the reading effect twice in development. */
export function heldLink(): string {
  const held = (window as unknown as Record<string, string | undefined>)[HELD] ?? "";
  const at = held.indexOf("#");
  return at >= 0 && held.slice(0, at) === window.location.pathname ? held.slice(at) : "";
}

/** Forget it once the visitor changes something, so coming back to the page does not restore it. */
export function dropHeldLink(): void {
  delete (window as unknown as Record<string, string | undefined>)[HELD];
}
