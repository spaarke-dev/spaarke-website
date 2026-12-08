# Visual identity: heroes for Spaarke pieces

The visual constitution. Read once per session before drafting any
hero prompt. Pairs with `style-guide.md` (voice) and
`brand-positioning.md` (argument). The hero is the visual answer to
the same question the headline answers: what is this piece about,
in one beat, before the reader scrolls.

---

## 0. Current direction: cut paper in the AI-gradient palette (2026-12-07)

On 2026-12-07 the writer chose cut paper for every article hero, colored
with the palette of the product's AI mark. Before that, the same day, the
writer reviewed and set aside four other options:
- the dark navy and teal canvases, which read as too dark on the light site
- heroes built from the website's diagram components (pills, cards and
  labels), which were not interesting
- a redraw with spectrum glows and dashed connectors, whose colors were
  not the site's
- the site's own interface blues with a coral accent, which looked flat

The isometric light hero on *Features Are Not a Product* stays as it is.
Where this section conflicts with sections 1 to 8, this section governs.
Those sections still apply on composition, on what to avoid, and on the
workflow.

- **The look:** layered paper shapes with soft drop shadows and a fine
  paper grain, one concept per article, abstract rather than literal. A
  shape may suggest an idea (an archway, a keyhole, a stack of sheets),
  but there is no scene.
- **Canvas:** warm off-white paper, `#FAFAF8` at the top to `#EEEEE9` at
  the bottom, with a fine grain over everything.
- **Paper colors:** the AI mark in `src/components/ProductChrome.tsx`:
  - cyan `#36BDF7`, light `#BFE8FD`, paper `#EAF7FE`
  - violet `#7B5BFF`, light `#C4B8FF`, paper `#EEEAFF`
  - white
  - navy `#1A1E2A`, for a base or a dark mass that gives the picture weight
- **Focal piece:** exactly one shape filled with the full AI gradient,
  cyan to violet to magenta `#FF4DCB` to orange `#FF8A1F`, with a soft
  magenta glow behind it. Magenta and orange appear only inside that
  gradient.
- **Lines:** where a line is needed, a fine solid violet line at about 45%
  opacity. No dashed or dotted lines.
- **No words** in the picture, and no logos, people, or devices.
- **Format:** SVG, `viewBox="0 0 1600 900"`,
  `preserveAspectRatio="xMidYMid slice"`, with `<title>` and `<desc>`.
  Keep the focal piece inside x 350 to 1250 and y 120 to 780 so the square
  index thumbnail, the 4:3 carousel and the 21:9 article header all keep
  it.
- **Generator:** `scripts/generate-cut-paper-heroes.py` draws every
  article hero. For a new piece, add a function to it rather than starting
  a new script.
- **Replacing a live hero:** give it a new filename (the current set is
  `hero-v2.svg`), because browsers and the CDN cache by URL. Then rerun
  `scripts/generate-linkedin-headers.mjs`, which leaves the grain out of
  the LinkedIn image to keep the PNG small.
- **Exhibits inside an article** are light diagrams, not cut paper, and
  follow `features-are-not-a-product/exhibit-4.svg`: a white card with a
  faint border (`#0A0A0A` at 8%), nodes in `#EDF1FB` with a `#C9D6F5`
  edge, interface blue `#5078DC` for the one element the exhibit is
  about and for its arrows, navy `#1A1E2A` for a base or a heavy layer,
  navy text on light fills and white text on blue or navy, and the
  site's Inter Tight. Lines are solid. The dark navy and teal exhibits
  were redrawn this way on 2026-12-08 as `exhibit-N-v2.svg`.

## 1. The visual we're building

A Spaarke hero is a small, dark, abstract image at the top of a
piece, not a billboard. It sits inside a 16:9 (occasionally 21:9)
frame beneath the title and meta. The title carries the language;
the hero carries the mood. Dark surface, disciplined geometry, a
single confident focal element, generous negative space. No people,
no devices, no logos.

