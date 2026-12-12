#!/usr/bin/env python3
"""Regenerates the static envelope assets in assets/envelope/ (dev time only; the platform never runs Python).

The pictures come from the approved reference pipeline (auditoria/2026-12-08-envelope/render_art32_lt.py, which imports
the GSR envelope generator envelope.py): the ocean opening card without its division line, the closing card, and the
top-right GSR corner mark. The division line and the lower third change per wave, so the platform draws those at render
time (lib/envelope-layers.tsx) with the static font instances written here (SIL OFL, see assets/envelope/fonts/OFL.txt).

Usage: python3 scripts/envelope-assets.py /path/to/envelope.py
"""
import importlib.util, os, sys
from PIL import ImageDraw
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

spec = importlib.util.spec_from_file_location("envbase", sys.argv[1])
E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "envelope")
os.makedirs(os.path.join(OUT, "fonts"), exist_ok=True)
W, H = 1280, 720

def intro_base(path):
    s = min(W, H) / 1080; img = E.ocean_bg(W, H); d = ImageDraw.Draw(img); cx = W / 2
    top = H * 0.40
    E.wordmark(d, cx, top, s, 210, 24)
    ry = top + int(110 * s)
    d.line([(cx - 60 * s, ry), (cx + 60 * s, ry)], fill=E.SAND, width=max(2, int(2 * s)))
    img.convert("RGB").save(path)

def outro(path):
    s = min(W, H) / 1080; img = E.ocean_bg(W, H); d = ImageDraw.Draw(img); cx = W / 2
    E.wordmark(d, cx, int(170 * s), s, 72, 13)
    mid = H * 0.5
    closing = "globalsurfrankings.com"
    f, _ = E.fit(d, closing, "serif_it", int(120 * s), 500, W * 0.88)
    E.draw_text(d, (cx, mid), closing, f, E.PAPER, anchor="ms")
    d.line([(cx - 60 * s, mid + 50 * s), (cx + 60 * s, mid + 50 * s)], fill=E.SAND, width=max(2, int(2 * s)))
    img.convert("RGB").save(path)

def bug(path):
    from PIL import Image
    s = min(W, H) / 1080; m = int(48 * s)
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    alpha = 190
    fg = E.font("serif", int(58 * s), 700); fs = E.font("sans", int(13 * s), 600)
    sub = "GLOBAL SURF RANKINGS"; trs = int(13 * s * 0.25)
    bw = max(E.text_w(d, "GSR", fg, int(2 * s)), E.text_w(d, sub, fs, trs))
    bx = W - m - bw / 2; by = m + int(50 * s)
    E.draw_text(d, (bx, by), "GSR", fg, (*E.PAPER, alpha), tracking=int(2 * s), anchor="ms")
    E.draw_text(d, (bx, by + int(26 * s)), sub, fs, (*E.PAPER, alpha), tracking=trs, anchor="ms")
    E.shadowed(lay, int(6 * s), 150).save(path)

def static_font(src, out, axes, family=None, style=None):
    f = TTFont(src)
    instancer.instantiateVariableFont(f, axes, inplace=True)
    if family:
        # SIL OFL 1.1 condition 3: a Modified Version (a static instance) may not use the Reserved Font Name
        # "Playfair Display", so the instances are renamed.
        names = f["name"]
        for rec in list(names.names):
            if rec.nameID in (1, 3, 4, 6, 16, 17, 21, 22, 25):
                names.removeNames(nameID=rec.nameID)
        for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
            names.setName(family, 1, pid, eid, lid)
            names.setName(style, 2, pid, eid, lid)
            names.setName(f"{family} {style}", 4, pid, eid, lid)
            names.setName(f"{family.replace(' ', '')}-{style.replace(' ', '')}", 6, pid, eid, lid)
            names.setName(f"{family} {style}; static instance", 3, pid, eid, lid)
    f.save(out)

intro_base(os.path.join(OUT, "intro-base.png"))
outro(os.path.join(OUT, "outro.png"))
bug(os.path.join(OUT, "bug.png"))
G = os.path.dirname(E.SERIF)
static_font(E.SERIF_IT, os.path.join(OUT, "fonts", "GSREnvelopeSerif-Italic-500.ttf"), {"wght": 500}, "GSR Envelope Serif", "Medium Italic")
static_font(E.SERIF, os.path.join(OUT, "fonts", "GSREnvelopeSerif-700.ttf"), {"wght": 700}, "GSR Envelope Serif", "Bold")
static_font(E.SANS, os.path.join(OUT, "fonts", "Inter-600.ttf"), {"wght": 600, "opsz": 14})
static_font(E.SANS, os.path.join(OUT, "fonts", "Inter-500.ttf"), {"wght": 500, "opsz": 14})
print("ok")
