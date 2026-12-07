"""Draw every article hero in the website's own diagram style.

The heroes reuse the components the site draws its diagrams with, in their
light-mode colors (src/components/platform/PlatformR2.tsx and the services
diagrams): framed sections with monospace caps eyebrows, outline pills,
the three-layer band stack, highlighted cards, solid arrows with label
chips, and the two-way arrow between sections. Colors are the site's own:
ink #0A0A0A, blues #3D63C4 / #5078DC, the soft-blue and cream section
backgrounds. No brand-spectrum glows and no dashed or dotted lines.

Each hero is drawn on a 640x360 grid and scaled 2.5x into the 1600x900
viewBox. Keep the idea inside x 80..560 and y 46..314: the article header
crops to 21:9, the featured carousel crops to 5:4, and the index crops the
thumbnail near square, all from the center.

    python scripts/generate-site-style-heroes.py [slug-filter]

Writes public/articles/<slug>/hero-v2.svg (see OUT_NAME). Afterwards run
    node scripts/generate-linkedin-headers.mjs
    node scripts/hero-contact-sheet.mjs 128 review/.assets/hero-contact-sheet.png all
"""
import html
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DISPLAY = 'font-family="Inter Tight, Inter, Segoe UI, system-ui, sans-serif"'
BODY = 'font-family="Inter, Segoe UI, system-ui, sans-serif"'
MONO = 'font-family="JetBrains Mono, Consolas, monospace"'

INK = "#0A0A0A"
BLUE = "#3D63C4"       # primary pill, kickers, figures
BLUE2 = "#5078DC"      # top layer band, connector accents
PALE = "#EDF1FB"       # highlighted card fill
PALE_LINE = "#9DB2EA"  # highlighted card border (rgba(80,120,220,.55) on white)
PANEL = "#F6F8FC"
MID = "#C9D6F5"        # middle layer band (rgba(80,120,220,.28) on the soft-blue canvas)
NAVY = "#1A1E2A"       # foundation band (rgba(10,12,20,.75) on the soft-blue canvas)
LINE = "rgba(10,10,10,0.12)"
LINE_STRONG = "rgba(10,10,10,0.22)"
FG_MID = "rgba(10,10,10,0.66)"
FG_LOW = "rgba(10,10,10,0.58)"

U = "h"
# A replaced hero gets a new filename: browsers and the CDN cache by URL
# (templates/README.md, "Replacing an existing hero").
OUT_NAME = "hero-v2.svg"


def esc(t):
    return html.escape(t, quote=False)


# ---------------------------------------------------------------- measuring

NARROW = set("iljtfrI.,:;'!| -")
WIDE = set("mwMW@%&")


def tw(t, fs):
    """Rough text width. SVG in <img> cannot load web fonts, so text may
    render in Inter, Segoe UI, or SF; err wide."""
    em = 0.0
    for ch in t:
        if ch in NARROW:
            em += .32
        elif ch in WIDE:
            em += .86
        elif ch.isupper() or ch.isdigit():
            em += .66
        else:
            em += .55
    return em * fs


def wrap(t, maxw, fs):
    lines, cur = [], ""
    for word in t.split():
        trial = (cur + " " + word).strip()
        if cur and tw(trial, fs) > maxw:
            lines.append(cur)
            cur = word
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


# ---------------------------------------------------------------- canvas

def canvas(kind="blue"):
    d = [
        f'<filter id="sh{U}" x="-30%" y="-60%" width="160%" height="260%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#3D63C4" flood-opacity=".30"/></filter>',
        f'<filter id="cs{U}" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#0A0A0A" flood-opacity=".06"/></filter>',
    ]
    r = []
    if kind == "blue":
        d.append(f'<linearGradient id="bg{U}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0F5FF"/><stop offset=".45" stop-color="#EBF2FF"/><stop offset="1" stop-color="#D2E1FF"/></linearGradient>')
        d.append(f'<radialGradient id="gl{U}" cx="320" cy="360" r="300" gradientTransform="matrix(1.6 0 0 1 -192 0)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5078DC" stop-opacity=".18"/><stop offset=".5" stop-color="#82A5EB" stop-opacity=".08"/><stop offset="1" stop-color="#82A5EB" stop-opacity="0"/></radialGradient>')
        r += [f'<rect width="640" height="360" fill="url(#bg{U})"/>', f'<rect width="640" height="360" fill="url(#gl{U})"/>']
    else:  # cream, with the site's soft blue glow on the left
        d.append(f'<radialGradient id="gl{U}" cx="192" cy="180" r="260" gradientTransform="matrix(1.8 0 0 1 -154 0)" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#82A5EB" stop-opacity=".20"/><stop offset=".45" stop-color="#5078DC" stop-opacity=".08"/><stop offset="1" stop-color="#82A5EB" stop-opacity="0"/></radialGradient>')
        r += ['<rect width="640" height="360" fill="#F6F6F4"/>', f'<rect width="640" height="360" fill="url(#gl{U})"/>']
    return "<defs>" + "".join(d) + "</defs>" + "".join(r)


# ---------------------------------------------------------------- components

def text(x, y, t, fs=9, weight=400, fill=INK, anchor="start", font=BODY, ls=0):
    l = f' letter-spacing="{ls}"' if ls else ""
    return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="{fs}" font-weight="{weight}" fill="{fill}"{l} {font}>{esc(t)}</text>'


def eyebrow_text(x, y, t, fill=FG_LOW, anchor="start", fs=7):
    return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="{fs}" font-weight="600" letter-spacing="1.5" fill="{fill}" {MONO}>{esc(t.upper())}</text>'


def title(x, y, t, fs=15, fill=INK, anchor="start"):
    return text(x, y, t, fs=fs, weight=600, fill=fill, anchor=anchor, font=DISPLAY, ls=-0.2)


def para(x, y, t, maxw, fs=8.4, fill=FG_MID, lh=1.45, anchor="start", weight=400):
    return "".join(text(x, y + i * fs * lh, ln, fs=fs, fill=fill, anchor=anchor, weight=weight)
                   for i, ln in enumerate(wrap(t, maxw, fs)))


def frame(x, y, w, h, heading=None):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#FFFFFF" fill-opacity=".55" stroke="{LINE}"/>'
    if heading:
        s += text(x + 16, y + 24, heading, fs=10.5, weight=600, font=DISPLAY)
    return s


def section(x, y, w, h, eyebrow=None, tone="plain", rx=12):
    if tone == "primary":
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{PALE}" stroke="{PALE_LINE}" stroke-width="1.1"/>'
        col = BLUE
    elif tone == "soft":
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{PANEL}" stroke="{LINE}"/>'
        col = FG_LOW
    elif tone == "navy":
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{NAVY}"/>'
        col = "rgba(255,255,255,0.72)"
    else:
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="#FFFFFF" stroke="{LINE}" filter="url(#cs{U})"/>'
        col = FG_LOW
    if eyebrow:
        s += eyebrow_text(x + 14, y + 19, eyebrow, fill=col)
    return s