The existing 16-piece library skews dark-navy with blue accents and
abstract subjects; that part already works, and the new identity
preserves it. What it tightens is the drift toward generic
"futuristic HUD" tropes (wireframe hands, glowing portals, circuit-
board diagonals, rocket-arrow speed-streaks) that read as stock-AI-
illustration and undercut the McKinsey/HBR calibration the prose
works for. The strongest existing heroes show what disciplined
looks like: `loi-maturity-model` (isometric cubes), `the-iq-stack`
(typographic mark), `what-is-legal-operations-intelligence` (tree
rings), and `why-we-built-on-microsoft` (spiral particle field).
The new identity codifies those, not the HUD ones.

## 2. Style descriptors

Five contrasts. Treat them like the voice contrasts in the style
guide.

- **Geometric, not organic.** Hard edges, isometric forms, concentric
  rings, typographic shapes. Not painterly clouds, watercolor flows,
  or "fluid AI energy." *Like* `loi-maturity-model`, `the-iq-stack`,
  `why-we-built-on-microsoft`. *Not* the swirling-gas backgrounds AI
  generators default to.

- **Abstract, not literal.** The image represents the concept, not
  the scene. An article on AI doesn't show a robot hand; an article
  on document intelligence doesn't show a stack of folders. *Like*
  tree rings standing in for layered intelligence. *Not* lawyers at
  desks, gavels, magnifying glasses over contracts.

- **Confident, not cluttered.** One strong silhouette. Lots of
  negative space. Readable from across the room. *Like* a single
  typographic monogram on a deep gradient. *Not* the 12-card HUD-
  circuit collages where the eye doesn't know where to land.

- **Disciplined dark, not sci-fi dark.** Dark slab in the brand's
  deep-navy/black family with restrained accent. Avoid the "blue
  glowing futuristic interface" cliché: particles streaming inward,
  holographic UIs, neon-circuit diagonals. *Like* `why-we-built-on-
  microsoft` (black field, single blue spiral, no extra noise).
  *Not* HUD overlays, fake "data" panels, simulated dashboards.

- **Stylized illustration, not photoreal.** Vector-flat or vector-
  with-gradient; subtle grain texture allowed. *Like* the wood-grain
  tree-rings on `what-is-loi`. *Not* a photoreal cube on a marble
  desk, no 3D-render-shiny chrome.

## 3. Color palette

Pulled from `src/app/globals.css` plus tones proven in the existing
hero library. The site is dark-default and the hero composition lives
inside a `Slab tone="dark"` at the top of the article.

**The contrast rule.** Foreground shapes (planes, geometric forms,
typographic marks) must be visibly lighter than the background. The
deepest tones (`#0A0A0A`, `#0A0A14`) are *canvas-only* colors,
reserved for the background gradient. Using them as shape fills makes
the shapes invisible. Use the mid-tones below for shapes.

**Background canvas tones (use for the slab itself, not shapes)**
- `#0A0A0A`: page background (`--v2-bg`); only the outermost edge
  of a hero gradient.
- `#111111`: surface (`--v2-surface`).
- `#0A0A14` and `#161630`: deepest navies for outer gradient stops.
- `#1A1230` and `#23224A`: deep navy mid-stops for the gradient.
- `#2D1F5E` and `#34325E`: lifted center colors. **For a high-
  contrast background, prefer `#34325E → #23224A → #161630` (the
  `probabilistic-vs-deterministic` recipe) over the
  `#0A0A0A → #0A0A14 → #2D1F5E` recipe used in older heroes.**

**Shape fills (mid-tones that read against the background)**
- `#26244E`: deep mid-navy for the darker side of a plane gradient.
- `#332E62`: mid-navy for plane fills.
- `#3D3B72`: lifted mid-navy for plane fills, distinctly visible
  on the dark canvas.
