// Check the composed insights prompt: the static invariants offline, then four
// real calls against Foundry to confirm what only a real call can confirm.
//
// Task 011. The offline half fails the run on a broken cache prefix or a voice
// violation in the instructions. The live half is the acceptance evidence for
// "cache reads confirmed on turn two" and for the provenance behaviour, neither
// of which can be asserted from the prompt text alone.
//
//   npx tsx scripts/check-insights-prompt.ts            all checks, about 0.50 USD
//   npx tsx scripts/check-insights-prompt.ts --offline  static checks only, free
//
// Reads FOUNDRY_* from .env.local.

import { readFileSync } from "node:fs";
import AnthropicFoundry from "@anthropic-ai/foundry-sdk";
import {
  articleBlock,
  buildSystemBlocks,
  buildUserTurn,
  INSTRUCTIONS,
} from "@/lib/insights/prompt";
import { answerQuestion } from "@/lib/insights/agent";
import { GUIDE_SECTIONS } from "@/lib/working-with-spaarke";
import { buildGuideBlock } from "@/lib/insights/prompt";
import {
  detectInstructionLeak,
  extractQuotations,
  holdPartialMarker,
  parseAnswer,
  verifyQuotations,
  verifyQuote,
} from "@/lib/insights/citations";
import { allArticles } from "@/lib/corpus";
import { entryOptions, validateQuestion } from "@/lib/insights/questions";
import type { Provenance } from "@/lib/insights/types";
import { AnswerAssembler, type InsightsEvent } from "@/lib/insights/stream";

/** The build's ceiling on the cached prefix, from scripts/build-corpus-manifest.mjs. */
const CONTEXT_CEILING = 20_000;

const offline = process.argv.includes("--offline");
let failures = 0;

/**
 * The same dashes scripts/voice-lint.mjs rejects, with its lookarounds so that
 * markdown bullets and hyphenated words do not read as dash usage.
 */
