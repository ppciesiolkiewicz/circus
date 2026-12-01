"""Fingerville paper outfits: builds print-ready cut-out sheets.

    python3 scripts/fingerville_outfits.py

Writes public/fingerville/outfits/outfits-a4.html and outfits-a3.html, then
prints them to PDF with headless Chrome (google-chrome on PATH). All sizes are
in millimetres and print at 100% / actual size.

Pieces (flat, finger-shaped, layered):
  outfit 26 x 48  glue a ring behind it and wear it on the finger (no faces)
  hair / hats     glue on top of the head
  ring   80 x 9   wrap round your finger, glue behind the puppet
  props           glue on or hold
"""
import os, subprocess, html

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "fingerville", "outfits")

WRAP, TAB = 72, 8          # finger circumference + glue tab
BODY_H, HEAD_H = 45, 30
CX = WRAP / 2              # front centre of a wrap piece
INK = "#222"
_uid = [0]


def uid():
    _uid[0] += 1
    return f"p{_uid[0]}"


def shade(hexc, f):
    hexc = hexc.lstrip("#")
    if len(hexc) == 3:
        hexc = "".join(ch * 2 for ch in hexc)
    r, g, b = (int(hexc[i:i + 2], 16) for i in (0, 2, 4))
    if f < 1:
        r, g, b = (int(c * f) for c in (r, g, b))
    else:
        r, g, b = (int(c + (255 - c) * (f - 1)) for c in (r, g, b))
    return f"#{r:02x}{g:02x}{b:02x}"


def poly(pts, fill, stroke="none", sw=0.3):
    p = " ".join(f"{x:.2f},{y:.2f}" for x, y in pts)
    return f'<polygon points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'


def circ(x, y, r, fill, stroke="none", sw=0.3):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def rect(x, y, w, h, fill, stroke="none", sw=0.3, rx=0):
    return f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'


def path(d, fill, stroke="none", sw=0.3, extra=""):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'


def text(x, y, t, size=2.2, fill=INK, anchor="middle", weight="600", family="Archivo, Arial, sans-serif", rot=0):
    tr = f' transform="rotate({rot} {x} {y})"' if rot else ""
    return (f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" '
            f'font-weight="{weight}" font-family="{family}"{tr}>{html.escape(t)}</text>')


def fold(x1, y1, x2, y2):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="0.3" stroke-dasharray="1.2 1"/>'


# ---------------------------------------------------------------- patterns
def stripes(h, color, gap=4, w=1.6, vertical=False):
    out = []
    if vertical:
        x = 1
        while x < WRAP:
            out.append(rect(x, 0, w, h, color)); x += gap
    else:
        y = 1
        while y < h:
            out.append(rect(0, y, WRAP, w, color)); y += gap
    return "".join(out)


def dots(h, color, gap=5, r=0.8):
    out = []
    for j, y in enumerate(range(2, int(h), gap)):
        off = gap / 2 if j % 2 else 0
        x = 2 + off
        while x < WRAP:
            out.append(circ(x, y, r, color)); x += gap
    return "".join(out)


def leopard(h, color, dark):
    out = []
    import random
    rnd = random.Random(7)
    for _ in range(int(WRAP * h / 22)):
        x, y = rnd.uniform(0, WRAP), rnd.uniform(0, h)
        out.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="1.6" ry="1.1" fill="{color}" stroke="{dark}" stroke-width="0.45" stroke-dasharray="2 1"/>')
    return "".join(out)


def plaid(h, c1, c2):
    out = [stripes(h, c1, 6, 2), stripes(h, c1, 6, 2, True), stripes(h, c2, 6, 0.4), stripes(h, c2, 6, 0.4, True)]
    return "".join(out)


def tweed(h, c1, c2):
    out = []
    for y in range(0, int(h), 2):
        for x in range(0, WRAP, 2):
            if (x + y) % 4 == 0:
                out.append(rect(x, y, 1, 1, c1))
            elif (x * 3 + y) % 7 == 0:
                out.append(rect(x, y, 1, 1, c2))
    return "".join(out)


# ---------------------------------------------------------------- body details (front centre CX)
def collar(c="#fff"):
    return poly([(CX - 9, 0), (CX - 0.5, 0), (CX - 3, 8)], c, INK, 0.25) + poly([(CX + 9, 0), (CX + 0.5, 0), (CX + 3, 8)], c, INK, 0.25)


def tie(c):
    return (poly([(CX - 2.5, 1), (CX + 2.5, 1), (CX + 2, 5), (CX - 2, 5)], shade(c, .8), INK, .25)
            + poly([(CX - 2, 5), (CX + 2, 5), (CX + 3.5, 27), (CX, 31), (CX - 3.5, 27)], c, INK, .25))


def bowtie(c):
    return (poly([(CX, 4), (CX - 6, 1), (CX - 6, 7)], c, INK, .25) + poly([(CX, 4), (CX + 6, 1), (CX + 6, 7)], c, INK, .25)
            + circ(CX, 4, 1.4, shade(c, .7)))


def jacket(c, shirt="#fff"):
    return (rect(CX - 6, 0, 12, BODY_H, shirt)
            + poly([(CX - 6, 0), (CX - 14, 0), (CX - 1, 26), (CX - 2, BODY_H), (CX - 6, BODY_H)], shade(c, 1.15), INK, .25)
            + poly([(CX + 6, 0), (CX + 14, 0), (CX + 1, 26), (CX + 2, BODY_H), (CX + 6, BODY_H)], shade(c, 1.15), INK, .25))


def buttons(c, y0=10, n=4, gap=8, dx=0):
    return "".join(circ(CX + dx, y0 + i * gap, 0.9, c) for i in range(n))


def vneck(skin, depth=12):
    return poly([(CX - 8, 0), (CX + 8, 0), (CX, depth)], skin)


def sweetheart(skin):
    return path(f"M{CX-12},0 L{CX-12},5 Q{CX-6},12 {CX},7 Q{CX+6},12 {CX+12},5 L{CX+12},0 Z", skin)


def scoop(skin, w=12, d=8):
    return path(f"M{CX-w},0 Q{CX},{d*2} {CX+w},0 Z", skin)


def pearls(y=3, w=11, sag=8, r=0.9):
    out = []
    for i in range(13):
        t = i / 12
        x = CX - w + 2 * w * t
        yy = y + sag * (1 - (2 * t - 1) ** 2)
        out.append(circ(x, yy, r, "#fbf6ea", "#a99", .2))
    return "".join(out)


def belt(y, c, buckle="#d9b45a"):
    return rect(0, y, WRAP, 3, c) + rect(CX - 2.5, y - .5, 5, 4, "none", buckle, .7)


def pocket_square(c):
    return poly([(CX + 9, 13), (CX + 14, 13), (CX + 13, 10), (CX + 11.5, 12), (CX + 10, 10)], c, INK, .2)


def badge(t, c="#fff"):
    return rect(CX + 5, 14, 11, 5, c, INK, .2, 0.8) + text(CX + 10.5, 17.6, t, 2)


def heart(x, y, s, c):
    return path(f"M{x},{y+s*.9} C{x-s*1.6},{y-s*.2} {x-s*.6},{y-s*1.3} {x},{y-s*.3} C{x+s*.6},{y-s*1.3} {x+s*1.6},{y-s*.2} {x},{y+s*.9} Z", c)


# ---------------------------------------------------------------- faces (on head band)
def face(kind, lips=None, lashes=False, blush=True, stubble=False, glasses=False):
    ey, my = 13, 21.5
    L, R = CX - 5, CX + 5
    o = []
    if blush:
        o += [circ(L - 2.5, 18, 2, "#f08a8a", sw=0) .replace('fill="#f08a8a"', 'fill="#f08a8a" fill-opacity=".35"'),
              circ(R + 2.5, 18, 2, "#f08a8a").replace('fill="#f08a8a"', 'fill="#f08a8a" fill-opacity=".35"')]
    if stubble:
        for i in range(30):
            import math
            a = math.pi * (0.15 + 0.7 * i / 29)
            o.append(circ(CX + 9 * math.cos(a), 17 + 8 * math.sin(a) * .9, .25, "#5a4a3a"))
    brow = lambda d: path(d, "none", INK, .7)
    if kind == "shock":
        o += [circ(L, ey, 2.2, "#fff", INK, .4), circ(R, ey, 2.2, "#fff", INK, .4), circ(L, ey, .9, INK), circ(R, ey, .9, INK),
              brow(f"M{L-2.5},{ey-5} Q{L},{ey-7} {L+2.5},{ey-5}"), brow(f"M{R-2.5},{ey-5} Q{R},{ey-7} {R+2.5},{ey-5}"),
              f'<ellipse cx="{CX}" cy="{my+.5}" rx="2" ry="2.8" fill="{lips or "#7a2e2e"}" stroke="{INK}" stroke-width=".4"/>']
    elif kind == "smug":
        o += [path(f"M{L-2},{ey} Q{L},{ey+1.6} {L+2},{ey}", "none", INK, .6), path(f"M{R-2},{ey} Q{R},{ey+1.6} {R+2},{ey}", "none", INK, .6),
              brow(f"M{L-2.5},{ey-3.5} L{L+2.5},{ey-2.5}"), brow(f"M{R-2.5},{ey-4.5} Q{R},{ey-5.5} {R+2.5},{ey-3.5}"),
              path(f"M{CX-3},{my} Q{CX+1},{my+2} {CX+4},{my-1.5}", "none", lips or INK, .8)]
    elif kind == "angry":
        o += [circ(L, ey, 1.2, INK), circ(R, ey, 1.2, INK),
              brow(f"M{L-2.8},{ey-4.2} L{L+2.5},{ey-2}"), brow(f"M{R+2.8},{ey-4.2} L{R-2.5},{ey-2}"),
              path(f"M{CX-3.5},{my+1.5} Q{CX},{my-1.5} {CX+3.5},{my+1.5}", "none", lips or INK, .8)]
    elif kind == "dreamy":
        o += [path(f"M{L-2},{ey} Q{L},{ey-2} {L+2},{ey}", "none", INK, .6), path(f"M{R-2},{ey} Q{R},{ey-2} {R+2},{ey}", "none", INK, .6),
              brow(f"M{L-2.5},{ey-4} Q{L},{ey-5} {L+2.5},{ey-4}"), brow(f"M{R-2.5},{ey-4} Q{R},{ey-5} {R+2.5},{ey-4}"),
              path(f"M{CX-3},{my-.5} Q{CX},{my+2.5} {CX+3},{my-.5}", lips or "none", lips or INK, .7)]
        o += [heart(CX + 11, 8, 1.2, "#e0475a")]
    elif kind == "sleepy":
        o += [path(f"M{L-2},{ey} L{L+2},{ey}", "none", INK, .6), path(f"M{R-2},{ey} L{R+2},{ey}", "none", INK, .6),
              path(f"M{CX-2},{my} L{CX+2},{my}", "none", INK, .7), text(CX + 11, 8, "z", 3, "#556"), text(CX + 13.5, 5, "z", 2.2, "#556")]
    elif kind == "confused":
        o += [circ(L, ey, 1.2, INK), circ(R, ey, 1.4, INK),
              brow(f"M{L-2.5},{ey-3.5} L{L+2.5},{ey-3.5}"), brow(f"M{R-2.5},{ey-4} Q{R},{ey-7} {R+2.5},{ey-4.5}"),
              path(f"M{CX-3.5},{my} q1.2,-1.2 2.3,0 t2.3,0 t2.3,0", "none", INK, .7), text(CX + 12, 8, "?", 3.4, "#556")]
    elif kind == "sad":
        o += [circ(L, ey, 1.2, INK), circ(R, ey, 1.2, INK),
              brow(f"M{L-2.5},{ey-2.5} L{L+2.5},{ey-4}"), brow(f"M{R+2.5},{ey-2.5} L{R-2.5},{ey-4}"),
              path(f"M{CX-3},{my+1.5} Q{CX},{my-1} {CX+3},{my+1.5}", "none", lips or INK, .7),
              path(f"M{R+1},{ey+2} q-.8,2 0,3 q.8,-1 0,-3 Z", "#6ab0e0")]
    elif kind == "evil":
        o += [path(f"M{L-2},{ey+.5} Q{L},{ey-1.5} {L+2},{ey+.5} Z", "#fff", INK, .4), path(f"M{R-2},{ey+.5} Q{R},{ey-1.5} {R+2},{ey+.5} Z", "#fff", INK, .4),
              circ(L + .5, ey - .1, .6, INK), circ(R - .5, ey - .1, .6, INK),
              brow(f"M{L-3},{ey-4.5} L{L+2.5},{ey-2}"), brow(f"M{R+3},{ey-4.5} L{R-2.5},{ey-2}"),
              path(f"M{CX-4},{my-1} Q{CX},{my+3} {CX+4},{my-1} Q{CX},{my+.8} {CX-4},{my-1} Z", lips or "#7a2e2e", INK, .4)]
    if lashes:
        for x in (L, R):
            o += [path(f"M{x-2.2},{ey-1.6} l-1,-1 M{x+2.2},{ey-1.6} l1,-1 M{x},{ey-2.4} l0,-1.3", "none", INK, .4)]
    if glasses:
        o += [circ(L, ey, 3, "none", INK, .5), circ(R, ey, 3, "none", INK, .5), path(f"M{L+3},{ey} L{R-3},{ey}", "none", INK, .5)]
    return "".join(o)