- `#4D4890`: brightest plane mid-tone; use for the focal/center
  shape when it should command attention.
- These are *fill* colors, not accents. They carry the silhouette
  of the shape against the background.

**Stroke and edge accents**
- `#4060DC`: CTA blue (`--color-cta-blue`); the workhorse stroke
  for shape edges that should be visible without being loud.
- `#7B5BFF`: soft purple; use for stroke on the focal element or
  as the glow halo color at moderate opacity (20 to 32%).
- `#A8C2FF`: soft light-blue used in `probabilistic-vs-deterministic`
  for thread lines and small dots. Very high contrast against the
  navy canvas. Reserve for fine accents (1 to 2px lines, small
  circles); using it as a fill would over-brighten.

**Hot accents (the single confident color note)**
- `#000BFF`: Spaarke Blue (`--color-spaarke-blue`); brand electric
  primary. Single accent, not a wash.
- `#FF4DCB`: magenta accent for glow halos; very low opacity
  (≤ 20%), never as fill.

**Allowed warm/neutral accents (sparingly, one per piece)**
- Muted copper/gold (~`#CB9959`): used in `the-iq-stack` and
  `what-is-legal-operations-intelligence` heroes; acceptable when
  the piece is foundational/category-defining and a non-blue accent
  earns a second of attention.
- Muted maroon (~`#7A2A2A`) and warm orange (~`#D9803A`): only as
  small accent shapes inside an otherwise navy/blue composition
  (see `loi-maturity-model`).

### One hue per article, across a series

A series published together is seen together, as a grid of thumbnails on
the index. Five heroes built from the same palette read as one dark block,
which is what the writer reported of the Legal Operations Intelligence
series on 2026-09-23.

The first fix gave each hero one accent on the halo and the hot element and
held the rest of the palette constant. It failed. At the size the index
actually renders, near 128px square, a halo at 24% opacity and a single
3px line are invisible, and the thumbnails still read as one block. The
writer's verdict on 2026-09-24 was to be more aggressive.

**Carry the hue through the whole composition.** The canvas gradient, the
plane fills, the node fills and every stroke move to the article's hue. The
geometry is what holds the series together; it does not need the color to
do that job as well. Five compositions in five hues still read as one family
because the shapes, the line weights and the lighting are unchanged. Two
rules keep this from going wrong.

**Separate the canvas from the geometry by value, not by hue.** The old
heroes got their contrast from a hue difference, navy canvas against violet
planes. Once both move to the same hue that contrast collapses and the
shapes sink into the field. Put the canvas two or three steps darker than
the plane fills and brighten the fine lines, or the composition disappears
at every size.

**Separate close hues by value and saturation, not by moving the hue.**
Blue and violet sit 25 degrees apart, gold and rust about 26. Rather than
push them apart on the wheel and lose the accent each article was chosen
for, make one dark and deep and the other bright and lifted.

The hues used for that series:

| Article | Hue | Accent | Why |
|---|---|---|---|
| The New Mandate for Legal Operations | deep blue | `#4C63FF` | brand blue, the series opener; held dark against the violet |
| How to Build the Platform | violet | `#7B5BFF` | soft purple, lifted and vivid against the blue |
| The Ontology | gold and amber | `#CB9959` | copper and gold, which this file reserves for the foundational, category-defining piece; the lightest of the five |
| From Spend Analytics | rust red | `#D9803A` | warm orange over a deep maroon canvas, held dark against the gold |
| Knowledge Management | magenta | `#FF4DCB` | magenta, which this file otherwise caps at 20% opacity; a full-composition hue is the exception a series earns |

`scripts/recolour-series-heroes.mjs` holds the palettes and applies them;
`scripts/hero-contact-sheet.mjs` tiles the result at the index's own size.
Regenerate the LinkedIn headers afterwards, since
`scripts/generate-linkedin-headers.mjs` derives them from the heroes and
they go stale silently. Update each hero's `<desc>` too: it names the
colors, and recoloring makes it wrong for a screen reader.