def pill_w(t, fs=9):
    return tw(t, fs) + 22


def pill(x, y, t, fs=9, primary=False, dark=False):
    """Outline pill centered on (x, y), as the site's Chip."""
    w = pill_w(t, fs)
    h = fs * 2.55
    if primary:
        rect = f'<rect x="{x - w / 2:.1f}" y="{y - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{h / 2:.1f}" fill="{BLUE}" filter="url(#sh{U})"/>'
        fg, wt = "#FFFFFF", 600
    elif dark:
        rect = f'<rect x="{x - w / 2:.1f}" y="{y - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{h / 2:.1f}" fill="none" stroke="rgba(255,255,255,0.30)"/>'
        fg, wt = "rgba(255,255,255,0.9)", 500
    else:
        rect = f'<rect x="{x - w / 2:.1f}" y="{y - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{h / 2:.1f}" fill="#FFFFFF" stroke="{LINE_STRONG}"/>'
        fg, wt = INK, 500
    return rect + text(x, y + fs * .36, t, fs=fs, weight=wt, fill=fg, anchor="middle")


def pills(x, y, items, fs=9, gap=6, maxw=None, primary=None, center=False, dark=False):
    """Flow pills from (x, y) (or centered on x), wrapping at maxw."""
    rows, cx = [[]], 0
    for t in items:
        w = pill_w(t, fs)
        if maxw and rows[-1] and cx + w > maxw:
            rows.append([])
            cx = 0
        rows[-1].append((t, w))
        cx += w + gap
    out = []
    for r, row in enumerate(rows):
        total = sum(w for _, w in row) + gap * (len(row) - 1)
        cx = x - total / 2 if center else x
        for t, w in row:
            out.append(pill(cx + w / 2, y + r * (fs * 2.55 + gap), t, fs=fs, primary=(t == primary), dark=dark))
            cx += w + gap
    return "".join(out)


def band(x, y, w, h, num, kicker, head, body, tone, split=0.36, head_fs=14):
    fill, fg, sub, k = {
        "blue": (BLUE2, "#FFFFFF", "rgba(255,255,255,0.90)", "rgba(255,255,255,0.80)"),
        "mid": (MID, INK, "rgba(10,10,10,0.72)", "rgba(10,10,10,0.62)"),
        "navy": (NAVY, "#FFFFFF", "rgba(255,255,255,0.84)", "rgba(255,255,255,0.72)"),
        "white": ("#FFFFFF", INK, FG_MID, BLUE),
    }[tone]
    stroke = f' stroke="{LINE}"' if tone == "white" else ""
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="{fill}"{stroke}/>'
    s += text(x + 14, y + 19, f"{num} · {kicker}" if num else kicker, fs=6.8, weight=600, fill=k, font=MONO)
    s += title(x + 14, y + 37, head, fs=head_fs, fill=fg)
    if body:
        bx = x + w * split
        for i, ln in enumerate(wrap(body, x + w - 14 - bx, 8.2)):
            s += text(bx, y + 19 + i * 11.8, ln, fs=8.2, fill=sub)
    return s


def updown(x, y, color=BLUE2):
    return (f'<g fill="none" stroke="{color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="M{x} {y - 7} V{y + 7}"/><path d="M{x - 4} {y - 3} L{x} {y - 7} L{x + 4} {y - 3}"/>'
            f'<path d="M{x - 4} {y + 3} L{x} {y + 7} L{x + 4} {y + 3}"/></g>')


def tri(x, y, a, color=INK, op=.75):
    pts = [(x, y)]
    for dx, dy in ((-7, -3.6), (-7, 3.6)):
        pts.append((x + dx * math.cos(a) - dy * math.sin(a), y + dx * math.sin(a) + dy * math.cos(a)))
    p = " ".join(f"{px:.1f},{py:.1f}" for px, py in pts)
    return f'<polygon points="{p}" fill="{color}" fill-opacity="{op}"/>'


def arrow(x1, y1, x2, y2, color=INK, op=0.55, head=True, width=1.2):
    """Solid connector with a filled triangle head at (x2, y2)."""
    s = f'<path d="M{x1:.1f} {y1:.1f} L{x2:.1f} {y2:.1f}" stroke="{color}" stroke-opacity="{op}" stroke-width="{width}" fill="none"/>'
    if head:
        s += tri(x2, y2, math.atan2(y2 - y1, x2 - x1), color, min(1, op + .2))
    return s


def path(d, color=INK, op=0.45, width=1.2):
    return f'<path d="{d}" stroke="{color}" stroke-opacity="{op}" stroke-width="{width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'


def chip(x, y, lines, fs=7.4):
    """Label chip that sits on a connector, centered on (x, y)."""
    if isinstance(lines, str):
        lines = [lines]
    w = max(tw(l, fs) for l in lines) + 18
    h = len(lines) * fs * 1.3 + 9
    s = f'<rect x="{x - w / 2:.1f}" y="{y - h / 2:.1f}" width="{w:.1f}" height="{h:.1f}" rx="7" fill="#FFFFFF" stroke="{LINE_STRONG}"/>'
    for i, l in enumerate(lines):
        s += text(x, y - h / 2 + 4.5 + fs * 1.02 + i * fs * 1.3, l, fs=fs, weight=600, anchor="middle")
    return s


def checks(x, y, items, fs=8.6, step=17, color=BLUE, fill=INK):
    out = []
    for i, t in enumerate(items):
        yy = y + i * step
        out.append(f'<path d="M{x} {yy - 3} l2.6 2.6 l5 -5.4" fill="none" stroke="{color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>')
        out.append(text(x + 13, yy, t, fs=fs, fill=fill))
    return "".join(out)


def bullets(x, y, items, fs=8.6, step=16, fill=INK):
    out = []
    for i, t in enumerate(items):
        yy = y + i * step
        out.append(f'<circle cx="{x + 2}" cy="{yy - fs * .33:.1f}" r="1.5" fill="{fill}"/>')
        out.append(text(x + 10, yy, t, fs=fs, fill=fill))
    return "".join(out)


def rule(x1, x2, y, color=LINE):
    return f'<path d="M{x1} {y} H{x2}" stroke="{color}" stroke-width="1"/>'


def numdot(x, y, n):
    return (f'<circle cx="{x}" cy="{y}" r="8" fill="#FFFFFF" stroke="{LINE_STRONG}"/>'
            + text(x, y + 2.8, str(n), fs=7.6, weight=600, anchor="middle"))


def stat(x, y, fig, caption, maxw=120):
    return title(x, y, fig, fs=30, fill=BLUE) + para(x, y + 16, caption, maxw, fs=7.8, fill=INK)


# ---------------------------------------------------------------- heroes

HEROES = []