# ---------------------------------------------------------------- piece builders
def wrap_piece(h, base, inner, label):
    cid = uid()
    body = (f'<clipPath id="{cid}"><rect x="0" y="0" width="{WRAP}" height="{h}"/></clipPath>'
            f'{rect(0, 0, WRAP, h, base)}<g clip-path="url(#{cid})">{inner}</g>'
            f'{rect(WRAP, 0, TAB, h, "#e4e1dc")}{text(WRAP + TAB / 2, h / 2, "GLUE", 2, "#999", rot=90)}'
            f'{fold(WRAP, 0, WRAP, h)}'
            f'<line x1="{CX}" y1="{h-1.5}" x2="{CX}" y2="{h}" stroke="#999" stroke-width=".3"/>'
            f'{rect(0, 0, WRAP + TAB, h, "none", INK, .4)}')
    return dict(w=WRAP + TAB, h=h, svg=body, label=label)


FW, FH, OH = 26, 78, 42
BG_SCALE = 1.6                    # backgrounds: big, they set the scene
# Only what the current episode needs, plus a few spares (by label, before the ":")
KEEP_OUTFITS = {"Jill A", "Jill B", "Jill C", "Steve A", "Steve B", "Mike A", "Linda A", "Linda C",
                "Doctor", "Brian A", "Jessica A", "Waitress", "Mark B", "Linda B"}
KEEP_HEADGEAR = {"Top hat", "Cowboy hat", "Baseball cap", "Fedora", "Party hat", "Crown",
                 "Nurse cap", "Doctor head mirror", "Tiara", "Sun hat", "Head bandage"}
SMALL = 0.8                      # hair + headgear scale, so all fits one A3 sheet
RING_WING = 23                    # each wing; 26 + 2*23 = 72 mm round the finger          # finger width/height, outfit height
SHIFT = CX - FW / 2               # art is drawn round CX; shift it onto the finger


def _clipped(d, inner, base, h):
    cid = uid()
    return (f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
            f'<g clip-path="url(#{cid})">{rect(0, 0, FW, h, base)}<g transform="translate({-SHIFT},0)">{inner}</g></g>'
            f'{path(d, "none", INK, .45)}')


def head(skin, inner, label):
    """The finger puppet itself: rounded head with the face, skin to the bottom."""
    r = FW / 2
    d = f"M0,{FH} L0,{r} A{r},{r} 0 0 1 {FW},{r} L{FW},{FH} Z"
    face_g = f'<g transform="translate(0,2)">{inner}</g>'
    svg = _clipped(d, face_g, skin, FH)
    svg += fold(3, FH - 12, FW - 3, FH - 12) + text(FW / 2, FH - 4, "ring here", 1.7, "#a08a80")
    return dict(w=FW, h=FH, svg=svg, label=label.replace(" head", ""))


GT = 5                            # glue tab on the left wing
LW, RW = RING_WING + GT, RING_WING
PITCH = FW + LW                   # chained outfits overlap: wings alternate high / low


def outfit_svg(base, inner, wy):
    """One outfit at local x: left wing (with glue) 0..LW, body LW..LW+FW, right wing after."""
    d = f"M0,{OH} L0,6 Q0,0 6,0 L{FW-6},0 Q{FW},0 {FW},6 L{FW},{OH} Z"
    wh = 10
    wings = (rect(0, wy, GT, wh, "#e4e1dc", INK, .45) + text(GT / 2, wy + wh / 2 + .6, "GLUE", 1.4, "#999", rot=90)
             + rect(GT, wy, RING_WING, wh, shade(base, .92), INK, .45)
             + rect(LW + FW, wy, RW, wh, shade(base, .92), INK, .45)
             + fold(GT, wy, GT, wy + wh) + fold(LW, wy, LW, wy + wh) + fold(LW + FW, wy, LW + FW, wy + wh))
    return wings + f'<g transform="translate({LW},0)">{_clipped(d, inner, base, OH)}</g>'


def body(base, inner="", label=""):
    """Outfit with a built-in ring: wrap both wings round the finger, glue."""
    return dict(w=LW + FW + RW, h=OH, base=base, inner=inner, label=label.replace(" body", ""), kind="outfit",
                svg=outfit_svg(base, inner, 30))


def chain(outfits, pool=None):
    """Lay outfits side by side so each one's right wing sits beside the next one's
    left wing (one high, one low). Returns a single piece."""
    svg, labels = [], []
    for i, o in enumerate(outfits):
        x = i * PITCH
        wy = 3 if i % 2 == 0 else OH - 13
        svg.append(f'<g transform="translate({x},0)">{outfit_svg(o["base"], o["inner"], wy)}</g>')
        labels.append(text(x + LW, OH + 2.3, o["label"].split(":")[0], 1.7, "#6d6561", "start", "500"))
    # small pieces go in the free space between two bodies, between the wings
    gw, gy, gh = PITCH - FW - 1, 13.5, OH - 27
    for i in range(len(outfits) - 1):
        if not pool:
            break
        fit_ = [p for p in pool if p["w"] <= gw and p["h"] + 2 <= gh]
        if not fit_:
            break
        p = max(fit_, key=lambda q: q["w"] * q["h"])
        pool.remove(p)
        gx = i * PITCH + LW + FW + .5 + (gw - p["w"]) / 2
        svg.append(f'<g transform="translate({gx:.2f},{gy})">{p["svg"]}</g>')
        svg.append(text(gx, gy + p["h"] + 1.8, p["label"].split(":")[0].split("(")[0], 1.5, "#6d6561", "start", "500"))
    w = (len(outfits) - 1) * PITCH + LW + FW + RW
    return dict(w=w, h=OH + 1, svg="".join(svg + labels), label="", kind="chain")


def scaled(p, f):
    return dict(p, w=p["w"] * f, h=p["h"] * f, svg=f'<g transform="scale({f})">{p["svg"]}</g>')


def shape(w, h, svg, label, tab=0):
    """Free shape. tab>0 adds a fold-back tab of that depth under it."""
    if tab and False:
        svg = (rect(w / 2 - 8, h, 16, tab, "#e4e1dc", INK, .4) + text(w / 2, h + tab / 2 + .8, "fold + glue", 1.8, "#888")
               + svg + fold(w / 2 - 8, h, w / 2 + 8, h))
    return dict(w=w, h=h + tab, svg=svg, label=label)


def hair(w, h, inner_w, fringe_y, c, label, style="round", extra=""):
    """U-shaped hair frame: the face shows through the gap in the middle."""
    a = (w - inner_w) / 2
    hl = shade(c, 1.25)
    if style == "round":
        outer = f"M0,{h} L0,{h*0.35} Q0,0 {w/2},0 Q{w},0 {w},{h*0.35} L{w},{h}"
    elif style == "big":
        outer = (f"M0,{h} Q-1,{h*0.5} 2,{h*0.3} Q4,0 {w/2},0 Q{w-4},0 {w-2},{h*0.3} Q{w+1},{h*0.5} {w},{h}")
    elif style == "spiky":
        pts = " ".join(f"L{w*i/8:.1f},{(0 if i % 2 else 4)}" for i in range(1, 8))
        outer = f"M0,{h} L0,6 {pts} L{w},6 L{w},{h}"
    else:  # bob
        outer = f"M0,{h} Q0,0 {w/2},1 Q{w},0 {w},{h}"
    inner = f"L{w-a},{h} L{w-a},{fringe_y+3} Q{w/2},{fringe_y-2} {a},{fringe_y+3} L{a},{h} Z"
    svg = path(outer + " " + inner, c, INK, .4) + path(f"M{w*0.3},{h*0.12} Q{w/2},{h*0.05} {w*0.62},{h*0.14}", "none", hl, 1) + extra
    p = shape(w, h, svg, label, tab=7)
    p["kind"] = "hair"
    return p


# ---------------------------------------------------------------- hats
def hat_top(c="#222"):
    s = rect(6, 0, 22, 22, c, INK, .4) + rect(6, 16, 22, 3.5, "#b02a3a") + path("M0,26 Q17,20 34,26 L34,28 Q17,23 0,28 Z", c, INK, .4)
    return shape(34, 28, s, "Top hat", 7)


def hat_cowboy(c="#a06a3a"):
    s = (path("M7,18 Q6,2 13,1 Q17,5 21,1 Q28,2 27,18 Z", c, INK, .4)
         + path("M0,15 Q4,24 17,22 Q30,24 34,15 Q30,20 17,18 Q4,20 0,15 Z", shade(c, .85), INK, .4) + rect(7.5, 14, 19, 2.5, "#5a3a1a"))
    return shape(34, 24, s, "Cowboy hat", 7)


