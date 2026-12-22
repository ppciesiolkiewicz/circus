#!/usr/bin/env python3
"""Cover with the "square + caption" frame (social.html frame style `caption`):
the ticks square on the grid crop, words sitting in a gap in the bottom line.
Usage: python3 scripts/cover_caption.py [words]   (needs ImageMagick)
Takes post1-cover[-19]-text.jpg (with "SOBER · fire") and post1-cover[-19].jpg (no text),
writes post1-cover[-19]-caption.jpg and post1-cover[-19]-caption-only.jpg."""
import subprocess, sys
S = "/Users/pio/projects/circus/public/social/"
WORDS = sys.argv[1] if len(sys.argv) > 1 else "First time \u00b7 two props"
name = "/System/Library/Fonts/Avenir Next.ttc"  # face 0 = Avenir Next Bold, as the cover text
COL, LW, K, PX, KERN = "#fff3e2", 3, 1, 58, 10.4
def run(*a): return subprocess.run(a, check=True, capture_output=True, text=True).stdout
tw = float(run("magick", "-font", name, "-pointsize", str(PX), "-kerning", str(KERN), "label:" + WORDS, "-format", "%w", "info:")) - KERN
for src, dst in (("post1-cover-text.jpg", "post1-cover-caption.jpg"), ("post1-cover-19-text.jpg", "post1-cover-19-caption.jpg"),
                ("post1-cover.jpg", "post1-cover-caption-only.jpg"), ("post1-cover-19.jpg", "post1-cover-19-caption-only.jpg")):
    W, H = 1080, 1920
    x, w = 40, 1000; y, h = (H - w) // 2, w
    gap = tw / 2 + PX * .7; mx = x + w / 2
    L = lambda a, b, c, d: f"line {a},{b} {c},{d}"
    d = [L(x, y, x + w, y), L(x, y, x, y + h), L(x + w, y, x + w, y + h), L(x, y + h, mx - gap, y + h), L(mx + gap, y + h, x + w, y + h)]
    for cx, sx in ((x, 1), (x + w, -1)):
        for cy, sy in ((y, 1), (y + h, -1)):
            d += [L(cx - sx * 12, cy, cx - sx * 28, cy), L(cx, cy - sy * 12, cx, cy - sy * 28)]
    cmd = ["magick", S + src, "-stroke", COL, "-strokewidth", str(LW), "-fill", "none"]
    for e in d: cmd += ["-draw", e]
    cmd += ["-stroke", "none", "-fill", COL, "-font", name, "-pointsize", str(PX), "-kerning", str(KERN), "-gravity", "NorthWest",
            "-annotate", f"+{mx - tw / 2:.0f}+{y + h - PX * .72:.0f}", WORDS, "-quality", "92", S + dst]
    run(*cmd); print("wrote", dst)
