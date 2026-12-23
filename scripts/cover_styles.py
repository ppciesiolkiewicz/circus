"""More cover styles (run: python3 scripts/cover_styles.py <out dir>) for post 1, on the graded frames (no text) at 0:10 and 0:19."""
import subprocess, sys, os
S = "/Users/pio/projects/circus/public/social"
F = S + "/fonts/"
OUT = sys.argv[1]
# Words: python3 cover_styles.py <out> ["First time" "two props"]  (big line, small line). Default: SOBER / fire.
# DIM=45 python3 cover_styles.py ...  darkens the picture by 45% under the text (as the editor's focus: dim).
DIM = int(os.environ.get("DIM", "0"))
BIG = sys.argv[2] if len(sys.argv) > 2 else "SOBER"
SMALL = sys.argv[3] if len(sys.argv) > 3 else "fire"
SP = lambda w, n=1: (" " * n).join(w.upper())  # S P A C E D  C A P S
MAXW = 960  # text never wider than this
os.makedirs(OUT, exist_ok=True)
TMP = OUT + "/_t"
os.makedirs(TMP, exist_ok=True)

FRAMES = {
    # name: (file, y of the text block's centre, inside the grid square 420..1500)
    "10": (S + "/post1-cover.jpg", 640, 0, 980),
    "19": (S + "/post1-cover-19.jpg", 960, 0, 700),
}

def m(*a):
    subprocess.run(["magick", *map(str, a)], check=True)

def text_layer(path, font, size, txt, fill="#fff4e6", kern=0, stroke=None, sw=0):
    a = ["-background", "none", "-font", F + font, "-pointsize", size, "-kerning", kern]
    if stroke:
        a += ["-stroke", stroke, "-strokewidth", sw, "-fill", fill]
    else:
        a += ["-fill", fill]
    m(*a, "label:" + txt, "-trim", "+repage", path)
    w = int(subprocess.run(["magick", "identify", "-format", "%w", path], capture_output=True, text=True).stdout)
    if w > MAXW:  # too wide: draw again, smaller
        a[a.index("-pointsize") + 1] = max(8, int(size * MAXW / w))
        m(*a, "label:" + txt, "-trim", "+repage", path)

def glow(src, dst, colour, blur, strength=1):
    # coloured, blurred copy of the text (for a fire glow under it)
    m(src, "-alpha", "extract", "-background", colour, "-alpha", "shape",
      "-bordercolor", "none", "-border", blur * 3, "-blur", f"0x{blur}",
      *(["(", "+clone", ")", "-compose", "plus", "-composite"] * (strength - 1)), dst)

def stack(parts, dst, gap):
    # parts: list of pngs, centred on top of each other
    a = ["-background", "none", "-gravity", "center"]
    seq = []
    for i, p in enumerate(parts):
        if i:
            seq += ["-size", f"10x{gap}", "xc:none"]
        seq.append(p)
    m(*a, *seq, "-append", dst)

X = 0
def place(base, layers, y, dst, extra=()):
    # layers: list of (png, dy) centred at x=540, y+dy
    a = [base, *extra]
    for png, dy in layers:
        a += ["(", png, ")", "-gravity", "center", "-geometry", f"{X:+d}{round(dy + y - 960):+d}", "-compose", "over", "-composite"]
    m(*a, "-quality", 92, dst)

def grain_vignette(src, dst, warm=True):
    m(src, "(", "+clone", "-fill", "gray50", "-colorize", 100, "+noise", "Gaussian", "-colorspace", "gray", ")",
      "-compose", "overlay", "-define", "compose:args=12", "-composite",
      "(", "-size", "1080x1920", "radial-gradient:white-black", "+level", "45%,100%", ")",
      "-compose", "multiply", "-composite",
      *(["-modulate", "100,96,100", "-fill", "#3a2410", "-tint", 8] if warm else []), dst)

