// Assemble every published article into a manifest for the article insights
// assistant ("Ask the Library").
//
// The assistant works in two layers (projects/article-insights-assistant/spec.md,
// KD-07, which replaced KD-01):
//
//   1. A routing index, in the cached system prompt: every article's slug,
//      title, date and a reviewed two-sentence summary. About 60 tokens an
//      article.
//   2. A read_article tool, which pulls one article's full text into the
//      conversation on demand. The text comes from this manifest, on the server.
//
// So the manifest still carries every body, and the ceiling now applies to what
// is cached on every request: the index plus the instructions. There is no
// chunking, no embedding, and no vector store.
//
//   node scripts/build-corpus-manifest.mjs [--ceiling N] [--quiet] [--include-drafts]
//
// --include-drafts adds unreleased drafts, so the insights generators can write
// their summaries and questions before release. Never build the site with it:
// rerun without the flag (npm run corpus) straight after.
//
// Output: src/generated/corpus.json (git ignored, regenerated on every build)

import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import GithubSlugger from "github-slugger";

const BLOG_DIR = "content/blog";
const OUT_DIR = "src/generated";
const OUT_FILE = join(OUT_DIR, "corpus.json");

const args = process.argv.slice(2);
const quiet = args.includes("--quiet");
const includeDrafts = args.includes("--include-drafts");
const ceilingArg = args.indexOf("--ceiling");
// The cached prefix: the tool definition, the index and the instructions. 20K
// leaves room for a few hundred articles at today's summary length, and keeps a
// cache write (the extra cost of a cold question) at a few cents. The full text
// of the articles a question reads is not part of this: it arrives per request
// through read_article.
const CEILING = ceilingArg !== -1 ? Number(args[ceilingArg + 1]) : 20_000;
const WARN_AT = Math.round(CEILING * 0.8);

/**
 * One article read in full has to fit beside the others a question may read
 * (three, plus the article the reader is on). Above this, say so: the article
 * still works, but a question that reads several of these is a large request.
 */
const ARTICLE_WARN = 25_000;

/**
 * Build-time estimate only. The API reports the real count and that governs
 * the cost model.
 *
 * Calibrated against a measured 137,341 tokens for the old whole-corpus prompt
 * on 2026-09-26 (task 002): 64,125 words, so 2.142 tokens per word. Sonnet 5
 * uses the tokenizer introduced with Claude 4.7, which produces roughly 30% more
 * tokens than earlier models, so a ratio borrowed from older guidance reads low.
 * Recalibrate with scripts/measure-insights-cost.ts.
 */
const TOKENS_PER_WORD = 2.142;

function estimateTokens(text) {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.round(words * TOKENS_PER_WORD);
}

/**
 * Heading anchors must match what rehype-slug puts on the rendered page, or a
 * citation links to an anchor that does not exist: it looks correct in the
 * answer and does nothing when clicked. Same slugger, same order, including
 * its de-duplication of repeated headings.
 *
 * Every depth from h1 to h6, because rehype-slug anchors all of them, so a
 * deeper heading is a legitimate citation target, and because the slugger's
 * de-duplication counter has to see every heading in document order.
 */
