"""Article heroes in the cut-paper style, in the product's AI-gradient palette.

The writer chose this direction on 2026-12-07 (content-platform/voice/
visual-identity.md, section 0): layered paper shapes with soft shadows and a
fine paper grain on a warm off-white canvas, colored with the palette of the
product's AI mark (src/components/ProductChrome.tsx): cyan #36BDF7, violet
#7B5BFF, magenta #FF4DCB and orange #FF8A1F, with navy #1A1E2A for weight
and white paper. One focal piece per hero carries the full AI gradient. No
words, logos, people or devices; no dashed or dotted lines.

Each hero is one concept for its article. Titles come from the post's
frontmatter. The art sits on a 1600x900 canvas; keep the focal piece inside
x 350..1250 and y 120..780 so the square index thumbnail, the 4:3 carousel
and the 21:9 article header all keep it.

Run from the repo root:
  python scripts/generate-cut-paper-heroes.py            # all heroes
  python scripts/generate-cut-paper-heroes.py the-iq      # slugs containing "the-iq"
Then:
  node scripts/generate-linkedin-headers.mjs
  node scripts/hero-contact-sheet.mjs 128 review/.assets/hero-contact-sheet.png all

Writes public/articles/<slug>/hero-v2.svg (see OUT_NAME).
"""
import math
import os
import random
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# A replaced hero gets a new filename: browsers and the CDN cache by URL
# (templates/README.md, "Replacing an existing hero").
OUT_NAME = "hero-v2.svg"

W = "#FFFFFF"
CY, CYL, CYP = "#36BDF7", "#BFE8FD", "#EAF7FE"   # cyan, light, paper
VI, VIL, VIP = "#7B5BFF", "#C4B8FF", "#EEEAFF"   # violet, light, paper
MG, OR = "#FF4DCB", "#FF8A1F"                    # magenta, orange (in the gradient)
NV = "#1A1E2A"                                   # navy
AI = "url(#ai)"                                  # the focal piece

# Dark versions: the pale papers become deep tints of the same hues, white
# becomes a slate sheet and navy lifts so it still reads on the navy ground.
# Cyan, violet and the AI gradient stay as they are.
DARK_MAP = {W: "#2B3145", CYP: "#1C3346", VIP: "#282346", CYL: "#24587A", VIL: "#4B3FA0", NV: "#343B52"}
# Every hero is also written on a navy ground (hero-v2-dark.svg), so any
# article can be featured on the dark /why-spaarke carousel.

def make_defs(dark=False):
    """Shared defs. The dark set puts the paper on a navy ground for the dark
    featured carousel on /why-spaarke: deeper shadows, a light grain and a
    slightly brighter glow."""
    c0, c1 = ("#1A1E2A", "#12141B") if dark else ("#FAFAF8", "#EEEEE9")
    sh, so = ("#000000", 2.6) if dark else (NV, 1.0)
    g0, g1 = (0.42, 0.16) if dark else (0.30, 0.10)
    grain = ("0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.05 0" if dark
             else "0 0 0 0 0.1  0 0 0 0 0.12  0 0 0 0 0.16  0 0 0 0.09 0")
    return f"""<defs>
<linearGradient id="canvas" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0%" stop-color="{c0}"/><stop offset="100%" stop-color="{c1}"/>
</linearGradient>
<linearGradient id="ai" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0%" stop-color="{CY}"/><stop offset="35%" stop-color="{VI}"/>
  <stop offset="70%" stop-color="{MG}"/><stop offset="100%" stop-color="{OR}"/>
</linearGradient>
<radialGradient id="glow"><stop offset="0%" stop-color="{MG}" stop-opacity="{g0:.2f}"/><stop offset="55%" stop-color="{VI}" stop-opacity="{g1:.2f}"/><stop offset="100%" stop-color="{VI}" stop-opacity="0"/></radialGradient>
<filter id="p" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
  <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="{sh}" flood-opacity="{0.16 * so:.2f}"/>
</filter>
<filter id="s" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
  <feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="{sh}" flood-opacity="{0.18 * so:.2f}"/>
</filter>
<filter id="l" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
  <feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="{sh}" flood-opacity="{0.20 * so:.2f}"/>
</filter>
<filter id="grain" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/>
  <feColorMatrix in="n" type="matrix" values="{grain}"/>
</filter>
</defs>"""


DEFS = make_defs()
DEFS_DARK = make_defs(dark=True)


# ------------------------------------------------------------------ helpers
def f_(f):
    return f' filter="url(#{f})"' if f else ""


def rr(x, y, w, h, r, fill, f="p", extra=""):
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}"{f_(f)}{extra}/>'


def circ(cx, cy, r, fill, f="p"):
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}"{f_(f)}/>'


def pth(d, fill, f="p", extra=""):
    return f'<path d="{d}" fill="{fill}"{f_(f)}{extra}/>'


def glow(cx, cy, r):
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="url(#glow)"/>'


def fine(d, op=0.5, w=2):
    return f'<path d="{d}" fill="none" stroke="{VI}" stroke-width="{w}" stroke-opacity="{op}" stroke-linecap="round"/>'