def styles(tag, base, y, x, win):
    global X
    X = x
    t = lambda n: f"{TMP}/{tag}-{n}.png"
    if DIM:
        m(base, "-fill", "black", "-colorize", DIM, t("dim.jpg"))
        base = t("dim.jpg")

    # 1. Film title (indie film posters): big italic serif, small spaced caps under.
    text_layer(t("a1"), "InstrumentSerif-Italic.woff2", 220, BIG.capitalize() if BIG.isupper() else BIG)
    text_layer(t("a2"), "Montserrat-ExtraBold.woff2", 34, SP(SMALL, 2), kern=6)
    stack([t("a1"), t("a2")], t("a"), 34)
    glow(t("a"), t("ag"), "#ff8a2a", 14)
    place(base, [(t("ag"), 0), (t("a"), 0)], y, f"{OUT}/{tag}-1-film.jpg")

    # 2. Old circus poster: tall condensed caps, italic serif between rules, grain + vignette.
    text_layer(t("b1"), "BebasNeue.woff2", 300, BIG.upper(), kern=8)
    text_layer(t("b2"), "PlayfairDisplay-BoldItalic.woff2", 64, "— " + SMALL + " —", fill="#ffcf7a")
    stack([t("b1"), t("b2")], t("b"), -20)
    m(t("b"), "(", "+clone", "-background", "#1a0800", "-shadow", "80x0+8+8", ")", "+swap",
      "-background", "none", "-layers", "merge", "+repage", t("bs"))
    grain_vignette(base, t("bbase"))
    place(t("bbase"), [(t("bs"), 0)], y, f"{OUT}/{tag}-2-poster.jpg")

    # 3. Fire letters (fire festival / metal posters): heavy caps filled with a flame gradient.
    text_layer(t("c0"), "Anton.woff2", 230, BIG.upper(), kern=4)
    w, h = subprocess.run(["magick", "identify", "-format", "%w %h", t("c0")], capture_output=True, text=True).stdout.split()
    m("-size", f"{w}x{h}", "gradient:#fff3b0-#e2380f", "(", t("c0"), "-alpha", "extract", ")",
      "-alpha", "off", "-compose", "copyopacity", "-composite", t("c1"))
    text_layer(t("c2"), "Montserrat-ExtraBold.woff2", 40, SP(SMALL), fill="#ffd9a0", kern=10)
    stack([t("c1"), t("c2")], t("c"), 10)
    glow(t("c1"), t("cg"), "#ff5a00", 22)
    place(base, [(t("cg"), -25), (t("c"), 0)], y, f"{OUT}/{tag}-3-fire.jpg")

    # 4. Film still: a 1.85:1 window on the action, black around it, a small subtitle under it.
    hh = round(1080 / 1.85)
    top, bot = win - hh // 2, win + hh // 2
    text_layer(t("d"), "SpaceMono-Bold.woff2", 34, SP(BIG) + "   ·   " + " ".join(SMALL.lower()), kern=2)
    m(base, "-fill", "black", "-draw", f"rectangle 0,0 1080,{top}",
      "-draw", f"rectangle 0,{bot} 1080,1920", t("dbase"))
    X0, X = X, 0
    place(t("dbase"), [(t("d"), 0)], bot + 70, f"{OUT}/{tag}-4-still.jpg")
    X = X0

    # 5. Marker (flow-jam zines, hand-painted signs): hand-written, a little tilted, warm.
    text_layer(t("e1"), "PermanentMarker.woff2", 190, BIG.lower(), fill="#fff1dc")
    text_layer(t("e2"), "PermanentMarker.woff2", 110, SMALL.lower(), fill="#ff9a3c")
    # Line 1, a hand-drawn underline in line 2's colour (thick in the middle, thin at the ends, as the editor's
    # `ul`), then line 2 with air above it. The block is tilted as one, so the gaps stay even.
    w1, h1 = map(int, subprocess.run(["magick", "identify", "-format", "%w %h", t("e1")], capture_output=True, text=True).stdout.split())
    p_, th, bow = 190, 190 * .085, 190 * .05
    x0, x1, yy, pad = 20, 20 + w1 + 38, 24, 20
    m("-size", f"{w1 + 40}x{round(yy + th + pad)}", "xc:none", "-fill", "#ff9a3c", "-draw",
      f"path 'M {x0},{yy + th * .1:.1f} Q {(x0 + x1) / 2:.1f},{yy - bow - th / 2:.1f} {x1},{yy - th * .25:.1f} "
      f"Q {x1 + th * .5:.1f},{yy + th * .05:.1f} {x1 - th * .2:.1f},{yy + th * .3:.1f} "
      f"Q {(x0 + x1) / 2:.1f},{yy - bow + th:.1f} {x0},{yy + th * .55:.1f} "
      f"Q {x0 - th * .4:.1f},{yy + th * .3:.1f} {x0},{yy + th * .1:.1f} Z'", t("eu"))
    m("-background", "none", "-gravity", "center", t("e1"), "-size", "10x-14", "xc:none", t("eu"),
      "-size", "10x26", "xc:none", t("e2"), "-append", "+repage", "-rotate", -6, "+repage", t("e"))
    glow(t("e"), t("eg"), "#000000", 10)
    place(base, [(t("eg"), 0), (t("e"), 0)], y, f"{OUT}/{tag}-5-marker.jpg")

    # 6. Outline (sports and fashion brands): very wide caps, only the outline, across the square.
    text_layer(t("f1"), "Anton.woff2", 260, BIG.upper(), fill="none", stroke="#fff4e6", sw=3, kern=10)
    text_layer(t("f2"), "Unbounded-Bold.woff2", 54, SMALL.lower(), fill="#ffb347")
    stack([t("f1"), t("f2")], t("f"), 18)
    place(base, [(t("f"), 0)], y, f"{OUT}/{tag}-6-outline.jpg")

for tag, (base, y, x, win) in FRAMES.items():
    styles(tag, base, y, x, win)
print("done")
