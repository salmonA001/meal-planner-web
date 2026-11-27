"""Generate Dotfield's bundled assets: fonts, wallpaper, dot-grid tile, licenses.

Run from anywhere: python3 dotfield/tools/make_assets.py
Needs network access to raw.githubusercontent.com (Google Fonts repo).
"""
import io
import math
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image, ImageDraw, ImageFont

GOOGLE_FONTS = "https://raw.githubusercontent.com/google/fonts/main/ofl"
ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "package" / "Skins" / "Dotfield" / "@Resources"
INSTALLER = ROOT / "installer"

DOT_FAMILY = "Dotfield Dot"
DOT_WEIGHT = 900   # big round dots, closest to the reference look
DOT_ROUND = 100    # fully round dots
DOT_FONT_TIMESTAMP = 3878543917  # head.modified of the committed v1.0 font


def fetch(path: str) -> bytes:
    with urllib.request.urlopen(f"{GOOGLE_FONTS}/{path}") as response:
        return response.read()


def make_dot_font(out: Path) -> None:
    font = TTFont(io.BytesIO(fetch("doto/Doto%5BROND,wght%5D.ttf")))
    font = instantiateVariableFont(font, {"wght": DOT_WEIGHT, "ROND": DOT_ROUND})
    if "STAT" in font:
        del font["STAT"]
    names = font["name"]
    for record in list(names.names):
        if record.nameID in (1, 2, 3, 4, 6, 16, 17):
            names.removeNames(nameID=record.nameID)
    names.setName(DOT_FAMILY, 1, 3, 1, 0x409)
    names.setName("Regular", 2, 3, 1, 0x409)
    names.setName(f"{DOT_FAMILY} Regular", 3, 3, 1, 0x409)
    names.setName(f"{DOT_FAMILY} Regular", 4, 3, 1, 0x409)
    names.setName("DotfieldDot-Regular", 6, 3, 1, 0x409)
    # Same line box everywhere: DirectWrite reads win metrics, other renderers read hhea.
    font["OS/2"].usWinAscent = font["hhea"].ascent
    font["OS/2"].usWinDescent = -font["hhea"].descent
    font["OS/2"].usWeightClass = 400
    font["OS/2"].fsSelection = 0x40  # REGULAR
    font["head"].macStyle = 0
    font["head"].modified = DOT_FONT_TIMESTAMP  # reproducible builds
    font.recalcTimestamp = False
    font.save(out)


def make_wallpaper(out: Path, size=(2560, 1440), scale=3) -> None:
    """Black with a halftone quarter-disc of dots in the bottom-right corner."""
    w, h = size[0] * scale, size[1] * scale
    img = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(img)
    step = 16 * scale
    cx, cy, radius = w * 0.98, h * 1.02, h * 0.78
    for y in range(step // 2, h, step):
        for x in range(step // 2, w, step):
            t = 1 - math.hypot(x - cx, y - cy) / radius
            if t <= 0:
                continue
            r = (1.2 + 2.6 * t ** 0.7) * scale
            shade = int(28 + 52 * t ** 0.8)
            draw.ellipse((x - r, y - r, x + r, y + r), fill=shade)
    img.resize(size, Image.LANCZOS).convert("RGB").save(out)


def make_dot_grid(out: Path, step=6, scale=4) -> None:
    """One tile of a dim dot grid; the Stats skin tiles it behind its graph."""
    s = step * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    c, r = s / 2, 0.7 * scale
    ImageDraw.Draw(img).ellipse((c - r, c - r, c + r, c + r), fill=(255, 255, 255, 46))
    img.resize((step, step), Image.LANCZOS).save(out)


def make_installer_side(out: Path, font: Path, size=(164, 314), scale=4) -> None:
    """Installer welcome/finish side image: black, halftone corner, red dot, DOTFIELD in dots."""
    w, h = size[0] * scale, size[1] * scale
    img = Image.new("RGB", (w, h), (0, 0, 0))
    draw = ImageDraw.Draw(img)
    step = 9 * scale
    for y in range(step // 2, h, step):
        for x in range(step // 2, w, step):
            t = 1 - math.hypot(x - w, y - h) / (h * 0.62)
            if t > 0:
                r = (0.8 + 1.6 * t) * scale
                shade = int(30 + 60 * t)
                draw.ellipse((x - r, y - r, x + r, y + r), fill=(shade, shade, shade))
    r = 6 * scale
    draw.ellipse((22 * scale - r, 30 * scale - r, 22 * scale + r, 30 * scale + r), fill=(215, 25, 33))
    big = ImageFont.truetype(str(font), 30 * scale)
    draw.text((16 * scale, 52 * scale), "DOT", font=big, fill=(255, 255, 255))
    draw.text((16 * scale, 88 * scale), "FIELD", font=big, fill=(255, 255, 255))
    img.resize(size, Image.LANCZOS).save(out)


def make_icon(out: Path, scale=8) -> None:
    """App icon: black disc, white dotted ring, red centre dot."""
    s = 256 * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse((0, 0, s - 1, s - 1), fill=(0, 0, 0, 255))
    c, ring, dot = s / 2, s * 0.36, s * 0.035
    for i in range(24):
        a = 2 * math.pi * i / 24
        x, y = c + ring * math.cos(a), c + ring * math.sin(a)
        draw.ellipse((x - dot, y - dot, x + dot, y + dot), fill=(255, 255, 255, 255))
    red = s * 0.1
    draw.ellipse((c - red, c - red, c + red, c + red), fill=(215, 25, 33, 255))
    img.resize((256, 256), Image.LANCZOS).save(out, sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (256, 256)])


def main() -> None:
    fonts, images, licenses = RES / "Fonts", RES / "Images", RES / "Licenses"
    for folder in (fonts, images, licenses):
        folder.mkdir(parents=True, exist_ok=True)

    make_dot_font(fonts / "DotfieldDot-Regular.ttf")
    (fonts / "SpaceMono-Regular.ttf").write_bytes(fetch("spacemono/SpaceMono-Regular.ttf"))
    (fonts / "SpaceMono-Bold.ttf").write_bytes(fetch("spacemono/SpaceMono-Bold.ttf"))
    (licenses / "OFL-Doto.txt").write_bytes(fetch("doto/OFL.txt"))
    (licenses / "OFL-SpaceMono.txt").write_bytes(fetch("spacemono/OFL.txt"))

    make_wallpaper(images / "Wallpaper.png")
    make_dot_grid(images / "DotGrid.png")
    make_installer_side(INSTALLER / "side.bmp", fonts / "DotfieldDot-Regular.ttf")
    make_icon(INSTALLER / "dotfield.ico")


if __name__ == "__main__":
    main()
