// Tile article heroes at the size the index renders them.
//
// Full-size review lies: heroes look varied at 1600x900 and identical as
// 128px thumbnails. The index crops square (preserveAspectRatio slice), so
// this crops square too, and puts them side by side on the index's own
// near-white card background.
//
//   node scripts/hero-contact-sheet.mjs [px] [out.png] [all]
//
// Each tile is the hero the post's frontmatter names (heroImage). With "all",
// every post is tiled, newest first (the order of the /why-spaarke index),
// in rows of eight; without it, the Legal Operations Intelligence series.
import sharp from "sharp";
import { readdirSync, readFileSync } from "node:fs";

const PX = Number(process.argv[2] || 128);
const OUT = process.argv[3] || "review/.assets/hero-contact-sheet.png";
const ALL = process.argv[4] === "all";
const SERIES = [
  "managing-legal-operations",
  "building-the-legal-operations-intelligence-platform",
  "legal-operations-ontology",
  "from-spend-analytics-to-legal-operations-intelligence",
  "knowledge-management-legal-operations-intelligence",
];

// slug -> { date, hero } from the blog frontmatter
const posts = new Map();
for (const f of readdirSync("content/blog")) {
  if (!f.endsWith(".mdx")) continue;
  const src = readFileSync(`content/blog/${f}`, "utf8");
  const hero = src.match(/^heroImage:\s*"(\/articles\/([^/]+)\/[^"]+)"/m);
  if (!hero || /^draft:\s*true/m.test(src)) continue;
  posts.set(hero[2], { date: f.slice(0, 10), hero: `public${hero[1]}` });
}

const SLUGS = ALL ? [...posts.keys()].sort((a, b) => posts.get(b).date.localeCompare(posts.get(a).date)) : SERIES;
const COLS = ALL ? 8 : SLUGS.length;
const PAD = Math.round(PX * 0.18);
const tiles = [];
for (const [i, slug] of SLUGS.entries()) {
  const buf = await sharp(posts.get(slug).hero, { density: 300 })
    .resize(PX, PX, { fit: "cover", position: "centre" })
    .png()
    .toBuffer();
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  tiles.push({ input: buf, top: PAD + r * (PX + PAD), left: PAD + c * (PX + PAD) });
}

const rows = Math.ceil(SLUGS.length / COLS);
const W = PAD + COLS * (PX + PAD);
const H = PAD + rows * (PX + PAD);
await sharp({ create: { width: W, height: H, channels: 3, background: "#F7F7F8" } })
  .composite(tiles)
  .png()
  .toFile(OUT);
console.log(`${SLUGS.length} heroes at ${PX}px -> ${OUT}  (${W}x${H})`);