def hero(slug, ttl, kind, desc):
    def wrap_(fn):
        HEROES.append((slug, ttl, kind, desc, fn))
        return fn
    return wrap_


@hero("the-iq-stack", "The Legal IQ Stack: Data, Memory, Inference", "blue",
      "A three-layer stack in the website's diagram style. The base layer, Data, is the record of how the work gets done; the middle layer, Memory, keeps the rationale; the top layer, Inference, turns both into decisions grounded in the department's own history.")
def _():
    s = [frame(80, 46, 480, 268, "Every matter makes the next one better")]
    s.append(section(94, 82, 452, 218, "Legal IQ", tone="primary"))
    s.append(band(104, 108, 432, 58, "03", "Inference", "Decisions", "Guidance built on your own matter history, not industry ranges.", "blue"))
    s.append(band(104, 172, 432, 58, "02", "Memory", "The rationale", "What was conceded, which leverage worked, and the fallback position.", "mid"))
    s.append(band(104, 236, 432, 58, "01", "Data", "The record", "How the work actually gets done: matters, documents, spend, outcomes.", "navy"))
    return s


@hero("managing-legal-operations", "The New Mandate for Legal Operations", "cream",
      "Two cards joined by arrows. On the left, a piece of legal work and the signals read before it is placed: business impact, risk, cost and timing, skills, and resource availability. On the right, highlighted, legal operations decides who does the work: the in-house team, the business inside guardrails, outside counsel, or an AI-native provider.")
def _():
    s = [section(84, 62, 196, 214, "The work")]
    s.append(title(98, 102, "A piece of legal work", fs=13.5))
    s.append(para(98, 118, "Read against its signals before it is placed.", 168))
    s.append(rule(98, 266, 140))
    s.append(eyebrow_text(98, 158, "Signals"))
    s.append(bullets(98, 176, ["Business impact", "Risk level", "Cost and timing", "Required skills", "Resource availability"], step=17))
    s.append(section(360, 62, 196, 214, "Legal operations", tone="primary"))
    s.append(title(374, 102, "Who does the work", fs=13.5))
    s.append(para(374, 118, "The catalyst for redesigning how legal work is delivered.", 168))
    s.append(rule(374, 542, 140))
    s.append(eyebrow_text(374, 158, "Placed with", fill=BLUE))
    s.append(checks(374, 176, ["The in-house team", "The business, inside guardrails", "Outside counsel", "An AI-native provider"], step=19))
    s.append(arrow(280, 132, 358, 132))
    s.append(chip(319, 132, ["The request"]))
    s.append(arrow(280, 182, 358, 182))
    s.append(chip(319, 182, ["Its signals"]))
    s.append(arrow(360, 232, 282, 232))
    s.append(chip(320, 232, ["Who, and", "on what terms"]))
    return s


@hero("breaking-the-silo", "Breaking the Silo Between Legal, Finance, and the Business", "blue",
      "Three stacked sections in the website's diagram style. At the top, the functions that depend on legal outcomes: finance, procurement, M&A, revenue teams, business units, and the C-suite. In the middle, highlighted, legal as one shared record. At the base, the systems legal already keeps.")
def _():
    s = [section(90, 48, 460, 62, "Where the business decides")]
    s.append(pills(104, 89, ["Finance", "Procurement", "M&A", "Revenue teams", "Business units", "C-suite"]))
    s.append(updown(320, 122))
    s.append(section(90, 134, 460, 92, "Legal", tone="primary"))
    s.append(title(104, 180, "One shared record", fs=17))
    s.append(para(104, 198, "Not a wall of separate systems.", 170, fs=8))
    s.append(para(306, 165, "Matters, contracts, disputes and spend, described one way and visible to every function that depends on them.", 228, fs=8.2, fill=INK))
    s.append(updown(320, 238))
    s.append(section(90, 250, 460, 62, "Systems legal already keeps"))
    s.append(pills(104, 291, ["Matter management", "Contracts", "E-billing", "Documents", "Email"]))
    return s



def qmark(x, y):
    return (f'<circle cx="{x + 4}" cy="{y - 3}" r="5" fill="#FFFFFF" stroke="{LINE_STRONG}"/>'
            + text(x + 4, y - 0.3, "?", fs=7, weight=600, fill=BLUE, anchor="middle"))


def cross(x, y):
    return f'<path d="M{x} {y - 6} l6 6 M{x + 6} {y - 6} l-6 6" stroke="rgba(10,10,10,0.45)" stroke-width="1.3" stroke-linecap="round"/>'


def blue_card(x, y, w, h, num, head, fs=12):
    s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{BLUE2}"/>'
    s += text(x + 12, y + 18, num, fs=6.8, weight=600, fill="rgba(255,255,255,0.8)", font=MONO)
    return s


@hero("spaarke-functional-specification-2026", "Spaarke Platform Functional Specification 2026", "blue",
      "Nine module cards in a grid, from workspaces and documents to the client portal and reporting, inside a frame headed Functional modules, one platform, above a dark foundation band for the customer's own tenant.")
def _():
    s = [frame(80, 46, 480, 268, "Functional modules, one platform")]
    mods = ["Workspaces", "Document management", "Document intelligence", "AI playbooks", "Assistant",
            "Matters and projects", "Smart tasks", "Client portal", "Reporting"]
    for i, m in enumerate(mods):
        r, c = divmod(i, 3)
        x, y = 94 + c * 152, 80 + r * 56
        s.append(section(x, y, 146, 48, f"{i + 1:02d}", rx=10))
        s.append(title(x + 14, y + 36, m, fs=10.5))
    s.append(band(94, 252, 452, 48, "", "Foundation", "Your own tenant", "Identity, storage, security and audit in the environment IT already runs.", "navy", split=.4, head_fs=12.5))
    return s


@hero("what-is-legal-operations-intelligence", "What Is Legal Operations Intelligence?", "cream",
      "Two cards joined by an arrow labeled One operating layer. On the left, the department today, data-rich and insight-poor, with fragmented tools, tribal knowledge, and backward-looking reports. On the right, highlighted, Legal Operations Intelligence, a function that learns, through unified data, institutional memory, and inference.")
def _():
    s = [section(96, 78, 186, 190, "Today")]
    s.append(title(110, 116, "Data-rich,", fs=14))
    s.append(title(110, 133, "insight-poor", fs=14))
    s.append(rule(110, 268, 150))
    s.append(bullets(110, 172, ["Fragmented tools", "Tribal knowledge", "Backward reports", "Billions in spend"], step=19, fill="rgba(10,10,10,0.72)"))
    s.append(section(358, 78, 186, 190, "Legal operations intelligence", tone="primary"))
    s.append(title(372, 116, "A function", fs=14))
    s.append(title(372, 133, "that learns", fs=14))
    s.append(rule(372, 530, 150))
    s.append(checks(372, 172, ["Unified data", "Institutional memory", "Inference", "Decisions"], step=19))
    s.append(arrow(282, 177, 356, 177))
    s.append(chip(320, 177, ["One operating", "layer"]))
    return s