def hat_beret(c="#b02a3a"):
    s = path("M2,14 Q-1,3 15,2 Q32,1 32,10 Q30,15 2,14 Z", c, INK, .4) + rect(15, 0, 1.5, 3, INK)
    return shape(33, 15, s, "Beret", 7)


def hat_cap(c="#2a5ab0"):
    s = path("M4,14 Q4,1 17,1 Q30,1 30,14 Z", c, INK, .4) + path("M17,14 L38,13 Q38,17 17,17 Z", shade(c, .8), INK, .4) + circ(17, 1.5, 1.2, shade(c, .7))
    return shape(39, 17, s, "Baseball cap", 7)


def hat_fedora(c="#555"):
    s = (path("M6,16 Q5,4 10,2 L17,4 L24,2 Q29,4 28,16 Z", c, INK, .4) + path("M0,16 Q17,12 34,16 Q34,19 17,18 Q0,19 0,16 Z", shade(c, .85), INK, .4)
         + rect(6, 12, 22, 3, INK))
    return shape(34, 19, s, "Fedora", 7)


def hat_bowler(c="#2a2a2a"):
    s = path("M6,16 Q6,1 17,1 Q28,1 28,16 Z", c, INK, .4) + path("M1,16 Q17,13 33,16 Q33,19 17,18 Q1,19 1,16 Z", c, INK, .4) + rect(6.2, 12.5, 21.6, 2.5, "#444")
    return shape(34, 19, s, "Bowler hat", 7)


def hat_party(c="#e0475a"):
    s = poly([(4, 24), (16, 0), (28, 24)], c, INK, .4) + "".join(circ(10 + i * 4, 18 - (i % 2) * 6, 1.1, "#ffd23f") for i in range(4)) + circ(16, 0, 2.2, "#ffd23f", INK, .3)
    return shape(32, 24, s, "Party hat", 7)


def hat_chef():
    s = path("M6,20 L6,12 Q0,10 3,5 Q5,0 11,3 Q14,-1 20,2 Q26,-1 28,5 Q32,9 26,12 L26,20 Z", "#fff", INK, .4) + fold(6, 16, 26, 16)
    return shape(32, 20, s, "Chef hat", 7)


def hat_pirate():
    s = path("M0,18 Q8,0 17,6 Q26,0 34,18 Q17,13 0,18 Z", "#222", INK, .4) + text(17, 13, "☠", 6, "#fff")
    return shape(34, 18, s, "Pirate hat", 7)


def hat_crown(c="#e8c24a"):
    s = poly([(2, 16), (2, 4), (9, 10), (17, 1), (25, 10), (32, 4), (32, 16)], c, INK, .4) + circ(17, 12, 1.6, "#b02a3a") + circ(9, 13, 1.2, "#2a5ab0") + circ(25, 13, 1.2, "#2a8a5a")
    return shape(34, 16, s, "Crown", 7)


def tiara():
    s = poly([(1, 10), (5, 5), (9, 7), (14, 0), (19, 7), (23, 5), (27, 10)], "#d9dde6", INK, .4) + circ(14, 5, 1.4, "#6ab0e0") + circ(8, 8, .8, "#f08ac0") + circ(20, 8, .8, "#f08ac0")
    return shape(28, 10, s, "Tiara", 7)


def veil():
    s = path("M10,0 Q20,0 22,6 L30,36 Q16,40 2,36 L8,6 Q8,1 10,0 Z", "#fbfbff", INK, .35) + path("M6,4 Q16,1 24,4", "none", "#ccd", .8) + circ(10, 3, 1.4, "#fff", INK, .3) + circ(22, 3, 1.4, "#fff", INK, .3)
    return shape(32, 38, s, "Wedding veil (glue behind head)", 0)


def widow_hat():
    s = path("M0,14 Q17,6 34,14 Q17,11 0,14 Z", "#111", INK, .4) + path("M8,12 Q8,2 17,2 Q26,2 26,12 Z", "#111", INK, .4)
    net = "".join(f'<line x1="{x}" y1="13" x2="{x-2}" y2="24" stroke="#333" stroke-width=".25"/>' for x in range(6, 30, 3))
    net += "".join(f'<line x1="4" y1="{y}" x2="30" y2="{y}" stroke="#333" stroke-width=".25"/>' for y in (16, 19, 22))
    return shape(34, 24, s + net + rect(4, 13, 26, 11, "none", INK, .3), "Widow hat + net", 7)


def fascinator():
    s = circ(9, 9, 6, "#e86aa0", INK, .4) + path("M9,9 Q18,-2 26,2 Q20,4 9,9 Z", "#7a3a8a", INK, .3) + path("M9,9 Q20,4 25,10 Q18,8 9,9 Z", "#b06ac0", INK, .3) + circ(9, 9, 1.6, "#fbf6ea")
    return shape(27, 15, s, "Fascinator", 7)


def sunhat():
    s = path("M0,14 Q17,6 40,14 Q40,19 20,18 Q0,19 0,14 Z", "#f0d68a", INK, .4) + path("M10,13 Q10,2 20,2 Q30,2 30,13 Z", "#f0d68a", INK, .4) + rect(10, 10, 20, 3, "#e0475a") + circ(29, 10, 2, "#fff", INK, .3)
    return shape(40, 19, s, "Sun hat", 7)


def golf_cap():
    s = path("M3,12 Q3,1 15,1 Q27,1 27,12 Z", "#fff", INK, .4) + path("M3,12 L30,12 Q30,15 3,15 Z", "#2a8a5a", INK, .4) + text(15, 9, "FCC", 3, "#2a8a5a")
    return shape(31, 15, s, "Golf visor cap", 7)


def head_mirror():
    s = rect(0, 6, 30, 3, "#333", INK, .3) + circ(15, 7.5, 6, "#dfe6ee", INK, .4) + circ(15, 7.5, 1.5, "#333")
    return shape(30, 14, s, "Doctor head mirror", 0)


def bandage():
    s = rect(0, 0, 60, 8, "#fbfbf7", INK, .4) + "".join(fold(x, 0, x, 8) for x in (15, 30, 45)) + text(30, 5.5, "wrap round head", 2, "#bbb") + circ(52, 4, 2.5, "#e05050").replace('fill="#e05050"', 'fill="#e05050" fill-opacity=".6"')
    return shape(60, 8, s, "Head bandage")


def neck_brace():
    s = rect(0, 0, 60, 7, "#f2e6cc", INK, .4) + rect(26, 1.5, 8, 4, "#ddd", INK, .3) + "".join(circ(x, 3.5, .5, "#aaa") for x in range(4, 60, 6))
    return shape(60, 7, s, "Neck brace (wrap)")


# ---------------------------------------------------------------- face props
def mustache(c="#3a2a1a", kind="curly"):
    if kind == "curly":
        s = path("M12,4 Q8,0 4,3 Q1,6 0,2 Q0,8 6,7 Q10,7 12,5 Q14,7 18,7 Q24,8 24,2 Q23,6 20,3 Q16,0 12,4 Z", c, INK, .3)
        return shape(24, 8, s, "Curly mustache")
    s = path("M0,4 Q6,-1 12,3 Q18,-1 24,4 Q18,7 12,5 Q6,7 0,4 Z", c, INK, .3)
    return shape(24, 7, s, "Big mustache")


def eyepatch():
    s = path("M0,2 L30,6", "none", INK, .6) + path("M10,3 Q15,2 18,4 Q18,10 14,10 Q10,10 10,3 Z", "#111", INK, .3)
    return shape(30, 10, s, "Eye patch")


def sunglasses(c="#111", frame="#e0475a"):
    s = path("M1,1 L13,1 Q13,9 7,9 Q1,9 1,1 Z", c, frame, .6) + path("M17,1 L29,1 Q29,9 23,9 Q17,9 17,1 Z", c, frame, .6) + path("M13,2 Q15,0 17,2", "none", frame, .6)
    s += path("M3,3 L6,3", "none", "#fff", .5) + path("M19,3 L22,3", "none", "#fff", .5)
    return shape(30, 10, s, "Sunglasses")


def glasses_round():
    s = circ(7, 5, 4.5, "#fff", "#333", .6).replace('fill="#fff"', 'fill="#fff" fill-opacity=".4"') + circ(23, 5, 4.5, "#fff", "#333", .6).replace('fill="#fff"', 'fill="#fff" fill-opacity=".4"') + path("M11.5,5 Q15,3 18.5,5", "none", "#333", .6)
    return shape(30, 10, s, "Round glasses")


def monocle():
    s = circ(5, 5, 4.5, "#e8f0f8", "#c9a030", .7) + path("M9,8 Q14,14 12,20", "none", "#c9a030", .4)
    return shape(15, 20, s, "Monocle")


def earrings():
    s = circ(3, 1, .8, "#d9b45a") + circ(3, 5, 2.5, "#d9b45a", INK, .3) + circ(15, 1, .8, "#d9b45a") + circ(15, 5, 2.5, "#d9b45a", INK, .3)
    return shape(18, 8, s, "Hoop earrings (pair)")


def lips_kiss():
    s = path("M0,4 Q4,0 7,2 Q10,0 14,4 Q7,10 0,4 Z", "#d3324a", INK, .3)
    return shape(14, 8, s, "Kiss mark")


def tear():
    s = path("M3,0 Q6,6 3,8 Q0,6 3,0 Z", "#6ab0e0", INK, .3) + path("M10,0 Q13,6 10,8 Q7,6 10,0 Z", "#6ab0e0", INK, .3)
    return shape(13, 8, s, "Tears (2)")


# ---------------------------------------------------------------- hand props
def teacup():
    s = path("M2,4 L18,4 Q18,14 10,14 Q2,14 2,4 Z", "#fff", INK, .4) + path("M18,6 Q23,6 22,10 Q21,12 17,11", "none", INK, .8) + rect(-1, 14, 22, 2, "#fff", INK, .4, 1) + "".join(circ(5 + i * 3.5, 8, .9, "#e86aa0") for i in range(4))
    s += path("M7,2 q1,-2 0,-3 M12,2 q1,-2 0,-3", "none", "#aaa", .4)
    return shape(24, 16, s, "Jill's teacup")


def teacup_broken():
    s = poly([(2, 4), (9, 4), (8, 8), (10, 14), (4, 13)], "#fff", INK, .4) + poly([(11, 4), (18, 4), (16, 13), (12, 13), (10, 8)], "#fff", INK, .4)
    s += path("M3,17 L7,15 M12,17 L15,15 M18,17 L20,16", "none", INK, .6) + text(12, 22, "CRASH!", 3.2, "#b02a3a")
    return shape(24, 23, s, "Broken teacup")


