import { askLink, LIBRARY_QUESTIONS, libraryLink, type AskProvider } from "@/lib/ask-ai";

/**
 * The "Questions about Spaarke?" footer for outgoing email: two cards that link
 * out. One asks the Spaarke library on spaarke.com, with a few questions ready
 * to click. The other opens the reader's own Claude or ChatGPT with the
 * briefing prompt (see src/lib/ask-ai.ts).
 *
 * It is pasted into Outlook as a signature or at the end of a campaign email,
 * so it follows the same rules as the meeting emails (src/lib/meet/emails.ts):
 *
 * - Tables and inline styles only. Outlook desktop renders with Word, which
 *   ignores most CSS, stylesheets and media queries.
 * - No images. Most clients block them until the reader allows it, and a
 *   footer made of blocked images is a column of empty boxes.
 * - One column. Side-by-side cards need media queries to stack on a phone,
 *   and Outlook drops those.
 *
 * Every link is absolute and goes through /ask/library or /ask/<provider>, so
 * the click is counted. `src` says where it was clicked: "email" for a
 * general signature, or a campaign member's code, which ties the click to that
 * member in the admin area. Gemini is left out: it has no documented way to
 * prefill a prompt, and an email cannot copy one to the clipboard the way the
 * /ask page does, so the footer points to /ask for it.
 *
 * Pure, so the admin page's client component builds the preview with it.
 */

export type FooterOptions = {
  /** The site's origin, without a trailing slash: siteUrl() on the server. */
  site: string;
  /** Where the link is used, or a member code. Cleaned the way the routes clean it. */
  src?: string;
  /** The questions offered in the library card; at most three are used. */
  questions?: readonly string[];
};

export type BuiltFooter = { html: string; text: string };

export const FOOTER_PROVIDERS: readonly AskProvider[] = ["claude", "chatgpt"];
export const FOOTER_QUESTIONS_MAX = 3;
export const FOOTER_QUESTION_MAX_CHARS = 120;

const COLORS = {
  card: "#ffffff",
  tint: "#f4f6fd",
  text: "#0a0a0a",
  mid: "#4a4a48",
  low: "#6b6b68",
  line: "#e4e4e0",
  blue: "#4060DC",
};
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

/** The same cleaning /ask/library and /ask/<provider> apply, so the preview shows what is counted. */
export function cleanSrc(value: string | undefined): string {
  const s = (value ?? "").trim().slice(0, 32).replace(/[^\w-]/g, "");
  return s || "email";
}

/** Trims, drops blanks and duplicates, and keeps at most three. */
export function cleanQuestions(questions: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (const q of questions ?? LIBRARY_QUESTIONS) {
    const t = q.replace(/\s+/g, " ").trim().slice(0, FOOTER_QUESTION_MAX_CHARS);
    if (t && !out.includes(t)) out.push(t);
    if (out.length === FOOTER_QUESTIONS_MAX) break;
  }
  return out;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PROVIDER_LABEL: Record<AskProvider, string> = { claude: "Ask Claude", chatgpt: "Ask ChatGPT", gemini: "Ask Gemini" };

export function buildEmailFooter(options: FooterOptions): BuiltFooter {
  const site = options.site.replace(/\/$/, "");
  const src = cleanSrc(options.src);
  const questions = cleanQuestions(options.questions);
  const ownQuestion = `${site}${libraryLink(src)}`;
  const askPage = `${site}/ask`;
  const askHost = askPage.replace(/^https?:\/\/(www\.)?/, "");

  const eyebrow = (label: string) =>
    `<div style="font-family:${FONT};font-size:11px;line-height:16px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:${COLORS.blue};">${esc(label)}</div>`;
  const lede = (text: string) =>
    `<div style="font-family:${FONT};font-size:13px;line-height:19px;color:${COLORS.mid};padding-top:4px;">${esc(text)}</div>`;
  // A link styled as a button. Padding sits on the cell, which Outlook honors,
  // and the link inside carries its own color, which Outlook needs as well.
  const button = (href: string, label: string, filled: boolean) =>
    `<td style="padding:0 8px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${filled ? COLORS.blue : COLORS.card}" style="background-color:${filled ? COLORS.blue : COLORS.card};border:1px solid ${COLORS.blue};border-radius:6px;padding:7px 14px;"><a href="${esc(href)}" style="font-family:${FONT};font-size:13px;line-height:18px;font-weight:600;color:${filled ? "#ffffff" : COLORS.blue};text-decoration:none;">${esc(label)}</a></td></tr></table></td>`;
  const card = (body: string, tinted: boolean) =>
    `<tr><td style="padding:0 0 10px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td bgcolor="${tinted ? COLORS.tint : COLORS.card}" style="background-color:${tinted ? COLORS.tint : COLORS.card};border:1px solid ${COLORS.line};border-left:3px solid ${COLORS.blue};border-radius:8px;padding:14px 16px;">${body}</td></tr></table></td></tr>`;

  const questionRows = questions
    .map(
      (q) =>
        `<tr><td valign="top" style="font-family:${FONT};font-size:14px;line-height:20px;color:${COLORS.blue};padding:3px 8px 3px 0;">&#8594;</td><td style="font-family:${FONT};font-size:14px;line-height:20px;padding:3px 0;"><a href="${esc(`${site}${libraryLink(src, q)}`)}" style="color:${COLORS.text};text-decoration:underline;">${esc(q)}</a></td></tr>`,
    )
    .join("");

  const library = card(
    [
      eyebrow("Ask the Spaarke library"),
      lede("Answers from our published articles, with sources. Pick a question or ask your own."),
      questionRows
        ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;">${questionRows}</table>`
        : "",
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;"><tr>${button(ownQuestion, "Ask your own question", true)}</tr></table>`,
    ].join(""),
    true,
  );

  const ownAi = card(
    [
      eyebrow("Or brief your own AI"),
      lede("One click opens your assistant with a prompt that reads what Spaarke has published, so the answers come from us."),
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;"><tr>${FOOTER_PROVIDERS.map((p) =>
        button(`${site}${askLink(p, src)}`, PROVIDER_LABEL[p], false),
      ).join("")}</tr></table>`,
      `<div style="font-family:${FONT};font-size:12px;line-height:18px;color:${COLORS.low};padding-top:10px;">Gemini and more at <a href="${esc(askPage)}" style="color:${COLORS.low};text-decoration:underline;">${esc(askHost)}</a></div>`,
    ].join(""),
    false,
  );

  const html = [
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border-collapse:collapse;">`,
    `<tr><td style="padding:0 0 10px 0;font-family:${FONT};font-size:15px;line-height:22px;font-weight:600;color:${COLORS.text};">Questions about Spaarke?</td></tr>`,
    library,
    ownAi,
    `</table>`,
  ].join("");

  const text = [
    "Questions about Spaarke?",
    "",
    "Ask the Spaarke library: answers from our published articles, with sources.",
    ...questions.map((q) => `- ${q}\n  ${site}${libraryLink(src, q)}`),
    `- Ask your own question: ${ownQuestion}`,
    "",
    "Or brief your own AI: one click opens your assistant with a prompt that reads what Spaarke has published.",
    ...FOOTER_PROVIDERS.map((p) => `- ${PROVIDER_LABEL[p]}: ${site}${askLink(p, src)}`),
    `- Gemini and more: ${askPage}`,
  ].join("\n");

  return { html, text };
}