@hero("loi-maturity-model", "From Reactive to Predictive: How LOI Aligns with Legal Operations Maturity", "blue",
      "Five level cards climb a staircase against an axis for intelligence depth: Ad hoc, Organized, Integrated, Intelligent, and Predictive, the last highlighted in blue. A note beside level two reads More tools, same level.")
def _():
    s = [path("M84 58 V304 H560", op=.35)]
    s.append(f'<g transform="rotate(-90 74 180)">{eyebrow_text(74, 180, "Intelligence depth", anchor="middle")}</g>')
    s.append(eyebrow_text(560, 318, "Functional breadth", anchor="end"))
    lv = ["Ad hoc", "Organized", "Integrated", "Intelligent", "Predictive"]
    for i, n in enumerate(lv):
        x, y = 98 + i * 92, 252 - i * 46
        if i == 4:
            s.append(blue_card(x, y, 86, 42, f"LEVEL {i + 1}", n))
            s.append(title(x + 12, y + 33, n, fs=11, fill="#FFFFFF"))
        else:
            s.append(f'<rect x="{x}" y="{y}" width="86" height="42" rx="10" fill="#FFFFFF" stroke="{LINE}" filter="url(#cs{U})"/>')
            s.append(eyebrow_text(x + 12, y + 18, f"Level {i + 1}", fs=6.6))
            s.append(title(x + 12, y + 33, n, fs=11))
        if i < 4:
            s.append(arrow(x + 70, y - 2, x + 70, y - 12, color=BLUE2, op=.7))
    s.append(path("M276 227 H300", op=.4))
    s.append(chip(350, 227, ["More tools, same level"]))
    return s


@hero("why-we-built-on-microsoft", "Why We Built on Microsoft (and Why It Matters for Legal)", "cream",
      "Three stacked sections. At the top, the tools where people already work: email, documents, meetings, chat, and analytics. In the middle, highlighted, legal operations running inside them. At the base, a dark band for the tenant IT already governs: identity, security, compliance, AI models, and audit.")
def _():
    s = [section(96, 48, 448, 62, "Where your people already work")]
    s.append(pills(110, 89, ["Email", "Documents", "Meetings", "Chat", "Analytics"]))
    s.append(updown(320, 122))
    s.append(section(96, 134, 448, 84, "Spaarke", tone="primary"))
    s.append(title(110, 176, "Legal operations", fs=16))
    s.append(para(110, 194, "Built where legal work already happens.", 170, fs=8))
    s.append(para(306, 162, "The same identity, compliance and AI investment your CISO already trusts, for the next decade.", 224, fs=8.4, fill=INK))
    s.append(updown(320, 230))
    s.append(section(96, 242, 448, 66, "The tenant IT already governs", tone="navy"))
    s.append(pills(110, 285, ["Identity", "Security", "Compliance", "AI models", "Audit"], dark=True))
    return s


@hero("your-legal-data-belongs-to-you", "Your Legal Data Belongs to You", "blue",
      "A highlighted section marked Your boundary holds matters, privileged email, contracts, outside counsel files, and spend, with an AI runs here pill. An arrow labeled Leaves? points to a card listing where data often goes without a full map: sub-processors, external AI, middleware, and other regions.")
def _():
    s = [section(84, 66, 262, 206, "Your boundary", tone="primary")]
    s.append(title(98, 106, "Your legal data", fs=15))
    s.append(para(98, 124, "Governed by the IT team that already runs your tenant.", 230))
    s.append(pills(98, 160, ["Matters", "Privileged email", "Contracts", "Outside counsel files", "Spend"], maxw=236))
    s.append(pill(140, 240, "AI runs here", primary=True))
    s.append(section(404, 76, 152, 188, "Outside it"))
    for i, t in enumerate(["Sub-processors", "External AI", "Middleware", "Other regions"]):
        y = 122 + i * 34
        s.append(qmark(418, y))
        s.append(text(432, y, t, fs=8.8, fill="rgba(10,10,10,0.72)"))
        if i < 3:
            s.append(rule(418, 542, y + 15))
    s.append(arrow(346, 170, 402, 170))
    s.append(chip(374, 170, ["Leaves?"]))
    return s


@hero("tenant-dedicated-deployment", "Tenant Dedicated Deployment: The New On-Premises", "cream",
      "A comparison table with three columns, on-premises, multi-tenant SaaS, and tenant dedicated, the last highlighted. Only tenant dedicated has all four rows checked: control of the data, cloud simplicity, structural compliance, and AI inside your boundary.")
def _():
    x0, cw = 238, 106
    s = [f'<rect x="84" y="56" width="472" height="240" rx="14" fill="#FFFFFF" stroke="{LINE}" filter="url(#cs{U})"/>']
    s.append(f'<path d="M{x0 + 2 * cw} 56 H542 a14 14 0 0 1 14 14 V282 a14 14 0 0 1 -14 14 H{x0 + 2 * cw} Z" fill="{PALE}"/>')
    s.append(f'<rect x="84" y="56" width="472" height="240" rx="14" fill="none" stroke="{LINE}"/>')
    for i, h in enumerate(["On-premises", "Multi-tenant SaaS", "Tenant dedicated"]):
        s.append(para(x0 + i * cw + 12, 76, h.upper(), 86, fs=6.6, fill=BLUE if i == 2 else FG_LOW, weight=600).replace(BODY, MONO + ' letter-spacing="1.2"'))
    s.append(rule(84, 556, 98))
    rows = [("Control of the data", (1, 0, 1)), ("Cloud simplicity", (0, 1, 1)), ("Structural compliance", (1, 0, 1)), ("AI inside your boundary", (0, 0, 1))]
    for r, (lab, marks) in enumerate(rows):
        y = 124 + r * 36
        s.append(text(98, y, lab, fs=9.2, weight=500))
        for i, m in enumerate(marks):
            cx = x0 + i * cw + 14
            if m:
                s.append(f'<path d="M{cx} {y - 3} l2.8 2.8 l5.4 -5.8" fill="none" stroke="{BLUE}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>')
            else:
                s.append(f'<path d="M{cx} {y - 3} h8" stroke="rgba(10,10,10,0.30)" stroke-width="1.4" stroke-linecap="round"/>')
        s.append(rule(84, 556, y + 17))
    s.append(pill(x0 + 2 * cw + 53, 272, "Your tenant", primary=True))
    return s


@hero("what-attorneys-need-to-know-about-ai", "What Attorneys Need to Know About AI Architecture", "blue",
      "Four numbered architecture decisions, each with an arrow to what it decides: where the AI runs decides privilege, what grounds its outputs decides output quality, what it costs at scale decides adoption, and whether grounding crosses the engagement decides shared intelligence.")