def envelope(t="DNA RESULTS"):
    s = rect(0, 0, 30, 19, "#f6ecd0", INK, .4) + path("M0,0 L15,10 L30,0", "none", INK, .4) + circ(15, 10, 2.5, "#b02a3a") + text(15, 16.5, t, 2.3, "#b02a3a")
    return shape(30, 19, s, t.title())


def phone():
    s = rect(0, 0, 11, 20, "#222", INK, .4, 1.5) + rect(1, 2, 9, 14, "#6ab0e0") + text(5.5, 9, "1 NEW", 1.6, "#fff") + text(5.5, 12, "MSG", 1.6, "#fff") + circ(5.5, 18, .9, "#555")
    return shape(11, 20, s, "Phone")


def ring():
    s = circ(6, 9, 4.5, "none", "#d9b45a", 1.6) + poly([(3, 4), (9, 4), (6, 0)], "#cfe9ff", INK, .3)
    return shape(12, 14, s, "Engagement ring")


def will():
    s = rect(2, 0, 20, 28, "#f6ecd0", INK, .4) + rect(0, 0, 24, 3, "#e0d0a8", INK, .4, 1.5) + rect(0, 26, 24, 3, "#e0d0a8", INK, .4, 1.5)
    s += text(12, 8, "LAST WILL", 2.4, "#5a3a1a") + "".join(f'<line x1="5" y1="{y}" x2="19" y2="{y}" stroke="#bba" stroke-width=".4"/>' for y in range(11, 23, 2)) + circ(17, 22, 2, "#b02a3a")
    return shape(24, 29, s, "The will")


def moneybag():
    s = path("M6,6 Q0,12 2,20 Q12,26 22,20 Q24,12 18,6 Z", "#c9a860", INK, .4) + path("M7,6 L17,6 L15,2 L9,2 Z", "#c9a860", INK, .4) + text(12, 18, "$", 7, "#5a4a1a")
    return shape(24, 24, s, "Money bag")


def handbag(c="#b02a3a"):
    s = path("M4,8 Q4,1 10,1 Q16,1 16,8", "none", INK, .8) + rect(0, 8, 20, 12, c, INK, .4, 1.5) + rect(8, 11, 4, 3, "#d9b45a")
    return shape(20, 20, s, "Handbag")


def briefcase():
    s = rect(7, 0, 8, 4, "none", INK, .8, 1) + rect(0, 3, 22, 14, "#6a4a2a", INK, .4, 1) + rect(9, 8, 4, 3, "#d9b45a")
    return shape(22, 17, s, "Briefcase")


def coffee():
    s = path("M2,2 L14,2 L12,16 L4,16 Z", "#fff", INK, .4) + rect(2.5, 6, 11, 4, "#8a5a3a") + text(8, 9.2, "#1 DAD", 1.6, "#fff")
    return shape(16, 16, s, "Coffee cup")


def bouquet():
    s = poly([(9, 14), (15, 14), (12, 26)], "#6a9a4a", INK, .3)
    for x, y, c in [(6, 8, "#e0475a"), (12, 5, "#f08ac0"), (18, 8, "#ffd23f"), (9, 12, "#fff"), (15, 12, "#e0475a")]:
        s += circ(x, y, 3.2, c, INK, .3)
    return shape(24, 26, s, "Bouquet")


def fur_stole():
    s = path("M0,6 Q15,0 30,6 Q45,12 58,6 L60,10 Q45,17 30,10 Q15,4 2,11 Z", "#c8b8a0", INK, .4)
    s += "".join(path(f"M{x},{8+(2 if (x//6)%2 else 0)} l1.5,-2", "none", "#8a7a60", .4) for x in range(4, 56, 4)) + circ(3, 9, 1, INK)
    return shape(60, 17, s, "Fur stole (drape)")


def scarf(c="#e0475a"):
    s = rect(0, 0, 60, 6, c, INK, .4) + stripes(6, "#fff").replace(f'width="{WRAP}', 'width="0')  # plain
    s = rect(0, 0, 60, 6, c, INK, .4) + "".join(rect(x, 0, 2, 6, "#fff") for x in range(4, 60, 8))
    tailsvg = rect(40, 6, 7, 14, c, INK, .4) + "".join(rect(40, y, 7, 1.2, "#fff") for y in (10, 15))
    return shape(60, 20, s + tailsvg, "Scarf (wrap + tail)")


def sign(t, w=44, c="#111", fg="#fff"):
    s = rect(0, 0, w, 14, c, INK, .4, 1) + text(w / 2, 9, t, 4, fg, weight="700", family="Newsreader, Georgia, serif") + rect(w / 2 - 1.5, 14, 3, 18, "#a07a4a", INK, .3)
    return shape(w, 32, s, f'Sign: "{t}"')


def speech(t, w=34):
    s = path(f"M2,0 L{w-2},0 Q{w},0 {w},2 L{w},12 Q{w},14 {w-2},14 L12,14 L6,19 L7,14 L2,14 Q0,14 0,12 L0,2 Q0,0 2,0 Z", "#fff", INK, .4) + text(w / 2, 9, t, 4, INK, weight="700")
    return shape(w, 19, s, "Speech bubble")


def iv_stand():
    s = rect(9, 0, 1, 34, "#888") + path("M5,2 L14,2", "none", "#888", .8) + rect(4, 3, 7, 10, "#dff0ff", INK, .3, 1.5) + text(7.5, 9, "IV", 2, "#4a8ac0")
    s += path("M7.5,13 Q7,24 2,30", "none", "#9ac", .4) + path("M4,34 L15,34 M9.5,34 L9.5,31", "none", "#666", .8)
    return shape(16, 35, s, "IV drip (stand behind)")


def heart_monitor():
    s = rect(0, 0, 34, 20, "#1a2a2a", INK, .4, 1.5) + path("M2,12 L9,12 L11,6 L13,17 L15,9 L17,12 L32,12", "none", "#4ae08a", .7) + text(28, 6, "72", 3, "#4ae08a")
    return shape(34, 20, s, "Heart monitor")


def baby():
    """Pinky-size sleeve: the secret baby."""
    w, h = 52, 32
    cx = 22
    s = rect(0, 0, 44, h, "#cfe6f8") + dots(h, "#fff").replace(f'width="{WRAP}', 'width="44')
    s = rect(0, 0, 44, h, "#cfe6f8")
    s += "".join(circ(x, y, .8, "#fff") for x in range(3, 44, 5) for y in range(16, h, 5))
    s += circ(cx, 8, 6.5, "#f6d0b0", INK, .3) + circ(cx - 2.3, 7, .7, INK) + circ(cx + 2.3, 7, .7, INK) + path(f"M{cx-1.5},10.5 Q{cx},12 {cx+1.5},10.5", "none", INK, .5)
    s += path(f"M{cx-1},1.5 q1,-2 2,0", "none", "#a07a4a", .6) + rect(cx - 6, 14, 12, 5, "#fff", INK, .3, 2) + circ(cx, 16.5, 1.6, "#ffb0c0", INK, .2)
    s += rect(44, 0, 8, h, "#e4e1dc") + text(48, h / 2, "GLUE", 2, "#999", rot=90) + fold(44, 0, 44, h) + rect(0, 0, w, h, "none", INK, .4)
    return dict(w=w, h=h, svg=s, label="SECRET BABY (pinky sleeve)")


def fit_strip():
    s = rect(0, 0, WRAP + TAB, 7, "#fff", INK, .4) + rect(WRAP, 0, TAB, 7, "#e4e1dc") + fold(WRAP, 0, WRAP, 7)
    s += text(WRAP / 2, 4.8, "RING", 2.2)
    return dict(w=WRAP + TAB, h=7, svg=s, label="Glue into a ring, then glue behind an outfit.", kind="ring")


# ---------------------------------------------------------------- more hairstyles (finger size)
def hair_extra(c, kind):
    """Extra styles on the same U frame (32 wide, face gap 18)."""
    w, gap = 32, 18
    a = (w - gap) / 2
    if kind == "ponytail":
        base = hair(w, 16, gap, 7, c, "Ponytail", "round")
        tail = path(f"M{w-2},4 Q{w+9},6 {w+6},22 Q{w+3},14 {w-2},10 Z", c, INK, .4) + circ(w - 1, 6, 1.6, "#e0475a")
        base["svg"] = tail + base["svg"]; base["w"] = w + 10; base["h"] = 23
        return base
    if kind == "pigtails":
        base = hair(w, 14, gap, 7, c, "Pigtails", "round")
        tails = (path(f"M2,8 Q-8,12 -6,26 Q-2,18 3,13 Z", c, INK, .4) + path(f"M{w-2},8 Q{w+8},12 {w+6},26 Q{w+2},18 {w-3},13 Z", c, INK, .4)
                 + circ(1, 9, 1.5, "#4a9ae0") + circ(w - 1, 9, 1.5, "#4a9ae0"))
        base["svg"] = f'<g transform="translate(7,0)">{tails}{base["svg"]}</g>'; base["w"] = w + 14; base["h"] = 27
        return base
    if kind == "afro":
        cl = "".join(circ(w / 2 + 15 * __import__("math").cos(t / 10 * 6.283), 13 + 13 * __import__("math").sin(t / 10 * 6.283), 5, c, INK, .35) for t in range(10))
        svg = f'<g transform="translate(4,4)">{cl}{circ(w/2, 13, 14, c)}{rect(w/2-9, 14, 18, 14, "#fff")}</g>'
        return shape(w + 8, 34, svg, "Afro (cut out the white)")
    if kind == "mohawk":
        pts = [(4, 18)] + [(6 + i * 2.6, 0 if i % 2 else 7) for i in range(9)] + [(28, 18)]
        return shape(32, 18, poly(pts, c, INK, .4), "Mohawk")
    if kind == "beehive":
        svg = path(f"M2,40 L2,24 Q0,10 8,6 Q8,-2 16,0 Q24,-2 24,6 Q32,10 30,24 L30,40 L{w-a},40 L{w-a},24 Q16,18 {a},24 L{a},40 Z", c, INK, .4)
        svg += path("M10,8 Q16,4 22,8 M8,14 Q16,9 24,14", "none", shade(c, 1.25), .8)
        return shape(32, 40, svg, "Beehive")
    if kind == "bun":
        base = hair(w, 14, gap, 7, c, "Top bun", "round")
        base["svg"] = f'<g transform="translate(0,9)">{circ(w/2, -3, 6, c, INK, .4)}{base["svg"]}</g>'; base["h"] += 9
        return base
    if kind == "mullet":
        base = hair(w, 30, gap, 7, c, "Mullet", "spiky")
        return base
    if kind == "curly":
        bumps = "".join(circ(4 + i * 4, 4 + (i % 2), 3.4, c, INK, .3) for i in range(7))
        base = hair(w, 22, gap, 8, c, "Curly", "round")
        base["svg"] = f'<g transform="translate(0,2)">{base["svg"]}{bumps}</g>'; base["h"] += 2
        return base
    if kind == "combover":
        svg = path("M1,10 Q4,1 30,3 Q28,6 10,6 Q4,8 3,10 Z", c, INK, .4) + "".join(path(f"M{6+i*5},4 q3,-1 6,0", "none", shade(c, 1.3), .4) for i in range(4))
        return shape(32, 10, svg, "Comb-over")
    if kind == "braid":
        base = hair(w, 16, gap, 7, c, "Long braid", "round")
        br = "".join(f'<ellipse cx="{w+3}" cy="{10+i*4.2}" rx="2.6" ry="2.4" fill="{c}" stroke="{INK}" stroke-width=".35"/>' for i in range(7)) + circ(w + 3, 41, 1.5, "#e0475a")
        base["svg"] = br + base["svg"]; base["w"] = w + 6; base["h"] = 43
        return base


