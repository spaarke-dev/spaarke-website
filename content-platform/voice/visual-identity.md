# Visual identity: heroes and exhibits for Spaarke pieces

The visual constitution. Read once per session before drawing a hero
or an exhibit. Pairs with `style-guide.md` (voice) and
`brand-positioning.md` (argument). The hero is the visual answer to
the same question the headline answers: what is this piece about, in
one image, before the reader scrolls.

Every article hero is **cut paper in the AI-gradient palette**. Every
exhibit inside an article is a **light diagram** in the site's
interface blues. Both are drawn as SVG by Claude Code from scripts in
the repo, never by an image generator.

---

## 1. The look

Layered paper shapes with soft drop shadows and a fine paper grain on
a warm off-white canvas. One concept per article, abstract rather than
literal: a shape may suggest an idea (an archway, a keyhole, a stack
of sheets, a sun over fields), but there is no scene and no story.
One focal piece carries the full AI gradient; everything else is
quieter paper around it.

Four contrasts, in the same spirit as the voice contrasts in the style
guide:

- **Paper, not glow.** Depth comes from layering and shadow, the way
  cut card sits on a table. Not neon, light streaks, particles or
  holographic panels.
- **Abstract, not literal.** The image stands for the concept. An
  article on AI does not show a robot hand; an article on documents
  does not show a stack of folders.
- **One focal piece, not a collage.** A single shape in the AI
  gradient, with generous space around it. The eye should know where
  to land at thumbnail size.
- **Calm, not busy.** Few shapes, large forms, clear silhouettes. If a
  hero needs explaining, it is a diagram, and diagrams are exhibits.

## 2. Color

The palette is the product's AI mark (`src/components/ProductChrome.tsx`),
so the articles and the product read as one brand.

| Role | Colors |
|---|---|
| Canvas | warm off-white, `#FAFAF8` at the top to `#EEEEE9` at the bottom, with a fine grain over everything |
| Cyan paper | cyan `#36BDF7`, light `#BFE8FD`, pale `#EAF7FE` |
| Violet paper | violet `#7B5BFF`, light `#C4B8FF`, pale `#EEEAFF` |
| White paper | `#FFFFFF` |
| Weight | navy `#1A1E2A`, for a base or a dark mass that grounds the picture |
| Focal piece | the AI gradient: cyan to violet to magenta `#FF4DCB` to orange `#FF8A1F` |
| Glow | a soft radial behind the focal piece, magenta to violet at low opacity |
| Lines | fine solid violet at about 45% opacity |

Rules that keep it disciplined:

- **Exactly one focal piece per hero** carries the AI gradient.
- **Magenta and orange appear only inside that gradient**, never as a
  paper color of their own.
- **No dashed or dotted lines**, anywhere.
- **Navy is weight, not background.** On the light canvas it is a base
  slab, a foreground field or a sheet behind the main form.

### Dark versions

Some heroes appear on a dark slab: the featured carousel at the top of
`/why-spaarke` is one. Those slides use a dark version of the same
drawing, not a different picture, set in the post's frontmatter as
`heroImageDark` (`WhySpaarkeHero.tsx` falls back to `heroImage` when it
is missing).

| Light | Dark |
|---|---|
| Canvas `#FAFAF8` to `#EEEEE9` | navy `#1A1E2A` to `#12141B` |
| White `#FFFFFF` | slate `#2B3145` |
| Pale cyan `#EAF7FE` | `#1C3346` |
| Pale violet `#EEEAFF` | `#282346` |
| Light cyan `#BFE8FD` | `#24587A` |
| Light violet `#C4B8FF` | `#4B3FA0` |
| Navy `#1A1E2A` | lifted to `#343B52` so it still reads on the navy ground |

Cyan, violet and the AI gradient stay as they are. Shadows turn black
and stronger, the glow is a little brighter, and the grain is light
rather than dark. The generator holds this mapping (`DARK_MAP`) and
draws a dark version for every slug in `DARK_SLUGS`, as
`<name>-dark.svg`. When a post joins the featured carousel, add its
slug there and set `heroImageDark`.

## 3. Composition

- **Canvas:** SVG, `viewBox="0 0 1600 900"`,
  `preserveAspectRatio="xMidYMid slice"`.
- **Safe area:** keep the focal piece inside x 350 to 1250 and y 120 to
  780. The same file is cropped square on the library index, 5:4 in
  the featured carousel, 16:9 or 21:9 in the article header and
  1920 by 1080 for LinkedIn, and every crop has to keep it. If a
  composition leans to one side, shift the whole group (as the
  *Features Are Not a Product* hero does) rather than letting the
  square crop cut the focal piece.