function extractHeadings(content) {
  const slugger = new GithubSlugger();
  const headings = [];
  let inFence = false;

  for (const line of content.split("\n")) {
    if (line.trim().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const m = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`]/g, "");
    headings.push({ depth: m[1].length, text, anchor: slugger.slug(text) });
  }
  return headings;
}

// Entry card questions, generated once by scripts/generate-suggested-questions.ts
// and committed as reviewed copy. Missing questions are a warning rather than a
// build failure: the console can open without chips.
const QUESTIONS_FILE = "content/insights/suggested-questions.json";
const suggested = existsSync(QUESTIONS_FILE)
  ? JSON.parse(readFileSync(QUESTIONS_FILE, "utf8"))
  : {};

// Routing summaries, generated once by scripts/generate-article-summaries.ts and
// committed as reviewed copy. They are what the model reads to decide which
// articles to open, so they are written for that: named entities and the core
// takeaway. A missing one falls back to the frontmatter summary with a warning,
// because an article must never fail to publish over a routing summary.
const SUMMARIES_FILE = "content/insights/article-summaries.json";
const summaries = existsSync(SUMMARIES_FILE)
  ? JSON.parse(readFileSync(SUMMARIES_FILE, "utf8"))
  : {};

const articles = [];
let skipped = 0;

for (const file of readdirSync(BLOG_DIR).filter((f) => f.endsWith(".mdx")).sort()) {
  const raw = readFileSync(join(BLOG_DIR, file), "utf8");
  const { data, content } = matter(raw);

  if (data.draft === true && !includeDrafts) {
    skipped++;
    continue;
  }

  // Filename is <date>-<slug>.mdx, matching src/lib/blog.ts.
  const slug = file.replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/\.mdx$/, "");

  const reviewed = typeof summaries[slug] === "string" ? summaries[slug].trim() : "";
  const fallback = String(data.summary ?? data.description ?? "").replace(/\s+/g, " ").trim();

  articles.push({
    slug,
    title: data.title ?? slug,
    date: data.date ?? null,
    posted: data.posted ?? null,
    description: data.description ?? null,
    summary: data.summary ?? null,
    keyTakeaways: data.keyTakeaways ?? [],
    tags: data.tags ?? {},
    campaign: data.campaign ?? null,
    url: `/why-spaarke/${slug}`,
    headings: extractHeadings(content),
    suggestedQuestions: Array.isArray(suggested[slug]) ? suggested[slug] : [],
    indexSummary: reviewed || fallback,
    indexSummarySource: reviewed ? "reviewed" : "frontmatter",
    body: content.trim(),
  });
}

const QUESTIONS_EXPECTED = 6;
const withoutQuestions = articles.filter((a) => a.suggestedQuestions.length < QUESTIONS_EXPECTED);
const withoutSummaries = articles.filter((a) => a.indexSummarySource !== "reviewed");
const staleSummaries = Object.keys(summaries).filter((s) => !articles.some((a) => a.slug === s));

const manifest = {
  generatedFrom: BLOG_DIR,
  articleCount: articles.length,
  articles,
};

const serialized = JSON.stringify(manifest, null, 2);

// Estimate the cached prefix the endpoint actually sends: the read_article tool
// definition, the index block and the instructions. src/lib/insights/prompt.ts
// composes the real thing (buildIndexBlock), and `npx tsx
// scripts/check-insights-prompt.ts --offline` measures it. Keep the shapes in step.
const indexText = [
  `<library articles="${articles.length}">`,
  ...articles.map(
    (a) => `- ${a.slug} | ${a.title} | ${a.date ?? "undated"}\n  ${a.indexSummary}`,
  ),
  "</library>",
].join("\n");

// The instruction block and the tool definition are static text, so measured
// constants are honest. Calibrated 2026-12-02: the API reported a 9,542 token
// prefix with 26 articles, against an index estimate of 3,200.
const INSTRUCTION_TOKENS = 5_700;
const TOOL_TOKENS = 300 + articles.length * 12; // the slug enum grows with the library

const indexTokens = estimateTokens(indexText);
const tokens = indexTokens + INSTRUCTION_TOKENS + TOOL_TOKENS;

/** What one article costs when read_article pulls it in, with its markers. */
const articleTokens = articles
  .map((a) => ({ slug: a.slug, tokens: estimateTokens(a.body) + a.headings.length * 12 + 120 }))
  .sort((x, y) => y.tokens - x.tokens);
const largest = articleTokens[0];
const oversized = articleTokens.filter((a) => a.tokens > ARTICLE_WARN);

if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_FILE, serialized);

// Always printed, even with --quiet, so every build log carries the index size.
console.log(
  `corpus: ${articles.length} articles, routing index ~${indexTokens.toLocaleString()} tokens, ` +
    `cached prefix ~${tokens.toLocaleString()} of ${CEILING.toLocaleString()} ceiling ` +
    `(${Math.round((tokens / CEILING) * 100)}%), ` +
    `largest article ~${largest ? largest.tokens.toLocaleString() : 0} (${largest?.slug ?? "none"})`,
);

if (!quiet) {
  console.log(`         ${skipped} draft(s) skipped`);
  console.log(`         ${articles.reduce((n, a) => n + a.headings.length, 0)} headings`);
  console.log(
    `         ${articles.length - withoutSummaries.length} reviewed summaries, ${withoutSummaries.length} from frontmatter`,
  );
  console.log(`         -> ${OUT_FILE} (${(serialized.length / 1024).toFixed(0)} kB)`);
}

if (withoutSummaries.length > 0) {
  console.warn(
    `\nWARNING: ${withoutSummaries.length} article(s) have no reviewed routing summary and use the frontmatter summary instead:\n` +
      withoutSummaries.map((a) => `  ${a.slug}`).join("\n") +
      `\nRun: npx tsx scripts/generate-article-summaries.ts, read the result, commit it.\n` +
      `The assistant still finds these articles, less reliably than with a written summary.`,
  );
}

if (staleSummaries.length > 0) {
  console.warn(
    `\nNOTE: ${SUMMARIES_FILE} has summaries for slugs that are not published:\n` +
      staleSummaries.map((s) => `  ${s}`).join("\n"),
  );
}

if (withoutQuestions.length > 0) {
  console.warn(
    `\nNOTE: ${withoutQuestions.length} article(s) have no entry card questions:\n` +
      withoutQuestions.map((a) => `  ${a.slug}`).join("\n") +
      `\nRun: npx tsx scripts/generate-suggested-questions.ts\n` +
      `The console opens without chips until then, which is degraded rather than broken.`,
  );
}

if (oversized.length > 0) {
  console.warn(
    `\nNOTE: ${oversized.length} article(s) are over ~${ARTICLE_WARN.toLocaleString()} tokens when read in full:\n` +
      oversized.map((a) => `  ${a.slug} ~${a.tokens.toLocaleString()}`).join("\n") +
      `\nThey work, and a question that reads several of them is an expensive one.`,
  );
}

if (tokens > WARN_AT && tokens <= CEILING) {
  console.warn(
    `\nWARNING: the cached prefix is ~${tokens.toLocaleString()} tokens, ${Math.round((tokens / CEILING) * 100)}% of the ` +
      `${CEILING.toLocaleString()} ceiling. Shorten the longest summaries in ${SUMMARIES_FILE}, or raise the ceiling ` +
      `knowing that each cold question pays a cache write of this size.`,
  );
}

if (tokens > CEILING) {
  console.error(
    `\nERROR: the cached prefix is ~${tokens.toLocaleString()} tokens, over the ${CEILING.toLocaleString()} ceiling.\n` +
      `Shorten the summaries in ${SUMMARIES_FILE} (two sentences, about 40 words each), ` +
      `or revisit spec KD-07 if the library has outgrown a flat index.`,
  );
  process.exit(1);
}