def headgear_more():
    out = []
    # nurse cap
    out.append(shape(26, 12, path("M1,11 L4,1 L22,1 L25,11 Z", "#fff", INK, .4) + rect(11, 3, 4, 6, "#e0475a") + rect(9, 5, 8, 2, "#e0475a"), "Nurse cap"))
    # police cap
    out.append(shape(30, 16, path("M3,10 Q2,1 15,0 Q28,1 27,10 Z", "#1a2a5a", INK, .4) + rect(4, 9, 22, 3, "#111") + path("M5,12 L25,12 Q22,16 8,16 Z", "#111", INK, .3) + poly([(15, 2), (17, 6), (15, 8), (13, 6)], "#d9b45a", INK, .2), "Police cap"))
    # graduation cap
    out.append(shape(32, 14, poly([(1, 5), (16, 0), (31, 5), (16, 10)], "#111", INK, .4) + path("M7,7 L7,13 Q16,15 25,13 L25,7", "#111", INK, .4) + path("M16,5 L28,7 L28,13", "none", "#d9b45a", .6) + circ(28, 13.5, 1, "#d9b45a"), "Graduation cap"))
    # viking helmet
    out.append(shape(36, 18, path("M8,17 Q8,4 18,4 Q28,4 28,17 Z", "#9aa4ae", INK, .4) + rect(8, 14, 20, 3, "#7a5a3a", INK, .3) + path("M9,10 Q1,8 1,0 Q5,6 10,6 Z", "#f6ecd0", INK, .35) + path("M27,10 Q35,8 35,0 Q31,6 26,6 Z", "#f6ecd0", INK, .35), "Viking helmet"))
    # hard hat
    out.append(shape(32, 14, path("M4,11 Q4,0 16,0 Q28,0 28,11 Z", "#ffd23f", INK, .4) + rect(1, 10, 30, 3, "#ffd23f", INK, .4, 1) + rect(15, 1, 2, 9, "#e8b820"), "Hard hat"))
    # headband with bow
    out.append(shape(32, 12, path("M1,10 Q16,2 31,10 L31,12 Q16,5 1,12 Z", "#e86aa0", INK, .35) + poly([(22, 5), (17, 1), (17, 9)], "#e86aa0", INK, .3) + poly([(22, 5), (27, 1), (27, 9)], "#e86aa0", INK, .3) + circ(22, 5, 1.4, "#c04a80"), "Headband + bow"))
    # flower crown
    fl = path("M1,9 Q16,3 31,9", "none", "#4a8a3a", 1)
    for x, c in [(3, "#ffd23f"), (9, "#f08ac0"), (16, "#fff"), (23, "#e0475a"), (29, "#b06ac0")]:
        fl += circ(x, 9 - (3 if 6 < x < 26 else 0) + (1 if x in (9, 23) else 0), 2.4, c, INK, .3) + circ(x, 9 - (3 if 6 < x < 26 else 0) + (1 if x in (9, 23) else 0), .7, "#d9a020")
    out.append(shape(32, 12, fl, "Flower crown"))
    # bandana
    out.append(shape(34, 16, path("M3,12 Q3,1 17,1 Q31,1 31,12 Z", "#c3243a", INK, .4) + dots(12, "#fff", 4, .5).replace(f'width="{WRAP}', 'width="0') + path("M30,10 L34,16 L28,13 Z", "#c3243a", INK, .35) + "".join(circ(x, y, .5, "#fff") for x in range(7, 28, 4) for y in (5, 9)), "Bandana"))
    # sleeping cap
    out.append(shape(36, 22, path("M3,21 Q6,6 20,3 Q30,2 33,12 Q28,8 24,9 Q22,16 26,21 Z", "#4a6ab0", INK, .4) + rect(2, 19, 25, 3, "#fff", INK, .3, 1) + circ(33, 13, 2.4, "#fff", INK, .3), "Sleeping cap"))
    # hair curlers
    cur = "".join(rect(2 + i * 6, 2 + (i % 2) * 3, 5, 8, c, INK, .3, 2.2) for i, c in enumerate(["#f08ac0", "#6ab0e0", "#ffd23f", "#8ad08a", "#f08ac0"]))
    out.append(shape(32, 13, cur, "Hair curlers"))
    # cat ears
    out.append(shape(32, 12, path("M1,12 Q16,6 31,12", "none", "#222", 1.2) + poly([(4, 11), (7, 0), (12, 9)], "#222", INK, .3) + poly([(6, 9), (7.5, 4), (10, 8)], "#f08ac0") + poly([(28, 11), (25, 0), (20, 9)], "#222", INK, .3) + poly([(26, 9), (24.5, 4), (22, 8)], "#f08ac0"), "Cat ears"))
    # halo + devil horns (good twin / evil twin)
    out.append(shape(28, 14, f'<ellipse cx="14" cy="4" rx="11" ry="3" fill="none" stroke="#e8c24a" stroke-width="1.4"/>' + path("M14,7 L14,14", "none", "#bbb", .4), "Halo (good twin)"))
    out.append(shape(30, 10, path("M3,10 Q3,3 8,0 Q6,5 9,10 Z", "#c3243a", INK, .35) + path("M27,10 Q27,3 22,0 Q24,5 21,10 Z", "#c3243a", INK, .35), "Devil horns (evil twin)"))
    # wedding veil comb (small)
    out.append(shape(30, 12, path("M2,10 Q15,4 28,10 Q15,12 2,10 Z", "#d9dde6", INK, .35) + "".join(circ(x, 8.5 - abs(15 - x) * .12, .9, "#fff", INK, .2) for x in range(5, 27, 3)), "Pearl hair comb"))
    return out


# ---------------------------------------------------------------- scenery
def stand(w, h, svg, label):
    """Standing set piece: fold the grey tab back so it stands up."""
    return dict(w=w, h=h, svg=svg, label=label, kind="scene")


def scene(label, w, h, parts):
    """One cut-to-shape piece per place: parts = [(piece, x, y, scale)], laid out
    so the main object touches the right edge, where the character stands."""
    def place(p, x, y, f):
        if f < 0:   # mirrored: pillow / headboard ends up on the right
            return f'<g transform="translate({x + p["w"] * -f},{y}) scale({f},{-f})">{p["svg"]}</g>'
        return f'<g transform="translate({x},{y}) scale({f})">{p["svg"]}</g>'
    svg = "".join(place(*part) for part in parts)
    return dict(w=w, h=h, svg=svg, label=label, kind="scene")


def wood(c="#9a6a3a"):
    return c


# hospital
def sc_hosp_bed():
    s = (rect(4, 18, 62, 6, "#dfe6ee", INK, .4) + rect(4, 12, 62, 7, "#fff", INK, .4)            # frame + mattress
         + path("M8,12 Q8,6 18,6 Q24,6 24,12 Z", "#fff", INK, .35)                                  # pillow
         + path("M22,12 Q22,8 40,8 L66,8 L66,13 Z", "#8fc0d8", INK, .35)                             # blanket
         + rect(0, 0, 5, 30, "#b8c4d0", INK, .4, 1) + rect(65, 6, 5, 24, "#b8c4d0", INK, .4, 1)     # head/foot boards
         + rect(10, 24, 2, 6, "#888") + rect(58, 24, 2, 6, "#888") + circ(11, 30, 1.6, "#444") + circ(59, 30, 1.6, "#444"))
    return stand(70, 32, s, "Hospital bed")


def sc_hosp_monitor():
    s = f'<g transform="scale(.6)">{heart_monitor()["svg"]}</g>' + rect(9, 12, 2, 26, "#888") + rect(3, 38, 14, 1.5, "#666")
    return stand(21, 40, s, "Heart monitor")


def sc_hosp_iv():
    return stand(16, 35, iv_stand()["svg"], "IV drip")


def sc_hosp_window():
    s = (rect(0, 0, 40, 30, "#cfe6f8", INK, .5) + path("M20,0 L20,30 M0,15 L40,15", "none", "#fff", 1.4)
         + rect(-3, 0, 6, 32, "#e8f0f0", INK, .3) + rect(37, 0, 6, 32, "#e8f0f0", INK, .3)
         + text(20, 38, "FINGERVILLE GENERAL", 2.6, "#4a7a8a"))
    return stand(46, 40, f'<g transform="translate(3,0)">{s}</g>', "Hospital window")


# living room
def sc_sofa():
    s = (path("M4,10 Q4,0 14,0 L56,0 Q66,0 66,10 L66,16 L4,16 Z", "#b0405a", INK, .4)
         + rect(0, 12, 10, 14, "#b0405a", INK, .4, 3) + rect(60, 12, 10, 14, "#b0405a", INK, .4, 3)
         + rect(8, 16, 54, 9, "#c85a72", INK, .4, 2) + path("M35,16 L35,25", "none", INK, .3)
         + rect(6, 26, 3, 4, "#5a3a1a") + rect(61, 26, 3, 4, "#5a3a1a")
         + path("M14,4 Q18,1 22,5 Q18,9 14,4 Z", "#f0d68a", INK, .3))
    return stand(70, 30, s, "Sofa")


def sc_lamp():
    s = path("M4,14 L8,0 L20,0 L24,14 Z", "#f0d68a", INK, .4) + rect(13, 14, 2, 22, "#555") + rect(7, 36, 14, 2.5, "#555", rx=1)
    return stand(28, 39, s, "Floor lamp")


def sc_tv():
    s = (rect(0, 0, 36, 24, "#222", INK, .4, 2) + rect(2, 2, 32, 20, "#6a9ab8") + text(18, 11, "FINGERVILLE", 2.4, "#fff")
         + text(18, 15.5, "♥ TONIGHT ♥", 2.2, "#ffd0d8") + rect(6, 24, 24, 12, "#9a6a3a", INK, .4) + rect(8, 27, 20, 6, "#7a5a2a"))
    return stand(36, 36, s, "TV on a cabinet")


def sc_window_curtain():
    s = (rect(4, 2, 32, 32, "#bfe0f8", INK, .5) + path("M20,2 L20,34 M4,18 L36,18", "none", "#fff", 1.4)
         + path("M0,0 L12,0 Q8,18 12,36 L0,36 Z", "#c8405a", INK, .4) + path("M40,0 L28,0 Q32,18 28,36 L40,36 Z", "#c8405a", INK, .4)
         + rect(-1, -2, 42, 2.5, "#9a6a3a", INK, .3))
    return stand(40, 36, f'<g transform="translate(0,2)">{s}</g>', "Window with curtains")