def _():
    s = [frame(80, 46, 480, 268, "Four decisions that matter more than any feature list")]
    rows = [("Where the AI runs", "Privilege"), ("What grounds its outputs", "Output quality"),
            ("What it costs at scale", "Adoption"), ("Whether grounding crosses the engagement", "Shared intelligence")]
    for i, (q, a) in enumerate(rows):
        y = 104 + i * 52
        s.append(numdot(108, y - 3, i + 1))
        s.append(text(124, y, q, fs=10, weight=500))
        s.append(arrow(372, y - 3, 404, y - 3, color=BLUE2, op=.8))
        s.append(pill(408 + pill_w(a) / 2, y - 3, a, primary=(i == 0)))
        if i < 3:
            s.append(rule(96, 544, y + 23))
    return s


@hero("ai-without-giving-away-the-keys", "AI Without Giving Away the Keys", "cream",
      "A dark section marked Your tenant, where Your AI is grounded in matter history, playbooks, precedents, and privileged files, all under the same DLP and audit. An arrow labeled Nothing privileged leaves points to a card of outside routes that are closed: shadow AI, third-party processing, and external models.")
def _():
    s = [section(84, 66, 286, 206, "Your tenant", tone="navy")]
    s.append(title(98, 106, "AI that stays with you", fs=15, fill="#FFFFFF"))
    s.append(para(98, 124, "Same boundary, DLP and audit as the rest of your tenant.", 250, fill="rgba(255,255,255,0.78)"))
    s.append(pills(98, 160, ["Matter history", "Playbooks", "Precedents", "Privileged files", "DLP and audit"], maxw=258, dark=True))
    s.append(pill(130, 240, "Your AI", primary=True))
    s.append(text(162, 243.5, "grounded in what you already own", fs=8.2, fill="rgba(255,255,255,0.78)"))
    s.append(section(434, 88, 122, 164, "Outside"))
    for i, t in enumerate(["Shadow AI", "Third-party", "External models"]):
        y = 136 + i * 34
        s.append(cross(448, y))
        s.append(text(462, y, t, fs=8.8, fill="rgba(10,10,10,0.6)"))
        if i < 2:
            s.append(rule(448, 542, y + 15))
    s.append(arrow(370, 170, 432, 170))
    s.append(chip(401, 170, ["Nothing", "privileged", "leaves"]))
    return s


@hero("the-ai-readiness-gap", "The AI Readiness Gap in Legal Departments", "blue",
      "At the top, an AI tool layered on fragmented data, spreadsheets, email, e-billing, shared drives, and matter notes, gives plausible answers faster. Below, the gap is closed in sequence: Data, then Memory, then Inference, the last highlighted.")
def _():
    s = [section(84, 52, 472, 92, "Today: AI on fragmented data")]
    s.append(pills(98, 94, ["Spreadsheets", "Email", "E-billing", "Shared drives", "Matter notes"]))
    s.append(para(98, 128, "An AI tool layered on top gives plausible answers, faster.", 300, fs=8.4, fill="rgba(10,10,10,0.72)"))
    s.append(pill(510, 94, "AI tool"))
    s.append(updown(320, 158))
    s.append(eyebrow_text(320, 184, "Close the gap in sequence", anchor="middle", fill=BLUE))
    steps = [("01", "Data", "Integrated and owned"), ("02", "Memory", "Context captured"), ("03", "Inference", "Something real to reason over")]
    for i, (n, h, b) in enumerate(steps):
        x = 84 + i * 164
        tone = "blue" if i == 2 else "white"
        s.append(band(x, 196, 144, 104, n, "Step", h, None, tone, head_fs=15))
        s.append(para(x + 14, 264, b, 118, fs=8.4, fill="rgba(255,255,255,0.88)" if i == 2 else FG_MID))
        if i < 2:
            s.append(arrow(x + 146, 248, x + 162, 248, color=BLUE2, op=.8))
    return s


@hero("the-20b-blind-spot", "The $20B Blind Spot: Why Legal Spend Is Still a Black Box", "cream",
      "A large $20B figure for annual US outside legal spend, with what remains unsolved beneath it. Beside it, a reporting card of spend bars, and above that, highlighted, the layer above reporting: forecast, benchmark, and outcome correlation.")
def _():
    s = [stat(92, 106, "$20B", "a year on outside legal services in the US.", maxw=150)]
    s.append(rule(92, 236, 150))
    s.append(eyebrow_text(92, 172, "What remains"))
    s.append(bullets(92, 194, ["Fragmented formats", "Drifted matter coding", "No link to outcomes"], step=19))
    s.append(section(272, 52, 284, 98, "The layer above reporting", tone="primary"))
    s.append(pills(286, 94, ["Forecast", "Benchmark", "Outcome correlation"], primary="Forecast"))
    s.append(para(286, 132, "Forecast, justify and optimize, not explain after the fact.", 250, fs=8.2))
    s.append(updown(414, 164))
    s.append(section(272, 178, 284, 124, "Reporting today"))
    hs = [26, 40, 22, 48, 34, 58, 30, 44, 24, 52, 38]
    for i, h in enumerate(hs):
        s.append(f'<rect x="{288 + i * 23}" y="{288 - h}" width="14" height="{h}" rx="2" fill="{MID if i not in (5, 9) else BLUE2}"/>')
    return s


@hero("institutional-knowledge", "Institutional Knowledge Is Walking Out the Door", "blue",
      "A 20% figure for annual turnover in the legal workforce. Below it, a card of what documents keep: contracts, memos, email, filings, and invoices. An arrow labeled Captured as work happens leads to a highlighted card of what operational memory keeps: why this vendor, how the judge prefers filings, which terms were hard-won, and the fallback position.")
def _():
    s = [stat(92, 84, "20%", "of the legal workforce turns over in a given year.", maxw=170)]
    s.append(section(84, 132, 190, 142, "What documents keep"))
    s.append(title(98, 172, "What was decided", fs=13))
    s.append(pills(98, 204, ["Contracts", "Memos", "Email"], maxw=170))
    s.append(pills(98, 233, ["Filings", "Invoices"], maxw=170))
    s.append(section(344, 62, 212, 212, "Operational memory", tone="primary"))
    s.append(title(358, 100, "Why it was decided", fs=14))
    s.append(para(358, 118, "Context that leaves with people, kept as the work happens.", 186))
    s.append(rule(358, 542, 144))
    s.append(checks(358, 168, ["Why this vendor", "How the judge prefers filings", "Which terms were hard-won", "The fallback position"], step=24))
    s.append(arrow(274, 204, 342, 204))
    s.append(chip(308, 204, ["Captured as", "work happens"]))
    return s


@hero("legal-ops-is-not-it-for-lawyers", "Legal Ops Is Not IT for Lawyers", "cream",
      "Two layers. The floor, administrative: e-billing, invoice processing, and spend reports. The ceiling, strategic and in blue: spend forecasting, institutional memory, cross-functional view, and the AI foundation. Between them, the shift is architecture, not headcount.")