**Judge the result as a contact sheet at the size the index renders.** At
full size five heroes look varied when the thumbnails do not. This has now
caught the same defect twice.

### Series hue family: teal and coral (The Spaarke Method)

The writer approved a second family on 2026-10-05, after reporting that the first series was overly dark and purple. A series that follows the Legal Operations Intelligence series takes its hues from a teal-to-green family carried through the whole composition, with one coral accent on the focal element. The same series rules apply: carry the hue through the canvas, the fills, and the strokes, and separate the canvas from the geometry by value, so the canvas sits two or three steps darker than the fills.

| Role | Color |
|---|---|
| Canvas gradient | `#0F3B3A` center, `#0A2A2C`, `#06181B` edge |
| Node and plane fills | `#1E6F66`, `#2B8F7F`, `#3FB59A` |
| Fine lines and edges | `#B5F2DC` |
| Focal accent | `#FF7A59` (coral), with `#FF9A7E` as its lifted stop |
| Glow | `#3FE0B5` at 20 to 28% |

The overview article, *The Spaarke Method*, uses the family as drawn: a loop of five nodes, the first larger and coral. Later articles in the series keep the geometry and the line weights and move the hue (for example toward lime, cyan, or a deeper green), so the series reads as one family on the index. `scripts/generate-method-series-assets.mjs` draws the overview hero and exhibit. Folding the palette into `scripts/recolour-series-heroes.mjs` is open until a second article in the family needs it.

### Default hero composition recipe

A starter recipe that hits the contrast rule on the first attempt.
Use this as the baseline; depart from it deliberately, not by
accident.

```
Background gradient (radial, center 50%/55%, r 80 to 85%):
  0%   #34325E      ← lifted center
  52%  #23224A      ← mid stop
  100% #161630      ← edge

Primary shape fills (planes, geometric forms):
  Highlight stop  #4D4890   (focal element only)
  Mid stop        #3D3B72   (standard shapes)
  Shadow stop     #26244E   (lower edge of gradient fills)

Shape strokes:
  Standard edge   #4060DC at 1.8 to 2px
  Focal edge      #7B5BFF at 2.2 to 2.6px

Fine accents (threads, dots, hairlines):
  #A8C2FF at 1.4 to 1.8px, 80 to 90% opacity

Glow halos (behind focal points):
  #7B5BFF at 22 to 32% opacity, large soft radial
  #FF4DCB at ≤ 20% opacity, optional secondary

Side-panel 2.5D shadows:
  #1A1838 at 70 to 85% opacity, 16 to 24px offset
```

The article title sits on the surface above the hero, in white;
the hero must read confidently against neighboring white text.

## 4. Composition principles

- **Aspect ratio: 16:9.** This is the default `aspect-[16/9]` in
  `ArticleHeader.tsx`. The component widens to `21:9` on
  `md:` breakpoints, so the focal element should survive a tighter
  vertical crop; keep it in the center band. Never generate at
  `1:1` or `4:5` for an article hero; reserve those for LinkedIn
  carousel covers and portrait crops.
- **Focal point: centered or rule-of-thirds left.** Centered for
  symmetric concepts (the Legal IQ stack mark, a concentric ring, a
  spiral). Off-center to the lower-third-left for asymmetric concepts
  with a strong negative-space right side. Avoid right-weighted
  compositions, because the article title overlay sits high-left in the
  reading order.
- **No text in the image.** The article title carries the words. No
  type, no callouts, no labels, no logos. Typographic *forms* (a
  monogram or wordmark used as shape) are the only exception, and
  only when the piece is itself about that form.
- **Edge treatment: soft vignette, no hard borders.** Edges fade to
  the surface color. The container in `ArticleHeader.tsx` has a
  rounded `rounded-xl` border, so don't rely on the image's own
  rectangular frame.
