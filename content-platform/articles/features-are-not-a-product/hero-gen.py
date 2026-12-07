"""Hero for features-are-not-a-product: the house isometric style, light version.

Loose feature cubes on the left; on the right, the same cubes assembled on a
three-layer platform stack (enterprise infrastructure, legal platform, tools),
with one coral cube landing in the last open slot.

Run from the repo root:
  python content-platform/articles/features-are-not-a-product/hero-gen.py <out.svg>
"""
import math
import sys

C = math.cos(math.radians(30))
U = 34  # iso unit in px


def proj(ox, oy, x, y, z):
    return (ox + (x - y) * C * U, oy + (x + y) * 0.5 * U - z * U)


def pts(ps):
    return " ".join(f"{a:.1f},{b:.1f}" for a, b in ps)


def box(ox, oy, x, y, z, w, d, h, top, left, right, stroke=None, sw=1.6, top_fill=None, opacity=1):
    P = lambda a, b, c: proj(ox, oy, a, b, c)
    t = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)]
    lf = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)]
    rf = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)]
    st = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"' if stroke else ""
    op = f' opacity="{opacity}"' if opacity != 1 else ""
    return (
        f"<g{op}>"
        f'<polygon points="{pts(lf)}" fill="{left}"/>'
        f'<polygon points="{pts(rf)}" fill="{right}"/>'
        f'<polygon points="{pts(t)}" fill="{top_fill or top}"{st}/>'
        "</g>"
    )


ALT = (
    "Small pale cubes scattered loosely on the left of a light blue field. On the right, "
    "matching blue cubes sit in a neat grid on a three-layer isometric platform, a pale "
    "middle layer on a dark base, and a single coral cube settles into the last open place, "
    "joined to the loose cubes by fine lines."
)

out = []
out.append('<?xml version="1.0" encoding="UTF-8"?>\n')
out.append(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" '
    'preserveAspectRatio="xMidYMid slice" role="img" aria-labelledby="hero-title hero-desc">'
)
out.append('<title id="hero-title">Features Are Not a Product</title>')
out.append(f'<desc id="hero-desc">{ALT}</desc>')
out.append(
    """<defs>
<radialGradient id="canvas" cx="55%" cy="45%" r="85%">
  <stop offset="0%" stop-color="#FFFFFF"/>
  <stop offset="55%" stop-color="#EEF3FC"/>
  <stop offset="100%" stop-color="#D6E1F7"/>
</radialGradient>
<radialGradient id="blueGlow" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="#5078DC" stop-opacity="0.22"/>
  <stop offset="100%" stop-color="#5078DC" stop-opacity="0"/>
</radialGradient>
<radialGradient id="coralGlow" cx="50%" cy="50%" r="50%">
  <stop offset="0%" stop-color="#FF7A59" stop-opacity="0.38"/>
  <stop offset="100%" stop-color="#FF7A59" stop-opacity="0"/>
</radialGradient>
<linearGradient id="slabTop" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0%" stop-color="#FFFFFF"/>
  <stop offset="100%" stop-color="#EDF1FB"/>
</linearGradient>
<linearGradient id="coralTop" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0%" stop-color="#FF9A7E"/>
  <stop offset="100%" stop-color="#FF7A59"/>
</linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#canvas)"/>"""
)

# Stack origin: iso (0,0,0) on screen
OX, OY = 1060, 290
out.append('<ellipse cx="1060" cy="550" rx="560" ry="300" fill="url(#blueGlow)"/>')

# Base layer: enterprise technology and AI infrastructure (dark)
out.append(box(OX, OY, 0, 0, 0, 12, 12, 0.9, "#2A3142", "#1A1E2A", "#12151E", stroke="#3A4358", sw=1.4))
# Middle layer: legal enterprise platform (pale)
out.append(box(OX, OY, 0.8, 0.8, 1.35, 10.4, 10.4, 0.75, "#EDF1FB", "#C9D6F5", "#AFC0E8", stroke="#C9D6F5", top_fill="url(#slabTop)"))

# Top layer: tool cubes in a 3x3 grid; one slot open for the coral cube
Z0 = 1.35 + 0.75
size, gap = 2.3, 0.9
starts = [1.6 + i * (size + gap) for i in range(3)]
open_slot = (2, 0)  # front-right corner slot (largest x, smallest y) reads clearly
cells = [(i, j) for i in range(3) for j in range(3)]
cells.sort(key=lambda c: starts[c[0]] + starts[c[1]])
for (i, j) in cells:
    x, y = starts[i], starts[j]
    if (i, j) == open_slot:
        # faint footprint of the open slot
        P = lambda a, b: proj(OX, OY, a, b, Z0)
        fp = [P(x, y), P(x + size, y), P(x + size, y + size), P(x, y + size)]
        out.append(f'<polygon points="{pts(fp)}" fill="#FFD9CE" stroke="#FF7A59" stroke-width="1.6" stroke-opacity="0.7"/>')
        continue
    out.append(box(OX, OY, x, y, Z0, size, size, 1.5, "#7E9BE6", "#5078DC", "#3D63C4", stroke="#A9BDEF", sw=1.2))

# Coral cube settling above the open slot
cx, cy = starts[open_slot[0]], starts[open_slot[1]]
hover = Z0 + 1.6
gx, gy = proj(OX, OY, cx + size / 2, cy + size / 2, hover + 0.8)
coral = [f'<ellipse cx="{gx:.0f}" cy="{gy:.0f}" rx="190" ry="120" fill="url(#coralGlow)"/>',
         box(OX, OY, cx, cy, hover, size, size, 1.5, "#FF9A7E", "#E5684A", "#C9553B", stroke="#FFD2C4", sw=1.4, top_fill="url(#coralTop)")]
landing = proj(OX, OY, cx + size / 2, cy + size / 2, hover + 1.5)

# Loose feature cubes on the left (screen-placed, small, pale)
loose = [
    (250, 330, 0.0), (420, 260, 0.0), (360, 460, 0.0), (190, 550, 0.0),
    (520, 410, 0.0), (300, 680, 0.0), (500, 620, 0.0),
]
loose_tops = []
for (px, py, _) in loose:
    out.append(box(px, py, 0, 0, 0, 1.3, 1.3, 0.9, "#FFFFFF", "#D6E1F7", "#BFCFF2", stroke="#A9BDEF", sw=1.2))
    loose_tops.append(proj(px, py, 0.65, 0.65, 0.9))

# Fine solid lines from three loose cubes toward the stack, ending in dots
targets = [landing, landing, landing]
sources = [loose_tops[3], loose_tops[1], loose_tops[4]]
out.append('<g fill="none" stroke="#5078DC" stroke-width="1.6" stroke-opacity="0.55">')
for (sx, sy), (tx, ty) in zip(sources, targets):
    mx = tx - 220
    my = ty - 250
    out.append(f'<path d="M {sx:.0f} {sy:.0f} Q {mx:.0f} {my:.0f} {tx:.0f} {ty:.0f}"/>')
out.append("</g>")
out.append('<g fill="#5078DC">')
for (sx, sy) in sources:
    out.append(f'<circle cx="{sx:.0f}" cy="{sy:.0f}" r="4"/>')
out.append("</g>")
out.extend(coral)

out.append("</svg>\n")
open(sys.argv[1] if len(sys.argv) > 1 else "hero-v2.svg", "w", encoding="utf-8").write("".join(out))
print("ok")
