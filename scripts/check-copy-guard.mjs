// Copy guard: fails the build when site page copy says "captive" or "80%",
// promises Spaarke funding or free upgrades, or offers member equity.
//
// Scans the site's own copy: src/content/**, src/app/** and src/components/**
// (TypeScript and TSX). Published articles (content/blog) are not scanned.
// Comments are ignored, and so are styling values: CSS functions such as
// gradients and rgba(), Tailwind arbitrary values like w-[80%], and literals
// that hold nothing but percentages ("80%", "30% 50%").
//
// Run: `node scripts/check-copy-guard.mjs` (also runs first in `npm run build`).
// Pass file or folder paths to scan only those.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["src/content", "src/app", "src/components"];
const EXT = /\.(ts|tsx|mts|js|jsx|mjs)$/;
const SKIP = /\.test\.[jt]sx?$/;

const RULES = [
  { name: "captive", re: /captive/gi },
  { name: "80%", re: /(?<![\d.])80\s?(%|percent\b)/gi },
  // Owner, 2026-12-08 (website strategy revision): no unapproved funding or
  // upgrade commitments, and no member equity on the public site. Use
  // TRANSITION_TERMS from src/content/mlo instead.
  { name: "funding commitment", re: /funded by spaarke|spaarke funds|no upfront investment|no extra charge|no capital (?:invested|from)/gi },
  { name: "member equity", re: /member equity|equity in spaarke|stake in the platform/gi },
];

function walk(p, out) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const e of readdirSync(p)) if (e !== "node_modules") walk(join(p, e), out);
  } else if (EXT.test(p) && !SKIP.test(p)) out.push(p);
  return out;
}

/** Blank out comments, keeping line breaks so line numbers still match. */
function stripComments(src) {
  let out = "";
  let i = 0;
  let quote = null; // ', ", `
  const blank = (s) => s.replace(/[^\n]/g, " ");
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") {
        out += n ?? "";
        i += 2;
        continue;
      }
      if (c === quote || (c === "\n" && quote !== "`")) quote = null;
      i++;
      continue;
    }
    if (c === "/" && n === "/") {
      const end = src.indexOf("\n", i);
      const stop = end === -1 ? src.length : end;
      out += blank(src.slice(i, stop));
      i = stop;
      continue;
    }
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end === -1 ? src.length : end + 2;
      out += blank(src.slice(i, stop));
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    out += c;
    i++;
  }
  return out;
}

const CSS_FN = /\b(?:radial-gradient|linear-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|rgba?|hsla?|calc|clamp|min|max|translate[XYZ3d]*|scale[XYZ3d]*|ellipse|circle|inset|polygon|color-mix)\([^()]*\)/g;
const TW_ARBITRARY = /[\w:-]*\[[^\]\s]*%[^\]\s]*\]/g;
const PCT_ONLY = /(["'`])\s*(?:-?[\d.]+%\s*)+\1/g;

/** Blank out styling values, keeping line breaks. */
function stripStyling(src) {
  const blank = (s) => s.replace(/[^\n]/g, " ");
  let prev;
  let s = src;
  do {
    prev = s;
    s = s.replace(CSS_FN, blank);
  } while (s !== prev);
  return s.replace(TW_ARBITRARY, blank).replace(PCT_ONLY, blank);
}

export function scan(text) {
  const clean = stripStyling(stripComments(text));
  const hits = [];
  for (const rule of RULES) {
    for (const m of clean.matchAll(rule.re)) {
      const line = clean.slice(0, m.index).split("\n").length;
      hits.push({ rule: rule.name, line, text: text.split("\n")[line - 1].trim().slice(0, 140) });
    }
  }
  return hits;
}

const args = process.argv.slice(2);
const files = (args.length ? args : ROOTS).flatMap((p) => walk(p, []));
let count = 0;
for (const f of files) {
  for (const h of scan(readFileSync(f, "utf8"))) {
    count++;
    console.error(`${relative(process.cwd(), f)}:${h.line}  "${h.rule}" in site copy: ${h.text}`);
  }
}
if (count) {
  console.error(
    `\nCopy guard: ${count} hit(s). Site copy must not say "captive", use the 80% figure, promise Spaarke funding or free upgrades, or offer member equity.`,
  );
  process.exit(1);
}
console.log(`Copy guard: ${files.length} files clean.`);
