import manifest from "@/generated/corpus.json";

/**
 * The published article corpus, assembled at build time by
 * scripts/build-corpus-manifest.mjs.
 *
 * The article insights assistant caches a routing index of this (title, slug,
 * date and `indexSummary` per article) and reads an article's full `body` on
 * demand through its read_article tool. See projects/article-insights-assistant/
 * spec.md, KD-07. There is no search function here: the model routes from the
 * index, and a retrieval layer would be a design decision rather than a
 * missing utility.
 */

export type CorpusHeading = {
  depth: number;
  text: string;
  /** Matches the id rehype-slug puts on the rendered page. */
  anchor: string;
};

export type CorpusArticle = {
  slug: string;
  title: string;
  date: string | null;
  posted: string | null;
  description: string | null;
  summary: string | null;
  keyTakeaways: string[];
  tags: Record<string, string[]>;
  campaign: string | null;
  url: string;
  headings: CorpusHeading[];
  /**
   * The six entry card questions (the console shows three), generated once and committed as reviewed
   * copy in content/insights/suggested-questions.json. Empty when an article has
   * not been through the generator, which is a degraded console rather than a
   * broken one. See src/lib/insights/questions.ts.
   */
  suggestedQuestions: string[];
  /**
   * The two sentences the routing index carries for this article: its named
   * entities and its core takeaway. Reviewed copy from
   * content/insights/article-summaries.json, or the frontmatter summary when no
   * reviewed one exists yet (the build warns).
   */
  indexSummary: string;
  indexSummarySource: "reviewed" | "frontmatter";
  body: string;
};

export type Corpus = {
  generatedFrom: string;
  articleCount: number;
  articles: CorpusArticle[];
};

export const corpus = manifest as Corpus;

/** Every published article, in filename order. */
export function allArticles(): CorpusArticle[] {
  return corpus.articles;
}

/** One article by slug, or null. Used to bias the prompt toward the page the reader is on. */
export function articleBySlug(slug: string): CorpusArticle | null {
  return corpus.articles.find((a) => a.slug === slug) ?? null;
}

/** True when a citation points at a heading that actually exists on the page. */
export function anchorExists(slug: string, anchor: string): boolean {
  const article = articleBySlug(slug);
  if (!article) return false;
  return article.headings.some((h) => h.anchor === anchor);
}
