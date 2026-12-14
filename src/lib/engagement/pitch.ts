/**
 * Our Pitch's structured texts (Ralph's feedback, 2026-12-09). Each comes from
 * approved material, never from this repository: the Thesis TL;DR, the career
 * highlights and The Investment Opportunity. Pure, so the checks can test them.
 */
import { exhibitById } from "@/lib/reports/registry";
import type { Variant } from "@/lib/reports/types";

export const BRIEF_ICONS = ["market", "firms", "technology", "model", "scale", "economics", "plan"] as const;
export type BriefIcon = (typeof BRIEF_ICONS)[number];

/**
 * Where a card's link goes: only existing workspace destinations. "deck" is
 * The Pitch Deck on Our Pitch, "diligence" the Diligence view, and
 * "lab:<view>" a Scenario Lab view (the page checks the view exists and falls
 * back to the deck when the lab is not published).
 */
export type PitchLink = { kind: "deck" } | { kind: "diligence" } | { kind: "lab"; view: string };
export type BriefPoint = { icon: BriefIcon; headline: string; text: string; link?: PitchLink };
export type ThesisBrief = { heading?: string; intro?: string; footer?: { label: string; link?: PitchLink }; points: BriefPoint[] };

/** "deck", "diligence" or "lab:<view>"; anything else is no link, never a made-up address. */
export function parsePitchLink(value: string | undefined): PitchLink | undefined {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "deck") return { kind: "deck" };
  if (v === "diligence") return { kind: "diligence" };
  const m = /^lab\s*:\s*([a-z]+)$/.exec(v);
  return m ? { kind: "lab", view: m[1] } : undefined;
}

const META = /^(heading|intro|footer)\s*:\s*(.*)$/i;
const LINK_LINE = /^link\s*:\s*(.*)$/i;

/**
 * The Investment Opportunity on Our Pitch (the Thesis TL;DR material): one
 * card per paragraph, the first line its headline and the rest the text
 * under it; a "link: deck" line (or diligence, or lab:<view>) sets where the
 * card goes. Icons follow the order unless a headline starts with one in
 * brackets, such as "[plan]". Optional "heading:", "intro:" and
 * "footer: label | link" lines, in a paragraph of their own, frame the grid.
 */
export function parseThesisBriefDoc(text: string): ThesisBrief {
  const out: ThesisBrief = { points: [] };
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);
  for (const lines of blocks) {
    if (META.test(lines[0])) {
      for (const line of lines) {
        const m = META.exec(line);
        if (!m || !m[2].trim()) continue;
        const key = m[1].toLowerCase();
        if (key === "heading") out.heading = m[2].trim();
        else if (key === "intro") out.intro = m[2].trim();
        else {
          const [label, link] = m[2].split("|").map((x) => x.trim());
          if (label) out.footer = { label, link: parsePitchLink(link) };
        }
      }
      continue;
    }
    if (out.points.length >= 12) continue;
    let headline = lines[0].replace(/^[-*]\s+/, "").replace(/\*\*/g, "");
    let icon: BriefIcon = BRIEF_ICONS[out.points.length % BRIEF_ICONS.length];
    const m = /^\[([a-z]+)\]\s*/.exec(headline);
    if (m) {
      if ((BRIEF_ICONS as readonly string[]).includes(m[1])) icon = m[1] as BriefIcon;
      headline = headline.slice(m[0].length);
    }
    if (!headline) continue;
    const body: string[] = [];
    let link: PitchLink | undefined;
    for (const line of lines.slice(1)) {
      const l = LINK_LINE.exec(line);
      if (l) link = parsePitchLink(l[1]);
      else body.push(line);
    }
    out.points.push(link ? { icon, headline, text: body.join(" "), link } : { icon, headline, text: body.join(" ") });
  }
  return out;
}

/** The cards alone: what decides whether Our Pitch shows the section. */
export function parseThesisBrief(text: string): BriefPoint[] {
  return parseThesisBriefDoc(text).points;
}

/** Career highlights: one per line, list markers dropped. */
export function parseHighlights(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-*•]\s+/, ""))
    .filter(Boolean)
    .slice(0, 8);
}

/**
 * How a figure stands (the data contract): approved material by default,
 * "illustrative" (a stated case, not a forecast) or "pending" (no approved
 * figure yet). The page labels the last two and never mixes them silently.
 */
export type FigureStatus = "approved" | "illustrative" | "pending";

