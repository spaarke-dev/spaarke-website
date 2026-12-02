// Measure what a question to the article insights assistant actually costs,
// through the same read_article loop the endpoint runs (spec KD-07).
//
// Asks a fixed set of questions in order. The first call of the run writes the
// cached prefix (tool definition, routing index, instructions) unless a run in
// the last hour left it warm; every later call must read it. Each line reports
// the articles read, the model calls taken, the tokens by rate class and the
// cost in dollars, which is what notes/cost-model.md is built from.
//
//   npx tsx scripts/measure-insights-cost.ts
//   npx tsx scripts/measure-insights-cost.ts --verbose   also print the answers
//
// Reads FOUNDRY_* from .env.local, or from the environment. About $0.30 a run.

import { existsSync, readFileSync } from "node:fs";
import AnthropicFoundry from "@anthropic-ai/foundry-sdk";
import { answerQuestion } from "@/lib/insights/agent";
import { turnCostUsd } from "@/lib/insights/ceiling";
import { parseAnswer } from "@/lib/insights/citations";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const { FOUNDRY_BASE_URL, FOUNDRY_API_KEY, FOUNDRY_DEPLOYMENT } = process.env;
if (!FOUNDRY_BASE_URL || !FOUNDRY_API_KEY || !FOUNDRY_DEPLOYMENT) {
  console.error(
    "Missing FOUNDRY_BASE_URL, FOUNDRY_API_KEY or FOUNDRY_DEPLOYMENT.",
  );
  process.exit(1);
}

const verbose = process.argv.includes("--verbose");

const client = new AnthropicFoundry({
  apiKey: FOUNDRY_API_KEY,
  baseURL: FOUNDRY_BASE_URL,
  apiVersion: "2023-06-01",
});

type Case = { label: string; question: string; articleSlug: string | null };

const CASES: Case[] = [
  {
    label: "library, spans articles (cold unless warm from an earlier run)",
    question:
      "How do the ontology article and the knowledge management article each use the word context, and how do the two arguments fit together?",
    articleSlug: null,
  },
  {
    label: "library, the same question again (must read the cache)",
    question:
      "How do the ontology article and the knowledge management article each use the word context, and how do the two arguments fit together?",
    articleSlug: null,
  },
  {
    label: "library, a recent article only",
    question:
      "What does the Legal AI Accelerator set up, and what carries forward afterwards?",
    articleSlug: null,
  },
  {
    label: "article page, about that article",
    question:
      "What does this piece say Cowork is for, and where does governance come from?",
    articleSlug: "microsoft-is-now-the-platform-for-legal-ai",
  },
  {
    label: "library, spans the series",
    question:
      "If our spend data sits in three systems and we have no legal ops team, where should we start, according to your articles?",
    articleSlug: null,
  },
];

async function main() {
  let total = 0;
  for (const [i, c] of CASES.entries()) {
    const started = Date.now();
    let raw = "";
    const reading: string[] = [];
    const outcome = await answerQuestion({
      client,
      model: FOUNDRY_DEPLOYMENT,
      request: {
        question: c.question,
        articleSlug: c.articleSlug,
        history: [],
      },
      callbacks: {
        onText: (delta) => (raw += delta),
        onReading: (a) => reading.push(a.slug),
      },
    });
    const ms = Date.now() - started;
    const cost = turnCostUsd(outcome.usage);
    total += cost;
    const parsed = parseAnswer(raw);
    const cited = [
      ...new Set(
        parsed.citations
          .filter((x) => x.verdict === "verified")
          .map((x) => x.citation?.href),
      ),
    ];
    const unverified = parsed.citations.filter(
      (x) => x.verdict !== "verified",
    ).length;

    console.log(`\n${i + 1}. ${c.label}`);
    console.log(
      `   ${(ms / 1000).toFixed(1)}s, ${outcome.rounds} call(s), $${cost.toFixed(4)}, provenance ${parsed.provenance}`,
    );
    console.log(`   read: ${outcome.reads.join(", ") || "(none)"}`);
    console.log(
      `   tokens: input ${outcome.usage.input.toLocaleString()}, cache read ${outcome.usage.cacheRead.toLocaleString()}, ` +
        `cache write ${outcome.usage.cacheWrite.toLocaleString()}, output ${outcome.usage.output.toLocaleString()}`,
    );
    console.log(
      `   per call: ${outcome.roundUsage
        .map(
          (u) =>
            `[in ${u.input}, read ${u.cacheRead}, write ${u.cacheWrite}, out ${u.output}]`,
        )
        .join(" ")}`,
    );
    console.log(
      `   citations: ${cited.length} verified (${cited.join(" ")})${unverified ? `, ${unverified} unverified` : ""}`,
    );
    console.log(
      `   stop: ${outcome.stopReason}, answer ${parsed.text.length} chars`,
    );
    if (verbose) console.log(`\n${parsed.text}\n`);
  }

  console.log(
    `\ntotal $${total.toFixed(4)} for ${CASES.length} questions, mean $${(total / CASES.length).toFixed(4)}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
