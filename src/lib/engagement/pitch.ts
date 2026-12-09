/**
 * Our Pitch's structured texts (Ralph's feedback, 2026-12-09). Each comes from
 * approved material, never from this repository: the Thesis TL;DR, the career
 * highlights and The Investment Opportunity. Pure, so the checks can test them.
 */

export const BRIEF_ICONS = ["market", "firms", "model", "technology", "economics", "scale", "plan"] as const;
export type BriefIcon = (typeof BRIEF_ICONS)[number];
export type BriefPoint = { icon: BriefIcon; headline: string; text: string };

/**
 * The Thesis TL;DR: one point per paragraph, the first line its headline and
 * the rest the sentence under it. Icons follow the order unless a headline
 * starts with one in brackets, such as "[plan]".
 */
export function parseThesisBrief(text: string): BriefPoint[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0)
    .slice(0, 12)
    .map((lines, i) => {
      let headline = lines[0].replace(/^[-*]\s+/, "").replace(/\*\*/g, "");
      let icon: BriefIcon = BRIEF_ICONS[i % BRIEF_ICONS.length];
      const m = /^\[([a-z]+)\]\s*/.exec(headline);
      if (m) {
        if ((BRIEF_ICONS as readonly string[]).includes(m[1])) icon = m[1] as BriefIcon;
        headline = headline.slice(m[0].length);
      }
      return { icon, headline, text: lines.slice(1).join(" ") };
    })
    .filter((p) => p.headline);
}

/** Career highlights: one per line, list markers dropped. */
export function parseHighlights(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^[-*•]\s+/, ""))
    .filter(Boolean)
    .slice(0, 8);
}

export type Opportunity = {
  raise?: string;
  round?: string;
  terms: string[];
  /** Use of funds, as given; the chart draws each as its share of the total. */
  uses: { label: string; pct: number }[];
  goals: { when: string; what: string }[];
};

/**
 * The Investment Opportunity, from `key: value` lines: raise, round, term
 * (repeated), use ("category | percentage", repeated) and goal ("when | what",
 * repeated). Unknown keys and malformed lines are skipped; nothing is invented.
 */
export function parseOpportunity(text: string): Opportunity {
  const out: Opportunity = { terms: [], uses: [], goals: [] };
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(raise|round|term|use|goal)\s*:\s*(.+?)\s*$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2];
    if (key === "raise") out.raise = value;
    else if (key === "round") out.round = value;
    else if (key === "term") out.terms.push(value);
    else if (key === "use") {
      const [label, pct] = value.split("|").map((x) => x.trim());
      const n = Number((pct ?? "").replace(/%$/, ""));
      if (label && Number.isFinite(n) && n > 0 && n <= 100) out.uses.push({ label, pct: n });
    } else if (key === "goal") {
      const [when, ...rest] = value.split("|").map((x) => x.trim());
      const what = rest.join(" ").trim();
      if (when && what) out.goals.push({ when, what });
      else if (when) out.goals.push({ when: "", what: when });
    }
  }
  out.terms = out.terms.slice(0, 8);
  // At most six slices: the chart's palette has six validated hues; the rest fold into Other.
  if (out.uses.length > 6) {
    const rest = out.uses.slice(5).reduce((n, u) => n + u.pct, 0);
    out.uses = [...out.uses.slice(0, 5), { label: "Other", pct: rest }];
  }
  out.goals = out.goals.slice(0, 8);
  return out;
}

export function hasOpportunity(o: Opportunity): boolean {
  return Boolean(o.raise || o.round || o.terms.length || o.uses.length || o.goals.length);
}