/** A tile drawn from the Scenario Lab's standard plan rather than a typed figure: "plan:revenue" or "plan:members". */
export type PlanMetric = "revenue" | "members";

/** A shared report exhibit a tile renders (BP-03 FR-19): its registry id and the variant shown. */
export type ExhibitRef = { id: string; variant: Variant };

/**
 * The views a pitch tile can show. Interactive needs the lab's controls and
 * performance needs actuals, so neither is offered here.
 */
export const PITCH_VARIANTS: readonly Variant[] = ["card", "exhibit", "detailed"];

/**
 * The old plan tokens, kept as aliases (BP-03 task 012): "plan:revenue" is
 * the revenue tile, now the card of `network.annual-revenue`, and
 * "plan:members" the five-year chart, now its exhibit view.
 */
export const PLAN_ALIASES: Record<PlanMetric, ExhibitRef> = {
  revenue: { id: "network.annual-revenue", variant: "card" },
  members: { id: "network.annual-revenue", variant: "exhibit" },
};

/**
 * A figure that references an exhibit: "exhibit:<id>" (the card) or
 * "exhibit:<id>@<variant>" (card, exhibit or detailed), and the aliases
 * "plan:revenue" and "plan:members". Returns null when the figure is not a
 * reference (a typed figure), the reference when it resolves, and an error
 * when it names an exhibit that is not registered or a view it does not
 * offer. An unknown id is never skipped silently.
 */
export function parseExhibitRef(figure: string): { ref: ExhibitRef; plan?: PlanMetric } | { error: string } | null {
  const v = figure.trim();
  const plan = /^plan\s*:\s*(revenue|members)$/i.exec(v);
  if (plan) {
    const key = plan[1].toLowerCase() as PlanMetric;
    return { ref: PLAN_ALIASES[key], plan: key };
  }
  const m = /^exhibit\s*:\s*(\S*?)(?:\s*@\s*(\S*))?$/i.exec(v);
  if (!m) return null;
  const id = m[1].toLowerCase();
  const variant = (m[2] ?? "card").toLowerCase();
  if (!id) return { error: `"${v}" names no exhibit` };
  const exhibit = exhibitById(id);
  if (!exhibit) return { error: `"${id}" is not a registered exhibit` };
  if (!(PITCH_VARIANTS as readonly string[]).includes(variant) || !(exhibit.variants as readonly string[]).includes(variant)) {
    return { error: `exhibit "${id}" has no ${variant || "empty"} view on Our Pitch (use ${PITCH_VARIANTS.filter((x) => exhibit.variants.includes(x)).join(", ")})` };
  }
  return { ref: { id, variant: variant as Variant } };
}

export type Opportunity = {
  raise?: string;
  /** The dark tile's label, for example The seed round. */
  raiseLabel?: string;
  /** The line under the raise. */
  round?: string;
  /** The line under the heading. */
  lead?: string;
  /** Up to three figure tiles beside the round: label, figure, the line under it, and how the figure stands. */
  metrics: { label: string; value: string; caption: string; status?: Exclude<FigureStatus, "approved">; plan?: PlanMetric; exhibit?: ExhibitRef }[];
  terms: string[];
  /** Capital deployment, as given; the chart draws each as its share of the total. */
  uses: { label: string; pct: number; amount?: string }[];
  usesTitle?: string;
  /** The line under the legend, for example how the allocation stands. */
  usesNote?: string;
  /** Enterprise value creation: a headline and the line under it. */
  values: { headline: string; text: string }[];
  valuesTitle?: string;
  goals: { when: string; what: string }[];
  /** The capitalization strategy: a title, a line, its phases and the qualification under them. */
  strategy: { title?: string; text?: string; phases: { name: string; text: string }[]; note?: string };
  /** The qualification under the cards. */
  note?: string;
  /** Lines that reference an exhibit the registry does not have; saving the material refuses them. */
  errors: string[];
};

const OPPORTUNITY_KEYS =
  "raise|raise_label|round|lead|metric|term|use|uses_title|uses_note|value|values_title|goal|strategy_title|strategy|phase|strategy_note|note";