def sc_portrait():
    s = rect(0, 0, 26, 32, "#d9b45a", INK, .5) + rect(3, 3, 20, 26, "#e8dcc0") + circ(13, 13, 5, "#e8b48f") + path("M6,29 Q13,18 20,29 Z", "#7a2a4a") + path("M8,11 Q13,3 18,11", "none", "#e8e4e0", 3)
    return stand(26, 32, s, "Grandma's portrait")


# park
def sc_tree():
    s = (rect(15, 30, 8, 22, "#7a5a3a", INK, .4)
         + "".join(circ(x, y, r, "#5a9a4a", INK, .4) for x, y, r in [(10, 22, 10), (28, 22, 10), (19, 12, 12), (19, 26, 9)])
         + circ(19, 26, 8.6, "#5a9a4a") + circ(12, 15, 1.5, "#e0475a") + circ(26, 18, 1.5, "#e0475a"))
    return stand(38, 52, s, "Tree")


def sc_bench():
    s = (rect(0, 0, 50, 4, "#b07a3a", INK, .35) + rect(0, 6, 50, 4, "#b07a3a", INK, .35) + rect(0, 13, 50, 4, "#b07a3a", INK, .35)
         + rect(4, 17, 3, 9, "#444") + rect(43, 17, 3, 9, "#444") + rect(2, 10, 3, 4, "#444") + rect(45, 10, 3, 4, "#444"))
    return stand(50, 26, s, "Park bench")


def sc_lamppost():
    s = rect(9, 10, 2.5, 38, "#333") + path("M4,10 L16,10 L14,2 L6,2 Z", "#ffe48a", INK, .4) + path("M5,2 L10,-1 L15,2", "#333", INK, .3) + rect(5, 48, 11, 2, "#333")
    return stand(21, 50, f'<g transform="translate(0,1)">{s}</g>', "Lamp post")


def sc_bush():
    s = "".join(circ(x, y, r, "#4a8a3a", INK, .4) for x, y, r in [(8, 12, 8), (20, 9, 9), (32, 12, 8)]) + rect(2, 12, 36, 8, "#4a8a3a") + "".join(circ(x, y, 1.3, c) for x, y, c in [(10, 8, "#ffd23f"), (22, 5, "#f08ac0"), (30, 10, "#fff")])
    return stand(40, 20, s, "Bush with flowers")


def sc_fountain():
    s = (path("M0,20 L40,20 L36,30 L4,30 Z", "#c8ccd4", INK, .4) + rect(17, 8, 6, 12, "#c8ccd4", INK, .4)
         + path("M20,8 Q12,0 6,16 M20,8 Q28,0 34,16 M20,8 L20,0", "none", "#6ab0e0", .9) + rect(2, 19, 36, 3, "#8ac8e8"))
    return stand(40, 30, s, "Fountain")


# country club
def sc_tea_table():
    s = (path("M0,10 Q20,-2 40,10 Z", "#e0475a", INK, .4) + "".join(path(f"M{x},10 L20,1", "none", "#fff", .4) for x in (8, 16, 24, 32))
         + rect(19, 10, 2, 16, "#888") + rect(4, 26, 32, 3, "#fff", INK, .4) + rect(18, 29, 4, 10, "#888") + rect(12, 39, 16, 2, "#888")
         + path("M8,22 L16,22 Q16,26 12,26 Q8,26 8,22 Z", "#fff", INK, .3) + path("M24,26 L24,21 L30,21 L30,26", "#f6ecd0", INK, .3))
    return stand(40, 41, s, "Tea table")


def sc_club_sign():
    s = rect(0, 0, 50, 16, "#2a6a4a", INK, .4, 1.5) + text(25, 7, "FINGERVILLE", 3, "#f6ecd0", weight="700", family="Newsreader, Georgia, serif") + text(25, 12.5, "COUNTRY CLUB", 2.6, "#d9b45a") + rect(10, 16, 2.5, 14, "#7a5a3a") + rect(37.5, 16, 2.5, 14, "#7a5a3a")
    return stand(50, 30, s, "Club sign")


# lake house
def sc_lake_house():
    s = (poly([(2, 16), (24, 0), (46, 16)], "#7a3a2a", INK, .4) + rect(6, 16, 36, 22, "#d8c8a0", INK, .4)
         + rect(10, 21, 9, 8, "#bfe0f8", INK, .35) + rect(29, 21, 9, 8, "#bfe0f8", INK, .35) + rect(20, 26, 8, 12, "#7a5a3a", INK, .35)
         + rect(33, 3, 5, 9, "#7a3a2a", INK, .35) + path("M35,2 q2,-3 0,-5", "none", "#aaa", .6))
    return stand(48, 42, f'<g transform="translate(0,4)">{s}</g>', "The lake house")


def sc_lake():
    s = path("M0,6 Q15,0 30,6 Q45,12 60,6 L60,16 L0,16 Z", "#4a8ac0", INK, .4) + "".join(path(f"M{x},10 q2,-2 4,0 t4,0", "none", "#bfe0f8", .5) for x in (6, 22, 40))
    s += path("M40,4 L52,4 L50,7 L42,7 Z", "#9a6a3a", INK, .3) + path("M46,4 L46,-6 L52,2 Z", "#fff", INK, .3)
    return stand(60, 16, f'<g transform="translate(0,0)">{s}</g>', "Lake + boat")


# wedding
def sc_arch():
    s = path("M2,50 L2,18 Q2,0 26,0 Q50,0 50,18 L50,50 L44,50 L44,18 Q44,6 26,6 Q8,6 8,18 L8,50 Z", "#fbfbff", INK, .4)
    for x, y, c in [(5, 30, "#f08ac0"), (5, 20, "#fff"), (8, 10, "#e0475a"), (16, 4, "#f08ac0"), (26, 3, "#fff"), (36, 4, "#e0475a"), (44, 10, "#f08ac0"), (47, 20, "#fff"), (47, 30, "#e0475a"), (5, 40, "#e0475a"), (47, 40, "#f08ac0")]:
        s += circ(x, y, 2.4, c, INK, .3)
    return stand(52, 50, s, "Wedding arch")


def sc_cake():
    s = rect(4, 22, 24, 10, "#fff", INK, .4, 1) + rect(8, 13, 16, 9, "#fff", INK, .4, 1) + rect(11, 6, 10, 7, "#fff", INK, .4, 1) + rect(2, 32, 28, 2, "#d9b45a")
    s += "".join(circ(x, 22, .9, "#f08ac0") for x in range(6, 28, 3)) + heart(16, 3, 2, "#e0475a")
    return stand(32, 34, s, "Wedding cake")


# diner
def sc_diner():
    s = (rect(0, 0, 60, 12, "#e0475a", INK, .4, 2) + text(30, 8.5, "MEL'S DINER", 5, "#fff", weight="700", family="Newsreader, Georgia, serif")
         + rect(0, 16, 60, 8, "#7ac0c8", INK, .4) + rect(0, 24, 60, 4, "#ddd", INK, .3)
         + "".join(rect(x, 28, 2, 6, "#888") + path(f"M{x-4},28 L{x+6},28 Q{x+6},25 {x+1},25 Q{x-4},25 {x-4},28 Z", "#e0475a", INK, .3) for x in (12, 30, 48)))
    return stand(60, 34, s, "Diner counter")


# office / mansion
def sc_desk():
    s = (rect(0, 16, 50, 4, "#7a4a2a", INK, .4) + rect(2, 20, 14, 14, "#7a4a2a", INK, .4) + rect(4, 24, 10, 2, "#5a3a1a") + rect(46, 20, 3, 14, "#7a4a2a", INK, .3)
         + rect(26, 2, 18, 12, "#222", INK, .4, 1) + rect(27.5, 3.5, 15, 9, "#6a9ab8") + rect(33, 14, 4, 2, "#444")
         + text(35, 9, "$$$", 2.6, "#fff") + path("M10,16 L10,10 L16,10 L16,16", "#f6ecd0", INK, .3))
    return stand(50, 34, s, "Office desk")


def sc_safe():
    s = rect(0, 0, 26, 28, "#4a5a6a", INK, .5, 1.5) + circ(13, 13, 6, "#c8ccd4", INK, .4) + circ(13, 13, 1.5, "#333") + rect(21, 11, 2, 6, "#c8ccd4") + text(13, 25, "FAMILY $", 2.4, "#d9b45a")
    return stand(26, 28, s, "The family safe")


# bedroom
def sc_bed():
    s = (rect(0, 0, 8, 28, "#9a6a3a", INK, .4, 2) + rect(62, 10, 6, 18, "#9a6a3a", INK, .4, 1) + rect(6, 12, 58, 8, "#fff", INK, .4)
         + path("M9,12 Q9,6 18,6 Q24,6 24,12 Z", "#fff", INK, .35) + path("M22,12 L22,9 Q40,5 64,9 L64,20 L22,20 Z", "#e86aa0", INK, .35)
         + "".join(heart(x, 14, 1.3, "#fff") for x in (32, 42, 52)) + rect(6, 20, 58, 4, "#9a6a3a", INK, .3))
    return stand(68, 28, s, "Double bed")


def sc_nightstand():
    s = rect(0, 14, 20, 16, "#9a6a3a", INK, .4) + rect(2, 18, 16, 4, "#7a5a2a") + rect(2, 24, 16, 4, "#7a5a2a") + path("M6,14 L8,6 L14,6 L16,14 Z", "#f0d68a", INK, .3)
    s += rect(3, 9, 4, 5, "#222", INK, .2, .5)
    return stand(20, 30, s, "Night stand")


# graveyard (back from the dead)
def sc_grave():
    s = path("M2,36 L2,12 Q2,0 15,0 Q28,0 28,12 L28,36 Z", "#a8acb4", INK, .4) + text(15, 13, "R.I.P.", 3.4, "#555", weight="700") + text(15, 19, "STEVE?", 2.6, "#555") + rect(0, 34, 30, 3, "#4a8a3a", INK, .3)
    return stand(30, 37, s, "Gravestone")


# title card on a stand
def sc_house_front():
    s = (rect(4, 14, 52, 30, "#f0e8d8", INK, .4) + poly([(0, 14), (30, 0), (60, 14)], "#4a5a7a", INK, .4)
         + "".join(rect(x, 20, 8, 8, "#bfe0f8", INK, .3) for x in (9, 43)) + rect(25, 26, 10, 18, "#b0405a", INK, .3) + circ(33, 35, .7, "#d9b45a")
         + "".join(rect(x, 34, 2, 10, "#fff", INK, .2) for x in range(6, 22, 4)) + "".join(rect(x, 34, 2, 10, "#fff", INK, .2) for x in range(40, 56, 4)))
    return stand(60, 44, s, "The house")