def rot(inner, a, cx, cy):
    return f'<g transform="rotate({a} {cx} {cy})">{inner}</g>'


def scale(inner, k, cx, cy):
    return f'<g transform="translate({cx} {cy}) scale({k}) translate({-cx} {-cy})">{inner}</g>'


def group(inner, f="s"):
    return f"<g{f_(f)}>{inner}</g>"


def wave(y, amp, phase):
    ps = [f"M -20 940 L -20 {y:.0f}"]
    for i in range(0, 1661, 40):
        yy = y + amp * math.sin(i / 1600 * 2 * math.pi + phase) + amp * 0.35 * math.sin(i / 1600 * 5.3 * math.pi + phase * 2)
        ps.append(f"L {i - 20} {yy:.1f}")
    ps.append("L 1640 940 Z")
    return " ".join(ps)


def sector(cx, cy, r0, r1, a0, a1):
    """Annular sector from angle a0 to a1 (degrees, 0 = right, clockwise)."""
    def p(r, a):
        t = math.radians(a)
        return cx + r * math.cos(t), cy + r * math.sin(t)
    large = 1 if a1 - a0 > 180 else 0
    (x1, y1), (x2, y2) = p(r1, a0), p(r1, a1)
    (x3, y3), (x4, y4) = p(r0, a1), p(r0, a0)
    return (f"M {x1:.1f} {y1:.1f} A {r1} {r1} 0 {large} 1 {x2:.1f} {y2:.1f} "
            f"L {x3:.1f} {y3:.1f} A {r0} {r0} 0 {large} 0 {x4:.1f} {y4:.1f} Z")


# ------------------------------------------------------------------ registry
HEROES = {}


def hero(slug, desc, name=OUT_NAME):
    """name: the output file. A hero redrawn after hero-v2 takes the next
    version (hero-v3.svg) so caches do not serve the old drawing."""
    def deco(fn):
        HEROES[slug] = (fn, desc, name)
        return fn
    return deco


@hero("spaarke-functional-specification-2026",
      "A fan of paper sheets in white, pale cyan and violet spreads from one point, with a small tab in a cyan to "
      "violet to magenta to orange gradient rising from the violet sheet.")
def _():
    out, piv = [], (800, 740)
    angles, fills = [-24, -12, 0, 12, 24], [CYP, CYL, VI, W, W]
    for i, (a, fl) in enumerate(zip(angles, fills)):
        g = ""
        if i == 2:
            g += rr(764, 236, 72, 90, 12, AI, "s")
        g += rr(650, 300, 300, 420, 18, fl)
        if i == 4:
            for k, w in enumerate([210, 240, 180, 230, 150, 220, 200]):
                g += rr(690, 350 + k * 44, w, 14, 7, CYL if k else VIL, None)
        out.append(rot(g, a, *piv))
    return glow(800, 280, 200) + "".join(out)


@hero("what-is-legal-operations-intelligence",
      "Concentric rings of cut paper, slightly off center like the rings of a tree, in pale cyan, light violet, white, "
      "cyan and violet, around a small disc in the AI gradient.")
def _():
    radii = [370, 305, 245, 190, 140, 92, 50]
    fills = [CYP, VIL, W, CY, VIP, VI, AI]
    out = []
    for i, (r, fl) in enumerate(zip(radii, fills)):
        out.append(circ(800 + i * 7, 450 - i * 4, r, fl, "l" if i == 0 else "p"))
    return "".join(out)


@hero("the-iq-stack",
      "Three layers of cut paper rise like strata, navy at the bottom, cyan in the middle and violet on top, with a "
      "disc in the AI gradient rising behind them.")
def _():
    return (glow(930, 380, 220) + circ(930, 380, 96, AI)
            + pth(wave(430, 40, 0.4), VI) + pth(wave(560, 34, 2.1), CY) + pth(wave(690, 28, 4.0), NV))


@hero("loi-maturity-model",
      "Five paper steps climb from left to right, from pale cyan to violet, joined by a fine violet line, with a disc "
      "in the AI gradient on the highest step.")
def _():
    x0, w, base = 290, 188, 770
    hs = [110, 190, 270, 350, 430]
    fills = [CYP, CYL, CY, VIL, VI]
    out, tops = [], []
    for i, (h, fl) in enumerate(zip(hs, fills)):
        out.append(rr(x0 + i * w, base - h, w + 24, h + 60, 18, fl))
        tops.append((x0 + i * w + w / 2, base - h - 36))
    d = "M " + " L ".join(f"{x:.0f} {y:.0f}" for x, y in tops[:-1]) + f" L {tops[-1][0]:.0f} {tops[-1][1] + 10:.0f}"
    out.append(fine(d, 0.45))
    for x, y in tops[:-1]:
        out.append(circ(x, y, 6, VI, None))
    cx = tops[-1][0]
    out.append(glow(cx, base - 430 - 50, 160) + circ(cx, base - 430 - 50, 50, AI, "s"))
    return "".join(out)


@hero("why-we-built-on-microsoft",
      "Paper blocks in white, pale cyan, light violet, cyan and violet stack into a stepped pyramid on a wide navy "
      "base, topped by one block in the AI gradient.")