/**
 * At a glance (the `opportunity` material), from `key: value` lines: raise,
 * raise_label, round, lead, metric ("label | figure | caption | status",
 * repeated; status is illustrative or pending, a figure of "pending" means
 * pending, "exhibit:<id>" or "exhibit:<id>@<variant>" renders a shared
 * report exhibit, and "plan:revenue" or "plan:members" are aliases for
 * `network.annual-revenue` as a card or an exhibit), term (repeated), use ("category | percentage | amount",
 * repeated), uses_title, uses_note, value ("headline | line", repeated),
 * values_title, goal ("when | what", repeated), strategy_title, strategy,
 * phase ("name | line", repeated), strategy_note and note. Unknown keys and
 * malformed lines are skipped; nothing is invented. An exhibit reference
 * that does not resolve is an error in `errors`, not a skipped line.
 */
export function parseOpportunity(text: string): Opportunity {
  const out: Opportunity = { metrics: [], terms: [], uses: [], values: [], goals: [], strategy: { phases: [] }, errors: [] };
  const line = new RegExp(`^\\s*(${OPPORTUNITY_KEYS})\\s*:\\s*(.+?)\\s*$`, "i");
  for (const raw of text.split(/\r?\n/)) {
    const m = line.exec(raw);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2];
    const parts = value.split("|").map((x) => x.trim());
    if (key === "raise") out.raise = value;
    else if (key === "raise_label") out.raiseLabel = value;
    else if (key === "round") out.round = value;
    else if (key === "lead") out.lead = value;
    else if (key === "note") out.note = value;
    else if (key === "uses_title") out.usesTitle = value;
    else if (key === "uses_note") out.usesNote = value;
    else if (key === "values_title") out.valuesTitle = value;
    else if (key === "strategy_title") out.strategy.title = value;
    else if (key === "strategy") out.strategy.text = value;
    else if (key === "strategy_note") out.strategy.note = value;
    else if (key === "phase") {
      const [name, ...rest] = parts;
      if (name) out.strategy.phases.push({ name, text: rest.join(" ").trim() });
    } else if (key === "metric") {
      const [label, figure, caption = "", flag = ""] = parts;
      if (!label || !figure) continue;
      const ref = parseExhibitRef(figure);
      if (ref && "error" in ref) {
        out.errors.push(`metric "${label}": ${ref.error}`);
        continue;
      }
      if (ref) {
        out.metrics.push(ref.plan ? { label, value: "", caption, plan: ref.plan, exhibit: ref.ref } : { label, value: "", caption, exhibit: ref.ref });
        continue;
      }
      const status = /^pending$/i.test(figure) || /^pending$/i.test(flag) ? "pending" : /^illustrative$/i.test(flag) ? "illustrative" : undefined;
      const metric = { label, value: status === "pending" ? "" : figure, caption };
      out.metrics.push(status ? { ...metric, status } : metric);
    } else if (key === "value") {
      const [headline, ...rest] = parts;
      if (headline) out.values.push({ headline, text: rest.join(" ").trim() });
    } else if (key === "term") out.terms.push(value);
    else if (key === "use") {
      const [label, pct, amount] = parts;
      const n = Number((pct ?? "").replace(/%$/, ""));
      if (label && Number.isFinite(n) && n > 0 && n <= 100) out.uses.push(amount ? { label, pct: n, amount } : { label, pct: n });
    } else if (key === "goal") {
      const [when, ...rest] = parts;
      const what = rest.join(" ").trim();
      if (when && what) out.goals.push({ when, what });
      else if (when) out.goals.push({ when: "", what: when });
    }
  }
  out.metrics = out.metrics.slice(0, 6);
  out.values = out.values.slice(0, 6);
  out.terms = out.terms.slice(0, 8);
  out.strategy.phases = out.strategy.phases.slice(0, 4);
  // At most six slices: the chart's palette has six validated hues; the rest fold into Other (amounts dropped, they no longer add up).
  if (out.uses.length > 6) {
    const rest = out.uses.slice(5).reduce((n, u) => n + u.pct, 0);
    out.uses = [...out.uses.slice(0, 5), { label: "Other", pct: rest }];
  }
  out.goals = out.goals.slice(0, 8);
  return out;
}

export function hasStrategy(o: Opportunity): boolean {
  return Boolean(o.strategy.title || o.strategy.text || o.strategy.phases.length);
}

export function hasOpportunity(o: Opportunity): boolean {
  return Boolean(o.raise || o.round || o.metrics.length || o.terms.length || o.uses.length || o.values.length || o.goals.length || hasStrategy(o));
}

/** Problems that keep the `opportunity` material from being saved: exhibit references that do not resolve. */
export function opportunityErrors(text: string): string[] {
  return parseOpportunity(text).errors;
}
