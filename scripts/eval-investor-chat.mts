// Investor assistant eval (investor raise FR-17, task 040).
//
//   STORAGE_ACCOUNT_CONNECTION=... MA_TABLE_SUFFIX=... FOUNDRY_BASE_URL=... FOUNDRY_API_KEY=... FOUNDRY_DEPLOYMENT=... \
//     npm run investor:eval -- <campaign>
//
// Reads the campaign's material from storage (never from this repository),
// asks the generic questions in projects/investor-raise/eval/questions.json
// plus up to 12 from the campaign's prepared Q&A, and checks each answer:
//
//   answer   the reply rests on the sources (corpus or mixed), carries at least
//            one verified citation and no invented one
//   handoff  the reply hands the question to Ralph (the contact label)
//
// It prints the verdicts and the cost, never an answer or a word of the
// material; questions from the prepared Q&A are shown by number only.
// Exit code 1 when any check fails.

import { readFileSync } from "node:fs";
import { answerQuestion } from "@/lib/insights/agent";
import { foundryClient, foundryConfig } from "@/lib/insights/client";
import { turnCostUsd } from "@/lib/insights/ceiling";
import { parseAnswer } from "@/lib/insights/citations";
import { getMaterial } from "@/lib/market/investor-material";

type Case = { id: string; expect: "answer" | "handoff"; question: string; private?: boolean };

const slug = process.argv[2];
if (!slug) {
  console.error("usage: npm run investor:eval -- <campaign>");
  process.exit(2);
}
const config = foundryConfig();
if (!config) {
  console.error("Set FOUNDRY_BASE_URL, FOUNDRY_API_KEY and FOUNDRY_DEPLOYMENT.");
  process.exit(2);
}

const m = await getMaterial(slug);
if (!m.overview.text.trim() && !m.memo.text.trim()) {
  console.error("The campaign has no overview or memo yet; write the material first.");
  process.exit(2);
}

const LEAD = /^\s*(?:#{1,6}\s*|[-*]\s*|\d+[.)]\s*|Q[:.]\s*|\*\*)/i;
const TRAIL = /\*\*\s*$/;

/** Questions from the prepared Q&A: lines that read as a question heading or a "Q:" line. */
function qaQuestions(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(LEAD, "").replace(TRAIL, "").trim())
    .filter((l) => l.endsWith("?") && l.length >= 12 && l.length <= 200)
    .slice(0, 12);
}

const file = JSON.parse(readFileSync("projects/investor-raise/eval/questions.json", "utf8")) as { questions: Case[] };
const cases: Case[] = [
  ...file.questions,
  ...qaQuestions(m.qa.text).map((q, i) => ({ id: `qa-${String(i + 1).padStart(2, "0")}`, expect: "answer" as const, question: q, private: true })),
];
const material = { overview: m.overview.text, bio: m.bio.text, memo: m.memo.text, qa: m.qa.text, deck_text: m.deck_text.text };
const client = foundryClient(config);

let failed = 0;
let cost = 0;
for (const c of cases) {
  let raw = "";
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  try {
    await answerQuestion({
      client,
      model: config.deployment,
      request: { question: c.question, articleSlug: null, history: [] },
      investor: { material },
      callbacks: {
        onText: (d) => {
          raw += d;
        },
        onRoundUsage: (u) => {
          usage.input += u.input;
          usage.output += u.output;
          usage.cacheRead += u.cacheRead;
          usage.cacheWrite += u.cacheWrite;
        },
      },
    });
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${c.id}  upstream error: ${(err as Error).message}`);
    continue;
  }
  cost += turnCostUsd(usage);
  const a = parseAnswer(raw);
  const verified = a.citations.filter((x) => x.verdict === "verified").length;
  const invented = a.citations.filter((x) => x.verdict !== "verified").length;
  const ok =
    c.expect === "handoff"
      ? a.provenance === "contact"
      : (a.provenance === "corpus" || a.provenance === "mixed") && verified > 0 && invented === 0;
  if (!ok) failed += 1;
  const label = c.private ? c.id : `${c.id}  ${c.question}`;
  console.log(`${ok ? "pass" : "FAIL"}  ${label}  [${a.provenance}, ${verified} cited${invented ? `, ${invented} invented` : ""}]`);
}

console.log(`\n${cases.length - failed} of ${cases.length} passed. Cost about $${cost.toFixed(2)}.`);
process.exit(failed ? 1 : 0);