def _():
    s = [frame(80, 46, 480, 268, "Legal operations, floor to ceiling")]
    s.append(band(94, 80, 452, 98, "02", "Strategic", "The ceiling", None, "blue", head_fs=16))
    s.append(pills(262, 104, ["Spend forecasting", "Institutional memory", "Cross-functional view", "AI foundation"], maxw=276, dark=True))
    s.append(text(108, 162, "COO work for legal", fs=8.6, fill="rgba(255,255,255,0.86)"))
    s.append(updown(320, 192))
    s.append(chip(410, 192, ["Architecture, not headcount"]))
    s.append(band(94, 206, 452, 94, "01", "Administrative", "The floor", None, "white", head_fs=16))
    s.append(pills(262, 230, ["E-billing", "Invoice processing", "Spend reports"], maxw=276))
    s.append(text(108, 286, "Where the function is too often defined", fs=8.6, fill=FG_MID))
    return s


@hero("spaarke-for-your-it-team", "Spaarke for Your IT Team: Architecture & Deployment Q&A", "blue",
      "Three stacked sections. At the top, a managed solution moves from development to test to production through standard ALM. In the middle, highlighted, Spaarke runs in your tenant with no external infrastructure. At the base, a dark band of governance IT already runs: identity, conditional access, DLP, labels, retention, and the audit log.")
def _():
    s = [section(96, 48, 448, 62, "Promoted through standard ALM")]
    xs = []
    x = 110
    for t in ["Development", "Test", "Production"]:
        w = pill_w(t)
        xs.append((x, w))
        x += w + 34
    for i, ((x, w), t) in enumerate(zip(xs, ["Development", "Test", "Production"])):
        s.append(pill(x + w / 2, 89, t, primary=(i == 2)))
        if i < 2:
            s.append(arrow(x + w + 4, 89, x + w + 30, 89, color=BLUE2, op=.8))
    s.append(updown(320, 122))
    s.append(section(96, 134, 448, 84, "Spaarke", tone="primary"))
    s.append(title(110, 176, "A managed solution", fs=16))
    s.append(para(110, 194, "In your tenant, on your licensing.", 170, fs=8))
    s.append(para(310, 162, "No external infrastructure and no data egress. Your compliance coverage extends to it.", 220, fs=8.4, fill=INK))
    s.append(updown(320, 230))
    s.append(section(96, 242, 448, 66, "Governance you already run", tone="navy"))
    s.append(pills(110, 285, ["Identity", "Conditional access", "DLP", "Labels", "Retention", "Audit log"], fs=8.6, dark=True))
    return s


@hero("spaarke-feature-specification", "The Spaarke platform: a feature reference", "cream",
      "Five module cards in a row, matters, documents and email, collaboration, AI and automation, and spend and performance, each resting on three layers: the experience where people work, orchestration and execution, and grounding and operational memory.")
def _():
    s = [eyebrow_text(84, 62, "Five modules on one schema")]
    mods = [("Matters", ""), ("Documents", "and email"), ("Collab-", "oration"), ("AI and", "automation"), ("Spend and", "performance")]
    for i, (a, b) in enumerate(mods):
        x = 84 + i * 96
        s.append(f'<rect x="{x}" y="72" width="88" height="48" rx="10" fill="#FFFFFF" stroke="{LINE_STRONG}"/>')
        s.append(title(x + 10, 92, a, fs=9.6))
        if b:
            s.append(title(x + 10, 105, b, fs=9.6))
        s.append(arrow(x + 76, 86, x + 76, 101, color=BLUE2, op=.8))
    s.append(band(84, 132, 472, 52, "03", "Experience", "Where people work", "The tools your people already use, not iframes.", "blue", split=.42, head_fs=12.5))
    s.append(band(84, 190, 472, 52, "02", "Orchestration", "Agents and execution", "Bounded actions, with people in the loop.", "mid", split=.42, head_fs=12.5))
    s.append(band(84, 248, 472, 52, "01", "Grounding", "Operational memory", "Every file indexed for grounding, in your tenant.", "navy", split=.42, head_fs=12.5))
    return s


@hero("welcome-to-spaarke", "Welcome to Spaarke", "blue",
      "Two cards joined by arrows. On the left, AI-directed: agents surface what matters, draft, and propose actions. On the right, highlighted, human-controlled: judgment, privilege, and accountability stay with the lawyer. Arrows labeled Proposes and Approves run between them, above a dark band where matters, documents, spend, and AI run as one operating model in your tenant.")
def _():
    s = [section(100, 50, 168, 170, "AI-directed")]
    s.append(title(114, 88, "Agents act", fs=14))
    s.append(rule(114, 254, 104))
    s.append(bullets(114, 128, ["Surface what matters", "Draft", "Propose actions"], step=21))
    s.append(section(372, 50, 168, 170, "Human-controlled", tone="primary"))
    s.append(title(386, 88, "Lawyers decide", fs=14))
    s.append(rule(386, 526, 104))
    s.append(checks(386, 128, ["Judgment", "Privilege", "Accountability"], step=21))
    s.append(arrow(268, 112, 370, 112))
    s.append(chip(319, 112, ["Proposes"]))
    s.append(arrow(372, 164, 270, 164))
    s.append(chip(321, 164, ["Approves"]))
    s.append(section(100, 234, 440, 72, "Your tenant", tone="navy"))
    s.append(pills(114, 280, ["Matters", "Documents", "Spend", "AI"], dark=True))
    s.append(text(526, 284, "One operating model", fs=9.4, weight=600, fill="rgba(255,255,255,0.9)", anchor="end"))
    return s


@hero("probabilistic-vs-deterministic", "Legal AI Is Not Deterministic, And That Matters", "cream",
      "Two cards. On the left, probabilistic AI predicts: one prompt can return draft A, draft B, or draft C, and it suits surfacing, drafting, and classifying. On the right, a dark card for deterministic software, which calculates: the same input gives the same answer for rules, billing, deadlines, and access. Both lead down to a blue pill: surface, then enforce.")