- **Focal point:** centered for symmetric concepts (rings, a rising
  sun, a pyramid), or held left of center with open space to the
  right.
- **Edges:** shapes may run off the canvas; there is no frame. The
  containers round their own corners.
- **Accessibility:** every hero has a `<title>` (the article title) and
  a `<desc>`: one plain sentence describing what is drawn and in which
  colors. Write it again whenever the drawing or the colors change.

## 4. What to avoid

- **No words** in the picture: no type, labels or callouts.
- **No logos or marks**, ours or anyone else's. No Microsoft logos,
  Power Platform marks or M365 icons, and no shapes that imitate them.
- **No people**, and nothing that reads as a person.
- **No devices.** No laptops, phones or screens, and no shapes that
  read as one (a tray on a slab can turn into a laptop; check).
- **No generic AI visuals:** glowing brains, neural meshes, robot
  hands, circuit boards, particles streaming inward, HUD overlays.
- **No legal clichés:** gavels, scales, columns, seals.
- **No screenshots** of our product or anyone else's. Platform pages
  carry product screenshots; articles stay abstract.
- **No flags or emblems by accident.** Large vertical bands of color
  with a disc between them read as a national flag (the first Welcome
  hero did). Look at the hero at carousel size before shipping.

## 5. Exhibits inside an article

Exhibits are light diagrams in the site's interface colors, and they
follow `public/articles/features-are-not-a-product/exhibit-4.svg`:

- a white card with a faint border (`#0A0A0A` at 8%);
- nodes in `#EDF1FB` with a `#C9D6F5` edge;
- interface blue `#5078DC` for the one element the exhibit is about
  and for its arrows;
- navy `#1A1E2A` for a base or a heavy layer;
- navy text on light fills, white text on blue or navy;
- the site's Inter Tight;
- solid lines only.

The exhibit's title states the finding as a full sentence
(`content-types/blog-post.md`, item 4). Documents built from the
articles, such as the accelerator PDFs
(`scripts/render-accelerator-pdfs.mts`), use the same light palette.

## 6. Workflow

1. **Read this file** if it is the first hero of the session.
2. **Sketch the concept** in two or three sentences: the shape, which
   piece is focal, and how it sits in the safe area. Put it in the
   brief's `# Hero graphic` section.
3. **Draw it** by adding a function to
   `scripts/generate-cut-paper-heroes.py` with `@hero(slug, desc)`.
   The helpers (`rr`, `circ`, `pth`, `wave`, `sector`, `glow`, `fine`)
   cover most shapes. Do not start a new script.
4. **Generate:** `python scripts/generate-cut-paper-heroes.py <slug>`.
   It writes `public/articles/<slug>/hero-v2.svg` (and the dark
   version if the slug is in `DARK_SLUGS`).
5. **Wire** it in the frontmatter: `heroImage:
   "/articles/<slug>/hero-v2.svg"`, plus `heroImagePosition` only when
   the default center crop is wrong.
6. **LinkedIn header:** `node scripts/generate-linkedin-headers.mjs`.
   It reads the hero the frontmatter names and leaves the grain out,
   which keeps the PNG near 60 KB instead of 2 MB.
7. **Look at it at index size:**
   `node scripts/hero-contact-sheet.mjs 128 review/.assets/hero-contact-sheet.png all`.
   Full-size review flatters; the square 128px thumbnail is where
   heroes fail.

**Replacing a live hero.** Give it a new filename (for example
`hero-v3.svg`, through the decorator's `name=` argument), because
browsers and the CDN cache by URL. Update `heroImage` and
`heroImageDark`, regenerate the LinkedIn header, and delete the old
file once nothing refers to it.

## 7. History

- **2026-05 to 2026-11:** dark navy heroes, then series hue families
  (blue, violet, gold, rust and magenta for the Legal Operations
  Intelligence series; teal and coral for The Spaarke Method). The
  heroes read as too dark on the light site.
- **2026-12-07:** the writer reviewed four alternatives (dark navy and
  teal canvases, heroes built from the site's diagram components,
  spectrum glows with dashed connectors, and interface blues with a
  coral accent) and chose cut paper in the AI-gradient palette for
  every article.
- **2026-12-08:** every hero was redrawn as `hero-v2.svg`, the dark
  exhibits were redrawn light as `exhibit-N-v2.svg`, the featured
  carousel gained dark versions, and the Welcome to Spaarke hero
  became a sun rising over fields (`hero-v3.svg`). The old files and
  the scripts that drew them were deleted.

---

*Rewritten 2026-12-08 for the cut-paper style; see git log for
earlier versions.*
