// Export the series drafts to .docx for review in Word, with the hero and the
// exhibits embedded as images. Word is the review surface: track changes and
// comments survive the round trip, and the marked-up file reads straight back.
//
//   node scripts/export-drafts-to-docx.mjs              # Legal Operations Intelligence
//   node scripts/export-drafts-to-docx.mjs imperative   # The Imperative to Transform
//
// Output: review/<n>-<slug>.docx  (the review folder is git ignored)
// Requires pandoc on PATH and sharp from the project's dependencies.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import matter from "gray-matter";
import sharp from "sharp";

const A = "content-platform/articles/";
const REVIEW = "review";
const TMP = "review/.assets";

const SLUGS = [
  "managing-legal-operations",
  "building-the-legal-operations-intelligence-platform",
  "legal-operations-ontology",
  "from-spend-analytics-to-legal-operations-intelligence",
  "knowledge-management-legal-operations-intelligence",
];

const IMPERATIVE = [
  "2026-12-11-building-a-technology-led-legal-practice",
  "2026-12-18-from-human-capital-to-operating-capability",
  "2026-12-22-the-imperative-to-transform-ip-law",
  "2026-12-25-the-capability-dividend",
  "2027-01-01-financing-the-transformation",
];

const SERIES = {
  loi: {
    label: "Legal Operations Intelligence series",
    hero: "hero.svg",
    items: SLUGS.map((slug) => ({ slug, file: A + slug + "/draft.mdx" })),
  },
  imperative: {
    label: "The Imperative to Transform series",
    hero: "hero-v2.svg",
    items: IMPERATIVE.map((f) => ({
      slug: f.replace(/^\d{4}-\d{2}-\d{2}-/, ""),
      file: `content/blog/${f}.mdx`,
    })),
  },
};
const series = SERIES[process.argv[2] || "loi"];
if (!series) throw new Error(`Unknown series; use one of: ${Object.keys(SERIES).join(", ")}`);

mkdirSync(REVIEW, { recursive: true });
mkdirSync(TMP, { recursive: true });

// Word will not place an SVG, so each figure is rasterised once at print width.
async function png(svgPath, outPath, width) {
  await sharp(Buffer.from(readFileSync(svgPath))).resize(width).png().toFile(outPath);
  return outPath;
}

let n = 0;
for (const { slug, file } of series.items) {
  n++;
  const { data, content } = matter(readFileSync(file, "utf8"));
  const words = content.split(/\s+/).filter(Boolean).length;

  const heroSrc = `public/articles/${slug}/${series.hero}`;
  const heroPng = await png(heroSrc, `${TMP}/${slug}-hero.png`, 1400);

  let body = content;

  // Drop the JSX comment placeholder, which is not prose.
  body = body.replace(/\{\/\*[\s\S]*?\*\/\}\s*/g, "");

  // Replace each figure with an image Word can show, plus its caption.
  const figRe = /<figure>\s*<img src="([^"]+)" alt="([^"]*)" \/>\s*<figcaption>([\s\S]*?)<\/figcaption>\s*<\/figure>/g;
  const figs = [...body.matchAll(figRe)];
  for (const f of figs) {
    const [whole, src, , cap] = f;
    const rel = src.replace(/^\//, "public/");
    const outName = `${TMP}/${src.split("/").slice(-2).join("-").replace(".svg", "")}.png`;
    await png(rel, outName, 1500);
    const abs = outName.replace(/\\/g, "/");
    body = body.replace(
      whole,
      `\n![${cap.trim()}](${abs})\n\n*${cap.trim()}*\n`
    );
  }

  // A table exhibit: keep the markdown table and set the caption under it.
  body = body.replace(
    /<figure>\s*\n([\s\S]*?)\n\s*<figcaption>([\s\S]*?)<\/figcaption>\s*<\/figure>/g,
    (_, table, cap) => `\n${table.trim()}\n\n*${cap.trim()}*\n`
  );

  const takeaways = (data.keyTakeaways || [])
    .map((t) => `- ${t}`)
    .join("\n");

  const md = `---
title: "${String(data.title).replace(/"/g, "'")}"
---

# ${data.title}

*Article ${n} of ${series.items.length}, ${series.label}. Display date ${data.date}. About ${words.toLocaleString()} words.*

*This file is for review. Use Word's track changes and comments; the marked-up file reads straight back into the draft. The source of truth stays \`${file}\`.*

![Hero](${heroPng.replace(/\\/g, "/")})

**Description (search result, ${String(data.description).length} characters):** ${data.description}

**Summary (article card):** ${data.summary}

**Key takeaways**

${takeaways}

---

${body.trim()}
`;

  const mdPath = `${TMP}/${slug}.md`;
  writeFileSync(mdPath, md);

  const docx = `${REVIEW}/${n}-${slug}.docx`;
  execFileSync(
    "pandoc",
    [mdPath, "-f", "markdown+raw_html", "-o", docx, "--standalone", "--toc", "--toc-depth=2"],
    { stdio: "pipe" }
  );
  console.log(`${docx}  (${words.toLocaleString()} words, ${figs.length} exhibit${figs.length === 1 ? "" : "s"})`);
}

rmSync(`${TMP}`, { recursive: true, force: true });
console.log(`\nOpen the files in ${REVIEW}/ in Word. Track changes and comments both round trip.`);