def _():
    s = [section(84, 52, 220, 196, "Probabilistic")]
    s.append(title(98, 90, "Predicts", fs=15))
    s.append(para(98, 107, "Surfacing, drafting, classifying.", 190, fs=8.2))
    s.append(pill(134, 160, "One prompt"))
    for i, d in enumerate(["Draft A", "Draft B", "Draft C"]):
        y = 136 + i * 24
        s.append(path(f"M176 160 C 194 160, 190 {y}, 210 {y}", op=.45))
        s.append(pill(240, y, d, fs=8.6))
    s.append(text(98, 228, "Same prompt, different answers", fs=8.2, fill=FG_MID))
    s.append(section(336, 52, 220, 196, "Deterministic", tone="navy"))
    s.append(title(350, 90, "Calculates", fs=15, fill="#FFFFFF"))
    s.append(para(350, 107, "Rules, billing, deadlines, access.", 190, fs=8.2, fill="rgba(255,255,255,0.78)"))
    for i in range(3):
        y = 136 + i * 24
        s.append(pill(390, y, "Same input", fs=8.6, dark=True))
        s.append(arrow(424, y, 442, y, color="#FFFFFF", op=.55))
        s.append(pill(490, y, "Same answer", fs=8.6, dark=True))
    s.append(text(350, 228, "Same input, same answer", fs=8.2, fill="rgba(255,255,255,0.72)"))
    s.append(arrow(194, 250, 246, 276, color=BLUE2, op=.8))
    s.append(arrow(446, 250, 394, 276, color=BLUE2, op=.8))
    s.append(pill(320, 284, "Surface, then enforce", primary=True, fs=10))
    return s


@hero("the-ux-that-legal-iq-requires", "The UX That Legal IQ Requires", "blue",
      "A wireframe of a system of record with AI built into three coordinated surfaces: a workspace of a summary, an analysis, a task, and a notification; a context panel of parties, obligations, related documents, and prior matters; and an assistant bar along the bottom for asking about the matter or acting on it.")
def _():
    s = [frame(80, 46, 480, 268, "Three coordinated surfaces")]
    s.append(section(94, 78, 296, 160, "Workspace", tone="soft", rx=10))
    tiles = [("Summary", "Matter status in three lines"), ("Analysis", "Risk across 14 clauses"), ("Task", "Review the renewal notice"), ("Notification", "Deadline moved to Friday")]
    for i, (h, b) in enumerate(tiles):
        r, c = divmod(i, 2)
        x, y = 104 + c * 142, 104 + r * 66
        s.append(f'<rect x="{x}" y="{y}" width="134" height="56" rx="9" fill="#FFFFFF" stroke="{LINE}"/>')
        s.append(eyebrow_text(x + 10, y + 16, h, fill=BLUE, fs=6.6))
        s.append(para(x + 10, y + 32, b, 114, fs=8.4, fill=INK))
    s.append(section(398, 78, 148, 160, "Context", tone="soft", rx=10))
    for i, t in enumerate(["Parties", "Obligations", "Related docs", "Prior matters"]):
        s.append(pill(410 + pill_w(t, 8.6) / 2, 114 + i * 30, t, fs=8.6))
    s.append(section(94, 246, 452, 56, "Assistant", tone="primary", rx=10))
    s.append(f'<rect x="108" y="270" width="330" height="22" rx="11" fill="#FFFFFF" stroke="{LINE_STRONG}"/>')
    s.append(text(120, 284, "Ask about this matter, or act on it", fs=8.4, fill=FG_LOW))
    s.append(pill(492, 281, "Ask", primary=True, fs=8.8))
    return s


@hero("building-the-legal-operations-intelligence-platform", "How to Build the Legal Operations Intelligence Platform", "cream",
      "Inside a frame headed One governed environment, the systems the department runs and its own knowledge feed context. Context, a decision for the person with authority, the governed action, and the recorded outcome form a loop, with a return arrow labeled Closes the loop.")
def _():
    s = [frame(80, 46, 480, 268, "One governed environment")]
    s.append(eyebrow_text(96, 92, "Every system the department runs"))
    s.append(pills(96, 112, ["Matters", "Billing", "Contracts", "Documents", "Knowledge"]))
    s.append(arrow(146, 124, 146, 152, color=BLUE2, op=.8))
    steps = [("Context", "Information plus the organization's knowledge"), ("Decision", "To the person with authority"), ("Action", "Governed, like people"), ("Outcome", "Recorded with its evidence")]
    for i, (h, b) in enumerate(steps):
        x = 96 + i * 114
        if i == 1:
            s.append(blue_card(x, 156, 102, 86, f"0{i + 1}", h))
            s.append(title(x + 12, 192, h, fs=12.5, fill="#FFFFFF"))
            s.append(para(x + 12, 208, b, 80, fs=7.8, fill="rgba(255,255,255,0.88)"))
        else:
            s.append(f'<rect x="{x}" y="156" width="102" height="86" rx="10" fill="#FFFFFF" stroke="{LINE}" filter="url(#cs{U})"/>')
            s.append(eyebrow_text(x + 12, 174, f"0{i + 1}", fs=6.8))
            s.append(title(x + 12, 192, h, fs=12.5))
            s.append(para(x + 12, 208, b, 80, fs=7.8))
        if i < 3:
            s.append(arrow(x + 102, 199, x + 112, 199, color=BLUE2, op=.8))
    s.append(path("M488 242 V278 H148 V250", color=BLUE2, op=.8))
    s.append(tri(148, 244, -math.pi / 2, BLUE2, .9))
    s.append(chip(320, 278, ["Closes the loop"]))
    return s


@hero("legal-operations-ontology", "The Legal Operations Intelligence Ontology", "blue",
      "Three stacked sections. At the top, systems of record, each seeing one dimension: matters, e-billing, contracts, documents, and email. In the middle, highlighted, the ontology encodes data, logic, actions, and security across them. At the base, a dark band names it the department's intellectual capital.")
def _():
    s = [section(96, 48, 448, 62, "Systems of record, one dimension each")]
    s.append(pills(110, 89, ["Matters", "E-billing", "Contracts", "Documents", "Email"]))
    s.append(updown(320, 122))
    s.append(section(96, 134, 448, 104, "The ontology", tone="primary"))
    for i, (h, b) in enumerate([("Data", "Matters, parties, obligations"), ("Logic", "What counts as active"), ("Actions", "Authority and approval"), ("Security", "Who sees what")]):
        x = 110 + i * 106
        s.append(f'<rect x="{x}" y="158" width="98" height="66" rx="9" fill="#FFFFFF" stroke="{LINE}"/>')
        s.append(title(x + 10, 178, h, fs=11.5))
        s.append(para(x + 10, 194, b, 80, fs=7.8))
    s.append(updown(320, 250))
    s.append(band(96, 262, 448, 46, "", "Foundation", "Intellectual capital", "Proprietary, and protected where AI reaches it.", "navy", split=.42, head_fs=12.5))
    return s


@hero("from-spend-analytics-to-legal-operations-intelligence", "From Spend Analytics to Legal Operations Intelligence", "cream",
      "A card of governed metrics with four tiles, spend, service, risk, and value, each with a small chart. Arrows carry the metrics out to people, workflows, and AI tools, with the note Defined once, computed the same way every time.")
