/**
 * Library topic areas (owner, 2026-12-02). Five areas, named in each
 * audience's own terms; the site-wide Law Firm | Corporate switch picks the
 * names. The Why Spaarke menu and the library's area chips both read this.
 *
 * Each article sits in one or two areas (first = primary). A new article with
 * no entry here falls back to an area derived from its tags (`areaFromTags`),
 * so publishing never needs this file, but an explicit entry is better.
 */
import type { ByAudience } from "@/components/services/audience-types";

export type AreaId = "strategy" | "operations" | "economics" | "technology" | "implementation";

export type Area = {
  id: AreaId;
  label: ByAudience<string>;
  description: ByAudience<string>;
};

export const areas: Area[] = [
  {
    id: "strategy",
    label: { firm: "Firm strategy and structure", corporate: "Legal department strategy" },
    description: {
      firm: "Where the firm is headed and how it is organized",
      corporate: "The department's mandate, model and maturity",
    },
  },
  {
    id: "operations",
    label: { firm: "Back office", corporate: "Legal operations" },
    description: {
      firm: "Running the business side of the firm",
      corporate: "Matters, workflow, knowledge and reporting",
    },
  },
  {
    id: "economics",
    label: { firm: "Firm economics and pricing", corporate: "Spend and outside counsel" },
    description: {
      firm: "Cost to deliver, pricing and billing",
      corporate: "Legal spend, e-billing and law firm performance",
    },
  },
  {
    id: "technology",
    label: { firm: "Technology and AI", corporate: "Technology and AI" },
    description: {
      firm: "The platform, AI, data and deployment",
      corporate: "The platform, AI, data and deployment",
    },
  },
  {
    id: "implementation",
    label: { firm: "Implementation and change", corporate: "Implementation and change" },
    description: {
      firm: "Method, rollout and adoption",
      corporate: "Method, rollout and adoption",
    },
  },
];

/** Articles in a series, in reading order. */
export const series = {
  id: "loi-series" as const,
  label: "Legal Operations Intelligence series",
  description: "Five articles on the operating model",
  slugs: [
    "managing-legal-operations",
    "building-the-legal-operations-intelligence-platform",
    "legal-operations-ontology",
    "from-spend-analytics-to-legal-operations-intelligence",
    "knowledge-management-legal-operations-intelligence",
  ],
};

const ARTICLE_AREAS: Record<string, AreaId[]> = {
  "Spaarke-Functional-Specification-2026": ["technology"],
  "what-is-legal-operations-intelligence": ["strategy"],
  "the-iq-stack": ["technology"],
  "loi-maturity-model": ["strategy", "operations"],
  "why-we-built-on-microsoft": ["technology"],
  "your-legal-data-belongs-to-you": ["technology"],
  "tenant-dedicated-deployment": ["technology"],
  "what-attorneys-need-to-know-about-ai": ["technology"],
  "ai-without-giving-away-the-keys": ["technology"],
  "the-ai-readiness-gap": ["strategy", "technology"],
  "the-20b-blind-spot": ["economics"],
  "institutional-knowledge": ["operations"],
  "breaking-the-silo": ["operations", "economics"],
  "legal-ops-is-not-it-for-lawyers": ["operations", "strategy"],
  "spaarke-for-your-it-team": ["implementation", "technology"],
  "spaarke-feature-specification": ["technology"],
  "welcome-to-spaarke": ["strategy"],
  "probabilistic-vs-deterministic": ["technology"],
  "the-ux-that-legal-iq-requires": ["technology"],
  "managing-legal-operations": ["operations", "strategy"],
  "building-the-legal-operations-intelligence-platform": ["implementation", "technology"],
  "legal-operations-ontology": ["technology", "operations"],
  "from-spend-analytics-to-legal-operations-intelligence": ["economics"],
  "knowledge-management-legal-operations-intelligence": ["operations"],
  "the-spaarke-method": ["implementation"],
  "microsoft-is-now-the-platform-for-legal-ai": ["technology", "strategy"],
  "features-are-not-a-product": ["technology", "operations"],
};

/** Fallback for an article with no entry above. */
function areaFromTags(tags: { topic: string[]; theme: string[] }): AreaId {
  if (tags.topic.some((t) => t === "legal-spend" || t === "e-billing")) return "economics";
  if (tags.theme.includes("ai-strategy") || tags.topic.includes("ai-copilot")) return "technology";
  return "operations";
}

export function articleAreas(slug: string, tags: { topic: string[]; theme: string[] }): AreaId[] {
  return ARTICLE_AREAS[slug] ?? [areaFromTags(tags)];
}

/**
 * Content types (owner, 2026-12-02): what kind of piece it is, apart from
 * what it is about. The library's Content Type filter lists only the types
 * that have at least one article, so News and Release notes appear in it as
 * soon as the first piece of that kind is published.
 */
export type ContentTypeId = "insights" | "methodology" | "guides" | "news" | "release-notes";

export const contentTypes: { id: ContentTypeId; label: string }[] = [
  // Shown as "Perspectives" since 2026-12-03; the id stays so ?type=insights links keep working.
  { id: "insights", label: "Perspectives" },
  { id: "methodology", label: "Methodology" },
  { id: "guides", label: "Guides" },
  { id: "news", label: "News" },
  { id: "release-notes", label: "Release notes" },
];

/** Every article not listed here is Perspectives (id "insights"). */
const ARTICLE_TYPES: Record<string, ContentTypeId> = {
  "Spaarke-Functional-Specification-2026": "guides",
  "spaarke-feature-specification": "guides",
  "spaarke-for-your-it-team": "guides",
  "what-attorneys-need-to-know-about-ai": "guides",
  "loi-maturity-model": "methodology",
  "legal-operations-ontology": "methodology",
  "building-the-legal-operations-intelligence-platform": "methodology",
  "the-spaarke-method": "methodology",
  "welcome-to-spaarke": "news",
};

export function articleContentType(slug: string): ContentTypeId {
  return ARTICLE_TYPES[slug] ?? "insights";
}

export function isAreaFilter(v: string | null | undefined): v is AreaId | "loi-series" {
  return v === series.id || areas.some((a) => a.id === v);
}