def _():
    out = [rr(340, 640, 920, 84, 22, NV, "l")]
    rows = [(528, [W, CYL, W, CYL]), (406, [VIL, W, VIL]), (284, [CY, VI]), (162, [AI])]
    for y, fills in rows:
        n = len(fills)
        x = 800 - (n * 200 + (n - 1) * 12) / 2
        for i, fl in enumerate(fills):
            if fl == AI:
                out.append(glow(800, y + 55, 190))
            out.append(rr(x + i * 212, y, 200, 110, 16, fl))
    return "".join(out)


@hero("your-legal-data-belongs-to-you",
      "Nested layers of cut paper form a deep violet and cyan frame; inside, white sheets and a disc in the AI "
      "gradient are held safe, while a few loose pale sheets drift outside.")
def _():
    out = [rr(420, 130, 760, 640, 56, VI, "l"), rr(490, 200, 620, 500, 40, CY), rr(556, 266, 488, 368, 28, CYP)]
    for (x, y, r) in [(610, 330, -6), (700, 360, 4), (880, 320, -3), (930, 470, 6), (620, 480, 3)]:
        out.append(rr(x, y, 110, 140, 8, W, "s", f' transform="rotate({r} {x + 55} {y + 70})"'))
    out.append(glow(800, 450, 120) + circ(800, 450, 56, AI, "s"))
    for (x, y, s) in [(190, 240, 46), (250, 640, 34), (1370, 210, 40), (1420, 620, 52)]:
        out.append(rr(x, y, s, s * 1.25, 6, CYP, "s"))
    return "".join(out)


@hero("tenant-dedicated-deployment",
      "A deep archway of nested paper arches in violet, light violet, pale cyan and white stands on a navy floor, "
      "with a disc in the AI gradient inside the innermost arch.")
def _():
    out = []
    for i, (w, fl) in enumerate(zip([560, 466, 372, 278], [VI, VIL, CYL, W])):
        x, top, bot = 800 - w / 2, 140 + 47 * i, 860
        r = w / 2
        out.append(pth(f"M {x:.1f} {bot} L {x:.1f} {top + r:.1f} A {r:.1f} {r:.1f} 0 0 1 {x + w:.1f} {top + r:.1f} L {x + w:.1f} {bot} Z",
                       fl, "l" if i == 0 else "p"))
    out.append(glow(800, 600, 170) + circ(800, 600, 66, AI, "s"))
    out.append(rr(-40, 790, 1680, 200, 0, NV, "p"))
    return "".join(out)


@hero("what-attorneys-need-to-know-about-ai",
      "Rows of pale cyan paper strips run like lines of text; a violet paper lens enlarges them, and one enlarged "
      "line inside it is in the AI gradient.")
def _():
    rnd = random.Random(8)
    rows = [(250 + k * 50, rnd.randint(520, 1040)) for k in range(9)]
    strips = "".join(rr(280, y, w, 16, 8, CYL, None) for y, w in rows)
    cx, cy, r = 880, 450, 168
    inner = ""
    for k, (y, w) in enumerate(rows):
        yy = cy + (y + 8 - cy) * 1.6 - 13
        x0 = cx + (280 - cx) * 1.6
        inner += rr(x0, yy, w * 1.6, 26, 13, AI if k == 4 else VIL, None)
    lens = (f'<clipPath id="lens"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath>'
            + circ(cx, cy, r + 32, VI, "l") + circ(cx, cy, r, W, None)
            + f'<g clip-path="url(#lens)">{inner}</g>')
    return group(strips, "s") + lens


@hero("ai-without-giving-away-the-keys",
      "A navy paper sheet rests on loose cyan and violet sheets; a keyhole cut through it glows in the AI gradient.")
def _():
    out = [rot(rr(400, 150, 800, 600, 40, CYL, "p"), -5, 800, 450),
           rot(rr(400, 150, 800, 600, 40, VIL, "p"), 4, 800, 450),
           rr(400, 150, 800, 600, 40, NV, "l"),
           glow(800, 470, 220),
           pth("M 800 300 A 86 86 0 0 1 846 458 L 878 630 L 722 630 L 754 458 A 86 86 0 0 1 800 300 Z", AI, "s")]
    return "".join(out)


@hero("the-ai-readiness-gap",
      "Two layered paper platforms, cyan and violet on the left and light violet and navy on the right, stand apart "
      "across a gap; a strip in the AI gradient reaches out to bridge it.")
def _():
    out = [rr(130, 470, 560, 520, 30, CYL), rr(130, 540, 560, 520, 30, VI),
           rr(910, 400, 560, 600, 30, VIL), rr(910, 470, 560, 600, 30, NV),
           glow(800, 450, 180),
           rot(rr(630, 440, 250, 30, 15, AI, "s"), -7, 630, 455)]
    return "".join(out)


@hero("the-20b-blind-spot",
      "A field of small paper squares in white, pale cyan and violet is partly covered by a large navy disc; one "
      "square in the AI gradient peeks out from under its edge.")
