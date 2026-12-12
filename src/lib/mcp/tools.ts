import { allArticles, type CorpusArticle } from "@/lib/corpus";
import { bodyWithHeadingMarks } from "@/lib/insights/prompt";
import { siteUrl } from "@/lib/ask-ai";
import { GUIDE_SECTIONS, GUIDE_SLUG, GUIDE_TITLE, guideMarkdown } from "@/lib/working-with-spaarke";

/**
 * The tools of the public MCP server at /mcp, as plain functions over the
 * build-time corpus. No SDK and no request here, so the offline check
 * (scripts/check-mcp.mts) can exercise them directly and the route stays thin.
 *
 * Every result is text a reader's own assistant (Claude, ChatGPT) reads, and
 * every article reference carries its absolute spaarke.com URL, because the
 * point of the connector is that answers link back to the site.
 */

/** Upper bound on one read_article result. The largest article is about 42,000 characters. */
export const MAX_ARTICLE_CHARS = 60_000;
/** Upper bound on the list_articles result. The whole index is about 14,000 today. */
export const MAX_INDEX_CHARS = 40_000;
export const MAX_QUERY_CHARS = 200;
export const MAX_SEARCH_RESULTS = 8;

export function articleUrl(article: CorpusArticle, anchor?: string): string {
  return `${siteUrl()}${article.url}${anchor ? `#${anchor}` : ""}`;
}

export function meetUrl(): string {
  return `${siteUrl()}/meet`;
}

function indexEntry(a: CorpusArticle): string {
  return `- ${a.slug} | ${a.title} | ${a.date ?? "undated"}\n  ${articleUrl(a)}\n  ${a.indexSummary}`;
}

function cap(text: string, max: number, what: string): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false };
  return {
    text: `${text.slice(0, max)}\n\n[${what} truncated at ${max.toLocaleString("en-US")} characters]`,
    truncated: true,
  };
}

/** list_articles: the routing index, newest first, with a URL per article. */
export function listArticles(): { text: string; count: number; truncated: boolean } {
  const articles = [...allArticles()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const text = [
    `Spaarke has published ${articles.length} articles. Each line is slug | title | date, then the article's URL and a two-sentence summary.`,
    `Pass a slug to read_article for the full text.`,
    `For buying Spaarke, how its fees work, getting started or the Design Partner Program, call ${GUIDE_TOOL} instead: the articles do not cover them.`,
    "",
    ...articles.map(indexEntry),
  ].join("\n");
  const capped = cap(text, MAX_INDEX_CHARS, "index");
  return { text: capped.text, count: articles.length, truncated: capped.truncated };
}

/**
 * Accepts a slug as the index prints it, in any case, or a pasted article URL or
 * path. Models copy what they see, and what they see is sometimes the URL.
 */
export function resolveSlug(input: string): CorpusArticle | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 300) return null;
  let candidate = trimmed;
  try {
    if (/^https?:\/\//i.test(candidate)) candidate = new URL(candidate).pathname;
  } catch {
    return null;
  }
  candidate = candidate.split("#")[0].split("?")[0].replace(/\/+$/, "");
  candidate = candidate.slice(candidate.lastIndexOf("/") + 1).toLowerCase();
  if (!/^[a-z0-9-]{1,120}$/.test(candidate)) return null;
  return allArticles().find((a) => a.slug.toLowerCase() === candidate) ?? null;
}

export type ReadResult =
  | { found: true; article: CorpusArticle | null; text: string; truncated: boolean }
  | { found: false; text: string };

/**
 * read_article: the article as the insights assistant reads it (articleBlock in
 * src/lib/insights/prompt.ts), with each heading followed by that section's
 * canonical URL in place of the assistant's internal citation marker.
 */
