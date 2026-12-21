"""Exhibits for The Imperative to Transform series, drawn as light SVG diagrams.

The style follows content-platform/voice/visual-identity.md, section 5, and
public/articles/features-are-not-a-product/exhibit-4.svg: a white card with a
faint border, nodes in #EDF1FB with a #C9D6F5 edge, interface blue #5078DC for
the element the exhibit is about, navy #1A1E2A for weight, slate for the
comparison series, Inter Tight, solid lines only.

Every quantitative exhibit is attributed survey data or an explicitly
hypothetical model. The model's assumptions are printed in the note line at
the foot of each chart and the arithmetic is done here, from the inputs, so
the chart and the article cannot drift apart (series overview, "Exhibit
methodology and provenance"). Tables (Exhibit 2 of the first article, Exhibit
3 of the financing article) are markdown in the MDX, not drawn here.

Run from the repo root:
  python scripts/generate-imperative-exhibits.py            # all exhibits
  python scripts/generate-imperative-exhibits.py dividend   # slugs containing "dividend"
Writes public/articles/<slug>/exhibit-N.svg.
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BLUE, PALE, EDGE, NAVY = "#5078DC", "#EDF1FB", "#C9D6F5", "#1A1E2A"
SLATE, MUTED, GRID, MID = "#8A94A6", "#5B6475", "#E6E9F0", "#9DB3EA"
FONT = "'Inter Tight', Inter, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"

W_, H_ = 1200, 640  # default canvas


# ------------------------------------------------------------------ primitives
def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=18, fill=NAVY, anchor="start", weight=400, extra=""):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" '
            f'font-weight="{weight}"{extra}>{esc(s)}</text>')


def lines(x, y, rows, size=18, fill=NAVY, anchor="start", weight=400, lh=None):
    lh = lh or size * 1.35
    return "".join(text(x, y + i * lh, r, size, fill, anchor, weight) for i, r in enumerate(rows))


def rect(x, y, w, h, fill, rx=0, stroke=None, sw=2):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ""
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{s}/>'


def line(x1, y1, x2, y2, stroke=GRID, sw=1.5, arrow=False):
    m = ' marker-end="url(#head)"' if arrow else ""
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" '
            f'stroke-width="{sw}"{m}/>')


def poly(pts, stroke, sw=4, fill="none"):
    p = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return (f'<polyline points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" '
            f'stroke-linejoin="round" stroke-linecap="round"/>')


def dot(x, y, fill, r=7):
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fill}" stroke="#FFFFFF" stroke-width="2"/>'


def svg(slug, n, title, desc, body, w=W_, h=H_):
    sid = f"ex{n}"
    out = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" '
        f'aria-labelledby="{sid}-title {sid}-desc" font-family="{FONT}">\n'
        f'  <title id="{sid}-title">{esc(title)}</title>\n'
        f'  <desc id="{sid}-desc">{esc(desc)}</desc>\n'
        '  <defs><marker id="head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" '
        f'orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="{BLUE}"/></marker></defs>\n'
        f'  <rect x="1" y="1" width="{w - 2}" height="{h - 2}" rx="16" fill="#FFFFFF" stroke="#0A0A0A" '
        'stroke-opacity="0.08" stroke-width="2"/>\n'
        f"  {body}\n</svg>\n"
    )
    assert chr(0x2014) not in out and chr(0x2013) not in out, (slug, n)
    path = os.path.join(ROOT, "public", "articles", slug, f"exhibit-{n}.svg")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8", newline="\n").write(out)
    return path


def note(s, w=W_, h=H_):
    return text(60, h - 28, s, 15, MUTED)


def legend(x, y, items, size=17):
    out, cx = [], x
    for label, color, kind in items:
        if kind == "line":
            out.append(line(cx, y - 6, cx + 34, y - 6, color, 4))
        else:
            out.append(rect(cx, y - 15, 22, 16, color, 3))
        tx = cx + (44 if kind == "line" else 32)
        out.append(text(tx, y, label, size))
        cx = tx + len(label) * size * 0.52 + 34
    return "".join(out)


def money(v, unit=""):
    return f"${v:,.0f}{unit}"


# ------------------------------------------------------------------ chart kits
class Axes:
    """Linear axes inside a plot box. y grows upward."""

    def __init__(self, x0, y0, x1, y1, xmin, xmax, ymin, ymax):
        self.x0, self.y0, self.x1, self.y1 = x0, y0, x1, y1
        self.xmin, self.xmax, self.ymin, self.ymax = xmin, xmax, ymin, ymax

    def X(self, v):
        return self.x0 + (v - self.xmin) / (self.xmax - self.xmin) * (self.x1 - self.x0)

    def Y(self, v):
        return self.y1 - (v - self.ymin) / (self.ymax - self.ymin) * (self.y1 - self.y0)

    def ygrid(self, ticks, fmt, label=None):
        out = []
        for t in ticks:
            y = self.Y(t)
            out.append(line(self.x0, y, self.x1, y, GRID, 1.5))
            out.append(text(self.x0 - 14, y + 6, fmt(t), 16, MUTED, "end"))
        if label:
            cx, cy = self.x0 - 78, (self.y0 + self.y1) / 2
            out.append(f'<text x="{cx}" y="{cy}" font-size="16" fill="{MUTED}" text-anchor="middle" '
                       f'transform="rotate(-90 {cx} {cy})">{esc(label)}</text>')
        return "".join(out)

    def xticks(self, ticks, fmt, label=None):
        out = [line(self.x0, self.y1, self.x1, self.y1, SLATE, 1.5)]
        for t in ticks:
            out.append(text(self.X(t), self.y1 + 28, fmt(t), 16, MUTED, "middle"))
        if label:
            out.append(text((self.x0 + self.x1) / 2, self.y1 + 58, label, 16, MUTED, "middle"))
        return "".join(out)


def stacked_bars(ax, cats, series, bar_w, totals_fmt, cat_size=17):
    """cats: list of (label_lines); series: list of (name, color, values)."""
    out = []
    n = len(cats)
    step = (ax.x1 - ax.x0) / n
    for i, cat in enumerate(cats):
        cx = ax.x0 + step * (i + 0.5)
        base = 0
        for _, color, vals in series:
            v = vals[i]
            if v:
                y_top, y_bot = ax.Y(base + v), ax.Y(base)
                out.append(rect(cx - bar_w / 2, y_top, bar_w, y_bot - y_top, color))
            base += v
        if totals_fmt:
            out.append(text(cx, ax.Y(base) - 12, totals_fmt(base, i), 19, NAVY, "middle", 600))
        out.append(lines(cx, ax.y1 + 30, cat, cat_size, NAVY, "middle"))
    return "".join(out)


def flow(boxes, y=150, h=300, x0=60, x1=1140, gap=46, focus=None, head_y=None):
    """Left-to-right boxes joined by arrows. boxes: (title, [rows])."""
    n = len(boxes)
    w = (x1 - x0 - gap * (n - 1)) / n
    out = []
    for i, (title, rows) in enumerate(boxes):
        x = x0 + i * (w + gap)
        hot = i == focus
        out.append(rect(x, y, w, h, BLUE if hot else PALE, 12, None if hot else EDGE))
        fg = "#FFFFFF" if hot else NAVY
        out.append(lines(x + w / 2, y + 58, title if isinstance(title, list) else [title], 23, fg, "middle", 600, 30))
        ty = y + (118 if isinstance(title, list) and len(title) > 1 else 104)
        out.append(lines(x + w / 2, ty, rows, 18, fg, "middle", 400, 28))
        if i < n - 1:
            ay = head_y or (y + h / 2)
            out.append(line(x + w + 8, ay, x + w + gap - 8, ay, BLUE, 2.5, True))
    return "".join(out)


# ------------------------------------------------------------------ registry
EXHIBITS = []


def exhibit(slug, n):
    def deco(fn):
        EXHIBITS.append((slug, n, fn))
        return fn
    return deco


# ================================================================== Article I
S1 = "building-a-technology-led-legal-practice"


@exhibit(S1, 1)
def _():
    data = [(["In-house legal professionals who expect outside", "firms to change commercial models as AI use grows"], 71, BLUE),
            (["Law firm professionals reporting no change", "to pricing structures in response to AI"], 62, SLATE)]
    ax = Axes(560, 70, 1110, 500, 0, 100, 0, 1)
    out = []
    for t in range(0, 101, 20):
        x = ax.X(t)
        out.append(line(x, 70, x, 500, GRID, 1.5))
        out.append(text(x, 530, f"{t}%", 16, MUTED, "middle"))
    out.append(text((ax.x0 + ax.x1) / 2, 562, "Share of respondents", 16, MUTED, "middle"))
    for i, (lab, v, c) in enumerate(data):
        y = 120 + i * 200
        out.append(rect(ax.x0, y, ax.X(v) - ax.x0, 110, c, 4))
        out.append(text(ax.X(v) + 14, y + 64, f"{v}%", 26, NAVY, "start", 700))
        out.append(lines(530, y + 46, lab, 18, NAVY, "end", 400, 26))
    out.append(note("Source: Thomson Reuters Institute, Future of Professionals Report 2026: Legal. "
                    "Different respondent groups and survey questions; not a matched comparison."))
    return ("In-house legal professionals expect outside firms to change their commercial models, while most law "
            "firm professionals report no change to pricing",
            "Two horizontal bars. 71% of in-house legal professionals expect outside firms to change their commercial "
            "models as AI use increases. 62% of law firm professionals report no change to pricing structures in "
            "response to AI. The two figures come from different respondent groups and survey questions.",
            "".join(out))


def cost_index_lines(ax, conv_var, tech_var):
    xs = [1, 2, 3, 4, 5]
    conv = [100 * ((1 - conv_var) + conv_var * x) for x in xs]
    tech = [100 * ((1 - tech_var) + tech_var * x) for x in xs]
    area = [(ax.X(x), ax.Y(v)) for x, v in zip(xs, conv)] + [(ax.X(x), ax.Y(v)) for x, v in zip(xs[::-1], tech[::-1])]
    out = [f'<polygon points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in area)}" fill="{PALE}"/>']
    out.append(poly([(ax.X(x), ax.Y(v)) for x, v in zip(xs, conv)], SLATE))
    out.append(poly([(ax.X(x), ax.Y(v)) for x, v in zip(xs, tech)], BLUE))
    for x, a, b in zip(xs, conv, tech):
        out.append(dot(ax.X(x), ax.Y(a), SLATE))
        out.append(dot(ax.X(x), ax.Y(b), BLUE))
    out.append(text(ax.X(5) + 14, ax.Y(conv[-1]) + 6, f"{conv[-1]:.0f}", 17, SLATE, "start", 600))
    out.append(text(ax.X(5) + 14, ax.Y(tech[-1]) + 6, f"{tech[-1]:.0f}", 17, BLUE, "start", 600))
    return "".join(out)


# Same sensitivities as Beyond Cost Savings and The Capability Dividend:
# 70% of conventional cost and 20% of technology-led cost vary with workload.
@exhibit(S1, 3)
def _():
    ax = Axes(170, 90, 1080, 500, 1, 5, 0, 400)
    body = (ax.ygrid(range(0, 401, 100), lambda t: f"{t}", "Delivery cost index (current workload = 100)")
            + ax.xticks([1, 2, 3, 4, 5], lambda t: f"{t}x", "Workload, as a multiple of today")
            + cost_index_lines(ax, 0.7, 0.2)
            + legend(190, 58, [("Conventional operations (70% varies with workload)", SLATE, "line"),
                               ("Technology-led (20% varies)", BLUE, "line")])
            + note("Illustrative cost index; both start at 100. Assumes no added fixed-capacity step and no "
                   "change in quality over the modeled range."))
    return ("When less of the cost varies with workload, the cost of additional output rises far more slowly",
            "Line chart of a delivery cost index against workload from one to five times today's level. In "
            "conventional operations, where 70% of cost varies with workload, the index rises from 100 to 170, "
            "240, 310 and 380. In a technology-led operation, where 20% varies, it rises from 100 to 120, 140, 160 "
            "and 180. The shaded gap between the lines widens as workload grows.",
            body)


@exhibit(S1, 4)
def _():
    body = flow([("Operational", ["Quality", "Throughput", "Unit costs"]),
                 ("Economic", ["Scalability", "Service margin", "Value capture"]),
                 ("Strategic", ["New capabilities", "Differentiation", "Business models"])],
                y=60, h=230, focus=2)
    body += lines(600, 340, ["Operational results supply the evidence. Economic and strategic value require the "
                             "firm to commercialize them,",
                             "and the levels are not automatically additive."], 17, MUTED, "middle", 400, 26)
    return ("Operational gains supply the evidence for economic and strategic value, which depends on commercial "
            "realization",
            "Three boxes joined by arrows from left to right. Operational: quality, throughput and unit costs. "
            "Economic: scalability, service margin and value capture. Strategic, highlighted: new capabilities, "
            "differentiation and business models.",
            body, 1200, 400)


# ================================================================== Article II
S2 = "from-human-capital-to-operating-capability"


@exhibit(S2, 1)
def _():
    items, rate, mins_before, mins_after, ai = 20000, 45, 12, 4, 0.75
    before = rate * mins_before / 60
    labor_after = rate * mins_after / 60
    ax = Axes(200, 110, 1080, 500, 0, 10, 0, 10)
    body = ax.ygrid(range(0, 11, 2), lambda t: f"${t}", "Modeled variable cost per accepted item")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    body += stacked_bars(ax, [["Conventional workflow"], ["Technology-led workflow"]],
                         [("Allocated labor", SLATE, [before, labor_after]),
                          ("Incremental AI", BLUE, [0, ai])],
                         230, lambda v, i: f"${v:,.2f}")
    body += legend(760, 70, [("Allocated labor", SLATE, "box"), ("Incremental AI", BLUE, "box")])
    body += note(f"Hypothetical: {items:,} items a year; ${rate}/hour fully loaded; {mins_before} vs {mins_after} "
                 f"minutes of human effort; ${ai:.2f} AI consumption per item. Excludes platform overhead and transition.")
    return ("A redesigned workflow reduces the modeled variable cost of each accepted item from $9.00 to $3.75",
            "Two bars. The conventional workflow costs $9.00 of allocated labor per accepted item. The technology-led "
            "workflow costs $3.75: $3.00 of allocated labor and $0.75 of incremental AI consumption.",
            body)


@exhibit(S2, 2)
def _():
    body = flow([("Resources", ["People", "and hours"]),
                 ("Activities", ["Accepted", "completed work"]),
                 ("Capacity", ["Scope and", "service levels"]),
                 ("Value", ["Strategic and", "economic benefit"])],
                y=60, h=230, focus=2, gap=40)
    body += lines(600, 340, ["The levels coexist: different kinds of work suit different arrangements. Value informs "
                             "pricing; fees", "need not be contingent on legal outcomes."], 17, MUTED, "middle", 400, 26)
    return ("Legal services can be bought at four levels of commercial abstraction, from resources to value",
            "Four boxes joined by arrows. Resources: people and hours. Activities: accepted completed work. "
            "Capacity, highlighted: scope and service levels. Value: strategic and economic benefit.",
            body, 1200, 400)


@exhibit(S2, 3)
def _():
    inhouse, markup = 150, 0.30
    tech, human, other = 50, 45, 10
    ax = Axes(200, 110, 1080, 500, 0, 220, 0, 220)
    body = ax.ygrid(range(0, 201, 50), lambda t: f"${t}K", "Annual cost or fee")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    body += stacked_bars(ax, [["In-house role"], ["Dedicated", "contracted role"], ["Technology-led", "configuration"]],
                         [("Human capacity and support", SLATE, [inhouse, inhouse * (1 + markup), human]),
                          ("Technology capability", BLUE, [0, 0, tech]),
                          ("Other service charges", NAVY, [0, 0, other])],
                         210, lambda v, i: f"${v:,.0f}K")
    body += legend(330, 70, [("Human capacity and support", SLATE, "box"), ("Technology capability", BLUE, "box"),
                             ("Other service charges", NAVY, "box")])
    body += note("Hypothetical fees and costs for the same accepted workload. Equivalent scope, quality and "
                 "availability must be validated; supplier cost is not shown.")
    return ("Comparing service configurations for an equivalent accepted workload, rather than job titles, changes "
            "the cost comparison",
            "Three bars. An in-house role costs $150,000 a year. A dedicated contracted role priced at cost plus 30% "
            "costs $195,000. A technology-led configuration costs $105,000: $45,000 of residual human support, "
            "$50,000 of technology capability and $10,000 of other service charges.",
            body)


@exhibit(S2, 4)
def _():
    body = flow([("Baseline", ["Volume, quality,", "response, support"]),
                 ("Pilot", ["Parallel delivery", "with fallback"]),
                 ("Accept", ["Test capacity,", "quality and access"]),
                 ("Operate", ["Monitor, and restore", "if below standard"])],
                y=60, h=230, focus=2, gap=40)
    # restore loop from Operate back to Pilot
    w = (1140 - 60 - 40 * 3) / 4
    xo = 60 + 3 * (w + 40) + w / 2
    xp = 60 + 1 * (w + 40) + w / 2
    body += (f'<path d="M {xo:.1f} 298 L {xo:.1f} 346 L {xp:.1f} 346 L {xp:.1f} 304" fill="none" '
             f'stroke="{BLUE}" stroke-width="2.5" marker-end="url(#head)"/>')
    body += text((xo + xp) / 2, 376, "Restore capacity and remediate when performance falls below the agreed threshold",
                 17, NAVY, "middle")
    body += note("Staff retirement or redeployment follows acceptance. Fallback and the period of overlap must be "
                 "funded.", h=460)
    return ("Resources are retired or redeployed only after the replacement capability has been accepted",
            "Four gates joined by arrows: Baseline (volume, quality, response and support), Pilot (parallel delivery "
            "with fallback), Accept, highlighted (test capacity, quality and access) and Operate (monitor, and "
            "restore if below standard). A return arrow from Operate to Pilot shows capacity being restored when "
            "performance falls below the agreed threshold.",
            body, 1200, 460)


# ================================================================== Article III
S3 = "the-capability-dividend"


@exhibit(S3, 1)
def _():
    W, H = 1200, 600
    src = [("Scalability", ["Growth in output without", "proportionate growth in", "people and cost"]),
           ("Service economics", ["Price, cost to serve and", "risk per unit of service", "decide who keeps the gain"]),
           ("Competitive advantage", ["Better outcomes and new", "services clients cannot", "readily obtain elsewhere"])]
    x0, gap, bw, y, bh = 60, 30, (1080 - 60) / 3, 60, 200
    body = ""
    for i, (t, rows) in enumerate(src):
        x = x0 + i * (bw + gap)
        body += rect(x, y, bw, bh, PALE, 12, EDGE)
        body += text(x + bw / 2, y + 52, t, 23, NAVY, "middle", 600)
        body += lines(x + bw / 2, y + 100, rows, 18, NAVY, "middle", 400, 27)
    cy = y + bh + 40
    body += rect(60, cy, 1080, 110, "#FFFFFF", 12, EDGE)
    body += text(600, cy + 36, "Realized only where three conditions hold", 18, MUTED, "middle", 600)
    for i, c in enumerate(["Market demand", "Execution of the change", "Commercial realization"]):
        cx = 60 + 1080 * (i + 0.5) / 3
        body += text(cx, cy + 78, c, 20, NAVY, "middle", 600)
    for i in range(3):
        cx = x0 + i * (bw + gap) + bw / 2
        body += line(cx, y + bh + 4, cx, cy - 6, BLUE, 2.5, True)
    dy = cy + 110 + 26
    body += line(600, cy + 112, 600, dy - 6, BLUE, 2.5, True)
    body += rect(260, dy, 680, 84, BLUE, 12)
    body += text(600, dy + 36, "The Capability Dividend", 22, "#FFFFFF", "middle", 700)
    body += text(600, dy + 64, "Value captured, net of investment and transition cost", 17, "#FFFFFF", "middle")
    return ("The Capability Dividend comes from three sources and is realized under three conditions",
            "Three boxes side by side. Scalability: growth in output without proportionate growth in people and cost. "
            "Service economics: price, cost to serve and risk per unit of service decide who keeps the gain. "
            "Competitive advantage: better outcomes and new services clients cannot readily obtain elsewhere. Arrows "
            "lead to a band of three conditions: market demand, execution of the change and commercial realization. "
            "Below it, the Capability Dividend: value captured, net of investment and transition cost.",
            body, W, H)


def _s3_cost(conv_var, man_var, conv0=2.57, man0=2.827):
    return (man0 - conv0) / (conv0 * conv_var - man0 * man_var)


@exhibit(S3, 2)
def _():
    conv0, conv_var, man0, man_var = 2.57, 0.70, 2.827, 0.20

    def conv(g):
        return conv0 * ((1 - conv_var) + conv_var * (1 + g))

    def man(g):
        return man0 * ((1 - man_var) + man_var * (1 + g))

    cross = _s3_cost(conv_var, man_var)
    gap50 = conv(0.5) - man(0.5)
    ax = Axes(200, 110, 1060, 490, 0, 100, 2.0, 4.5)
    body = ax.ygrid([2.0, 2.5, 3.0, 3.5, 4.0, 4.5], lambda t: f"${t:.1f}M", "Annual cost of delivery")
    body += ax.xticks(range(0, 101, 20), lambda t: f"+{t}%" if t else "Today", "Workload growth")
    gs = [i / 100 for i in range(0, 101, 5)]
    body += poly([(ax.X(g * 100), ax.Y(conv(g))) for g in gs], SLATE)
    body += poly([(ax.X(g * 100), ax.Y(man(g))) for g in gs], BLUE)
    body += text(ax.X(100) + 12, ax.Y(conv(1)) + 6, f"${conv(1):.2f}M", 17, SLATE, "start", 600)
    body += text(ax.X(100) + 12, ax.Y(man(1)) + 6, f"${man(1):.2f}M", 17, BLUE, "start", 600)
    body += text(ax.X(0) + 12, ax.Y(man0) - 14, f"${man0:.3f}M", 16, BLUE, "start", 600)
    body += text(ax.X(0) + 12, ax.Y(conv0) + 26, f"${conv0:.2f}M", 16, SLATE, "start", 600)
    cx, cy = ax.X(cross * 100), ax.Y(conv(cross))
    body += dot(cx, cy, NAVY, 9)
    body += text(cx + 18, cy + 44, f"Lines cross at about {cross:.1%} growth", 17, NAVY, "start", 700)
    x50 = ax.X(50)
    y_top, y_bot = ax.Y(conv(0.5)), ax.Y(man(0.5))
    body += line(x50, y_top, x50, y_bot, NAVY, 2)
    body += line(x50 - 8, y_top, x50 + 8, y_top, NAVY, 2) + line(x50 - 8, y_bot, x50 + 8, y_bot, NAVY, 2)
    body += lines(x50 - 14, y_top - 32, [f"${gap50 * 1000:,.0f}K a year", "at +50% workload"], 16,
                  NAVY, "end", 600, 21)
    body += legend(220, 64, [("Current operating model (70% varies with workload)", SLATE, "line"),
                             ("Transformed operating model (20% varies)", BLUE, "line")], 16)
    body += note("Illustrative. Comparable workload and quality; the transformed model also includes new "
                 "capabilities. No capacity step-ups or inflation.")
    return (f"A transformed operating model that starts {(man0 / conv0 - 1):.0%} more expensive costs less once "
            f"workload grows by about {cross:.0%}",
            f"Two lines of annual cost of delivery against workload growth from today to double. The current operating "
            f"model starts at ${conv0:.2f} million and rises to ${conv(1):.2f} million, because 70% of the cost varies "
            f"with workload. The transformed operating model, which also covers new capabilities, starts higher at "
            f"${man0:.3f} million and rises to ${man(1):.2f} million, because 20% varies. The lines cross at about "
            f"{cross:.1%} growth. At 50% growth the transformed model costs about ${gap50 * 1000:,.0f},000 a year less.",
            body)


@exhibit(S3, 3)
def _():
    need = lambda h: h / (1 - h) * 100
    ax = Axes(200, 110, 1060, 490, 0, 60, 0, 150)
    body = ax.ygrid(range(0, 151, 25), lambda t: f"{t}%", "Matter volume increase needed")
    body += ax.xticks(range(0, 61, 10), lambda t: f"{t}%", "Reduction in effort per matter")
    hs = [i / 200 for i in range(0, 121)]
    body += poly([(ax.X(h * 100), ax.Y(need(h))) for h in hs], BLUE, 5)
    for h in (0.2, 0.4, 0.5, 0.6):
        x, y = ax.X(h * 100), ax.Y(need(h))
        hot = h == 0.5
        body += line(x, y + 10, x, ax.y1, MID, 1.5)
        body += dot(x, y, NAVY if hot else BLUE, 10 if hot else 7)
        lab = f"+{need(h):.1f}%".replace(".0%", "%")
        if h == 0.6:
            body += text(x - 16, y - 4, lab, 19, BLUE, "end", 700)
        else:
            body += text(x - 12, y - 18, lab, 19, NAVY if hot else BLUE, "end", 700)
    body += note("Illustrative. Constant collected rate and matter mix. Volume growth needed = h / (1 - h), where h "
                 "is the share of effort saved. Revenue only.")
    return ("Under effort-based pricing, halving the effort per matter requires twice as many matters to keep "
            "revenue whole",
            "A curve rising more steeply as effort per matter falls. To preserve revenue under effort-based pricing, a "
            "20% reduction in effort per matter needs 25% more matters, a 40% reduction needs 66.7% more, a 50% "
            "reduction needs 100% more, and a 60% reduction needs 150% more.",
            body)


@exhibit(S3, 4)
def _():
    ax = Axes(200, 110, 1060, 490, 0, 60, 0, 130)
    body = ax.ygrid(range(0, 131, 20), lambda t: f"{t}", "Index, today = 100")
    body += ax.xticks(range(0, 61, 10), lambda t: f"{t}%", "Share of effort performed by AI")
    hs = [i / 2 for i in range(0, 121)]
    hold = [(ax.X(h), ax.Y(100)) for h in hs]
    rise = [(ax.X(h), ax.Y(100 + 20 * h / 60)) for h in hs]
    band = " ".join(f"{x:.1f},{y:.1f}" for x, y in hold + rise[::-1])
    body += f'<polygon points="{band}" fill="{PALE}" stroke="none"/>'
    body += poly(rise, NAVY, 3) + poly(hold, NAVY, 3)
    price = [(ax.X(h), ax.Y(100 - h)) for h in hs]
    body += poly(price, BLUE, 5)
    x50 = ax.X(50)
    body += line(x50, ax.Y(100), x50, ax.Y(50), MID, 2)
    body += text(x50 + 12, ax.Y(75) + 6, "The price-value gap", 18, NAVY, "start", 700)
    body += text(ax.X(60) - 6, ax.Y(120) - 14, "Value delivered holds or rises", 17, NAVY, "end", 600)
    body += text(ax.X(60) - 6, ax.Y(40) + 30, "Effort-based price", 17, BLUE, "end", 700)
    body += note("Illustrative. Price falls in proportion to effort; value delivered to the client holds or rises "
                 "with quality and speed.")
    return ("As AI does more of the work, effort-based price falls while the value delivered holds or rises",
            "A falling line shows effort-based price dropping from 100 to 40 as the share of effort performed by AI "
            "rises from 0% to 60%. A shaded band above it shows value delivered holding at 100 or rising to 120. The "
            "space between them is labeled the price-value gap.",
            body)


@exhibit(S3, 5)
def _():
    rate_cost, hours0, other0, hours1, other1, fee0 = 200, 15, 500, 9, 700, 5000
    cost0 = hours0 * rate_cost + other0
    cost1 = hours1 * rate_cost + other1
    fees = [fee0, round(fee0 / hours0 * hours1), 4500, fee0]
    costs = [cost0, cost1, cost1, cost1]
    contrib = [f - c for f, c in zip(fees, costs)]
    saves = [None] + [fee0 - f for f in fees[1:]]
    dcon = [None] + [c - contrib[0] for c in contrib[1:]]
    W, H = 1200, 760
    ax = Axes(200, 120, 1100, 440, 0, 6000, 0, 6000)
    body = ax.ygrid(range(0, 6001, 1000), lambda t: f"${t:,}", "Fee per service")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    body += stacked_bars(ax, [["Original", "service"], ["Price tracks", "effort"], ["Shared-gain", "price"],
                              ["Value-based", "price"]],
                         [("Allocated delivery cost", SLATE, costs), ("Firm contribution", BLUE, contrib)],
                         150, lambda v, i: money(fees[i]), 17)
    step = (ax.x1 - ax.x0) / 4
    for i in range(4):
        cx = ax.x0 + step * (i + 0.5)
        body += text(cx, (ax.Y(costs[i]) + ax.Y(0)) / 2 + 6, money(costs[i]), 16, "#FFFFFF", "middle", 600)
        body += text(cx, (ax.Y(costs[i] + contrib[i]) + ax.Y(costs[i])) / 2 + 6, money(contrib[i]), 16,
                     "#FFFFFF", "middle", 600)
    r1, r2 = 548, 622
    body += line(ax.x0, r1 - 36, ax.x1, r1 - 36, GRID, 1.5)
    body += text(60, r1 + 10, "Client saves", 17, MUTED, "start", 600)
    body += text(60, r2 + 10, "Change in firm", 17, MUTED, "start", 600)
    body += text(60, r2 + 32, "contribution", 17, MUTED, "start", 600)
    for i in range(4):
        cx = ax.x0 + step * (i + 0.5)
        if saves[i] is None:
            body += text(cx, r1 + 10, "Baseline", 17, MUTED, "middle") + text(cx, r2 + 10, "Baseline", 17, MUTED, "middle")
            continue
        body += text(cx, r1 + 10, money(saves[i]), 20, NAVY, "middle", 700)
        d = dcon[i]
        body += text(cx, r2 + 10, ("+" if d > 0 else "-") + money(abs(d)), 20, BLUE if d > 0 else NAVY, "middle", 700)
    body += legend(700, 74, [("Allocated delivery cost", SLATE, "box"), ("Firm contribution", BLUE, "box")])
    body += note(f"Illustrative. Scope and quality held equal: {hours0} vs {hours1} attorney hours at ${rate_cost} "
                 f"allocated cost; other costs ${other0} vs ${other1}. Changes are against the original service.", h=H)
    return ("A shared-gain price of $4,500 leaves the client and the firm each $500 ahead",
            "Four stacked bars of allocated delivery cost and firm contribution per service, with scope and quality held "
            "equal. Original service: $5,000 fee, $3,500 cost, $1,500 contribution. Price tracks effort: $3,000 fee, "
            "$2,500 cost, $500 contribution; the client saves $2,000 and firm contribution falls $1,000. Shared-gain "
            "price of $4,500: $2,000 contribution; the client saves $500 and contribution rises $500. Value-based "
            "price of $5,000: $2,500 contribution; the client saves nothing and contribution rises $1,000.",
            body, W, H)


def _waterfall(x0, x1, y0, y1, bars, vmax, tick, title, unit_fmt):
    ax = Axes(x0, y0, x1, y1, 0, 1, 0, vmax)
    out = text((x0 + x1) / 2, y0 - 44, title, 20, NAVY, "middle", 700) if title else ""
    out += ax.ygrid(range(0, vmax + 1, tick), unit_fmt)
    out += line(x0, y1, x1, y1, SLATE, 1.5)
    step = (x1 - x0) / len(bars)
    bw = step * 0.62
    prev = None
    for i, (lab, lo, hi, color, val) in enumerate(bars):
        cx = x0 + step * (i + 0.5)
        out += rect(cx - bw / 2, ax.Y(hi), bw, ax.Y(lo) - ax.Y(hi), color)
        out += text(cx, ax.Y(hi) - 10, val, 16, BLUE if color == BLUE else NAVY, "middle", 700)
        out += lines(cx, y1 + 26, lab, 15, NAVY, "middle", 400, 19)
        if prev is not None:
            out += line(prev[0], ax.Y(prev[1]), cx - bw / 2, ax.Y(prev[1]), SLATE, 1.5)
        level = lo if color == MID else hi
        prev = (cx + bw / 2, level)
    return out


@exhibit(S3, 6)
def _():
    W, H = 1200, 600
    f = [2570, 257, 514]
    fe = f[0] - f[1]
    ft = fe + f[2]
    firm = [(["Today"], 0, f[0], SLATE, f"${f[0]:,}K"),
            (["Lower cost on", "existing operations"], fe, f[0], MID, f"-${f[1]}K"),
            (["Existing", "scope"], 0, fe, SLATE, f"${fe:,}K"),
            (["Investment in", "new capabilities"], fe, ft, BLUE, f"+${f[2]}K"),
            (["Total"], 0, ft, NAVY, f"${ft:,}K")]
    body = _waterfall(200, 1120, 90, 460, firm, 3000, 500, "", lambda t: f"${t:,}K")
    body += note("Illustrative annual operating cost at today's workload: 10% lower cost on existing operations; "
                 "new capabilities at 20% of today's spending. Net increase $257K a year.", h=H)
    return ("Savings on existing operations fund half the investment in new capabilities",
            f"A waterfall of annual operating cost at today's workload. Today ${f[0]:,}K. A lower cost on existing "
            f"operations of ${f[1]}K brings existing scope to ${fe:,}K. The investment in new capabilities adds "
            f"${f[2]}K, for a total of ${ft:,}K, a net increase of ${ft - f[0]}K a year.",
            body, W, H)


@exhibit(S3, 7)
def _():
    W, H = 1200, 660
    invest = 257000
    services, gain, gain_lo, gain_hi = 200, 500, 300, 700
    clients, c_lo, c_hi, sub_fee, margin = 6, 4, 8, 45000, 0.60
    priced = services * gain
    newsvc = round(clients * sub_fee * margin)
    total = priced + newsvc
    lo = services * gain_lo + round(c_lo * sub_fee * margin)
    hi = services * gain_hi + round(c_hi * sub_fee * margin)
    ax = Axes(160, 110, 690, 500, 0, 1, 0, 400000)
    body = text(425, 66, "Law firm: annual contribution", 20, NAVY, "middle", 700)
    body += ax.ygrid(range(0, 400001, 100000), lambda t: f"${t // 1000}K")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    bw = 130
    c1, c2 = 280, 520
    body += rect(c1 - bw / 2, ax.Y(invest), bw, ax.Y(0) - ax.Y(invest), SLATE)
    body += text(c1, ax.Y(invest) - 12, "$257K", 18, NAVY, "middle", 700)
    body += rect(c2 - bw / 2, ax.Y(priced), bw, ax.Y(0) - ax.Y(priced), MID)
    body += rect(c2 - bw / 2, ax.Y(total), bw, ax.Y(priced) - ax.Y(total), BLUE)
    body += text(c2, ax.Y(priced / 2) + 6, f"${priced // 1000}K", 17, NAVY, "middle", 700)
    body += text(c2, (ax.Y(total) + ax.Y(priced)) / 2 + 6, f"${newsvc // 1000}K", 17, "#FFFFFF", "middle", 700)
    rx = c2 + bw / 2 + 30
    body += line(rx, ax.Y(hi), rx, ax.Y(lo), NAVY, 2)
    body += line(rx - 10, ax.Y(hi), rx + 10, ax.Y(hi), NAVY, 2) + line(rx - 10, ax.Y(lo), rx + 10, ax.Y(lo), NAVY, 2)
    body += text(rx + 16, ax.Y(hi) + 6, f"${hi // 1000}K", 15, NAVY, "start", 600)
    body += text(rx + 16, ax.Y(lo) + 6, f"${lo // 1000}K", 15, NAVY, "start", 600)
    body += text(rx + 16, (ax.Y(hi) + ax.Y(lo)) / 2 + 6, "Range", 15, MUTED, "start", 600)
    body += text(c2 - bw / 2 - 8, ax.Y(total) - 10, f"${total // 1000}K", 18, NAVY, "end", 700)
    body += lines(c1, ax.y1 + 28, ["Net additional", "investment"], 16, NAVY, "middle", 400, 20)
    body += lines(c2, ax.y1 + 28, ["Return from new", "capabilities"], 16, NAVY, "middle", 400, 20)
    body += legend(170, 590, [("Work moved to a value-based fee", MID, "box"), ("New continuing service", BLUE, "box")], 15)
    tx, tw = 760, 380
    body += text(tx + tw / 2, 66, "Law department: what the return looks like", 18, NAVY, "middle", 700)
    tiles = [("Outside spend avoided", "$250K a year"), ("Demand absorbed", "without two planned hires"),
             ("Contract turnaround", "from five days to two")]
    for i, (h, v) in enumerate(tiles):
        ty = 110 + i * 132
        body += rect(tx, ty, tw, 112, PALE, 12, EDGE)
        body += text(tx + 24, ty + 44, h, 18, MUTED, "start", 600)
        body += text(tx + 24, ty + 84, v, 22, NAVY, "start", 700)
    body += note(f"Illustrative, at today's workload. Range: {c_lo} to {c_hi} clients at ${sub_fee // 1000}K and "
                 f"${gain_lo} to ${gain_hi} more per service. The central case is close to break-even by design.", h=H)
    return ("Work moved to a value-based fee and one continuing service cover the net investment before the firm grows",
            f"Left panel, law firm: a bar for the $257,000 net additional investment beside a stacked bar for the "
            f"return, $100,000 from 200 services moved to a value-based fee at $500 more each and $162,000 from a "
            f"continuing service for six clients at $45,000 a year, a total of $262,000. A range marker runs from "
            f"${lo:,} to ${hi:,}. Right panel, law department: outside spend avoided of $250,000 a year, demand "
            f"absorbed without two planned hires, and contract turnaround cut from five days to two.",
            body, W, H)


# ================================================================== Article IV
S4 = "financing-the-transformation"


@exhibit(S4, 1)
def _():
    core, extra = 500, 100
    xs = [1, 2, 3, 4, 5]
    sep = [core * n for n in xs]
    shared = [core + extra * (n - 1) for n in xs]
    ax = Axes(200, 100, 1060, 490, 1, 5, 0, 2600)
    body = ax.ygrid(range(0, 2501, 500), lambda t: f"${t:,}K", "Cumulative fixed investment")
    body += ax.xticks(xs, lambda t: f"{t}", "Participating practices")
    body += poly([(ax.X(x), ax.Y(v)) for x, v in zip(xs, sep)], SLATE)
    body += poly([(ax.X(x), ax.Y(v)) for x, v in zip(xs, shared)], BLUE)
    for x, a, b in zip(xs, sep, shared):
        body += dot(ax.X(x), ax.Y(a), SLATE) + dot(ax.X(x), ax.Y(b), BLUE)
    body += text(ax.X(5) + 14, ax.Y(sep[-1]) + 6, f"${sep[-1]:,}K", 17, SLATE, "start", 600)
    body += text(ax.X(5) + 14, ax.Y(shared[-1]) + 6, f"${shared[-1]:,}K", 17, BLUE, "start", 600)
    body += legend(220, 64, [("Each practice builds its own", SLATE, "line"),
                             ("Shared core plus incremental deployment", BLUE, "line")])
    body += note(f"Conceptual example: ${core}K core investment; ${extra}K additional deployment per added practice. "
                 "No claim of actual costs.")
    return ("Shared infrastructure spreads one fixed investment across participating practices",
            f"Two lines against the number of participating practices, one to five. If each practice builds its own "
            f"infrastructure, cumulative investment rises from ${sep[0]:,}K to ${sep[-1]:,}K. With a shared core and "
            f"incremental deployment it rises from ${shared[0]:,}K to ${shared[-1]:,}K.",
            body)


@exhibit(S4, 2)
def _():
    baseline, years, upfront, added = 2.57, 5, 0.5, 0.4
    existing_fee, new_fee, residual = 2.313, 0.514, 0.05  # two levers: lower price for today's scope, priced new scope
    b5 = baseline * years
    indep = b5 + added * years + upfront
    managed = (existing_fee + new_fee) * years + residual
    ax = Axes(200, 110, 1080, 460, 0, 18, 0, 18)
    body = ax.ygrid(range(0, 19, 3), lambda t: f"${t}M", "Five-year expenditure, undiscounted")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    totals = [b5, indep, managed]
    body += stacked_bars(ax, [["Status quo", "(without new capabilities)"], ["Independent", "transformation"],
                              ["Managed", "arrangement"]],
                         [("Existing operations", SLATE, [b5, b5, existing_fee * years]),
                          ("New capabilities, recurring", BLUE, [0, added * years, new_fee * years]),
                          ("Upfront or one-time", NAVY, [0, upfront, residual])],
                         210, lambda v, i: f"${totals[i]:.3f}M" if i == 2 else f"${totals[i]:.2f}M", 16)
    body += legend(240, 70, [("Existing operations", SLATE, "box"), ("New capabilities, recurring", BLUE, "box"),
                             ("Upfront or one-time", NAVY, "box")], 16)
    body += lines(60, H_ - 72, [f"Hypothetical, undiscounted: ${baseline}M a year baseline. Independent: ${upfront}M "
                                f"upfront and ${added}M a year added.",
                                f"Managed: ${existing_fee}M a year for existing scope, ${new_fee}M a year for new "
                                f"capabilities and ${residual * 1000:.0f}K of internal transition cost.",
                                "The status quo lacks the new capabilities. Excludes inflation, tax, transition "
                                "disruption and residual asset value."], 15, MUTED, "start", 400, 22)
    return ("Over five years, the relevant comparison is between alternatives that deliver equivalent future "
            "capabilities",
            f"Three stacked bars of five-year expenditure. The status quo costs ${b5:.2f} million but lacks the new "
            f"capabilities. Independent transformation costs ${indep:.2f} million: the ${b5:.2f} million baseline, "
            f"${added * years:.1f} million of additional recurring expenditure and ${upfront:.1f} million upfront. "
            f"The managed arrangement costs ${managed:.3f} million: ${existing_fee * years:.3f} million for existing "
            f"operations at a lower price, ${new_fee * years:.2f} million for new capabilities and "
            f"${residual * 1000:.0f},000 of internal transition cost.",
            body)


@exhibit(S4, 4)
def _():
    gx, gy, gw, gh = 60, 70, 640, 400
    body = rect(gx, gy, gw, gh, PALE, 14, EDGE)
    body += text(gx + 28, gy + 42, "Service group (consolidated)", 19, BLUE, "start", 700)
    body += rect(gx + 40, gy + 70, gw - 80, 120, "#FFFFFF", 12, EDGE)
    body += text(gx + gw / 2, gy + 120, "Parent service company", 22, NAVY, "middle", 600)
    body += text(gx + gw / 2, gy + 156, "Technology, engineering, shared resources, capital", 17, NAVY, "middle")
    body += line(gx + gw / 2, gy + 196, gx + gw / 2, gy + 236, BLUE, 2.5, True)
    body += rect(gx + 40, gy + 244, gw - 80, 120, NAVY, 12)
    body += text(gx + gw / 2, gy + 294, "Operating subsidiary", 22, "#FFFFFF", "middle", 600)
    body += text(gx + gw / 2, gy + 330, "Delivers the agreed business services", 17, "#FFFFFF", "middle")
    fx, fy, fw, fh = 830, gy + 70, 310, 330
    body += rect(fx, fy, fw, fh, BLUE, 14)
    body += lines(fx + fw / 2, fy + 52, ["Independent", "law firm"], 22, "#FFFFFF", "middle", 600, 28)
    body += lines(fx + fw / 2, fy + 132, ["Lawyer-owned", "Professional judgment", "Client relationships",
                                          "Legal fees", "Practice of law"], 17, "#FFFFFF", "middle", 400, 27)
    ay = gy + 304
    body += f'<line x1="{gx + gw - 32}" y1="{ay}" x2="{fx - 8}" y2="{ay}" stroke="{BLUE}" stroke-width="2.5" ' \
            'marker-start="url(#head)" marker-end="url(#head)"/>'
    body += lines((gx + gw - 32 + fx) / 2, ay - 40, ["Services", "agreement"], 17, NAVY, "middle", 600, 22)
    body += text(gx + gw / 2, gy + gh + 40, "Intercompany charges eliminate on consolidation", 17, MUTED, "middle")
    body += text(fx + fw / 2, gy + gh + 40, "Outside the group", 17, MUTED, "middle")
    body += note("Conceptual structure. Consolidation depends on control and accounting rules; professional "
                 "compliance requires jurisdiction-specific review.", h=600)
    return ("In an illustrative MSO arrangement, the law firm stays outside the service group and retains the "
            "practice of law",
            "A consolidated service group on the left contains a parent service company (technology, engineering, "
            "shared resources and capital) that owns an operating subsidiary delivering the agreed business "
            "services. Intercompany charges eliminate on consolidation. On the right, outside the group, an "
            "independent lawyer-owned law firm retains professional judgment, client relationships, legal fees and "
            "the practice of law. A services agreement joins the subsidiary and the firm.",
            body, 1200, 600)


# ================================================================== Beyond cost savings (companion)
S6 = "beyond-cost-savings"


@exhibit(S6, 2)
def _():
    base, saving, new_cap = 1000, 200, 100
    existing = base - saving
    total = existing + new_cap
    ax = Axes(200, 110, 1100, 470, 0, 1100, 0, 1100)
    body = ax.ygrid(range(0, 1001, 250), lambda t: f"${t:,}K", "Annual fee")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    step = (ax.x1 - ax.x0) / 4
    bw = 150
    bars = [(["Today's fee for", "the portfolio"], 0, base, SLATE, f"${base:,}K"),
            (["Lower price for", "the same work"], existing, base, NAVY, f"-${saving}K"),
            (["New capabilities,", "priced separately"], existing, existing + new_cap, BLUE, f"+${new_cap}K"),
            (["New total fee"], 0, total, SLATE, f"${total:,}K")]
    for i, (lab, lo, hi, col, val) in enumerate(bars):
        cx = ax.x0 + step * (i + 0.5)
        body += rect(cx - bw / 2, ax.Y(hi), bw, ax.Y(lo) - ax.Y(hi), col, 4)
        body += text(cx, ax.Y(hi) - 12, val, 19, NAVY, "middle", 600)
        body += lines(cx, ax.y1 + 30, lab, 17, NAVY, "middle", 400, 22)
        if i < 3:
            yv = ax.Y(hi if i != 1 else lo)
            body += line(cx + bw / 2, yv, cx + step - bw / 2, yv, GRID, 2)
    body += note(f"Hypothetical. Existing scope priced {saving / base:.0%} lower; new capabilities priced at "
                 f"{new_cap / base:.0%} of today's fee. The client pays {1 - total / base:.0%} less in total and "
                 "receives more.", h=600)
    return ("A lower price for today's work and a separate price for new capabilities can reduce the total fee",
            f"A bridge of four bars. Today's fee for the portfolio is ${base:,},000. A lower price for the same work "
            f"removes ${saving},000, leaving ${existing},000. New capabilities, priced separately, add ${new_cap},000. "
            f"The new total fee is ${total},000, {1 - total / base:.0%} below today's.",
            body, 1200, 600)


@exhibit(S6, 4)
def _():
    sources = [("New business growth", ["New clients, matters", "and services"]),
               ("Premium on services", ["Higher value for faster,", "more reliable work"]),
               ("Work protected", ["Work that would otherwise", "go to competitors"])]
    lx, lw, bh, gap, top = 60, 330, 108, 22, 70
    body = text(lx, top - 22, "Sources of value", 17, MUTED, "start", 600)
    mx, mw, my, mh = 480, 300, 140, 200
    for i, (t, rows) in enumerate(sources):
        y = top + i * (bh + gap)
        body += rect(lx, y, lw, bh, PALE, 12, EDGE)
        body += text(lx + 24, y + 38, t, 21, NAVY, "start", 600)
        body += lines(lx + 24, y + 68, rows, 17, NAVY, "start", 400, 24)
        body += line(lx + lw + 8, y + bh / 2, mx - 10, my + mh / 2 + (i - 1) * 50, BLUE, 2.5, True)
    body += rect(mx, my, mw, mh, PALE, 12, EDGE)
    body += lines(mx + mw / 2, my + 62, ["Value of the", "business opportunity"], 22, NAVY, "middle", 600, 30)
    body += lines(mx + mw / 2, my + 140, ["What the organization", "gains, or avoids losing"], 17, NAVY, "middle", 400, 24)
    rx, rw = 870, 270
    body += line(mx + mw + 8, my + mh / 2, rx - 10, my + mh / 2, BLUE, 2.5, True)
    body += rect(rx, my, rw, mh, BLUE, 12)
    body += lines(rx + rw / 2, my + 62, ["Investment", "budget"], 22, "#FFFFFF", "middle", 600, 30)
    body += lines(rx + rw / 2, my + 140, ["Sized to the", "opportunity"], 17, "#FFFFFF", "middle", 400, 24)
    body += note("Top-down view. The bottom-up view (Exhibit 2) starts instead from savings on existing work; "
                 "a strategic budget uses both.", h=500)
    return ("Top down, the investment is sized to the value of the business opportunity",
            "Three source boxes on the left feed one box in the middle. New business growth: new clients, matters "
            "and services. Premium on services: higher value for faster, more reliable work. Work protected: work "
            "that would otherwise go to competitors. Together they make up the value of the business opportunity, "
            "which leads to a highlighted box: the investment budget, sized to the opportunity.",
            body, 1200, 500)


@exhibit(S6, 5)
def _():
    base, fee, conv_var, mlo_var = 1.0, 0.9, 0.7, 0.2
    conv = lambda g: base * (1 + conv_var * g)
    mlo = lambda g: fee * (1 + mlo_var * g)
    ax = Axes(200, 110, 1000, 470, 0, 1.0, 0.6, 1.8)
    body = ax.ygrid([0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8], lambda t: f"${t:.1f}M", "Annual cost")
    body += ax.xticks([0, 0.25, 0.5, 0.75, 1.0], lambda t: "Today" if t == 0 else f"+{t:.0%}",
                      "Growth in workload")
    pts = [i / 20 for i in range(21)]
    body += poly([(ax.X(g), ax.Y(conv(g))) for g in pts], SLATE, 4)
    body += poly([(ax.X(g), ax.Y(mlo(g))) for g in pts], BLUE, 4)
    for g in (0, 0.5, 1.0):
        x, yc, ym = ax.X(g), ax.Y(conv(g)), ax.Y(mlo(g))
        body += dot(x, yc, SLATE) + dot(x, ym, BLUE)
        gap = round((conv(g) - mlo(g)) * 1000)
        if g == 0:
            body += line(x + 22, yc, x + 22, ym, NAVY, 2)
            body += text(x + 4, yc - 34, f"${gap}K lower", 17, NAVY, "start", 600)
        elif g < 1:
            body += line(x + 22, yc, x + 22, ym, NAVY, 2)
            body += text(x + 32, (yc + ym) / 2 + 6, f"${gap}K lower", 17, NAVY, "start", 600)
        else:
            body += line(x - 22, yc, x - 22, ym, NAVY, 2)
            body += text(x - 32, (yc + ym) / 2 + 6, f"${gap}K lower", 17, NAVY, "end", 600)
    body += text(ax.X(1.0) + 14, ax.Y(conv(1.0)) + 6, f"${conv(1.0):.2f}M", 17, SLATE, "start", 600)
    body += text(ax.X(1.0) + 14, ax.Y(mlo(1.0)) + 6, f"${mlo(1.0):.2f}M", 17, BLUE, "start", 600)
    body += legend(240, 70, [("Conventional operations (70% of cost rises with workload)", SLATE, "line"),
                             ("Managed fee (20% rises with workload)", BLUE, "line")], 16)
    body += note("Hypothetical $1 million baseline and $900,000 managed fee. Straight-line growth; excludes "
                 "inflation, capacity steps and new services.", h=600)
    return ("As workload grows, a fee that rises less with volume widens the gap with conventional operations",
            "Two lines against growth in workload. Conventional operations cost $1.0 million today, $1.35 million at "
            "50% more workload and $1.7 million at double the workload. The managed fee is $900,000 today, $990,000 "
            "at 50% growth and $1.08 million at double. The gap grows from $100,000 to $360,000 to $620,000 a year.",
            body, 1200, 600)


@exhibit(S6, 7)
def _():
    body = flow([("Access", ["Technology, data,", "engineering and", "governed AI"]),
                 ("Transform", ["Workflows and", "delivery redesigned"]),
                 ("Realize", ["Expenditure removed", "or capacity put", "to paid use"]),
                 ("Compete", ["New services, and", "more direct service", "to clients and", "the business"])],
                y=60, h=250, focus=3)
    body += lines(600, 360, ["Illustrative pattern of realization, not a timetable. Each stage depends on how "
                             "the organization uses the capability."], 17, MUTED, "middle")
    return ("Access to capability comes first, and economic and competitive benefits follow from how it is used",
            "Four boxes joined by arrows. Access: technology, data, engineering and governed AI. Transform: workflows "
            "and delivery redesigned. Realize: expenditure removed or capacity put to paid use. Compete, highlighted: "
            "new services, and more direct service to clients and the business.",
            body, 1200, 400)


# ================================================================== IP companion
S5 = "the-imperative-to-transform-ip-law"


@exhibit(S5, 1)
def _():
    cells = [("Peer firms using AI", ["Lower unit costs", "Repricing of routine work", "Faster routine delivery"]),
             ("ALSPs and offshore providers", ["Unbundling of the matter", "Competition step by step",
                                               "Search, vetting and drafting support"]),
             ("AI-native entrants", ["Software-first production", "Attorney review layered on top",
                                     "Price set against production cost"]),
             ("In-sourcing by clients", ["Selected drafting and workflow", "moved in-house",
                                         "Portfolio control closer to the client"])]
    out = []
    bw, bh = 470, 190
    pos = [(60, 50), (670, 50), (60, 420), (670, 420)]
    for (t, rows), (x, y) in zip(cells, pos):
        out.append(rect(x, y, bw, bh, PALE, 12, EDGE))
        out.append(text(x + 30, y + 48, t, 22, NAVY, "start", 600))
        out.append(lines(x + 30, y + 92, rows, 18, NAVY, "start", 400, 28))
    cx, cy, cw, ch = 300, 262, 600, 136
    out.append(rect(cx, cy, cw, ch, BLUE, 14))
    out.append(lines(600, cy + 44, ["All four push IP work toward lower unit pricing", "and a clearer separation of production",
                                    "economics, attorney judgment and client value"], 18, "#FFFFFF", "middle", 600, 27))
    for (x, y) in pos:
        tx = x + bw / 2
        if y < 200:
            out.append(line(tx, y + bh + 6, tx, cy - 8, BLUE, 2.5, True))
        else:
            out.append(line(tx, y - 6, tx, cy + ch + 8, BLUE, 2.5, True))
    out.append(note("Author's analysis of market developments in patent preparation and prosecution.", h=680))
    return ("Four sources of pressure are converging on the same patent work",
            "Four boxes around a central statement. Peer firms using AI: lower unit costs, repricing of routine work "
            "and faster routine delivery. ALSPs and offshore providers: unbundling of the matter, competition step "
            "by step, and search, vetting and drafting support. AI-native entrants: software-first production, "
            "attorney review layered on top and price set against production cost. In-sourcing by clients: selected "
            "drafting and workflow moved in-house and portfolio control closer to the client. At the center: all "
            "four push IP work toward lower unit pricing and a clearer separation of production economics, attorney "
            "judgment and client value.",
            "".join(out), 1200, 680)


@exhibit(S5, 2)
def _():
    tiers = [("AI-delivered", ["Technology performs most", "of the work; attorneys review"],
              ["Formalities and filings", "Portfolio reporting", "Certain searches", "Rules-based tasks"],
              "Fixed unit prices", PALE, NAVY),
             ("AI-augmented", ["Attorneys lead, with AI", "drafting and analysis"],
              ["First drafts of applications", "Substantive office-action work", "Portfolio reviews", "Diligence"],
              "Unit and portfolio prices", MID, NAVY),
             ("Advisory", ["Judgment, strategy and", "counsel remain central"],
              ["Claim strategy", "Portfolio architecture", "Contested matters and appeals", "Deep technical niches"],
              "Priced on value", BLUE, "#FFFFFF")]
    out = []
    bw, gap, x0, y0, h = 340, 30, 60, 50, 500
    for i, (t, sub, rows, price, fill, fg) in enumerate(tiers):
        x = x0 + i * (bw + gap)
        out.append(rect(x, y0, bw, h, fill, 12, EDGE if fill == PALE else None))
        out.append(text(x + 28, y0 + 50, t, 24, fg, "start", 700))
        out.append(lines(x + 28, y0 + 88, sub, 17, fg, "start", 400, 24))
        out.append(line(x + 28, y0 + 142, x + bw - 28, y0 + 142, fg if fg != NAVY else EDGE, 1.5))
        out.append(lines(x + 28, y0 + 180, rows, 18, fg, "start", 400, 30))
        out.append(rect(x + 20, y0 + h - 82, bw - 40, 60, "#FFFFFF" if fill != PALE else BLUE, 10))
        out.append(text(x + bw / 2, y0 + h - 45, price, 19, BLUE if fill != PALE else "#FFFFFF", "middle", 700))
    out.append(line(x0, y0 + h + 34, x0 + 3 * bw + 2 * gap, y0 + h + 34, BLUE, 2.5, True))
    out.append(text(x0, y0 + h + 62, "Greater reliance on professional judgment, less exposure to production-cost "
                    "competition", 16, MUTED))
    out.append(note("Conceptual tiering. Categories overlap and are illustrative rather than exhaustive.", h=680))
    return ("Clients increasingly price three tiers of IP work differently",
            "Three columns, deepening in color from left to right. AI-delivered: technology performs most of the "
            "work and attorneys review; formalities and filings, portfolio reporting, certain searches and "
            "rules-based tasks; fixed unit prices. AI-augmented: attorneys lead with AI drafting and analysis; first "
            "drafts of applications, substantive office-action work, portfolio reviews and diligence; unit and "
            "portfolio prices. Advisory: judgment, strategy and counsel remain central; claim strategy, portfolio "
            "architecture, contested matters and appeals, and deep technical niches; priced on value.",
            "".join(out), 1200, 680)


@exhibit(S5, 3)
def _():
    rate, cost_hr, h0, h1, tech, value_fee = 500, 300, 100, 40, 4000, 30000
    fee = [rate * h0, rate * h1, value_fee]
    cost = [cost_hr * h0, cost_hr * h1 + tech, cost_hr * h1 + tech]
    profit = [f - c for f, c in zip(fee, cost)]
    ax = Axes(200, 110, 1080, 490, 0, 55000, 0, 55000)
    body = ax.ygrid(range(0, 50001, 10000), lambda t: f"${t // 1000}K", "Per matter")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    cats = [["Today", f"{h0} hours, billed hourly"], ["With AI", f"{h1} hours, billed hourly"],
            ["With AI", f"{h1} hours, priced on value"]]
    step = (ax.x1 - ax.x0) / 3
    bw = 120
    for i, c in enumerate(cats):
        cx = ax.x0 + step * (i + 0.5)
        for j, (v, col) in enumerate([(fee[i], SLATE), (profit[i], BLUE)]):
            x = cx - bw - 6 if j == 0 else cx + 6
            body += rect(x, ax.Y(v), bw, ax.Y(0) - ax.Y(v), col)
            body += text(x + bw / 2, ax.Y(v) - 12, f"${v:,}", 18, NAVY, "middle", 600)
        body += text(cx, ax.y1 + 30, c[0], 18, NAVY, "middle", 600)
        body += text(cx, ax.y1 + 54, c[1], 16, MUTED, "middle")
    body += legend(700, 70, [("Fee to client", SLATE, "box"), ("Profit to firm", BLUE, "box")])
    body += note(f"Hypothetical: ${rate}/hour billing rate; ${cost_hr}/hour delivery cost; ${tech:,} of technology, "
                 f"review and quality assurance per matter with AI. Not a forecast or observed result.")
    return ("The same productivity gain produces very different outcomes under hourly and value-based pricing",
            "Paired bars of fee to client and profit to firm for one patent matter. Today, 100 hours billed hourly: "
            "$50,000 fee and $20,000 profit. With AI, 40 hours billed hourly: $20,000 fee and $4,000 profit. With "
            "AI, 40 hours priced on value: $30,000 fee and $14,000 profit.",
            body)


@exhibit(S5, 4)
def _():
    stages = [("Months 0 to 3", "Diagnose and protect",
               ["Appoint a lead partner", "Set the unit-cost baseline", "Rank clients by pricing and",
                "in-sourcing risk", "Select tools and define the pilot"],
               ["Baseline set and", "priority clients mapped"]),
              ("Months 3 to 12", "Redesign the core",
               ["Pilot AI-assisted workflows", "Set review and quality", "standards", "Build the data foundation",
                "Start unit and value pricing"],
               ["Quality held and", "unit cost falling"]),
              ("Months 12 to 36", "Reposition",
               ["Extend workflows across", "practice groups", "Offer co-sourcing to", "priority clients",
                "Expand claim strategy and", "portfolio counsel", "Launch new roles and", "career paths"],
               ["Value-based pricing in", "place with top clients"])]
    out = []
    bw, gap, x0, y0, h = 330, 45, 60, 40, 470
    for i, (when, what, rows, gate) in enumerate(stages):
        x = x0 + i * (bw + gap)
        out.append(rect(x, y0, bw, h, PALE, 12, EDGE))
        out.append(text(x + 26, y0 + 40, when, 17, BLUE, "start", 700))
        out.append(text(x + 26, y0 + 74, what, 22, NAVY, "start", 700))
        out.append(lines(x + 26, y0 + 120, rows, 17, NAVY, "start", 400, 27))
        out.append(rect(x + 18, y0 + h - 104, bw - 36, 86, NAVY if i < 2 else BLUE, 10))
        out.append(text(x + 34, y0 + h - 74, "Gate", 15, "#FFFFFF", "start", 700))
        out.append(lines(x + 34, y0 + h - 50, gate, 17, "#FFFFFF", "start", 600, 23))
        if i < 2:
            ay = y0 + h / 2
            out.append(line(x + bw + 6, ay, x + bw + gap - 6, ay, BLUE, 2.5, True))
    out.append(note("Illustrative staging. Durations depend on the practice, its clients and the evidence at each gate.",
                    h=580))
    return ("Re-architecting an IP practice proceeds in three stages, each closed by a gate",
            "Three stages joined by arrows. Months 0 to 3, diagnose and protect: appoint a lead partner, set the "
            "unit-cost baseline, rank clients by pricing and in-sourcing risk, and select tools and define the "
            "pilot; gate: baseline set and priority clients mapped. Months 3 to 12, redesign the core: pilot "
            "AI-assisted workflows, set review and quality standards, build the data foundation and start unit and "
            "value pricing; gate: quality held and unit cost falling. Months 12 to 36, reposition: extend workflows "
            "across practice groups, offer co-sourcing to priority clients, expand claim strategy and portfolio "
            "counsel, and launch new roles and career paths; gate: value-based pricing in place with top clients.",
            "".join(out), 1200, 580)


# ------------------------------------------------------------------ main
# ================================================================== Redefining the Legal Business Model
S7 = "redefining-the-legal-business-model"

# One $10M practice doing the same work under three business models, in $K:
# (collections, nonpartner professional cost, operations). AI cuts effort on
# the work by 25%; people cost follows effort; platform and legal engineering
# add $200K to operations; value-based fees are set 5% below prior fees.
EFFORT_CUT, VALUE_DISC, TECH = 0.25, 0.05, 200
_S7 = {
    "Traditional": (10000, 4000, 2700),
    "Hourly": (round(10000 * (1 - EFFORT_CUT)), round(4000 * (1 - EFFORT_CUT)), 2700 + TECH),
    "Value": (round(10000 * (1 - VALUE_DISC)), round(4000 * (1 - EFFORT_CUT)), 2700 + TECH),
}
_part = {k: c - p - o for k, (c, p, o) in _S7.items()}


@exhibit(S7, 1)
def _():
    W, H = 1200, 440
    coll, prof, ops = _S7["Traditional"]
    part = coll - prof - ops
    x0, x1, y, h = 80, 1120, 150, 110
    k = (x1 - x0) / coll
    segs = [(["Nonpartner professional cost"], prof, SLATE, "#FFFFFF"),
            (["Operations and other overhead"], ops, MID, NAVY),
            (["Available for partners", "and reinvestment"], part, BLUE, "#FFFFFF")]
    body, x = "", x0
    for lab, v, col, fg in segs:
        w = v * k
        body += rect(x, y, w, h, col)
        body += text(x + w / 2, y + h / 2 + 4, f"${v / 1000:.1f}M", 26, fg, "middle", 700)
        body += text(x + w / 2, y + h / 2 + 30, f"{v / coll:.0%}", 17, fg, "middle", 600)
        body += lines(x + w / 2, y + h + 40, lab, 17, NAVY, "middle", 600, 22)
        x += w
    body += text(x0, y - 30, f"Annual collections ${coll / 1000:.0f}M, billed by the hour", 20, NAVY, "start", 700)
    body += note("Illustrative practice. Nonpartner professional cost covers associates and other fee earners; operations "
                 "covers support staff, technology, occupancy and administration.", h=H)
    return ("In the traditional model, fees follow hours and most of each fee dollar pays for people",
            "A single bar showing how $10 million of annual collections, billed by the hour, divides: $4.0 million "
            "(40%) nonpartner professional cost, $2.7 million (27%) operations and other overhead, and $3.3 million "
            "(33%) available for partners and reinvestment.",
            body, W, H)


@exhibit(S7, 5)
def _():
    W, H = 1200, 680
    names = list(_S7)
    prof = [_S7[n][1] for n in names]
    ops = [_S7[n][2] for n in names]
    part = [_part[n] for n in names]
    ax = Axes(200, 120, 1000, 500, 0, 11000, 0, 11000)
    body = ax.ygrid(range(0, 11001, 2000), lambda t: f"${t // 1000}M", "Annual collections")
    body += line(ax.x0, ax.y1, ax.x1, ax.y1, SLATE, 1.5)
    cats = [["Traditional", "(billed by the hour)"], ["AI adopted,", "still billed by the hour"],
            ["AI adopted,", "value-based fees"]]
    body += stacked_bars(ax, cats, [("p", SLATE, prof), ("o", MID, ops), ("x", BLUE, part)],
                         170, lambda v, i: f"${v / 1000:.1f}M", 17)
    step = (ax.x1 - ax.x0) / 3
    for i, n in enumerate(names):
        cx = ax.x0 + step * (i + 0.5)
        top, base = _S7[n][0], prof[i] + ops[i]
        body += text(cx, (ax.Y(top) + ax.Y(base)) / 2 + 2, f"${part[i] / 1000:.1f}M", 19, "#FFFFFF", "middle", 700)
        body += text(cx, (ax.Y(top) + ax.Y(base)) / 2 + 24, f"{part[i] / top:.1%}", 15, "#FFFFFF", "middle", 600)
        body += text(cx, (ax.Y(prof[i]) + ax.Y(0)) / 2 + 6, f"${prof[i] / 1000:.1f}M", 16, "#FFFFFF", "middle", 600)
        body += text(cx, (ax.Y(base) + ax.Y(prof[i])) / 2 + 6, f"${ops[i] / 1000:.1f}M", 16, NAVY, "middle", 600)
    body += legend(150, 70, [("Nonpartner professional cost", SLATE, "box"), ("Operations and overhead", MID, "box"),
                             ("Partners and reinvestment", BLUE, "box")], 16)
    body += note(f"Illustrative, same work, before transition costs. AI cuts effort {EFFORT_CUT:.0%}; value-based fees "
                 f"{VALUE_DISC:.0%} below prior fees; platform and engineering +${TECH}K a year.", h=H)
    t, hr, v = (_S7[k] for k in names)
    return ("On the same work, hourly billing passes the gain to the client; value-based fees let the firm keep a share",
            f"Three stacked bars of annual practice economics for the same work. Traditional, billed by the hour: "
            f"${t[0] / 1000:.1f} million of collections, ${t[1] / 1000:.1f} million nonpartner professional cost, "
            f"${t[2] / 1000:.1f} million operations, ${_part[names[0]] / 1000:.1f} million for partners and reinvestment. "
            f"AI adopted, still billed by the hour: ${hr[0] / 1000:.1f} million, ${hr[1] / 1000:.1f} million, "
            f"${hr[2] / 1000:.1f} million, ${_part[names[1]] / 1000:.1f} million. AI adopted with value-based fees: "
            f"${v[0] / 1000:.1f} million, ${v[1] / 1000:.1f} million, ${v[2] / 1000:.1f} million, "
            f"${_part[names[2]] / 1000:.1f} million.",
            body, W, H)


@exhibit(S7, 6)
def _():
    W, H = 1200, 640
    t, hr, v = _S7["Traditional"], _S7["Hourly"], _S7["Value"]
    p0, p1, p2 = _part["Traditional"], _part["Hourly"], _part["Value"]
    lost = t[0] - hr[0]
    people = t[1] - hr[1]
    a = p0 - lost
    b = a + people
    bars = [(["Traditional", "practice"], 0, p0, SLATE, f"${p0 / 1000:.1f}M"),
            (["Fees lost as", "billed time falls"], a, p0, MID, f"-${lost / 1000:.1f}M"),
            (["Lower", "people cost"], a, b, BLUE, f"+${people / 1000:.1f}M"),
            (["Platform and", "legal engineering"], p1, b, MID, f"-${TECH / 1000:.1f}M"),
            (["Still billed", "by the hour"], 0, p1, SLATE, f"${p1 / 1000:.1f}M"),
            (["Fees set", "on value"], p1, p2, BLUE, f"+${(p2 - p1) / 1000:.1f}M"),
            (["Value-based", "practice"], 0, p2, NAVY, f"${p2 / 1000:.1f}M")]
    body = _waterfall(190, 1130, 90, 450, bars, 4000, 1000, "", lambda t: f"${t // 1000}M")
    body += note("Illustrative annual amounts available for partners and reinvestment, for the same work. Assumptions "
                 "as in Exhibit 5.", h=H)
    return ("Value-based fees recover what hourly billing gives away and leave the partners ahead",
            f"A waterfall of the annual amount available for partners and reinvestment. The traditional practice has "
            f"${p0 / 1000:.1f} million. Fees lost as billed time falls remove ${lost / 1000:.1f} million. Lower people "
            f"cost adds back ${people / 1000:.1f} million, and platform and legal engineering cost "
            f"${TECH / 1000:.1f} million, leaving ${p1 / 1000:.1f} million if the firm still bills by the hour. Setting "
            f"fees on value adds ${(p2 - p1) / 1000:.1f} million, for ${p2 / 1000:.1f} million.",
            body, W, H)


@exhibit(S7, 7)
def _():
    W, H = 1200, 640
    p0, p1, p2, one_time = _part["Traditional"], _part["Hourly"], _part["Value"], 600
    run = lambda s: p1 + s * (p2 - p1)
    first = lambda s: run(s) - one_time
    ax = Axes(220, 100, 1080, 480, 0, 100, 0, 4000)
    body = ax.ygrid(range(0, 4001, 1000), lambda t: f"${t / 1000:.0f}M", "Partners and reinvestment")
    body += ax.xticks(range(0, 101, 20), lambda t: f"{t}%", "Share of the practice's work priced on value")
    body += line(ax.x0, ax.Y(p0), ax.x1, ax.Y(p0), NAVY, 2)
    body += text(ax.x0 + 8, ax.Y(p0) - 10, f"Traditional practice ${p0 / 1000:.1f}M", 16, NAVY, "start", 600)
    for fn, col in [(run, BLUE), (first, SLATE)]:
        body += poly([(ax.X(0), ax.Y(fn(0))), (ax.X(100), ax.Y(fn(1)))], col, 5)
    be = (p0 - p1) / (p2 - p1)
    body += dot(ax.X(be * 100), ax.Y(p0), BLUE, 9)
    body += text(ax.X(be * 100), ax.Y(p0) + 34, f"{be:.0%}", 19, BLUE, "middle", 700)
    body += legend(240, 70, [("Once the change is in place", BLUE, "line"),
                             (f"First year, with ${one_time / 1000:.1f}M transition cost", SLATE, "line")], 16)
    body += note("Illustrative, for the same work after AI cuts effort by 25%. Work not priced on value is billed by "
                 "the hour. Assumptions as in Exhibit 5.", h=H)
    return (f"Once AI cuts the effort, the firm needs about {be:.0%} of its work priced on value to match its "
            "traditional results",
            f"Two rising lines show the annual amount available for partners and reinvestment as the share of work "
            f"priced on value rises from 0% to 100%. Once the change is in place, it rises from ${p1 / 1000:.1f} "
            f"million to ${p2 / 1000:.1f} million and crosses the traditional practice's ${p0 / 1000:.1f} million at "
            f"about {be:.0%}. In the first year, with ${one_time / 1000:.1f} million of transition cost, it runs from "
            f"${(p1 - one_time) / 1000:.1f} million to ${(p2 - one_time) / 1000:.1f} million and stays below it.",
            body, W, H)


def main():
    filt = sys.argv[1] if len(sys.argv) > 1 else ""
    n = 0
    for slug, num, fn in EXHIBITS:
        if filt and filt not in slug:
            continue
        res = fn()
        title, desc, body = res[:3]
        size = res[3:] if len(res) > 3 else (W_, H_)
        svg(slug, num, title, desc, body, *size)
        n += 1
    print(f"wrote {n} exhibits")


if __name__ == "__main__":
    main()