def _():
    rnd = random.Random(20)
    sq = ""
    for r in range(8):
        for c in range(16):
            x, y = 250 + c * 70, 190 + r * 70
            sq += rr(x, y, 44, 44, 8, rnd.choice([CYP, W, CYL, VIP, W]), None)
    return (group(sq, "s") + glow(1078, 296, 140) + rr(1050, 268, 58, 58, 10, AI, "s")
            + circ(870, 455, 222, NV, "l"))


@hero("institutional-knowledge",
      "A tall stack of thin paper sheets in white, pale cyan and violet sits between two violet covers; one sheet "
      "in the AI gradient sticks out like a bookmark.")
def _():
    rnd = random.Random(14)
    out = []
    fills = [W, CYP, W, CYL, W, VIP]
    y = 730
    out.append(rr(470, y, 660, 26, 10, VI, "s"))
    for k in range(20):
        y -= 22
        x = 480 + rnd.randint(-14, 14)
        if k == 8:
            out.append(glow(1180, y + 9, 120))
            out.append(rr(x, y, 780, 18, 9, AI, "s"))
        else:
            out.append(rr(x, y, 640 + rnd.randint(-20, 20), 18, 9, fills[k % 6], "s"))
    out.append(rr(470, y - 30, 660, 26, 10, VI, "s"))
    return "".join(out)


@hero("breaking-the-silo",
      "Six tall rounded paper columns in white, pale cyan and violet stand side by side; a single ribbon in the AI "
      "gradient weaves through them, in front of one and behind the next.")
def _():
    xs = [300, 500, 700, 900, 1100, 1300]
    fills = [W, CYL, W, VI, W, CYL]
    ribbon = ("M 90 430 C 400 380, 600 500, 800 440 S 1200 380, 1520 430 "
              "L 1520 512 C 1200 462, 1000 582, 800 522 S 400 462, 90 512 Z")
    out = [pth(ribbon, AI, "s")]
    for x, fl in zip(xs, fills):
        out.append(rr(x - 66, 180, 132, 780, 66, fl))
    clip = "".join(f'<rect x="{x - 80}" y="0" width="160" height="900"/>' for x in xs[::2])
    out.append(f'<clipPath id="front">{clip}</clipPath>')
    out.append(pth(ribbon, AI, "s", ' clip-path="url(#front)"'))
    return "".join(out)


@hero("legal-ops-is-not-it-for-lawyers",
      "A navy paper ceiling spans the top; paper columns in pale cyan, white and light violet rise toward it, and one "
      "column in the AI gradient breaks through.")
def _():
    out = [rr(-30, 150, 1660, 140, 0, NV, "l")]
    tops = [520, 420, 560, 380, 0, 470, 540, 430]
    fills = [CYL, W, VIL, CYL, AI, W, VIL, CYP]
    focal = ""
    for i, (t, fl) in enumerate(zip(tops, fills)):
        x = 312 + i * 136
        if fl == AI:
            focal = glow(x + 48, 230, 170) + rr(x, 96, 96, 900, 48, AI, "l")
            continue
        out.append(rr(x, t, 96, 960 - t, 48, fl))
    return "".join(out) + focal


@hero("spaarke-for-your-it-team",
      "Three navy paper shelves hold neat rows of paper blocks in white, pale cyan, light violet and cyan; one block "
      "on the middle shelf is in the AI gradient.")
def _():
    rnd = random.Random(28)
    out = []
    for s, y in enumerate([330, 500, 670]):
        x = 410
        k = 0
        while x < 1150:
            w = rnd.choice([70, 90, 110])
            h = rnd.choice([70, 90, 110])
            fl = AI if (s == 1 and k == 3) else rnd.choice([W, CYP, CYL, VIL, CY, W])
            if fl == AI:
                out.append(glow(x + w / 2, y - h / 2, 140))
            out.append(rr(x, y - h, w, h, 12, fl, "s"))
            x += w + 18
            k += 1
        out.append(rr(380, y, 840, 24, 8, NV, "p"))
    return scale("".join(out), 1.18, 800, 450)


@hero("spaarke-feature-specification",
      "Paper tiles of different sizes in violet, cyan, light violet and white fit together in a neat grid, with one "
      "tile in the AI gradient.")
def _():
    tiles = [(360, 150, 420, 260, VI), (800, 150, 200, 260, CYL), (1020, 150, 220, 120, W), (1020, 290, 220, 120, CYP),
             (360, 430, 200, 320, W), (580, 430, 200, 150, AI), (580, 600, 200, 150, VIP), (800, 430, 440, 150, W),
             (800, 600, 210, 150, VIL), (1030, 600, 210, 150, CY)]
    out = [glow(680, 505, 170)]
    for x, y, w, h, fl in tiles:
        out.append(rr(x, y, w, h, 22, fl))
    return "".join(out)


def field_curve(y0, amp, freq, phase, tilt, off=0.0):
    """Points along a rolling field's top edge, lowered by off."""
    pts = []
    for x in range(-40, 1681, 40):
        y = y0 + off + tilt * (x - 800) / 800 + amp * math.sin(x / 1600 * 2 * math.pi * freq + phase)
        pts.append((x, y))
    return pts


def field(y0, amp, freq, phase, tilt):
    pts = field_curve(y0, amp, freq, phase, tilt)
    return "M -40 960 " + " ".join(f"L {x} {y:.1f}" for x, y in pts) + " L 1680 960 Z"