export function readArticle(slug: string): ReadResult {
  // A model that saw the guide's slug may pass it here; answer rather than refuse.
  if (slug.trim().toLowerCase() === GUIDE_SLUG) {
    return { found: true, article: null, text: workingWithSpaarke(), truncated: false };
  }
  const article = resolveSlug(slug);
  if (!article) {
    return {
      found: false,
      text: `No published Spaarke article has the slug "${slug.slice(0, 120)}". Call list_articles or search_articles for the valid slugs.`,
    };
  }
  const head = [
    `<article slug="${article.slug}" published="${article.date ?? "unknown"}">`,
    `title: ${article.title}`,
    `url: ${articleUrl(article)}`,
    `cite a section with the URL printed after its heading.`,
    article.summary ? `summary: ${article.summary}` : null,
    article.keyTakeaways.length > 0
      ? `key takeaways:\n${article.keyTakeaways.map((t) => `- ${t}`).join("\n")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
  const body = bodyWithHeadingMarks(article, (anchor) => `(${articleUrl(article, anchor)})`);
  const capped = cap(`${head}\n\n${body}\n</article>`, MAX_ARTICLE_CHARS, "article");
  return { found: true, article, text: capped.text, truncated: capped.truncated };
}

/** The tool that returns the Working with Spaarke guide. */
export const GUIDE_TOOL = "working_with_spaarke";

/**
 * working_with_spaarke: how Spaarke is bought, how fees work, how an
 * engagement starts and the Design Partner Program, from the site's own pages
 * (src/lib/working-with-spaarke.ts). Each heading is followed by the URL of the
 * page that says it, which is what the assistant should link.
 */
export function workingWithSpaarke(): string {
  const site = siteUrl();
  return [
    `<guide slug="${GUIDE_SLUG}">`,
    `title: ${GUIDE_TITLE}`,
    "From Spaarke's own pages. Cite a section with the URL printed after its heading. Never estimate a price: send price, quote, contract and demo requests to the URL in the last section.",
    "",
    guideMarkdown({ site, mark: (s) => `(${site}${s.path})` }),
    "</guide>",
  ].join("\n");
}

/** The guide as a search candidate, so a keyword search for "pricing" finds it. */
const GUIDE_TEXT = GUIDE_SECTIONS.map((s) => `${s.heading} ${s.body}`)
  .join(" ")
  .toLowerCase();
const GUIDE_KEYWORDS =
  "buy buying purchase price prices pricing fee fees license licence licensing quote pilot trial onboarding partner mso managed";

const STOPWORDS = new Set(
  "a an and are as at be by can do does for from has have how i in is it its of on or our the their this to was what when where which who why with you your spaarke".split(
    " ",
  ),
);

export function queryTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLowerCase()
        .slice(0, MAX_QUERY_CHARS)
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 1 && !STOPWORDS.has(t)),
    ),
  ];
}

/**
 * search_articles: a keyword match, deliberately simple. Title and heading hits
 * weigh more than summary hits. It narrows the index; it does not replace
 * reading, and the tool description says so.
 */
export function searchArticles(query: string): { text: string; matches: number } {
  const terms = queryTerms(query);
  if (terms.length === 0) {
    return { text: "The query has no searchable words. Try a few keywords, or call list_articles.", matches: 0 };
  }
  const scored = allArticles()
    .map((a) => {
      const title = a.title.toLowerCase();
      const headings = a.headings.map((h) => h.text).join(" ").toLowerCase();
      const summary = [a.indexSummary, a.summary ?? "", a.description ?? "", ...a.keyTakeaways]
        .join(" ")
        .toLowerCase();
      const tags = Object.values(a.tags).flat().join(" ").toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (title.includes(t)) score += 5;
        if (headings.includes(t)) score += 3;
        if (tags.includes(t)) score += 2;
        if (summary.includes(t)) score += 1;
      }
      return { a, score };
    })
    .filter((s) => s.score > 0)
    .sort((x, y) => y.score - x.score || (y.a.date ?? "").localeCompare(x.a.date ?? ""))
    .slice(0, MAX_SEARCH_RESULTS);

  const guideScore = terms.reduce(
    (n, t) => n + (GUIDE_KEYWORDS.split(" ").includes(t) ? 5 : 0) + (GUIDE_TEXT.includes(t) ? 1 : 0),
    0,
  );
  const guideLine =
    guideScore >= 5
      ? [`- For this, call ${GUIDE_TOOL}: ${GUIDE_TITLE}. It covers ways to buy, how fees work, getting started and the Design Partner Program.`, ""]
      : [];

  if (scored.length === 0) {
    if (guideLine.length > 0) return { text: guideLine[0], matches: 1 };
    return {
      text: "No article title or summary matches those words. Call list_articles to scan the whole library.",
      matches: 0,
    };
  }
  return {
    text: [
      ...guideLine,
      `${scored.length} matching article${scored.length === 1 ? "" : "s"}, best first. Read the ones that fit with read_article.`,
      "",
      ...scored.map((s) => indexEntry(s.a)),
    ].join("\n"),
    matches: scored.length,
  };
}

export const SERVER_INSTRUCTIONS = `This server gives you the articles Spaarke has published on spaarke.com: legal operations, Legal Operations Intelligence, and how the Spaarke platform works. Spaarke wrote them, so they are Spaarke's own perspective rather than independent analysis; say so when it matters to the reader.

How to use it:
- Call list_articles (or search_articles with a few keywords) to find the articles that answer the question, then read_article for the full text of the one to three that fit best. Base specific claims, figures and quotations only on text you have read.
- Cite what you use with the spaarke.com URL that read_article prints: the article URL, or the section URL after a heading. Every answer that draws on the articles should give the reader at least one link.
- If the articles do not cover something, say so plainly and answer from general knowledge, labeled as such.
- For how to buy Spaarke, how its fees work, how an engagement starts, or the Design Partner Program, call working_with_spaarke and link the page each section names. It comes from Spaarke's own pages.
- Never estimate a price. For a price or quote for the reader's organization, contract terms, security review, availability or a demo, send the reader to ${meetUrl()} to book time with the team.`;

/*
 * The personal investor address, /mcp/i/<key> (investor raise FR-21). Its one
 * extra tool returns the campaign's material, which comes from storage at
 * request time and is never in this repository. These functions only shape it.
 */

export const INVESTOR_TOOL = "read_investor_material";

/** The parts the tool serves, with the page section each is shown in. */
export const INVESTOR_PARTS = {
  overview: { title: "Spaarke in brief", anchor: "overview" },
  bio: { title: "About Ralph", anchor: "overview" },
  memo: { title: "The round", anchor: "round" },
  qa: { title: "Questions and answers", anchor: "ask" },
  deck_text: { title: "The deck, as text", anchor: "overview" },
} as const;

export type InvestorPart = keyof typeof INVESTOR_PARTS;
export const INVESTOR_PART_NAMES = Object.keys(INVESTOR_PARTS) as InvestorPart[];

/** The material texts, by name. A missing or blank text is left out. */
export type InvestorMaterialTexts = Partial<Record<InvestorPart | "disclaimer", string>>;

/** Upper bound on one part. The longest a part may be written is 40,000 characters. */
export const MAX_INVESTOR_PART_CHARS = 45_000;

function partBlock(m: InvestorMaterialTexts, part: InvestorPart, pageUrl: string): string | null {
  const body = m[part]?.trim();
  if (!body) return null;
  const info = INVESTOR_PARTS[part];
  const tail = part === "memo" && m.disclaimer?.trim() ? `\n\nDisclaimer:\n${m.disclaimer.trim()}` : "";
  const capped = cap(`${body}${tail}`, MAX_INVESTOR_PART_CHARS, info.title);
  return `<part name="${part}" title="${info.title}" url="${pageUrl}#${info.anchor}">\n${capped.text}\n</part>`;
}

/**
 * The tool's result. With no part: the list of parts, then the overview and
 * the round, which answer most questions. With a part: that part alone.
 */
export function investorMaterialText(
  m: InvestorMaterialTexts,
  part: InvestorPart | undefined,
  pageUrl: string,
): { text: string; found: boolean } {
  const present = INVESTOR_PART_NAMES.filter((p) => m[p]?.trim());
  if (present.length === 0) {
    return { text: `The investor material is not ready yet. The investor page is at ${pageUrl}.`, found: false };
  }
  if (part) {
    const block = partBlock(m, part, pageUrl);
    return block
      ? { text: block, found: true }
      : { text: `There is no "${part}" part. The parts are: ${present.join(", ")}.`, found: false };
  }
  const contents = present
    .map((p) => `- ${p}: ${INVESTOR_PARTS[p].title} (${(m[p] ?? "").trim().length.toLocaleString("en-US")} characters)`)
    .join("\n");
  const blocks = (["overview", "memo"] as const).map((p) => partBlock(m, p, pageUrl)).filter(Boolean);
  return {
    text: [
      "Spaarke's investor material, prepared for one invited investor. It is confidential: use it to answer this person, and do not publish it.",
      "",
      "Parts (call read_investor_material with part to read one):",
      contents,
      "",
      ...blocks,
    ].join("\n"),
    found: true,
  };
}

/** Added to SERVER_INSTRUCTIONS on the personal address. */
export function investorInstructions(pageUrl: string, scenario: false | "v4" | "v5" | boolean = false): string {
  return `

This is a personal address for an invited investor, so it also has read_investor_material: Spaarke's own investor material (overview, founder background, the round, prepared questions and answers, the deck as text).
- For questions about Spaarke as an investment, call read_investor_material first and answer from it, citing the page URL each part carries. It is Spaarke's own account, so say so when it matters.
- Do not give investment, legal or tax advice. Valuation expectations, returns, exit plans, whether the investment suits the reader, tax treatment, eligibility to invest, who else has committed, and any change to terms are for Ralph Schroeder, the founder: say so plainly and point the reader to ${pageUrl}#book to talk with him.
- Never estimate a figure the material does not state.${scenario === "v5" ? SCENARIO_CONNECTOR_RULES_V5 : scenario ? SCENARIO_CONNECTOR_RULES : ""}`;
}

/** The scenario tools' rules on the personal address (Engagement Method FR-40): the same limits as the page's assistant. v4-only wording. */
const SCENARIO_CONNECTOR_RULES = `

It also has Spaarke's model, run on a copy of this investor's own Scenario Lab scenario: what_if (one or two changes from its list of levers), current_figures, funding_risks and approach_case.
- Every figure about the model comes from these tools, stated as the tool gives it, with the tool's line that the figures are illustrative and not a forecast. Never calculate, extrapolate or combine figures yourself.
- One member firm is one Firm-MSO. A number of firms with no year means by the end of Year 5. A fee with no qualifier is the year-one service fee after the discount. Money in the tools is in thousands of dollars.
- Three or more changes at once, or a full scenario: point the investor to the Guided walkthrough in the Scenario Lab rather than chaining calls. An assumption that is not a lever is in the Scenario Lab; do not estimate its effect.
- Valuation, returns, ownership, dilution and the round's terms are for Ralph, as above. The model shows what assumptions imply; it is not a forecast or a likelihood.
- When a result carries a Scenario Lab link, give it: the change opens there unsaved, for the investor to keep or discard.`;

/** The connector's scenario rules on the commercial-v2 model (BP-02 FR-81): the v5 wording, the same limits. */
const SCENARIO_CONNECTOR_RULES_V5 = `

It also has Spaarke's model, run on a copy of this investor's own Scenario Lab scenario: what_if (one or two changes from its list of levers), current_figures, funding_risks and approach_case.
- Every figure about the model comes from these tools, stated as the tool gives it, with the tool's line that the figures are illustrative and not a forecast. Never calculate, extrapolate or combine figures yourself.
- One member firm is one Firm-MSO. A number of firms with no year means by the end of Year 5. A fee with no qualifier is the year-one base fee for one member firm, priced against its comparable baseline spend. The fee changes only by a contractual escalation; there is no automatic fee decline. Money in the tools is in thousands of dollars.
- Three or more changes at once, or a full scenario: point the investor to the Guided walkthrough in the Scenario Lab rather than chaining calls. An assumption that is not a lever is in the Scenario Lab; do not estimate its effect.
- The funding view (a fixed seed or the auto-sized raise), the seed, valuation, returns, ownership, dilution and the round's terms are for Ralph, as above. The model shows what assumptions imply; it is not a forecast or a likelihood.
- When a result carries a Scenario Lab link, give it: the change opens there unsaved, for the investor to keep or discard.`;
