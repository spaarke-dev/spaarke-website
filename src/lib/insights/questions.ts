import { articleBySlug } from "@/lib/corpus";

/**
 * The entry card's suggested questions.
 *
 * The six questions are generated once by
 * `scripts/generate-suggested-questions.ts`, reviewed by hand, and committed as
 * data. Nothing here calls a model, because a reader who opens the console has
 * not asked anything yet and should not cost anything.
 *
 * Ordering is enforced here rather than left to the component. Summarize is
 * offered after the questions, always, because an entry card that leads with summarize is a
 * machine for teaching readers not to read the article (spec FR-04).
 */

/** Relative to the repository root, for the generator and the manifest build. */
export const QUESTIONS_FILE = "content/insights/suggested-questions.json";

export const SUMMARIZE_LABEL = "Summarize this article, with links to the sections";

export type EntryOption =
  | { kind: "question"; text: string }
  | { kind: "summarize"; text: string };

/**
 * What the entry card offers, in the order it offers it. An article with no
 * generated questions yields summarize alone rather than blocking: a missing
 * nicety must not stop an article from publishing, and the console renders no
 * chips when there are none to render.
 */
export function entryOptions(slug: string): EntryOption[] {
  const article = articleBySlug(slug);
  const questions = article?.suggestedQuestions ?? [];
  return [
    ...questions.map((text) => ({ kind: "question" as const, text })),
    { kind: "summarize" as const, text: SUMMARIZE_LABEL },
  ];
}

/**
 * What the console offers on the library page, where there is no article to
 * extend.
 *
 * Written rather than generated, and deliberately cross-corpus: the library
 * surface exists because a question can reach all twenty-four pieces at once, so
 * an entry question that only one article answers wastes the surface. They are
 * held to the same bar as the generated ones, which `check-insights-prompt`
 * asserts rather than trusting.
 *
 * Six of them, like the generated ones, because the console shows three and draws
 * them fresh each load. Three would have made the library card the one place that
 * never changed.
 *
 * There is no summarize option here. Summarizing twenty-four articles produces
 * the table of contents the page already is.
 */
export function libraryOptions(): EntryOption[] {
  return [
    {
      kind: "question",
      text: "What is legal operations intelligence, and how is it different from spend analytics?",
    },
    {
      kind: "question",
      text: "Where should a department start if its matter data sits in four systems?",
    },
    {
      kind: "question",
      text: "What do these articles argue that a general counsel would disagree with?",
    },
    {
      kind: "question",
      text: "We have no legal operations function yet. What do these articles say to do first?",
    },
    {
      kind: "question",
      text: "Which of these articles disagree with each other, and on what?",
    },
    {
      kind: "question",
      text: "What does Spaarke think AI cannot be trusted to do in a legal department?",
    },
  ];
}

/**
 * What the console offers on the Platform page (owner, 2026-12-03). Written,
 * like the library's, and aimed at the questions a buyer has on that page:
 * how the platform works with what they already run.
 */
export function platformOptions(): EntryOption[] {
  return [
    { kind: "question", text: "How does Spaarke connect matter, document, email and spend data into one model?" },
    { kind: "question", text: "What is the legal operations ontology, and why does the platform need one?" },
    { kind: "question", text: "How does Spaarke work with Copilot, ChatGPT, Claude or our own agents?" },
    { kind: "question", text: "Where does our data live in a Spaarke deployment, and who controls it?" },
    { kind: "question", text: "What does it take to roll out the platform alongside the systems we already run?" },
    { kind: "question", text: "What is Legal IQ, and what can it do that a search tool cannot?" },
  ];
}

/** What the console offers on the Managed Operations page (/services). */
export function servicesOptions(): EntryOption[] {
  return [
    { kind: "question", text: "What is Managed Legal Operations, and how is it different from legal managed services?" },
    { kind: "question", text: "What does the MSO run for us, and what stays with our lawyers?" },
    { kind: "question", text: "How do we choose between the platform on its own and Managed Legal Operations?" },
    { kind: "question", text: "How does Managed Legal Operations work for a law firm compared with a legal department?" },
    { kind: "question", text: "What do the member firms in the network do in Managed Legal Operations?" },
    { kind: "question", text: "What changes in the first months after a legal team moves to Managed Legal Operations?" },
  ];
}

/**
 * What the console offers on every other page (owner, 2026-12-03), from the
 * site-wide Ask Spaarke in the root layout. A general mix, since the reader
 * could be anywhere: what Spaarke is, the two ways to buy, data and AI.
 */
export function siteOptions(): EntryOption[] {
  return [
    { kind: "question", text: "What does Spaarke do, and who is it built for?" },
    { kind: "question", text: "What is Managed Legal Operations, and how is it different from legal managed services?" },
    { kind: "question", text: "How do we choose between the platform on its own and Managed Legal Operations?" },
    { kind: "question", text: "What is legal operations intelligence, and how is it different from spend analytics?" },
    { kind: "question", text: "Where does our data live with Spaarke, and who controls it?" },
    { kind: "question", text: "How does Spaarke work with Copilot, ChatGPT, Claude or our own agents?" },
  ];
}

const MIN_WORDS = 6;
const MAX_WORDS = 24;

/**
 * The rules a generated question has to pass before it is written to disk. Same
 * dash rules as scripts/voice-lint.mjs, since this is reader-facing copy.
 */
export function validateQuestion(question: string): string[] {
  const problems: string[] = [];
  const words = question.trim().split(/\s+/).length;

  if (!question.trim().endsWith("?")) problems.push("not a question");
  if (words < MIN_WORDS) problems.push(`too short at ${words} words`);
  if (words > MAX_WORDS) problems.push(`too long at ${words} words`);
  if (/—|[ ]–[ ]|(?<=[A-Za-z0-9])[ ]--[ ]|(?<=[A-Za-z0-9,)])[ ]-[ ](?=[A-Za-z0-9(])/.test(question)) {
    problems.push("contains a dash");
  }
  if (/\b(summar|overview|key takeaways|tl;?dr)/i.test(question)) {
    problems.push("asks for a summary, which the summarize option already offers");
  }
  if (/\b(unpack|deep[- ]?dive|leverage|synerg|at a high level|holistic)/i.test(question)) {
    problems.push("consultant filler");
  }
  return problems;
}