def furrow(y0, amp, freq, phase, tilt, off, t):
    """A thin band that follows the field's curve, off below its edge."""
    top = field_curve(y0, amp, freq, phase, tilt, off)
    bot = field_curve(y0, amp, freq, phase, tilt, off + t)[::-1]
    return "M " + " L ".join(f"{x} {y:.1f}" for x, y in top + bot) + " Z"


@hero("welcome-to-spaarke",
      "A sun in the AI gradient rises over rolling fields of cut paper, light violet, cyan, violet and navy, each "
      "striped with furrows, with rings of pale paper spreading behind it like the first light of morning.",
      name="hero-v3.svg")
def _():
    out = [circ(800, 520, 360, VIP, "p"), circ(800, 520, 270, CYP, "p"), circ(800, 520, 200, W, "s"),
           glow(800, 500, 260), circ(800, 520, 150, AI, "s")]
    layers = [  # y0, amp, freq, phase, tilt, field, furrows, shadow
        (540, 20, 1.3, 0.4, -24, VIL, VIP, "p"),
        (630, 30, 1.1, 2.1, 34, CY, CYL, "p"),
        (720, 26, 0.9, 3.7, -38, VI, VIL, "l"),
        (815, 22, 1.2, 5.1, 22, NV, VI, "l"),
    ]
    for y0, amp, fq, ph, tl, fill, fur, sh in layers:
        out.append(pth(field(y0, amp, fq, ph, tl), fill, sh))
        for off in (24, 46, 68):
            out.append(pth(furrow(y0, amp, fq, ph, tl, off, 7), fur, None))
    return "".join(out)


@hero("probabilistic-vs-deterministic",
      "On the left, paper dots of many sizes scatter loosely; on the right, the same dots fall into an even grid of "
      "violet and cyan, and the point where they meet is a dot in the AI gradient.")
def _():
    rnd = random.Random(21)
    out = []
    for _ in range(24):
        out.append(circ(rnd.randint(230, 730), rnd.randint(190, 710), rnd.randint(12, 34),
                        rnd.choice([CYL, VIL, CY, W, VIP]), "s"))
    for r in range(5):
        for c in range(5):
            x, y = 880 + c * 100, 250 + r * 100
            if (r, c) == (2, 0):
                out.append(glow(x, y, 130) + circ(x, y, 34, AI, "s"))
            else:
                out.append(circ(x, y, 24, VI if (r + c) % 2 else CY, "s"))
    return "".join(out)


@hero("the-ux-that-legal-iq-requires",
      "Layered paper cards float over one another: a large white card with pale cyan rows and a small pill in the AI "
      "gradient, a violet card in front of it and a pale cyan card behind.")
def _():
    out = [rr(320, 560, 280, 220, 24, CYL, "p"),
           rr(440, 180, 720, 520, 28, W, "l"),
           rr(470, 210, 120, 460, 16, VIP, None),
           rr(620, 210, 510, 50, 12, CYP, None)]
    for k, w in enumerate([440, 380, 470, 320, 400]):
        out.append(rr(620, 290 + k * 56, w, 22, 11, CYL, None))
    out.append(glow(720, 620, 120) + rr(640, 600, 160, 40, 20, AI, "s"))
    out.append(rr(1010, 320, 310, 260, 24, VI, "l"))
    for k, w in enumerate([220, 180, 240]):
        out.append(rr(1040, 360 + k * 50, w, 20, 10, "#9F88FF", None))
    return "".join(out)


@hero("managing-legal-operations",
      "Paper strips in pale cyan, light violet, cyan and white flow in from the left at many angles, pass under a "
      "violet paper ring, and leave on the right in even parallel lines; one strip is in the AI gradient.")
def _():
    ys = [150, 250, 350, 460, 570, 680, 780]
    fills = [CYL, VIL, CY, AI, W, VIL, CYL]
    strips = []
    for k, (y, fl) in enumerate(zip(ys, fills)):
        yo = 450 + (k - 3) * 26
        d = f"M 40 {y} C 420 {y}, 560 {yo}, 800 {yo} L 1560 {yo}"
        strips.append(f'<path d="{d}" fill="none" stroke="{fl}" stroke-width="16" stroke-linecap="round" filter="url(#s)"/>')
    ring = f"M 625 450 A 175 175 0 1 0 975 450 A 175 175 0 1 0 625 450 Z M 680 450 A 120 120 0 1 1 920 450 A 120 120 0 1 1 680 450 Z"
    return "".join(strips) + pth(ring, VI, "l", ' fill-rule="evenodd"')


@hero("building-the-legal-operations-intelligence-platform",
      "Four curved paper segments in violet, cyan, navy and light violet form a ring around a disc in the AI gradient, "
      "a loop that closes on itself.")
def _():
    out = []
    for i, fl in enumerate([VI, CY, NV, VIL]):
        a0 = -90 + i * 90 + 4
        out.append(pth(sector(800, 450, 205, 305, a0, a0 + 82), fl, "l" if i == 0 else "p"))
    return "".join(out) + glow(800, 450, 190) + circ(800, 450, 72, AI, "s")