def backdrop(label, W, H, bg, obj, nw, oh):
    """Square-ish background with one edge cut: the top-right corner is cut away
    (nw wide, down to oh from the bottom) so the character stands there, just above
    the main object, which sits along the bottom right."""
    d = f"M0,0 L{W-nw},0 L{W-nw},{H-oh} L{W},{H-oh} L{W},{H} L0,{H} Z"
    cid = uid()
    svg = (f'<clipPath id="{cid}"><path d="{d}"/></clipPath><g clip-path="url(#{cid})">{bg}{obj}</g>'
           + path(d, "none", INK, .5))
    return dict(w=W, h=H, svg=svg, label=label, kind="scene")


def _g(p, x, y, f):
    if f < 0:
        return f'<g transform="translate({x + p["w"] * -f},{y}) scale({f},{-f})">{p["svg"]}</g>'
    return f'<g transform="translate({x},{y}) scale({f})">{p["svg"]}</g>'


def bg_hospital(W=86, H=56):
    floor = H - 12
    bg = (rect(0, 0, W, floor, "#d8ece6") + rect(0, floor, W, 12, "#c8ccd4")
          + "".join(f'<line x1="{x}" y1="{floor}" x2="{x-6}" y2="{H}" stroke="#aab" stroke-width=".3"/>' for x in range(6, W + 8, 8))
          + rect(0, floor - 2, W, 2, "#9ab8b0")
          + _g(sc_hosp_window(), 4, 4, .62) + _g(sc_hosp_iv(), 36, floor - 34, .98) + _g(sc_hosp_monitor(), 46, floor - 37, .9)
          + rect(4, 34, 12, 6, "#fff", INK, .3) + text(10, 38.2, "NO VISITORS", 1.3, "#c33"))
    obj = _g(sc_hosp_bed(), W - 46, H - 23, -.66)
    return backdrop("Hospital", W, H, bg, obj, 26, 22)