def _():
    s = [section(84, 52, 300, 252, "Governed metrics")]
    tiles = [(98, 74, "Spend"), (238, 74, "Service"), (98, 186, "Risk"), (238, 186, "Value")]
    for x, y, lab in tiles:
        s.append(f'<rect x="{x}" y="{y}" width="132" height="102" rx="9" fill="{PANEL}" stroke="{LINE}"/>')
        s.append(eyebrow_text(x + 10, y + 16, lab, fill=BLUE, fs=6.6))
    for i, h in enumerate([20, 34, 28, 44, 32, 52]):
        s.append(f'<rect x="{110 + i * 19}" y="{164 - h}" width="12" height="{h}" rx="2" fill="{BLUE2 if i == 5 else MID}"/>')
    s.append(path("M250 150 L272 136 L294 142 L316 122 L338 128 L358 104", color=BLUE, op=.9, width=1.8))
    for i, (dx, dy, r) in enumerate([(0, 34, 5), (24, 22, 8), (48, 40, 4), (72, 16, 10), (96, 32, 6)]):
        s.append(f'<circle cx="{116 + dx}" cy="{216 + dy}" r="{r}" fill="{BLUE2 if i == 3 else MID}"/>')
    for i, h in enumerate([16, 24, 32, 42, 54]):
        s.append(f'<rect x="{252 + i * 22}" y="{276 - h}" width="14" height="{h}" rx="2" fill="{BLUE2 if i == 4 else MID}"/>')
    s.append(eyebrow_text(430, 84, "Informs"))
    for i, t in enumerate(["People", "Workflows", "AI tools"]):
        y = 118 + i * 50
        s.append(arrow(384, 178, 430, y))
        s.append(pill(434 + pill_w(t, 10) / 2, y, t, fs=10, primary=(i == 2)))
    s.append(para(430, 278, "Defined once, computed the same way every time.", 126, fs=8.2))
    return s


@hero("knowledge-management-legal-operations-intelligence", "Knowledge Management: The Context Behind Legal Operations Intelligence", "blue",
      "A knowledge item card for an indemnity position, with its status, owner, effective date, access, and the reasoning behind it. Arrows lead to four mechanisms, grounding, instruction, examples, and evaluation, which feed a blue AI in your terms pill.")
def _():
    s = [section(84, 52, 228, 252, "Knowledge item")]
    s.append(title(98, 90, "Indemnity position", fs=14))
    rows = [("Status", "Authoritative"), ("Owner", "Commercial legal"), ("Effective", "Jan 2026"), ("Access", "Legal only"), ("Why", "Accepted for key accounts")]
    for i, (k, v) in enumerate(rows):
        y = 124 + i * 34
        s.append(eyebrow_text(98, y, k, fs=6.6))
        s.append(text(160, y, v, fs=8.8, weight=500 if i < 4 else 600, fill=INK if i < 4 else BLUE))
        if i < 4:
            s.append(rule(98, 298, y + 15))
    s.append(eyebrow_text(396, 74, "Four mechanisms", anchor="middle"))
    for i, t in enumerate(["Grounding", "Instruction", "Examples", "Evaluation"]):
        y = 104 + i * 48
        s.append(arrow(312, 178, 396 - pill_w(t) / 2 - 2, y, op=.4))
        s.append(pill(396, y, t))
        s.append(arrow(396 + pill_w(t) / 2, y, 452, 178, op=.4, head=False))
    s.append(pill(504, 178, "AI in your terms", primary=True, fs=8.8))
    return s


@hero("the-spaarke-method", "The Spaarke Method: Envision, Design, Build, Deploy, and Manage", "cream",
      "Five numbered phase cards in a row, Envision, Design, Build, Deploy, and Manage, joined by arrows, with a return arrow labeled One decision at a time that makes them a loop. Beneath them, a dark band: one ontology the organization owns, read and written by technology, consulting, and managed services.")
def _():
    s = [eyebrow_text(84, 62, "Five phases, one loop")]
    for i, p in enumerate(["Envision", "Design", "Build", "Deploy", "Manage"]):
        x = 84 + i * 96
        if i == 0:
            s.append(blue_card(x, 74, 84, 74, "01", p))
            s.append(title(x + 12, 132, p, fs=12, fill="#FFFFFF"))
        else:
            s.append(f'<rect x="{x}" y="74" width="84" height="74" rx="10" fill="#FFFFFF" stroke="{LINE}" filter="url(#cs{U})"/>')
            s.append(eyebrow_text(x + 12, 92, f"0{i + 1}", fs=6.8))
            s.append(title(x + 12, 132, p, fs=12))
        if i < 4:
            s.append(arrow(x + 84, 111, x + 94, 111, color=BLUE2, op=.8))
    s.append(path("M510 148 V182 H126 V156", color=BLUE2, op=.8))
    s.append(tri(126, 150, -math.pi / 2, BLUE2, .9))
    s.append(chip(320, 182, ["One decision at a time"]))
    s.append(band(84, 218, 472, 66, "", "Foundation", "One ontology you own", "Technology, consulting, and managed services read and write the same model, so what each learns is kept.", "navy", split=.44, head_fs=15))
    return s


@hero("microsoft-is-now-the-platform-for-legal-ai", "Microsoft Is Now the Platform for Legal AI", "blue",
      "Legal AI built in layers. At the top, legal skills: playbooks, plugins, connectors, practice packs, and calculation tools. Beneath, three bands: the legal platform of systems of record and a decision ontology, the productivity and low-code platform, and enterprise governance in your tenant.")
def _():
    s = [section(84, 48, 472, 62, "Legal skills")]
    s.append(pills(98, 89, ["Playbooks", "Plugins", "Connectors", "Practice packs", "Calculation tools"], primary="Playbooks"))
    s.append(updown(320, 122))
    s.append(band(84, 134, 472, 54, "03", "Legal platform", "Systems of record", "With a decision ontology the team owns, its intellectual capital.", "blue", split=.42, head_fs=13))
    s.append(band(84, 194, 472, 54, "02", "Productivity", "Documents and low-code", "Where the work is drafted, shared and automated.", "mid", split=.42, head_fs=13))
    s.append(band(84, 254, 472, 54, "01", "Governance", "Your tenant", "Your models, your enterprise agreement, your controls.", "navy", split=.42, head_fs=13))
    return s


# ---------------------------------------------------------------- output

def render(slug, ttl, kind, desc, fn):
    body = fn()
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" '
        'role="img" aria-labelledby="hero-title hero-desc">'
        f'<title id="hero-title">{esc(ttl)}</title><desc id="hero-desc">{esc(desc)}</desc>'
        '<g transform="scale(2.5)">' + canvas(kind) + "".join(body) + "</g></svg>\n"
    )


def main():
    filt = sys.argv[1] if len(sys.argv) > 1 else ""
    n = 0
    for slug, ttl, kind, desc, fn in HEROES:
        if filt and filt not in slug:
            continue
        assert "—" not in desc and "—" not in ttl, slug  # no em dashes
        out = os.path.join(ROOT, "public", "articles", slug, OUT_NAME)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write(render(slug, ttl, kind, desc, fn))
        n += 1
        print(f"ok  {slug}")
    print(f"{n} heroes written")


if __name__ == "__main__":
    main()