@hero("legal-operations-ontology",
      "Paper discs in violet, cyan and pale tones are joined by fine violet lines into a network around one central "
      "disc in the AI gradient.")
def _():
    c = (800, 450, 56)
    r1 = [(560, 300, 38, VI), (1040, 290, 34, CY), (1100, 560, 40, VIL), (560, 610, 36, CY), (800, 200, 26, CYL), (820, 705, 30, VI)]
    r2 = [(330, 420, 24, CYL), (380, 200, 18, VIP), (1270, 420, 26, VIP), (1240, 230, 20, CYL), (330, 700, 20, VIL), (1250, 690, 22, CY)]
    links = [(0, 0), (0, 1), (1, 3), (2, 2), (2, 5), (3, 4), (3, 0), (4, 1), (5, 5), (1, 2)]
    out = []
    for x, y, _, _ in r1:
        out.append(fine(f"M {c[0]} {c[1]} L {x} {y}", 0.45))
    for a, b in links:
        out.append(fine(f"M {r1[a][0]} {r1[a][1]} L {r2[b][0]} {r2[b][1]}", 0.35))
    for i in range(len(r1)):
        j = (i + 1) % len(r1)
        if i in (0, 2, 4):
            out.append(fine(f"M {r1[i][0]} {r1[i][1]} L {r1[j][0]} {r1[j][1]}", 0.3))
    for x, y, r, fl in r1 + r2:
        out.append(circ(x, y, r, fl, "s"))
    out.append(glow(c[0], c[1], 160) + circ(*c, AI, "s"))
    return "".join(out)


@hero("from-spend-analytics-to-legal-operations-intelligence",
      "Paper bars rise from left to right on a navy base, from pale cyan through cyan and violet, joined at their tops "
      "by a fine violet line; the tallest bar is in the AI gradient.")
def _():
    hs = [140, 190, 170, 240, 300, 280, 380, 470]
    fills = [CYP, CYL, CYL, CY, CY, VIL, VI, AI]
    out, tops = [], []
    for i, (h, fl) in enumerate(zip(hs, fills)):
        x = 360 + i * 110
        if fl == AI:
            out.append(glow(x + 35, 700 - h + 60, 170))
        out.append(rr(x, 700 - h, 70, h + 20, 14, fl))
        tops.append((x + 35, 700 - h - 34))
    out.append(fine("M " + " L ".join(f"{x:.0f} {y:.0f}" for x, y in tops), 0.45))
    for x, y in tops:
        out.append(circ(x, y, 6, VI, None))
    out.append(rr(300, 700, 1000, 48, 24, NV, "l"))
    return "".join(out)


@hero("knowledge-management-legal-operations-intelligence",
      "Long paper blades in white, pale cyan, light violet and cyan open into a fan from a navy pivot, with one blade "
      "in the AI gradient.")
def _():
    out = []
    fills = [W, CYL, VIP, CY, W, VIL, AI, CYL, W]
    for i, fl in enumerate(fills):
        a = -64 + i * 16
        out.append(rot(rr(770, 290, 60, 490, 30, fl), a, 800, 760))
    return glow(1010, 420, 200) + "".join(out) + circ(800, 760, 46, NV, "l")


@hero("the-spaarke-method",
      "Five rounded paper petals, each a little longer than the last, turn around a center like a pinwheel, from "
      "pale cyan to violet, around a disc in the AI gradient.")
def _():
    out = []
    lens = [210, 240, 270, 300, 330]
    fills = [CYP, CYL, CY, VIL, VI]
    for i, (h, fl) in enumerate(zip(lens, fills)):
        out.append(rot(rr(800 - 62, 450 - 40 - h, 124, h, 62, fl), i * 72 + 18, 800, 450))
    return "".join(out) + glow(800, 450, 160) + circ(800, 450, 70, AI, "s")


@hero("microsoft-is-now-the-platform-for-legal-ai",
      "A wide navy paper platform carries many different paper shapes, a violet circle, a cyan triangle, a light "
      "violet square, a white column and a pale cyan half disc, with a disc in the AI gradient above the column.")
def _():
    out = [circ(420, 540, 70, VI),
           pth("M 560 612 L 700 612 L 630 450 Z", CY),
           rr(730, 472, 140, 140, 18, VIL),
           rr(900, 360, 90, 262, 45, W),
           pth("M 1010 612 A 92 92 0 0 1 1194 612 Z", CYL),
           circ(1260, 572, 40, VIP),
           glow(945, 300, 150), circ(945, 300, 46, AI, "s"),
           rr(260, 610, 1080, 80, 40, NV, "l")]
    return scale("".join(out), 1.22, 800, 500)


@hero("features-are-not-a-product",
      "Loose paper pieces in white, cyan and light violet drift at odd angles on the left; on the right, pieces like "
      "them sit fitted into a violet paper tray layered over a navy sheet, and one of the fitted pieces is in the AI "
      "gradient.")
