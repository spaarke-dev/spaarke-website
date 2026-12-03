/**
 * Offline checks for the email footer (src/lib/email-footer.ts).
 *
 *   npm run email-footer:check
 */
const { buildEmailFooter, cleanQuestions, cleanSrc } = await import("@/lib/email-footer");

let failed = 0;
function check(ok: boolean, name: string, detail?: string) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `\n      ${detail}`}`);
  if (!ok) failed += 1;
}

const site = "https://www.spaarke.com";
const footer = buildEmailFooter({ site });
const hrefs = [...footer.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));

check(hrefs.length === 7, "three questions, your own question, two assistants and the /ask page", String(hrefs.length));
check(hrefs.every((h) => h.startsWith(`${site}/ask`)), "every link is absolute and goes through /ask", hrefs.join("\n      "));
check(
  hrefs.filter((h) => h.includes("/ask/")).every((h) => new URL(h).searchParams.get("src") === "email"),
  "every counted link carries src=email by default",
);
const firstQ = new URL(hrefs[0]).searchParams.get("q");
check(firstQ === "What is Legal Operations Intelligence, and why now?", "a question link carries the question", firstQ ?? "none");
check(!/<img|<style|<script|class=/.test(footer.html), "no images, stylesheets, scripts or classes");
check(!/[—–]/.test(footer.html + footer.text), "no em or en dashes");
check(footer.text.includes(`${site}/ask/claude?src=email`), "the plain text carries the links");

const coded = buildEmailFooter({ site, src: "  ab12-CD!? " });
check(coded.html.includes("src=ab12-CD") && !coded.html.includes("src=email"), "a member code replaces the place, cleaned");
check(cleanSrc("") === "email" && cleanSrc("<x>") === "x", "an empty or odd code falls back or is cleaned");

const custom = buildEmailFooter({ site, questions: ["Is <b>this</b> & that safe?", " ", "Is <b>this</b> & that safe?"] });
check(custom.html.includes("Is &lt;b&gt;this&lt;/b&gt; &amp; that safe?"), "question text is escaped");
check((custom.html.match(/&#8594;/g) ?? []).length === 1, "blank and repeated questions are dropped");
check(cleanQuestions(["a", "b", "c", "d"]).length === 3, "at most three questions");
const none = buildEmailFooter({ site, questions: [] });
check(none.html.includes("Ask your own question") && !none.html.includes("&#8594;"), "with no questions, the card keeps its button");

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nAll email footer checks pass");