- **Depth: flat or shallow.** Isometric and 2.5D both fine. Avoid
  deep-perspective sci-fi tunnels and "floating dashboard" mockups.

## 5. What to avoid

The do-not-generate list. Visual analogs of the do-not-say list.

- **No people.** No lawyers at desks, no business-suit handshakes,
  no GC frowning at a laptop, no diverse-team-around-a-table.
- **No generic "AI" visuals.** No glowing brain, no neural-network
  mesh, no robot hand reaching toward a human hand, no humanoid
  silhouette with circuits inside. The single biggest tell of a
  generated hero.
- **No futuristic HUD overlays.** No simulated dashboards, no
  holographic UI panels, no cyan circuit-board diagonals, no
  scanner-style rings with tick marks. Half the existing library
  leans on this trope; the new identity moves away from it.
- **No data-particle clichés.** No glowing dots streaming inward,
  no digital-rain columns, no "speed line" light streaks
  (`welcome-to-spaarke`, `the-ai-readiness-gap` are the examples to
  step away from).
- **No clip-art or emoji-flat illustration.** No cartoon mascots,
  no Notion-style doodles. The audience reads HBR.
- **No screenshots, competing or our own.** Platform pages carry
  product screenshots; the blog stays abstract.
- **No Microsoft logos, Power Platform marks, or M365 icons.**
  Microsoft is referenced in the prose, not the image. Even abstract
  "Microsoft-tinted" hexagons are off-limits.
- **No legal-industry clichés.** No gavels, scales, columns, or
  gold-leaf seals. Dated.
- **No photo-real 3D renders.** No marble cubes on tabletops, no
  glossy chrome. The brand reads as research, not retail.

## 6. Recommended generators and settings

In rough order of preference for **this brand specifically** (geometric,
abstract, editorial; see §1, §2):

- **SVG-via-Claude (default).** Heroes produced directly in Claude Code
  as hand-written SVG. Palette-exact, composition-controllable, no
  generator drift, no subscription, instantly editable as text. Pairs
  with this brand because the visual identity is geometric and abstract
  by definition. The 2026-05 hero regeneration batch (`welcome-to-spaarke`,
  `breaking-the-silo`, `the-ai-readiness-gap`, `your-legal-data-belongs-to-you`,
  `what-attorneys-need-to-know-about-ai`, `institutional-knowledge`,
  `the-20b-blind-spot`) is the reference. Limitation: no photographic,
  painterly, or atmospheric imagery; for those, fall through to a raster
  generator below.
- **Midjourney v6.1+**: when a piece genuinely needs raster atmosphere
  beyond what SVG can carry (rare for this brand). Use `--style raw` to
  kill the default cinematic drama. Lock `--ar 16:9`. Use `--stylize 50`
  to dial down decoration (default is 100).
- **Adobe Firefly (Image 3+)**: first choice when commercial-safety
  matters (Firefly is trained on licensed/public-domain content and
  Adobe carries IP indemnification). Less stylistically distinctive;
  rely on a tight prompt prefix.
- **DALL-E 3**: strongest at following composition instructions
  ("centered, lower-third left, generous negative space right").
  Use when the brief specifies composition.
- **Ideogram**: when typographic forms are part of the composition.

### Open-Graph / social-card consideration

SVG works in Next.js's `<Image>` for the in-page hero, but social-card
preview tools (LinkedIn, Twitter/X, Slack unfurl) sometimes don't
render SVG cleanly as the Open Graph image. If a piece is being
syndicated heavily, consider a small raster fallback for `og:image`,
either exported once per piece via a headless renderer or generated at
build time. Not a blocker for in-page heroes; flag for the team when
the first social syndication pipeline lands.