def _():
    loose = [(300, 230, 120, 84, -16, W), (470, 170, 92, 92, 12, CYL), (330, 420, 150, 70, 9, VIL),
             (520, 330, 84, 120, -8, CY), (290, 600, 104, 104, 22, VIP), (480, 560, 130, 80, -20, W),
             (600, 220, 70, 70, 28, VIL)]
    out = []
    for x, y, w, h, a, fl in loose:
        out.append(rot(rr(x, y, w, h, 16, fl, "s"), a, x + w / 2, y + h / 2))
    # the product: every piece seated in one tray, layered over a navy sheet
    tx, ty, tw, th = 720, 210, 560, 480
    out.append(rot(rr(tx + 40, ty + 30, tw, th, 34, NV, "l"), 4, tx + tw / 2, ty + th / 2))
    out.append(rr(tx, ty, tw, th, 34, VI, "l"))
    out.append(rr(tx + 26, ty + 26, tw - 52, th - 52, 22, "#6A4BEE", None))
    cells = [(0, 0, 1, 1, W), (1, 0, 1, 1, CYL), (2, 0, 1, 2, VIP),
             (0, 1, 2, 1, AI), (0, 2, 1, 1, CY), (1, 2, 2, 1, W)]
    gx, gy, cw, ch, gap = tx + 46, ty + 46, 140, 117, 18
    for c, r, sw, sh, fl in cells:
        x, y = gx + c * (cw + gap), gy + r * (ch + gap)
        w, h = sw * cw + (sw - 1) * gap, sh * ch + (sh - 1) * gap
        if fl == AI:
            out.append(glow(x + w / 2, y + h / 2, 170))
        out.append(rr(x, y, w, h, 14, fl, "s"))
    # shifted left so the square index crop (x 350..1250) keeps the whole tray
    return f'<g transform="translate(-95 0)">{"".join(out)}</g>'


# ------------------------------------------------------------------ The Imperative to Transform series
@hero("building-a-technology-led-legal-practice",
      "An arch of cut-paper blocks in white, pale cyan and light violet rises from a navy base, closed at the top by "
      "a keystone in a cyan to violet to magenta to orange gradient.")
def _():
    cx, cy, r0, r1, n = 800, 690, 210, 360, 9
    fills = [CYL, VIP, W, VIL, AI, VIL, W, VIP, CYL]
    out = [glow(800, 360, 230)]
    span = 180 / n
    for i in range(n):
        a0, a1 = 180 + i * span + 1.6, 180 + (i + 1) * span - 1.6
        out.append(pth(sector(cx, cy, r0, r1, a0, a1), fills[i], "s" if fills[i] == AI else "p"))
    out.append(rr(380, 690, 840, 74, 18, NV, "l"))
    out.append(rr(430, 664, 740, 30, 12, W))
    return "".join(out)


@hero("from-human-capital-to-operating-capability",
      "A grid of small paper discs in white, pale cyan and light violet on the left, joined by fine violet lines to "
      "a large ring in a cyan to violet to magenta to orange gradient on the right.")
def _():
    out = []
    ring = (1010, 450)
    fills = [W, CYL, VIP, W, VIL, CYP, W, CYL, VIL, W, CYP, VIP, CYL, W, VIL, W]
    for k in range(16):
        r, c = divmod(k, 4)
        x, y = 400 + c * 78, 330 + r * 78
        out.append(fine(f"M {x + 30:.0f} {y:.0f} C {760:.0f} {y:.0f} {820:.0f} {ring[1]:.0f} {ring[0] - 175:.0f} "
                        f"{ring[1]:.0f}", 0.28, 1.6))
    for k in range(16):
        r, c = divmod(k, 4)
        out.append(circ(400 + c * 78, 330 + r * 78, 26, fills[k]))
    out.append(glow(*ring, 260))
    out.append(circ(*ring, 190, AI, "l"))
    out.append(circ(*ring, 112, W))
    out.append(circ(*ring, 70, CYP, None))
    return "".join(out)


@hero("the-capability-dividend",
      "Quarter-circle bands of cut paper fan outward from a lower corner, growing in size from pale cyan to light "
      "violet to cyan, with the largest outer band in a cyan to violet to magenta to orange gradient.")
def _():
    cx, cy = 470, 790
    bands = [(0, 130, VIP), (150, 240, CYP), (260, 350, VIL), (370, 460, CY), (480, 580, AI)]
    out = [glow(800, 380, 260)]
    for r0, r1, fl in bands:
        if r0 == 0:
            out.append(pth(f"M {cx} {cy} L {cx} {cy - r1} A {r1} {r1} 0 0 1 {cx + r1} {cy} Z", fl))
        else:
            out.append(pth(sector(cx, cy, r0, r1, 270, 360), fl, "s" if fl == AI else "p"))
    out.append(rr(380, 780, 860, 40, 14, NV, "l"))
    return "".join(out)


@hero("financing-the-transformation",
      "Three paper pillars in white, pale cyan and light violet stand on a navy foundation and carry a long beam in "
      "a cyan to violet to magenta to orange gradient across their tops.")
def _():
    out = [glow(800, 300, 240)]
    out.append(rr(360, 700, 880, 70, 20, NV, "l"))
    for x, h, fl in [(450, 360, W), (735, 360, CYL), (1020, 360, VIL)]:
        out.append(rr(x, 700 - h, 130, h, 14, fl))
        out.append(rr(x - 18, 700 - h - 26, 166, 30, 10, VIP if fl != VIP else W))
    out.append(rr(400, 268, 800, 62, 20, AI, "s"))
    return "".join(out)