def bg_room(W=86, H=56):
    floor = H - 11
    bg = (rect(0, 0, W, floor, "#f3e4c8") + "".join(rect(x, 0, 3, floor, "#ead2a8") for x in range(2, W, 8))
          + rect(0, floor, W, 11, "#a8784a") + "".join(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="#8a5a32" stroke-width=".3"/>' for y in (floor + 4, floor + 8))
          + rect(0, floor - 2, W, 2, "#fff", INK, .2)
          + _g(sc_window_curtain(), 4, 4, .7) + _g(sc_portrait(), 38, 6, .55) + _g(sc_tv(), 4, floor - 27, .75) + _g(sc_lamp(), 32, floor - 33, .85))
    obj = _g(sc_sofa(), W - 50, H - 24, -.72)
    return backdrop("Room", W, H, bg, obj, 26, 22)


def bg_park(W=86, H=56):
    ground = H - 14
    bg = (rect(0, 0, W, ground, "#bfe0f8") + circ(70, 9, 6, "#ffe48a")
          + path(f"M4,12 q3,-4 7,-1 q3,-3 6,0 q3,0 2,3 l-15,0 Z", "#fff") + path(f"M40,8 q3,-4 7,-1 q3,-3 6,0 q3,0 2,3 l-15,0 Z", "#fff")
          + path(f"M0,{ground} Q20,{ground-6} 40,{ground-2} Q60,{ground+2} {W},{ground-4} L{W},{H} L0,{H} Z", "#7ab85a")
          + _g(sc_tree(), 0, 4, .9) + _g(sc_lamppost(), 34, ground - 38, .8) + _g(sc_fountain(), 42, ground - 18, .55)
          + "".join(circ(x, H - 4, .9, c) for x, c in [(8, "#ffd23f"), (16, "#fff"), (26, "#f08ac0"), (52, "#ffd23f")]))
    obj = _g(sc_bench(), W - 50, H - 22, .72)
    return backdrop("Park", W, H, bg, obj, 26, 20)


def sceneries():
    return [("", [scaled(b, BG_SCALE) for b in (bg_hospital(), bg_room(), bg_park())])]

# ---------------------------------------------------------------- the cast
def cast():
    S = {"brian": "#f1c7a0", "jessica": "#e8b48f", "jill": "#f6d3b5", "linda": "#b9825a", "steve": "#e0a982", "mike": "#8d5a3b",
         "mom": "#f3d2b8", "doc": "#c48a60", "wait": "#f0c09a"}
    groups = [("Finger rings (one per puppet)", [fit_strip() for _ in range(8)])]

    # BRIAN
    sk = S["brian"]
    groups.append(("Brian", [
        hair(32, 16, 18, 8, "#6a4428", "Brian hair: messy", "spiky"),
        body("#c9b98a", plaid(BODY_H, "#b5a372", "#8a2a2a") + vneck("#fff", 14) + collar() + tie("#2a4a8a"), "Brian body A: sweater vest + tie"),
        body("#2b2f3a", jacket("#2b2f3a") + collar() + tie("#8a2a2a") + pocket_square("#fff"), "Brian body B: wedding suit"),
        body("#8fb3d9", stripes(BODY_H, "#fff", 5, 1.8, True) + collar("#8fb3d9") + buttons("#fff", 9, 4), "Brian body C: pyjamas"),
        coffee(), briefcase(), glasses_round(),
    ]))

    # JESSICA
    sk = S["jessica"]
    groups.append(("Jessica", [
        hair(36, 34, 18, 8, "#e7c15a", "Jessica hair: big blonde", "big"),
        body("#c3243a", sweetheart(sk) + pearls(4, 10, 6) + belt(26, "#111"), "Jessica body A: red dress"),
        body("#fbfbff", sweetheart(sk) + "".join(path(f"M{x},45 Q{x+3},30 {x+6},45", "none", "#dde", .4) for x in range(0, 72, 6)) + pearls(4, 10, 6), "Jessica body B: wedding dress"),
        body("#e8c878", leopard(BODY_H, "#d8a848", "#3a2a1a") + vneck(sk, 16) + belt(24, "#3a2a1a"), "Jessica body C: leopard robe"),
        veil(), bouquet(), earrings(), tear(), handbag(),
    ]))

    # JILL
    sk = S["jill"]
    groups.append(("Jill", [
        hair(32, 24, 18, 9, "#9a3a1a", "Jill hair: auburn bob", "bob"),
        body("#f0b8c8", tweed(BODY_H, "#fff", "#c06080") + scoop(sk, 9, 5) + pearls(3, 9, 6) + buttons("#d9b45a", 14, 3, 7, -4) + buttons("#d9b45a", 14, 3, 7, 4), "Jill body A: pink tweed suit"),
        body("#151515", scoop(sk, 8, 6) + pearls(3, 8, 5, .8) + "".join(circ(x, 40, .5, "#333") for x in range(2, 72, 3)), "Jill body B: widow black"),
        body("#fbfbf7", collar() + "".join(rect(0, y, 72, .8, "#2a8a5a") for y in (34, 37)) + badge("FCC"), "Jill body C: country club tennis"),
        teacup(), teacup_broken(), fascinator(), widow_hat(), fur_stole(), monocle(),
    ]))

    # LINDA
    sk = S["linda"]
    groups.append(("Linda", [
        hair(34, 40, 18, 7, "#1a1414", "Linda hair: long black", "round"),
        body("#7a3a8a", vneck(sk, 14) + "".join(path(f"M{x},0 Q{x+4},22 {x},45", "none", "#9a5aaa", .6) for x in range(4, 72, 10)), "Linda body A: purple blouse"),
        body("#c8a870", jacket("#c8a870", "#333") + belt(24, "#8a6a3a") + buttons("#5a4a2a", 8, 3, 7, -9) + buttons("#5a4a2a", 8, 3, 7, 9), "Linda body B: spy trench coat"),
        body("#ffe08a", dots(BODY_H, "#fff", 6, 1.3) + scoop(sk, 12, 6) + "".join(rect(CX + d, 0, 1.2, 6, "#ffe08a") for d in (-10, 9)), "Linda body C: lake house sundress"),
        sunhat(), sunglasses(), envelope("SECRET"), phone(),
    ]))

    # STEVE
    sk = S["steve"]
    groups.append(("Steve", [
        hair(30, 15, 18, 8, "#a8a8a8", "Steve hair: silver", "bob"),
        body("#bcd8e0", dots(BODY_H, "#7aa8b8", 5, .7) + scoop(sk, 9, 4) + text(CX, 40, "FINGERVILLE GENERAL", 2.2, "#4a7a8a") + path(f"M{CX+14},2 l2,5 l2,-5", "none", "#fff", .5), "Steve body A: hospital gown"),
        body("#111", jacket("#111") + collar() + bowtie("#111") + buttons("#333", 14, 3, 6), "Steve body B: tuxedo"),
        body("#e86a5a", collar("#e86a5a") + buttons("#fff", 5, 2, 4) + "".join(rect(0, y, 72, 1, "#fff") for y in (32, 35)), "Steve body C: golf polo"),
        bandage(), neck_brace(), heart_monitor(), iv_stand(), golf_cap(),
    ]))

    # MIKE / MARK
    sk = S["mike"]
    groups.append(("Mike / Mark", [
        hair(30, 13, 18, 7, "#1a1414", "Mike hair: short", "round"),
        body("#4a6a4a", jacket("#4a6a4a") + collar() + tie("#d9b45a"), "Mike body A: green suit"),
        body("#4a6a4a", jacket("#4a6a4a", "#111") + bowtie("#b02a3a") + pocket_square("#b02a3a"), "Mark body B: same suit, darker"),
        hat_top(), hat_cowboy(), hat_beret(), hat_cap(), hat_fedora(), hat_bowler(), hat_party(), hat_chef(), hat_pirate(),
        mustache(), mustache(kind="big"), eyepatch(),
    ]))

    # EXTRAS
    groups.append(("Extras", [
        hair(34, 22, 18, 8, "#e8e4e0", "Mother hair: silver curls", "big"),
        body("#7a2a4a", sweetheart(S["mom"]) + pearls(4, 10, 7) + pearls(6, 11, 9, .7), "Mother body: velvet + pearls"),
        tiara(), hat_crown(),
        body("#7ac0c8", collar() + rect(CX - 12, 18, 24, 27, "#fff", INK, .3, 2) + badge("HI!") , "Waitress body: diner uniform"),
        body("#fff", jacket("#f4f4f4", "#7ab0d8") + badge("DR.") + path(f"M{CX-6},2 Q{CX-10},20 {CX-3},26", "none", "#555", .7) + circ(CX - 3, 26, 1.6, "#888"), "Doctor body: white coat"),
        head_mirror(),
        scaled(body("#cfe6f8", dots(BODY_H, "#fff", 5, .8) + rect(CX - 6, 4, 12, 5, "#fff", INK, .3, 2) + circ(CX, 6.5, 1.6, "#ffb0c0", INK, .2), "Secret baby body: blanket + dummy"), .72),
    ]))

    groups.append(("More hairstyles", [
        hair_extra("#e7c15a", "ponytail"), hair_extra("#6a4428", "pigtails"), hair_extra("#2a1a14", "afro"),
        hair_extra("#3aa0c8", "mohawk"), hair_extra("#c8402a", "beehive"), hair_extra("#1a1414", "bun"),
        hair_extra("#8a5a2a", "mullet"), hair_extra("#3a2418", "curly"), hair_extra("#5a4a3a", "combover"),
        hair_extra("#e8c070", "braid"), hair(32, 16, 18, 7, "#e86aa0", "Pink wig", "big"), hair(32, 34, 18, 7, "#f4f0e8", "Long white (ghost / grandma)", "round"),
    ]))
    groups.append(("More headgear", headgear_more()))
    groups.append(("Props", [
        envelope(), envelope("I OBJECT"), will(), moneybag(), ring(), lips_kiss(), scarf(),
        speech("GASP!"), speech("HOW DARE YOU", 44), speech("WHO AM I?", 38), speech("I OBJECT!", 38),
        sign("TO BE CONTINUED", 60), sign("PREVIOUSLY…", 50, "#f2eee9", "#b14a1e"), sign("6 WEEKS LATER", 54, "#f2eee9", INK), sign("THE LAKE HOUSE", 56, "#2a5a7a"),
    ]))
    def fit(p):
        L = p["label"].lower()
        rules = [(("hat", "beret", "cap", "crown", "tiara", "fascinator"), .8), (("veil",), .75),
                 (("glasses", "mustache", "eye patch", "monocle", "earrings", "kiss", "tears", "head mirror"), .6),
                 (("teacup", "coffee", "briefcase", "handbag", "bouquet", "envelope", "phone", "engagement",
                   "will", "money", "stole", "scarf", "bandage", "brace"), .5),
                 (("sign", "speech"), .8)]
        if any(k in L for k in ("hair", "ponytail", "pigtails", "afro", "mohawk", "beehive", "bun", "mullet", "curly", "comb-over", "braid", "wig", "long white", "nurse", "police", "graduation", "viking", "hard hat", "headband", "flower crown", "bandana", "sleeping", "curlers", "cat ears", "halo", "horns")) or "ring" in L.split(":")[0] or "monitor" in L or "iv drip" in L or "pinky" in L or "blanket" in L:
            return p
        for keys, f in rules:
            if any(k in L for k in keys):
                return scaled(p, f)
        return p
    HEADGEAR = ("hat", "beret", "cap", "crown", "tiara", "fascinator", "veil", "bandage", "head mirror", "helmet",
                "headband", "bandana", "curlers", "ears", "halo", "horns", "comb", "nurse")
    HAIR = ("hair", "ponytail", "pigtails", "afro", "mohawk", "beehive", "bun", "mullet", "curly", "comb-over", "braid", "wig", "long white")
    sets = {"Outfits": [], "Hair": [], "Headgear": []}
    rings = []
    for _, ps in groups:
        for p in ps:
            L = p["label"].lower()
            if p.get("kind") == "ring":
                p = dict(p, label="")
                rings.append(p)
            elif any(k in L for k in ("mustache", "tears", "eye patch")):
                continue
            elif p.get("kind") == "outfit":
                if p["label"].split(":")[0] in KEEP_OUTFITS:
                    sets["Outfits"].append(p)
            elif p.get("kind") == "hair" or any(k in L for k in HAIR):
                sets["Hair"].append(p)
            elif any(k in L for k in HEADGEAR):
                if p["label"].split(":")[0].split(" (")[0] in KEEP_HEADGEAR:
                    sets["Headgear"].append(fit(p))
            # everything else (props, accessories) is left out
    for k in ("Hair", "Headgear"):
        sets[k].sort(key=lambda p: -p["h"])
    rest = sorted(sets["Hair"] + sets["Headgear"], key=lambda p: -p["h"])
    scenes = []
    for _, ps in sceneries():
        for p in ps:
            scenes.append(p)
    scenes.sort(key=lambda p: -p["h"])
    rest = [scaled(p, SMALL) for p in rest]
    return [("Outfits: wrap the wings round your finger, glue · Hair + headgear: glue on top · Backgrounds: stand in the cut-out corner",
             sets["Outfits"] + scenes + rest)]


# ---------------------------------------------------------------- page layout
LABEL_H = 2.6
GAP = 2


def pack(groups, pw, ph, margin=6):
    """Shelf packing with stacked columns: small pieces stack under each other
    inside a tall shelf, so little space is wasted. Each group starts a new shelf."""
    pages, cur = [], []
    usable_w, usable_h = pw - 2 * margin, ph - 2 * margin - 11
    y = 0          # top of the next free shelf on this page
    shelves = []   # shelves of the current group on this page: dict(y, h, x_end, cols=[[x, w, used]])

    def newpage(title):
        nonlocal cur, y, shelves
        pages.append(cur); cur, y, shelves = [], 0, []
        cur.append(("title", 0, y, title + " (cont.)")); y += 6

    for title, pieces in groups:
        shelves = []
        if cur and y + 20 > usable_h:
            pages.append(cur); cur, y = [], 0
        cur.append(("title", 0, y, title)); y += 6
        for p in pieces:
            w, h = p["w"], p["h"] + LABEL_H
            placed = False
            for sh in shelves:
                for col in sh["cols"]:
                    if w <= col[1] + .01 and col[2] + h <= sh["h"] + .01:
                        cur.append(("piece", col[0], sh["y"] + col[2], p)); col[2] += h + GAP / 2; placed = True; break
                if placed:
                    break
                if sh["x_end"] + w <= usable_w and h <= sh["h"] + .01:
                    cur.append(("piece", sh["x_end"], sh["y"], p))
                    sh["cols"].append([sh["x_end"], w, h + GAP / 2]); sh["x_end"] += w + GAP; placed = True; break
            if placed:
                continue
            if y + h > usable_h:
                newpage(title)
            sh = dict(y=y, h=h, x_end=w + GAP, cols=[[0, w, h + GAP / 2]])
            shelves.append(sh)
            cur.append(("piece", 0, y, p))
            y += h + GAP
    pages.append(cur)
    return [pg for pg in pages if any(k == "piece" for k, *_ in pg)]


def render(groups, size, pw, ph):
    margin = 6
    usable_w = pw - 2 * margin
    k = int((usable_w - LW - FW - RW) // PITCH) + 1
    new = []
    for title, ps in groups:
        outs = [p for p in ps if p.get("kind") == "outfit"]
        rest = [p for p in ps if p.get("kind") != "outfit"]
        chains = [chain(outs[i:i + k], rest) for i in range(0, len(outs), k)]
        # a short last chain goes after the backgrounds, so it can sit in the space beside one
        full = [c for c in chains if c["w"] >= chains[0]["w"] - 1]
        short = [c for c in chains if c not in full]
        scenes = [p for p in rest if p.get("kind") == "scene"]
        others = [p for p in rest if p.get("kind") != "scene"]
        new.append((title, full + scenes + short + others))
    groups = new
    pages = pack(groups, pw, ph, margin)
    out = []
    for i, items in enumerate(pages):
        g = []
        for kind, x, y, obj in items:
            if kind == "title":
                g.append(text(x, y + 4.3, obj.upper(), 3.6, "#b14a1e", "start", "700", "Newsreader, Georgia, serif"))
                g.append(f'<line x1="{x}" y1="{y+5.5}" x2="{pw-2*margin}" y2="{y+5.5}" stroke="#ddd5cc" stroke-width=".3"/>')
            else:
                p = obj
                g.append(f'<g transform="translate({x:.2f},{y:.2f})">{p["svg"]}</g>')
                g.append(text(x, y + p["h"] + 2.1, p["label"] if p.get("kind") == "scene" else p["label"].split(":")[0], 1.7, "#6d6561", "start", "500"))
        header = (text(0, 6, "FINGERVILLE · paper outfits", 5.5, INK, "start", "400", "Newsreader, Georgia, serif")
                  + text(pw - 2 * margin, 6, f"{size} · page {i+1}/{len(pages)} · print at 100% (actual size)", 2.4, "#6d6561", "end", "500")
                  + rect(0, 8.5, 50, 2, INK) + text(52, 10.3, "← this bar is 50 mm", 2.2, "#6d6561", "start", "500")
                  + text(pw - 2 * margin, 10.3, "solid = cut · dashed = fold · grey = glue", 2.2, "#6d6561", "end", "500"))
        out.append(f'<section class="page"><svg xmlns="http://www.w3.org/2000/svg" width="{pw}mm" height="{ph}mm" viewBox="{-margin} {-margin} {pw} {ph}">'
                   f'{header}<g transform="translate(0,12)">{"".join(g)}</g></svg></section>')
    other = "a4" if size == "A3" else "a3"
    bar = (f'<div class="bar"><a href="/fingerville/">&larr; Fingerville</a>'
           f'<a href="fingerville-outfits-{size.lower()}.pdf">PDF for printing ({size})</a>'
           f'<a href="outfits-{other}.html">{other.upper()} version</a></div>')
    doc = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Fingerville paper outfits {size}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,700;1,6..72,400&display=swap">
<style>@page {{ size: {size}; margin: 0 }} html,body {{ margin:0 }} .page {{ width:{pw}mm; height:{ph}mm; page-break-after: always; overflow:hidden }} svg {{ display:block }}
@media screen {{ body {{ background:#e8e3dc; font-family: Archivo, Arial, sans-serif }} .page {{ width:auto; height:auto; max-width:{pw}mm; margin:0 auto 12px; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.15) }} .page svg {{ width:100%; height:auto }}
  .bar {{ position:sticky; top:0; z-index:1; display:flex; flex-wrap:wrap; gap:6px 16px; padding:10px 14px; margin-bottom:12px; background:#1c1917 }} .bar a {{ color:#f2eee9; font-size:14px; text-decoration:none }} .bar a:nth-child(2) {{ color:#e2703a; font-weight:600 }} }}
@media print {{ .bar {{ display:none }} }}</style>
</head><body>{bar}{"".join(out)}</body></html>"""
    return doc, len(pages)


def main():
    os.makedirs(OUT, exist_ok=True)
    groups = cast()
    chrome = os.environ.get("CHROME", "google-chrome")
    for size, pw, ph in (("A4", 210, 297), ("A3", 297, 420)):
        doc, n = render(groups, size, pw, ph)
        hp = os.path.join(OUT, f"outfits-{size.lower()}.html")
        open(hp, "w", encoding="utf-8").write(doc)
        pdf = os.path.join(OUT, f"fingerville-outfits-{size.lower()}.pdf")
        subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                        f"--print-to-pdf={os.path.abspath(pdf)}", "file://" + os.path.abspath(hp)],
                       check=True, capture_output=True)
        print(size, n, "pages ->", pdf)


if __name__ == "__main__":
    main()