Brand prompt prefix to anchor the look on any of the above:
*"minimalist geometric vector illustration, deep navy background
(#0A0A0A to #2D1F5E gradient), single confident blue accent
(#000BFF or #4060DC), generous negative space, flat or 2.5D,
editorial illustration in the McKinsey Quarterly / Harvard Business
Review house style, no text, no people, no logos."*

## 7. Prompt structure

Every hero prompt assembles four parts in this order:

```
[STYLE PREFIX] · [SUBJECT: abstract concept, not literal scene] ·
[COMPOSITION: aspect, focal point, negative space] ·
[NEGATIVE LIST: what NOT to include]
```

### Worked example 1: *"Legal IQ and the future of legal operations"* (2026-05-19 blog)

```
Minimalist geometric vector illustration, deep navy background
(#0A0A0A fading to #2D1F5E in a soft radial), single confident
electric-blue accent (#000BFF) with a faint magenta glow halo
(#FF4DCB at 15% opacity). An abstract emblem: three concentric
rings of varying weight, the innermost a solid disc, suggesting
layers of intelligence stacking around a single source. Centered
focal point, 16:9 landscape, generous negative space on all sides,
flat 2.5D, editorial illustration in the McKinsey Quarterly /
Harvard Business Review house style. No text, no people, no UI
panels, no neural network mesh, no robotic hands, no futuristic
HUD, no data particles, no glowing brain.
```

### Worked example 2: *"Why human-in-the-loop is a competitive advantage"* (2026-06-02 blog)

```
Minimalist geometric vector illustration, dark slab background
(#0A0A0A with a #1A1230 gradient lower-right), single confident
copper-gold accent (~#CB9959): a hand-drawn-feeling typographic
"loop" or moebius-band form, single continuous line, lower-third
left of the frame. 16:9 landscape, large negative space to the
right, flat illustration with a subtle paper-grain texture, editorial
register in the McKinsey Quarterly / HBR house style. No text, no
people, no robot hands, no neural mesh, no HUD, no glowing particles,
no clip-art.
```

### Worked example 3: *"The problem with fragmented legal tech"* (2026-06-09 blog)

```
Minimalist geometric vector illustration, deep navy background
(#0A0A0A to #0A0A14 gradient). An abstract isometric composition: a
loose grid of small disconnected cubes in muted navy, slate, and
warm-orange (~#D9803A) accents, scattered across the lower half of
the frame, none touching, to visualize fragmentation. One darker
cube sits separately upper-right, suggesting a missing assembly.
16:9 landscape, off-center lower-left composition, generous
negative space upper-right, flat 2.5D vector with subtle grain in
the McKinsey Quarterly / HBR house style. No text, no people, no
logos, no Microsoft marks, no HUD overlays, no glowing particles,
no neural mesh.
```

## 8. The workflow

After polish, before frontmatter validation:

1. **Read this file** if it's the first hero of the session.
2. **Pick a generator.** SVG-via-Claude is the default (see §6). Raster
   only when the piece genuinely needs photographic / painterly / atmospheric.
3. **For SVG-via-Claude:** sketch the concept in 2 to 3 sentences (subject,
   composition, palette accents), then write the SVG directly to
   `public/articles/<slug>/hero.svg` using a 1600×900 viewBox and the
   palette stops in §3. Ship the first version that earns the title;
   iteration on SVGs is text edits, no need to over-design up front.
4. **For raster:** draft the prompt using §7. Drop it into the brief's
   `# Hero graphic` section. Generate 4 to 8 candidates, pick the first
   frame that earns the title, save to `public/articles/<slug>/hero.jpg`.
5. **Wire** in MDX frontmatter:
   `heroImage: "/articles/<slug>/hero.svg"` (or `.jpg` for raster) plus
   `heroImagePosition: "center"` (override only when off-center).
6. **Alt text** in the SVG `<title>` and `aria-label` for SVGs, or as
   article-level alt text for raster. A real sentence ("Three
   concentric rings on a deep navy field, suggesting layers of
   intelligence"), not "hero image."

---

*Locked 2026-05-07; see git log for history.*