@hero("the-imperative-to-transform-ip-law",
      "A faceted paper crystal in the cyan to violet to magenta to orange gradient, framed by pale cyan and violet "
      "facets, rests on a fanned stack of white and pale cyan sheets.")
def _():
    out = []
    for a, fl in [(-10, CYP), (-4, W), (3, VIP), (9, W)]:
        out.append(rot(rr(560, 360, 480, 400, 20, fl), a, 800, 760))
    out.append(glow(800, 420, 240))
    cx, cy = 800, 430
    top, left, right, bot = (cx, cy - 230), (cx - 190, cy - 40), (cx + 190, cy - 40), (cx, cy + 230)
    ml, mr = (cx - 70, cy - 40), (cx + 70, cy - 40)
    facet = lambda *p: "M " + " L ".join(f"{x:.0f} {y:.0f}" for x, y in p) + " Z"
    out.append(pth(facet(top, left, ml), CYL))
    out.append(pth(facet(top, mr, right), VIL))
    out.append(pth(facet(left, ml, bot), CYP))
    out.append(pth(facet(mr, right, bot), VI))
    out.append(pth(facet(top, ml, bot, mr), AI, "s"))
    return "".join(out)


@hero("beyond-cost-savings",
      "Five paper columns stand on a navy base. The first three, in white, light cyan and pale violet, step down "
      "in height; the last two, in light violet and a cyan to violet to magenta to orange gradient, rise well above "
      "them.")
def _():
    out = [glow(1060, 330, 250)]
    out.append(rr(360, 720, 880, 60, 20, NV, "l"))
    cols = [(395, 330, W), (565, 270, CYL), (735, 210, VIP), (905, 360, VIL), (1075, 500, AI)]
    for x, h, fl in cols:
        out.append(rr(x, 720 - h, 130, h, 14, fl, "s" if fl == AI else "p"))
    return "".join(out)


@hero("redefining-the-legal-business-model",
      "Two stacks of cut paper blocks stand on a navy base. The left stack, in white, light cyan and pale violet, is "
      "made of tall even layers; the right stack rises higher, with a slimmer white and cyan base and a large top "
      "block in a cyan to violet to magenta to orange gradient.")
def _():
    out = [glow(1010, 330, 260)]
    out.append(rr(360, 740, 880, 56, 20, NV, "l"))
    x, w = 470, 220
    for y0, h, fl in [(500, 240, W), (340, 160, CYL), (240, 100, VIP)]:
        out.append(rr(x, y0, w, h - 12, 14, fl))
    x = 900
    for y0, h, fl in [(580, 160, W), (470, 110, CYL), (170, 300, AI)]:
        out.append(rr(x, y0, w, h - 12, 14, fl, "s" if fl == AI else "p"))
    out.append(fine("M 700 300 C 780 250 830 230 880 240", 0.45, 2.5))
    return "".join(out)


# ------------------------------------------------------------------ output
def titles():
    t = {}
    blog = os.path.join(ROOT, "content", "blog")
    for f in os.listdir(blog):
        if not f.endswith(".mdx"):
            continue
        s = open(os.path.join(blog, f), encoding="utf-8").read()
        h = re.search(r'^heroImage:\s*"/articles/([^/]+)/', s, re.M)
        ti = re.search(r'^title:\s*"(.+)"\s*$', s, re.M) or re.search(r"^title:\s*'(.+)'\s*$", s, re.M)
        if h and ti:
            t[h.group(1)] = ti.group(1)
    return t


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def to_dark(body):
    for light, dark in DARK_MAP.items():
        body = body.replace(f'fill="{light}"', f'fill="{dark}"')
    return body


def write(slug, name, ttl, desc, body, defs):
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" '
           'role="img" aria-labelledby="hero-title hero-desc">'
           f'<title id="hero-title">{esc(ttl)}</title><desc id="hero-desc">{esc(desc)}</desc>{defs}'
           '<rect width="1600" height="900" fill="url(#canvas)"/>'
           f'{body}<rect width="1600" height="900" filter="url(#grain)"/></svg>\n')
    out = os.path.join(ROOT, "public", "articles", slug, name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w", encoding="utf-8", newline="\n").write(svg)


def main():
    filt = sys.argv[1] if len(sys.argv) > 1 else ""
    names = titles()
    n = 0
    for slug, (fn, desc, name) in HEROES.items():
        if filt and filt not in slug:
            continue
        ttl = names.get(slug, slug)
        assert chr(0x2014) not in desc, slug  # no em dashes in the description we write
        body = fn()
        write(slug, name, ttl, desc, body, DEFS)
        n += 1
        # hero-v2.svg -> hero-v2-dark.svg; same drawing on a navy ground
        write(slug, name.replace(".svg", "-dark.svg"), ttl, desc + " Shown on a dark navy ground.",
              to_dark(body), DEFS_DARK)
        n += 1
    print(f"wrote {n} heroes")


if __name__ == "__main__":
    main()