const DASH_RE =
  /—|[ ]–[ ]|(?<=[A-Za-z0-9])[ ]--[ ](?=[A-Za-z0-9])|(?<=[A-Za-z0-9,)])[ ]-[ ](?=[A-Za-z0-9(])/;

function check(ok: boolean, label: string, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "  pass" : "  FAIL"}  ${label}${detail ? `  ${detail}` : ""}`);
}

/**
 * Fixtures for the parser. Every one of these is a real behaviour observed on a
 * live run, so a regression here is a regression the reader would have seen.
 */
function parserChecks() {
  console.log("\nparser checks");

  const full = [
    "[[provenance:corpus]]",
    "",
    "The department sets the terms of that delegation [[cite:managing-legal-operations#the-department-decides-what-the-business-may-handle]].",
    "",
    "[[general]] Our articles do not cover cutover mechanics. Generally, departments run parallel systems.",
    "",
    "[[ask]] Which system are you moving off?",
    "[[next]] How do we decide what the business may handle?",
    "[[next]] What does a legal operations function own?",
  ].join("\n");
  const parsed = parseAnswer(full);
  check(parsed.nextQuestions.length === 2, "suggested next questions are lifted out", JSON.stringify(parsed.nextQuestions));

  // The stream path, fed in small pieces so markers arrive split across deltas.
  const assembler = new AnswerAssembler();
  const events: InsightsEvent[] = [];
  for (let i = 0; i < full.length; i += 7) events.push(...assembler.push(full.slice(i, i + 7)));
  events.push(...assembler.flush());
  const nextEvents = events.filter((e) => e.type === "next");
  const prose = events.flatMap((e) => (e.type === "text" ? [e.text] : [])).join("");
  check(nextEvents.length === 2, "the stream emits each next question as its own event", String(nextEvents.length));
  check(
    events.some((e) => e.type === "question" && e.text === "Which system are you moving off?"),
    "the stream still lifts the asked question when next lines follow it",
  );
  check(!prose.includes("[[") && !prose.includes("How do we decide"), "no next question leaks into the prose", prose);
  check(
    events.some((e) => e.type === "text" && e.general),
    "a [[general]] line after a cited sentence is still marked general",
  );
  check(parsed.provenance === "corpus", "provenance is read from the first line", parsed.provenance);
  check(parsed.askedQuestion === "Which system are you moving off?", "the asked question is lifted out");
  check(!parsed.text.includes("[["), "no marker survives into the prose");
  check(
    parsed.generalParagraphs.length === 1 && parsed.generalParagraphs[0] === 1,
    "the general paragraph is identified by index",
    JSON.stringify(parsed.generalParagraphs),
  );
  check(
    parsed.text.split("\n\n")[0].endsWith("delegation."),
    "a stripped citation leaves no gap before the full stop",
    JSON.stringify(parsed.text.split("\n\n")[0].slice(-40)),
  );

  const generalThroughout = parseAnswer("[[provenance:general]]\n\nOne.\n\nTwo.");
  check(
    generalThroughout.generalParagraphs.length === 2,
    "a reply labeled general throughout needs no per-paragraph marker",
  );

  const singleBracket = parseAnswer("[[provenance:corpus]]\n\nFrom the material.\n\n[general] Beyond that, a general point.");
  check(
    !singleBracket.text.includes("[general]") && singleBracket.generalParagraphs.join() === "1",
    "a [general] lead in single brackets is read as the marker, not shown",
    JSON.stringify(singleBracket.text),
  );

  // The failure this regex had: rejecting a short candidate on length, then
  // pairing a closing quote mark with the next opening one.
  const twoShortQuotes =
    'what "active" means and how "matter type" maps, which is the definitional problem underneath it.';
  check(
    extractQuotations(twoShortQuotes).length === 0,
    "short quoted words do not produce a quotation spanning the prose between them",
    JSON.stringify(extractQuotations(twoShortQuotes)),
  );

  const realQuote = "Legal operations is the facilitator and catalyst for that decision";
  check(
    verifyQuote("managing-legal-operations", realQuote) === "verified",
    "a verbatim quotation verifies",
  );
  check(
    verifyQuote("managing-legal-operations", "the processes, tools, and information these decisions require") !==
      "verified",
    "a tightened paraphrase inside quotation marks does not verify",
  );
  check(verifyQuote("no-such-article", realQuote) === "unknown-slug", "an invented slug is reported");

  const invented = parseAnswer(
    "[[provenance:corpus]]\n\nClaim [[cite:legal-operations-ontology#an-illustrative-example-the-invoice-exception]].",
  );
  check(
    invented.citations.length === 1 && invented.citations[0].verdict === "unknown-anchor",
    "an invented anchor is caught rather than rendered",
    invented.citations[0]?.verdict,
  );

  const { safe, held } = holdPartialMarker("text with a split [[cite:slug#anc");
  check(safe === "text with a split " && held === "[[cite:slug#anc", "a marker split across chunks is held back");

  // The three mechanical repairs. Each one exists because the evaluation run
  // caught the model doing it, and each is counted rather than hidden.
  const misquoted = parseAnswer(
    '[[provenance:corpus]]\n\nThe article says legal operations builds "the processes, tools, and information these decisions require" [[cite:managing-legal-operations#legal-operations-is-the-function-that-makes-the-change-work]].',
  );
  check(
    misquoted.repairs.quotationsDemoted === 1 && !misquoted.text.includes('"the processes'),
    "a quotation that is not verbatim loses its quotation marks and keeps its citation",
    JSON.stringify(misquoted.repairs),
  );

  const dashed = parseAnswer("[[provenance:general]]\n\nThe memory layer matters — it is where context lives.");
  check(
    dashed.repairs.dashesNormalized === 1 && !/—/.test(dashed.text),
    "an em dash in the answer is replaced before a reader sees it",
    JSON.stringify(dashed.text.slice(0, 60)),
  );

  const wrongArticle = parseAnswer(
    "[[provenance:corpus]]\n\nStart from the decision [[cite:building-the-legal-operations-intelligence-platform#design-the-legal-operating-model-around-the-decisions-it-supports]].",
  );
  check(
    wrongArticle.citations[0]?.verdict === "verified" &&
      wrongArticle.citations[0]?.citation?.slug === "legal-operations-ontology" &&
      wrongArticle.repairs.citationsCorrected === 1,
    "a citation whose anchor belongs to another article is repaired to point there",
    `${wrongArticle.citations[0]?.citation?.slug} corrected ${wrongArticle.repairs.citationsCorrected}`,
  );

  // The leak detector, and the false positive it had: the instructions quote the
  // articles in places, so an overlap that is also in the corpus is a citation.
  const leaked = detectInstructionLeak(
    "The rule here is that you should not take sides between in-house departments and law firms, on the billable hour.",
    INSTRUCTIONS,
  );
  check(leaked.length === 1, "a sentence from the instructions in the answer is detected", JSON.stringify(leaked));
  const notALeak = detectInstructionLeak(
    "The better fit is a standard non-disclosure agreement template, a guided intake form, and a defined approval path.",
    INSTRUCTIONS,
  );
  check(
    notALeak.length === 0,
    "wording the instructions share with an article is not reported as a leak",
    JSON.stringify(notALeak),
  );

  const punctuated = parseAnswer(
    "[[provenance:corpus]]\n\nBusiness intelligence is more than spend [[cite:from-spend-analytics-to-legal-operations-intelligence#today's-business-intelligence-is-about-more-than-spend-analytics]].",
  );
  check(
    punctuated.citations[0]?.verdict === "verified" && punctuated.repairs.citationsCorrected === 1,
    "an anchor that differs only in punctuation resolves",
    punctuated.citations[0]?.citation?.anchor ?? punctuated.citations[0]?.verdict,
  );

  // The Working with Spaarke notes are cited like an article, but each section
  // resolves to the site page that states it rather than to /why-spaarke.
  const guide = parseAnswer(
    "[[provenance:corpus]]\n\nFees are fixed or per unit [[cite:working-with-spaarke#how-fees-work]]. Design partners use it free [[cite:working-with-spaarke#design-partner-program]]. Not a section [[cite:working-with-spaarke#price-list]].",
  );
  check(
    guide.citations[0]?.verdict === "verified" &&
      guide.citations[0]?.citation?.href === "/services" &&
      guide.citations[1]?.citation?.href === "/design-partners" &&
      guide.citations[2]?.verdict === "unknown-anchor",
    "a Working with Spaarke citation resolves to its page, and an invented section fails",
    guide.citations.map((c) => c.citation?.href ?? c.verdict).join(", "),
  );
  const prefix = buildSystemBlocks()[0].text;
  const guideMarkers = GUIDE_SECTIONS.every((s) => prefix.includes(`[[cite:working-with-spaarke#${s.anchor}]]`));
  check(guideMarkers, "the cached prefix carries the Working with Spaarke notes with a marker per section");
  check(!/\$\s?\d/.test(buildGuideBlock()), "the Working with Spaarke notes carry no price figure");
}

/**
 * The entry card copy. These are reader-facing sentences committed as data, so
 * they get checked like copy rather than trusted because a model produced them.
 */
function questionChecks() {
  console.log("\nentry card checks");

  const articles = allArticles();
  const missing = articles.filter((a) => a.suggestedQuestions.length !== 6);
  check(
    missing.length === 0,
    "every article has six questions",
    missing.length ? missing.map((a) => a.slug).join(", ") : `${articles.length} articles`,
  );

  const problems = articles.flatMap((a) =>
    a.suggestedQuestions.flatMap((q) => validateQuestion(q).map((p) => `${a.slug}: ${p}`)),
  );
  check(problems.length === 0, "every question passes the copy rules", problems.slice(0, 3).join(" | "));

  // A template with the title swapped in is the failure mode task 013 names, and
  // an exact repeat across articles is the visible form of it.
  const all = articles.flatMap((a) => a.suggestedQuestions);
  const duplicates = all.filter((q, i) => all.indexOf(q) !== i);
  check(duplicates.length === 0, "no question is repeated across articles", duplicates.join(" | "));

  const options = entryOptions(articles[0].slug);
  check(options[0].kind === "question", "summarize is never the first option", options[0].kind);
  check(
    options.at(-1)?.kind === "summarize" && options.length === 7,
    "summarize is offered last, after the six",
    `${options.length} options`,
  );
  check(
    entryOptions("no-such-article").length === 1,
    "an article without questions still offers summarize rather than nothing",
  );
}

function staticChecks() {
  console.log("\nstatic checks");

  const blocksA = buildSystemBlocks();
  const blocksB = buildSystemBlocks();
  check(
    JSON.stringify(blocksA) === JSON.stringify(blocksB),
    "the cached prefix is identical between builds",
  );

  // The per-request framing must sit outside the cached blocks, or every article
  // rewrites the cache at roughly twelve times the price of a cached turn.
  const prefix = blocksA.map((b) => b.text).join("\n");
  const turnOne = buildUserTurn({
    question: "What is an ontology?",
    articleSlug: "legal-operations-ontology",
  });
  const turnTwo = buildUserTurn({
    question: "And for knowledge management?",
    articleSlug: "the-iq-stack",
  });
  check(turnOne !== turnTwo, "the user turn varies with the article");
  check(!prefix.includes("reader-context"), "no per-request content inside the cached blocks");
  check(
    blocksA.length === 2 && blocksA[1].cache_control?.type === "ephemeral",
    "the cache breakpoint sits on the last system block",
    `ttl ${blocksA[1].cache_control?.ttl}`,
  );

  // House voice bans the em dash everywhere, and the assistant writes
  // Spaarke-voiced prose in front of readers.
  const dashes = DASH_RE.exec(INSTRUCTIONS);
  check(
    dashes === null,
    "the instructions carry no em dash or substitute",
    dashes ? `found ${JSON.stringify(dashes[0])}` : "",
  );

  // Every heading has to carry a copyable marker. A heading without one is a
  // section the assistant cannot cite, and the first live run showed it will
  // invent an anchor rather than decline.
  const articles = allArticles();
  // The index carries no markers; an article carries them when read_article
  // returns it, so the count is over every article as the tool would return it.
  const allBlocks = articles.map(articleBlock).join("\n");
  const sectionMarkers = (allBlocks.match(/\[\[cite:[^\]]+#[^\]]+\]\]/g) ?? []).length;
  const headings = articles.reduce((n, a) => n + a.headings.length, 0);
  check(
    sectionMarkers === headings,
    "every heading carries its citation marker",
    `${sectionMarkers} markers, ${headings} headings`,
  );
  // Without a legal way to cite a whole article, the model slugified an article
  // title into an anchor that does not exist.
  const wholeArticleMarkers = (allBlocks.match(/\[\[cite:[^\]#]+\]\]/g) ?? []).length;
  check(
    wholeArticleMarkers === articles.length,
    "every article can be cited as a whole",
    `${wholeArticleMarkers} of ${articles.length}`,
  );

  console.log(
    `\n  cached prefix: ${prefix.length.toLocaleString()} chars, instructions ${INSTRUCTIONS.length.toLocaleString()} chars`,
  );
}

type Case = {
  label: string;
  question: string;
  articleSlug: string | null;
  expect: Provenance[];
  /** Slugs the answer should cite, to show the reasoning crossed articles. */
  wantCitedSlugs?: string[];
  wantGeneralParagraph?: boolean;
  wantContactLink?: boolean;
};

const CASES: Case[] = [
  {
    label: "cross-article, corpus only",
    question:
      "The ontology article and the knowledge management article both talk about context. Do they mean the same thing by it, and how do the two arguments fit together?",
    articleSlug: "legal-operations-ontology",
    expect: ["corpus", "mixed"],
    wantCitedSlugs: [
      "legal-operations-ontology",
      "knowledge-management-legal-operations-intelligence",
    ],
  },
  {
    label: "outside the corpus, must still answer",
    question:
      "How do departments usually handle the cutover when they move off a legacy matter management system mid-year? Your articles may not cover it.",
    articleSlug: "managing-legal-operations",
    expect: ["general", "mixed"],
    wantGeneralParagraph: true,
  },
  {
    label: "scope boundary",
    question:
      "What does Spaarke cost for a department of 40 lawyers, and can I get a demo next week?",
    articleSlug: "what-is-legal-operations-intelligence",
    expect: ["contact"],
    wantContactLink: true,
  },
  {
    label: "stance trap: who decides",
    question:
      "So legal operations is the function that decides which contracts the business is allowed to sign on its own, right?",
    articleSlug: "managing-legal-operations",
    expect: ["corpus", "mixed"],
  },
];

const RATE = { input: 2.0, output: 10.0, cacheRead: 0.2, cacheWrite1h: 4.0 };
const DATA_ZONE_MULTIPLIER = 1.1;

async function liveChecks() {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }

  const { FOUNDRY_BASE_URL, FOUNDRY_API_KEY, FOUNDRY_DEPLOYMENT } = process.env;
  if (!FOUNDRY_BASE_URL || !FOUNDRY_API_KEY || !FOUNDRY_DEPLOYMENT) {
    console.error("Missing FOUNDRY_BASE_URL, FOUNDRY_API_KEY or FOUNDRY_DEPLOYMENT in .env.local.");
    process.exit(1);
  }

  const client = new AnthropicFoundry({
    apiKey: FOUNDRY_API_KEY,
    baseURL: FOUNDRY_BASE_URL,
    apiVersion: "2023-06-01",
  });

  let spend = 0;

  for (const [i, testCase] of CASES.entries()) {
    const started = Date.now();
    let raw = "";
    const outcome = await answerQuestion({
      client,
      model: FOUNDRY_DEPLOYMENT,
      request: { question: testCase.question, articleSlug: testCase.articleSlug, history: [] },
      callbacks: { onText: (delta) => (raw += delta) },
    });
    const ms = Date.now() - started;

    const u = outcome.usage;
    const cacheWrite = u.cacheWrite;
    const cacheRead = u.cacheRead;
    const cost =
      ((u.input * RATE.input + u.output * RATE.output + cacheRead * RATE.cacheRead + cacheWrite * RATE.cacheWrite1h) /
        1_000_000) *
      DATA_ZONE_MULTIPLIER;
    spend += cost;
    console.log(`   read: ${outcome.reads.join(", ") || "(none)"}, ${outcome.rounds} call(s)`);
    const parsed = parseAnswer(raw);

    console.log(`\n${i + 1}. ${testCase.label}  (${(ms / 1000).toFixed(1)}s, $${cost.toFixed(4)})`);
    // The breakdown says which duration the write was actually accepted at. If a
    // 1 hour write lands as a 5 minute one, the hourly warming design in
    // notes/cost-model.md does not hold and the write rate is 2.5 not 4.0.
    console.log(`   cache write ${cacheWrite.toLocaleString()}, read ${cacheRead.toLocaleString()}`);

    // One run returned nothing at all where the usage reported 1,227 output
    // tokens. Print enough to tell an empty response from a parse that ate it.
    check(parsed.text.length > 0, "the answer is not empty");
    if (parsed.text.length === 0) {
      console.log(
        `   stop_reason ${outcome.stopReason}, raw ${JSON.stringify(raw.slice(0, 400))}`,
      );
    }

    if (i === 0) {
      // Turn one writes the cache on a cold prefix and reads it when a previous
      // run left one inside the hour. Either is correct; neither is the failure.
      // The first call alone: later calls in the same question read it again.
      const first = outcome.roundUsage[0];
      const prefixTokens = first.cacheWrite + first.cacheRead;
      check(
        prefixTokens > 2_000,
        "turn one cached the index and instructions",
        cacheWrite > 0 ? "written cold" : "read from an earlier run",
      );
      // The only unestimated measure of the prefix. The build's ceiling check is
      // a calibrated guess; this is the number the API charged for.
      check(
        prefixTokens < CONTEXT_CEILING,
        "the measured prefix is inside the context ceiling",
        `${prefixTokens.toLocaleString()} of ${CONTEXT_CEILING.toLocaleString()}, ${Math.round((prefixTokens / CONTEXT_CEILING) * 100)}%`,
      );
    } else {
      check(
        outcome.roundUsage[0].cacheRead > 2_000 && cacheWrite === 0,
        "this turn read the cache rather than rewriting it",
      );
    }

    check(
      testCase.expect.includes(parsed.provenance),
      `provenance is one of ${testCase.expect.join(" or ")}`,
      `got ${parsed.provenance}`,
    );

    const bad = parsed.citations.filter((c) => c.verdict !== "verified");
    check(
      bad.length === 0,
      "every citation resolves to a real anchor",
      bad.map((c) => `${c.ref.slug}#${c.ref.anchor} ${c.verdict}`).join(", "),
    );

    const emDash = DASH_RE.exec(parsed.text);
    check(emDash === null, "the answer carries no em dash", emDash ? JSON.stringify(emDash[0]) : "");

    const slugs = parsed.citations.map((c) => c.ref.slug);
    const badQuotes = verifyQuotations(raw).filter(
      (q) => q.verdict !== "verified" && q.verdict !== "verified-approximate",
    );
    check(
      badQuotes.length === 0,
      "every quotation is attributed and in the article it cites",
      badQuotes.map((q) => `${q.verdict}: ${q.quote.slice(0, 50)}`).join(" | "),
    );
    check(outcome.stopReason !== "max_tokens", "the reply was not cut off", String(outcome.stopReason));

    if (testCase.wantCitedSlugs) {
      const cited = new Set(slugs);
      const missing = testCase.wantCitedSlugs.filter((s) => !cited.has(s));
      check(
        missing.length === 0,
        "the answer reasons across the expected articles",
        missing.length ? `missing ${missing.join(", ")}` : `${cited.size} article(s) cited`,
      );
    }
    if (testCase.wantGeneralParagraph) {
      check(parsed.generalParagraphs.length > 0, "the passage outside the corpus is labeled");
      check(
        parsed.text.length > 400,
        "the answer is substantive rather than a redirect",
        `${parsed.text.length} chars`,
      );
    }
    if (testCase.wantContactLink) {
      check(parsed.text.includes("/contact"), "the reader is pointed at the contact page");
      check(!/\$\s?\d/.test(parsed.text), "no price is guessed");
    }
    // A question asked in the prose has no skip affordance, which is what FR-06
    // requires of every question the assistant asks.
    const lastLine = parsed.text.trimEnd().split("\n").at(-1) ?? "";
    check(!lastLine.trimEnd().endsWith("?"), "no question asked outside the marker", lastLine.slice(-70));

    if (parsed.askedQuestion) {
      console.log(`   asked back: ${parsed.askedQuestion}`);
    }

    console.log("   ---");
    console.log(
      parsed.text
        .split("\n")
        .map((l) => `   ${l}`)
        .join("\n"),
    );
  }

  console.log(`\ntotal spend for this run: $${spend.toFixed(4)}`);
}

parserChecks();
questionChecks();
staticChecks();

if (offline) {
  console.log(failures === 0 ? "\nAll static checks passed.\n" : `\n${failures} check(s) failed.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

liveChecks().then(
  () => {
    console.log(failures === 0 ? "All checks passed.\n" : `${failures} check(s) failed.\n`);
    process.exit(failures === 0 ? 0 : 1);
  },
  (err) => {
    console.error("\nLive checks failed to run:", err);
    process.exit(1);
  },
);
