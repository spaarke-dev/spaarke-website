// Write the two-sentence routing summary for each article in the assistant's
// library index (spec KD-07).
//
// Run on demand, never at build time and never per request. The output is
// committed to content/insights/article-summaries.json and read by
// scripts/build-corpus-manifest.mjs, which falls back to the frontmatter summary
// (with a warning) for any article that has none.
//
//   npx tsx scripts/generate-article-summaries.ts                 every article missing one
//   npx tsx scripts/generate-article-summaries.ts --slug <slug>   one article, overwriting it
//   npx tsx scripts/generate-article-summaries.ts --all           every article, overwriting all
//
// Reads FOUNDRY_* from .env.local, or from the environment. Well under a cent an
// article: each call sends one article and nothing cached.
//
// The summaries decide which articles the assistant opens, so they are written
// for routing rather than for readers: the named entities a question would use,
// then the core takeaway. They are still copy in a public repository. Read what
// comes out before committing it.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import AnthropicFoundry from "@anthropic-ai/foundry-sdk";
import { allArticles, type CorpusArticle } from "@/lib/corpus";

const SUMMARIES_FILE = "content/insights/article-summaries.json";

const args = process.argv.slice(2);
const slugArg = args.indexOf("--slug");
const only = slugArg !== -1 ? args[slugArg + 1] : null;
const all = args.includes("--all");

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const { FOUNDRY_BASE_URL, FOUNDRY_API_KEY, FOUNDRY_DEPLOYMENT } = process.env;
if (!FOUNDRY_BASE_URL || !FOUNDRY_API_KEY || !FOUNDRY_DEPLOYMENT) {
  console.error("Missing FOUNDRY_BASE_URL, FOUNDRY_API_KEY or FOUNDRY_DEPLOYMENT.");
  process.exit(1);
}

const client = new AnthropicFoundry({
  apiKey: FOUNDRY_API_KEY,
  baseURL: FOUNDRY_BASE_URL,
  apiVersion: "2023-06-01",
});

const MAX_WORDS = 48;
const TARGET_WORDS = "35 to 45";

const TASK = (article: CorpusArticle) => `Write the routing summary for this article. An assistant reads a list of these summaries, one per article, to decide which articles to open to answer a reader's question. It sees nothing else about the article until it opens it.

Exactly two sentences, ${TARGET_WORDS} words in total. Count them: a longer summary makes the list slower to scan and is rejected.

1. What the article covers, naming its specific subjects: the frameworks, models, named stages, products, platforms, figures and terms a reader's question would use. Prefer proper nouns and numbers to adjectives.
2. The article's core takeaway or position, stated plainly.

Rules:
- Plain declarative prose. Do not start with "This article" or "The article"; start with the subject.
- No em dash, no en dash, no double hyphen, no semicolon. American spelling.
- No marketing adjectives, no "explores", no "delves", no "comprehensive".
- Do not mention Spaarke's pricing or anything the article does not say.

Return only JSON, with no prose around it and no code fence:

{"summary": "..."}

<article slug="${article.slug}" published="${article.date ?? "unknown"}">
title: ${article.title}

${article.body}
</article>`;

/** Problems with a summary, or none. */
function validate(summary: string): string[] {
  const problems: string[] = [];
  const words = summary.split(/\s+/).filter(Boolean).length;
  if (words > MAX_WORDS) problems.push(`${words} words, over ${MAX_WORDS}`);
  const sentences = summary.split(/(?<=[.!?])\s+(?=[A-Z0-9"])/).filter(Boolean).length;
  if (sentences !== 2) problems.push(`${sentences} sentences, not 2`);
  if (/[—–]|--| - /.test(summary)) problems.push("contains a dash");
  if (/;/.test(summary)) problems.push("contains a semicolon");
  if (/^(this|the) article/i.test(summary)) problems.push("starts with 'this article'");
  return problems;
}

type SummaryFile = Record<string, string>;

const existing: SummaryFile = existsSync(SUMMARIES_FILE)
  ? (JSON.parse(readFileSync(SUMMARIES_FILE, "utf8")) as SummaryFile)
  : {};

const articles = allArticles();
const targets = articles.filter((a) => {
  if (only) return a.slug === only;
  if (all) return true;
  return !existing[a.slug];
});

if (targets.length === 0) {
  console.log("Nothing to generate. Pass --all to regenerate, or --slug <slug> for one.");
  process.exit(0);
}

console.log(`Writing summaries for ${targets.length} article(s) of ${articles.length}.\n`);

async function generate(article: CorpusArticle): Promise<string> {
  const messages: Array<{ role: "user" | "assistant"; content: string }> = [
    { role: "user", content: TASK(article) },
  ];
  let last = "";
  // Three tries, each told what was wrong with the last. The length rule is the
  // one most often missed, and a model shown its own word count fixes it.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await client.messages.create({
      model: FOUNDRY_DEPLOYMENT!,
      max_tokens: 400,
      thinking: { type: "disabled" },
      messages,
    } as never);
    const raw = ((res as { content?: { text?: string }[] }).content ?? [])
      .map((c) => c.text ?? "")
      .join("")
      .trim();
    const json = raw.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    last = String((JSON.parse(json) as { summary?: unknown }).summary ?? "").trim();
    const problems = validate(last);
    if (problems.length === 0) return last;
    messages.push({ role: "assistant", content: raw });
    messages.push({
      role: "user",
      content: `Rejected: ${problems.join(", ")}. Rewrite it as two sentences of ${TARGET_WORDS} words in total. Keep the proper nouns a question would use and cut everything else. Return only the JSON.`,
    });
  }
  return last;
}

async function main() {
  let failures = 0;

  for (const article of targets) {
    try {
      const summary = await generate(article);
      const problems = validate(summary);
      console.log(`${article.slug}\n  ${summary}`);
      if (problems.length > 0) {
        failures += 1;
        console.log(`  REJECTED  ${problems.join(", ")}\n  not written; rerun with --slug to try again\n`);
        continue;
      }
      existing[article.slug] = summary;
      console.log("");
    } catch (err) {
      failures += 1;
      console.log(`${article.slug}  FAILED  ${err instanceof Error ? err.message : String(err)}\n`);
    }
  }

  // Manifest order, so regenerating one article is a one-line diff.
  const ordered: SummaryFile = {};
  for (const a of articles) if (existing[a.slug]) ordered[a.slug] = existing[a.slug];
  // Keep entries for articles outside this manifest (drafts generated ahead of
  // release with --include-drafts), so a later run does not drop them.
  for (const [slug, v] of Object.entries(existing)) if (!(slug in ordered)) ordered[slug] = v;
  writeFileSync(SUMMARIES_FILE, `${JSON.stringify(ordered, null, 2)}\n`);

  console.log(`-> ${SUMMARIES_FILE}, ${Object.keys(ordered).length} article(s) with summaries`);
  if (failures > 0) console.log(`${failures} article(s) need another pass.`);
  return failures;
}

main().then(
  (failures) => process.exit(failures > 0 ? 1 : 0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
