/**
 * Library interests (website v4 revision brief, 2026-12-08): five interest
 * filters over the articles, added alongside the topic, content type and
 * audience filters, which stay. Each article also gets one related next
 * step in place of the universal "Get access".
 *
 * Interests come from the article's areas (areas.ts) and tags, so a new
 * article is filed without an edit here.
 */
import { articleAreas, series } from "./areas";

export type InterestId = "economics" | "operating-model" | "ai-governance" | "implementation" | "platform";

export const interests: { id: InterestId; label: string }[] = [
  { id: "economics", label: "Economics" },
  { id: "operating-model", label: "Operating model" },
  { id: "ai-governance", label: "AI governance" },
  { id: "implementation", label: "Implementation" },
  { id: "platform", label: "Platform" },
];

type Tags = { topic: string[]; theme: string[] };

export function articleInterests(slug: string, tags: Tags): InterestId[] {
  const areas = articleAreas(slug, tags);
  const has = (list: string[], ...v: string[]) => v.some((x) => list.includes(x));
  const out: InterestId[] = [];
  if (areas.includes("economics") || has(tags.topic, "legal-spend", "e-billing")) out.push("economics");
  if (areas.includes("strategy") || areas.includes("operations") || series.slugs.includes(slug) || has(tags.theme, "operational-memory"))
    out.push("operating-model");
  if (has(tags.theme, "data-sovereignty") || has(tags.topic, "compliance")) out.push("ai-governance");
  if (areas.includes("implementation") || has(tags.theme, "buyer-enablement", "tenant-dedicated-deployment")) out.push("implementation");
  if (has(tags.theme, "platform")) out.push("platform");
  return out;
}

export type NextStep = { lead: string; label: string; href: string };

/**
 * The related action at the foot of an article, from its first area: the
 * economics pieces open the estimate, the operating-model pieces ask for a
 * Managed Legal Operations discussion, pieces on data control or compliance ask about governance,
 * implementation pieces compare the two ways to work with Spaarke, and the
 * rest show the platform at work.
 */
export function articleNextStep(slug: string, tags: Tags): NextStep {
  const from = `from=article-${slug}`.slice(0, 190);
  const primary = articleAreas(slug, tags)[0];
  if (primary === "economics") {
    return { lead: "What would this mean for your costs?", label: "Explore an estimate", href: "/services/estimate" };
  }
  if (primary === "strategy" || primary === "operations") {
    return { lead: "Thinking about how legal work is run?", label: "Request an MLO discussion", href: `/contact?reason=mlo&${from}` };
  }
  if (primary === "implementation") {
    return { lead: "Run it yourself, or let Spaarke run it?", label: "Compare the two ways to work with Spaarke", href: "/platform#two-ways" };
  }
  if (tags.theme.includes("data-sovereignty") || tags.topic.includes("compliance")) {
    return { lead: "Questions about AI, privilege or your data?", label: "Ask about AI governance", href: `/contact?reason=platform&${from}` };
  }
  return { lead: "See the record behind the work.", label: "See the platform at work", href: "/platform#how-it-works" };
}
