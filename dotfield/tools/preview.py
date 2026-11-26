"""Render Dotfield skins to PNG straight from their INI files, using sample measure values.

Emulates the subset of Rainmeter 4.5 that Dotfield uses: String, Shape, Image and Line meters,
X/Y with r/R, StringAlign, MeterStyle, #Variables#, [Section] variables and [\\xNNNN] refs.

    python3 tools/preview.py --desktop out.png   # active skins at layout positions on the wallpaper
    python3 tools/preview.py --power out.png     # same, with the power menu open
"""
import math
import re
import sys
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rmini import Skin, read_ini  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SKINS = ROOT / "package" / "Skins" / "Dotfield"
FONTS = SKINS / "@Resources" / "Fonts"
LAYOUT = ROOT / "package" / "Layouts" / "Dotfield" / "Rainmeter.ini"
SS = 4  # supersampling factor

SCREEN = (1920, 1080)
BUILTINS = {
    "SCREENAREAWIDTH": "1920", "SCREENAREAHEIGHT": "1080", "SCREENAREAX": "0", "SCREENAREAY": "0",
    "WORKAREAWIDTH": "1920", "WORKAREAHEIGHT": "1032", "WORKAREAX": "0", "WORKAREAY": "0",
    "CURRENTCONFIG": "Dotfield\\Preview", "CRLF": "\n",
}

# Sample values: str = string value; number or (number, max) = numeric value.
STUBS = {
    "MeasureTime": "16:54", "MeasureDay": "Saturday", "MeasureDate": "24 October", "MeasureWeek": "43",
    "MeasureHour": 16, "MeasureGreeting": "Good afternoon,",
    "MeasureDockTime": "16\n54", "MeasureDockDay": "Sat 24",
    "MeasureTemp": 13.2, "MeasureCondition": "CLOUDY", "MeasureHigh": 14.1, "MeasureLow": 6.0,
    "MeasureTempRound": 13, "MeasureHighRound": 14, "MeasureLowRound": 6,
    "MeasureCPU": (4, 100), "MeasureCPUFrac": 0.04,
    "MeasureRAM": (14.6 * 2**30, 22.77 * 2**30), "MeasureRAMFrac": 0.64,
    "MeasureDisk": (54, 100), "MeasureDiskFrac": 0.54,
    "MeasureNetIn": 6.2 * 1024, "MeasureNetOut": 5.1 * 1024,
    "MeasureUptime": "48:18",
}

# Meter visibility after actions have run (weather loaded), keyed by meter name.
LOADED = {"MeterTemp": False, "MeterHighLow": False, "MeterNoData": True}

FONT_FILES = {
    ("Dotfield Dot", False): "DotfieldDot-Regular.ttf",
    ("Space Mono", False): "SpaceMono-Regular.ttf",
    ("Space Mono", True): "SpaceMono-Bold.ttf",
}
ICON_FONT = "Segoe MDL2 Assets"

FUNCS = {
    "sin": math.sin, "cos": math.cos, "tan": math.tan, "abs": abs, "min": min, "max": max,
    "clamp": lambda x, lo, hi: max(lo, min(hi, x)), "round": lambda x, d=0: round(x, int(d)),
    "floor": math.floor, "ceil": math.ceil, "sqrt": math.sqrt, "trunc": math.trunc,
    "rad": math.radians, "deg": math.degrees, "pi": math.pi,
}


def formula(expr: str) -> float:
    py = re.sub(r"[A-Za-z_][A-Za-z0-9_]*", lambda m: f"_[{m.group(0).lower()!r}]", expr)
    return float(eval(py, {"__builtins__": {}}, {"_": FUNCS}))  # noqa: S307 (our own INI files)


def color(text: str):
    parts = [int(float(p)) for p in text.split(",")]
    return tuple(parts + [255] * (4 - len(parts)))


@dataclass
class Placed:
    name: str
    ax: float  # raw X/Y as Rainmeter stores them (relative positioning uses these)
    ay: float
    x: float   # drawn box after StringAlign
    y: float
    w: float
    h: float
    hidden: bool
    draw: object
    background: tuple = None


class Context:
    def __init__(self, skin: Skin, stubs: dict, builtins: dict):
        self.skin, self.stubs, self.builtins = skin, stubs, builtins

    def number_value(self, name: str):
        v = self.stubs.get(name, 0)
        if isinstance(v, tuple):
            return v
        return (v if isinstance(v, (int, float)) else 0, 1)

    def string_value(self, name: str) -> str:
        v = self.stubs.get(name, 0)
        if isinstance(v, str):
            return v
        n = v[0] if isinstance(v, tuple) else v
        return f"{n:g}"

    def text(self, section: str, key: str):
        raw = self.skin.get(section, key, resolve=False)
        if raw is None:
            return None
        value = self.skin.resolve(raw, current_section=section, builtins=self.builtins)
        value = re.sub(r"\[\\x([0-9A-Fa-f]{4})\]", lambda m: chr(int(m.group(1), 16)), value)

        def section_var(m):
            name, arg = m.group(1), m.group(2)
            if arg is None:
                return self.string_value(name)
            n, mx = self.number_value(name)
            return f"{n / mx * 100:g}" if arg == "%" else f"{n:g}"
        return re.sub(r"\[([A-Za-z_][A-Za-z0-9_]*)(?::([^\]]*))?\]", section_var, value)

    def num(self, section: str, key: str, default=0.0) -> float:
        value = self.text(section, key)
        return default if value is None else to_number(value)


def to_number(value: str) -> float:
    value = value.strip()
    return formula(value) if value.startswith("(") else float(value)


# ---------------------------------------------------------------- meters

def font_for(face: str, bold: bool, px: float):
    return ImageFont.truetype(str(FONTS / FONT_FILES[(face, bold)]), max(1, round(px * SS)))


def format_value(ctx: Context, meter: str, measure: str) -> str:
    v = ctx.stubs.get(measure, 0)
    if isinstance(v, str):
        return v
    n, mx = ctx.number_value(measure)
    if ctx.text(meter, "Percentual") == "1":
        n = n / mx * 100
    n = n / ctx.num(meter, "Scale", 1)
    suffix = ""
    autoscaled = ctx.text(meter, "AutoScale") == "1"
    if autoscaled:  # Measure::GetScaledValue: always a space, then the unit letter if any
        suffix = " "
        for s in ("k", "M", "G", "T"):
            if n < 1024:
                break
            n, suffix = n / 1024, " " + s
    decimals = int(ctx.num(meter, "NumOfDecimals", 1 if autoscaled else 0))
    return f"{n:.{decimals}f}{suffix}"


def string_meter(ctx: Context, name: str):
    face = ctx.text(name, "FontFace") or "Arial"
    px = ctx.num(name, "FontSize", 10) * 4 / 3
    bold = (ctx.text(name, "StringStyle") or "").lower() == "bold"
    measures = [ctx.text(name, "MeasureName")] + [ctx.text(name, f"MeasureName{i}") for i in range(2, 10)]
    measures = [m for m in measures if m]
    text = ctx.text(name, "Text")
    if text is None:
        text = "%1" if measures else ""
    for i, m in reversed(list(enumerate(measures, 1))):
        text = text.replace(f"%{i}", format_value(ctx, name, m))
    case = (ctx.text(name, "StringCase") or "").lower()
    text = text.upper() if case == "upper" else text.lower() if case == "lower" else text
    color_ = color(ctx.text(name, "FontColor") or "0,0,0,255")

    lines = text.split("\n")
    if face == ICON_FONT:
        font, line_h, widths = None, px * 1.33, [px]
    else:
        font = font_for(face, bold, px)
        asc, desc = font.getmetrics()
        line_h, widths = (asc + desc) / SS, [font.getlength(line) / SS for line in lines]
    tw, th = max(widths), line_h * len(lines)
    # GDI+ emulation pads each side by fontSize/6; AccurateText=1 turns that off (Canvas.cpp).
    accurate = "rainmeter" in ctx.skin.sections and ctx.skin.get("Rainmeter", "AccurateText") == "1"
    pad = 0 if accurate else px / 6
    w = ctx.num(name, "W", 0) or tw + 2 * pad
    h = ctx.num(name, "H", 0) or th
    align = (ctx.text(name, "StringAlign") or "Left").lower()

    def draw(layer: ImageDraw.ImageDraw, x, y):
        tx = x + (w - tw) / 2 if "center" in align[:6] else (x + w - pad - tw if align.startswith("right") else x + pad)
        ty = y + (h - th) / 2 if align.endswith("center") and align != "center" else (y + h - th if align.endswith("bottom") else y)
        if font is None:  # icon font is not available off Windows: draw a placeholder glyph
            s = px * 0.62
            cx, cy = tx + tw / 2, ty + th / 2
            layer.rounded_rectangle([(cx - s / 2) * SS, (cy - s / 2) * SS, (cx + s / 2) * SS, (cy + s / 2) * SS],
                                    radius=2 * SS, outline=color_, width=max(1, round(1.4 * SS)))
        else:
            for i, (line, lw) in enumerate(zip(lines, widths)):
                lx = tx + (tw - lw) / 2 if "center" in align[:6] else (tx + tw - lw if align.startswith("right") else tx)
                layer.text((lx * SS, (ty + i * line_h) * SS), line, font=font, fill=color_, anchor="la")

    shift_x = {"center": w / 2, "right": w}.get(re.match(r"left|center|right", align).group(0), 0)
    shift_y = h / 2 if align.endswith("center") and align != "center" else (h if align.endswith("bottom") else 0)
    return w, h, shift_x, shift_y, draw


def parse_shape(ctx: Context, name: str, value: str) -> dict:
    parts = [p.strip() for p in value.split("|")]
    kind, _, params = parts[0].partition(" ")
    nums = [to_number(p) for p in split_params(params)]
    shape = {"kind": kind, "p": nums, "fill": (255, 255, 255, 255), "stroke": (0, 0, 0, 255),
             "width": 1.0, "dashes": None}
    if kind == "Arc" or kind == "Line":
        shape["fill"] = (0, 0, 0, 0)
    for mod in parts[1:]:
        word, _, rest = mod.partition(" ")
        if word == "Fill":
            shape["fill"] = color(rest.split(" ", 1)[1])
        elif word == "Stroke":
            shape["stroke"] = color(rest.split(" ", 1)[1])
        elif word == "StrokeWidth":
            shape["width"] = to_number(rest)
        elif word == "StrokeDashes":
            shape["dashes"] = [to_number(d) for d in split_params(rest)]
    return shape


def split_params(text: str) -> list:
    out, depth, cur = [], 0, ""
    for ch in text:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if ch == "," and depth == 0:
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def arc_center(x1, y1, x2, y2, r, large, clockwise):
    """SVG endpoint -> centre parameterisation (circle, no rotation). Returns cx, cy, a1, sweep."""
    mx, my = (x1 - x2) / 2, (y1 - y2) / 2
    r = max(r, math.hypot(mx, my))
    k = math.sqrt(max(0.0, (r * r - mx * mx - my * my) / (mx * mx + my * my or 1)))
    if large == clockwise:
        k = -k
    cx, cy = k * my + (x1 + x2) / 2, -k * mx + (y1 + y2) / 2
    a1 = math.atan2(y1 - cy, x1 - cx)
    a2 = math.atan2(y2 - cy, x2 - cx)
    sweep = a2 - a1
    if clockwise and sweep < 0:
        sweep += 2 * math.pi
    if not clockwise and sweep > 0:
        sweep -= 2 * math.pi
    return cx, cy, r, a1, sweep


def outline(shape: dict) -> list:
    """Dense polyline along the shape's outline."""
    k, p = shape["kind"], shape["p"]
    if k == "Ellipse":
        cx, cy, rx = p[0], p[1], p[2]
        ry = p[3] if len(p) > 3 else rx
        return [(cx + rx * math.cos(t), cy + ry * math.sin(t))
                for t in (-math.pi / 2 + 2 * math.pi * i / 720 for i in range(721))]
    if k == "Arc":
        x1, y1, x2, y2 = p[:4]
        r = p[4] if len(p) > 4 else math.hypot(x2 - x1, y2 - y1) / 2
        clockwise = (p[7] if len(p) > 7 else 1) == 1
        large = (p[8] if len(p) > 8 else 1) == 0
        if (x1, y1) == (x2, y2):
            return []
        cx, cy, r, a1, sweep = arc_center(x1, y1, x2, y2, r, large, clockwise)
        n = max(2, int(abs(sweep) * 120))
        return [(cx + r * math.cos(a1 + sweep * i / n), cy + r * math.sin(a1 + sweep * i / n)) for i in range(n + 1)]
    if k == "Line":
        return [(p[0], p[1]), (p[2], p[3])]
    if k == "Rectangle":
        x, y, w, h = p[:4]
        return [(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]
    raise ValueError(k)


def bounds(shape: dict):
    pts = outline(shape) or [(0, 0)]
    half = shape["width"] / 2
    return (min(x for x, _ in pts) - half, min(y for _, y in pts) - half,
            max(x for x, _ in pts) + half, max(y for _, y in pts) + half)


def draw_shape(layer: ImageDraw.ImageDraw, shape: dict, ox, oy):
    pts = [((x + ox) * SS, (y + oy) * SS) for x, y in outline(shape)]
    if not pts:
        return
    k, p, width = shape["kind"], shape["p"], shape["width"]
    if shape["fill"][3] > 0:
        if k == "Rectangle":
            x, y, w, h = p[:4]
            r = p[4] if len(p) > 4 else 0
            layer.rounded_rectangle([(x + ox) * SS, (y + oy) * SS, (x + ox + w) * SS, (y + oy + h) * SS],
                                    radius=r * SS, fill=shape["fill"])
        else:
            layer.polygon(pts, fill=shape["fill"])
    if width <= 0 or shape["stroke"][3] == 0:
        return
    if shape["dashes"]:
        dash, gap = shape["dashes"][:2]
        if dash != 0:
            raise ValueError("preview only draws dotted strokes (dash length 0)")
        step, travelled, nxt = gap * width * SS, 0.0, 0.0
        rad = width * SS / 2
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            seg = math.hypot(x1 - x0, y1 - y0)
            while nxt <= travelled + seg and seg > 0:
                t = (nxt - travelled) / seg
                cx, cy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                layer.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=shape["stroke"])
                nxt += step
            travelled += seg
    else:
        layer.line(pts, fill=shape["stroke"], width=max(1, round(width * SS)), joint="curve")


def shape_meter(ctx: Context, name: str):
    shapes = [parse_shape(ctx, name, ctx.text(name, k)) for k in ctx.skin.shape_keys(name)]
    boxes = [bounds(s) for s in shapes]
    w = ctx.num(name, "W", 0) or max(b[2] for b in boxes)
    h = ctx.num(name, "H", 0) or max(b[3] for b in boxes)

    def draw(layer, x, y):
        for s in shapes:
            draw_shape(layer, s, x, y)
    return w, h, 0, 0, draw


def image_meter(ctx: Context, name: str):
    path = Path(ctx.text(name, "ImageName").replace("\\", "/"))
    img = Image.open(path).convert("RGBA")
    w = ctx.num(name, "W", 0) or img.width
    h = ctx.num(name, "H", 0) or img.height
    alpha = ctx.num(name, "ImageAlpha", 255)

    def draw(layer, x, y):
        size = (round(w * SS), round(h * SS))
        if ctx.text(name, "Tile") == "1":
            tile = img.resize((img.width * SS, img.height * SS), Image.NEAREST)
            canvas = Image.new("RGBA", size)
            for ty in range(0, size[1], tile.height):
                for tx in range(0, size[0], tile.width):
                    canvas.paste(tile, (tx, ty))
        else:
            canvas = img.resize(size, Image.LANCZOS)
        if alpha < 255:
            canvas.putalpha(canvas.getchannel("A").point(lambda a: a * alpha // 255))
        layer._image.alpha_composite(canvas, (round(x * SS), round(y * SS)))
    return w, h, 0, 0, draw


def line_meter(ctx: Context, name: str):
    w, h = ctx.num(name, "W"), ctx.num(name, "H")
    color_ = color(ctx.text(name, "LineColor") or "255,255,255,255")

    def draw(layer, x, y):
        vals = [0.18 + 0.12 * math.sin(i / 6) + 0.1 * math.sin(i / 2.3) ** 2 for i in range(int(w))]
        pts = [((x + i) * SS, (y + h - v * h) * SS) for i, v in enumerate(vals)]
        layer.line(pts, fill=color_, width=SS, joint="curve")
    return w, h, 0, 0, draw


METERS = {"String": string_meter, "Shape": shape_meter, "Image": image_meter, "Line": line_meter}


# ---------------------------------------------------------------- skin + desktop

def position(ctx: Context, name: str, key: str, prev, horizontal: bool) -> float:
    raw = ctx.text(name, key) or "0"
    if raw[-1] in "rR" and prev is not None:
        base = prev.ax if horizontal else prev.ay
        if raw[-1] == "R":
            base = (prev.ax + prev.w) if horizontal else (prev.ay + prev.h)
        return base + to_number(raw[:-1])
    return to_number(raw.rstrip("rR"))


def place(skin: Skin, stubs: dict, builtins: dict, visibility: dict = None) -> list:
    ctx = Context(skin, stubs, builtins)
    placed, prev = [], None
    for meter in skin.meters():
        kind = meter.get("Meter")
        w, h, sx, sy, draw = METERS[kind](ctx, meter.name)
        ax = position(ctx, meter.name, "X", prev, True)
        ay = position(ctx, meter.name, "Y", prev, False)
        solid = ctx.text(meter.name, "SolidColor")
        background = color(solid) if solid and color(solid)[3] > 1 else None
        hidden = (visibility or {}).get(meter.name, ctx.text(meter.name, "Hidden") == "1")
        p = Placed(meter.name, ax, ay, ax - sx, ay - sy, w, h, hidden, draw, background)
        placed.append(p)
        prev = p
    return placed


def render_skin(skin: Skin, stubs: dict, builtins: dict, visibility: dict = None) -> Image.Image:
    placed = [p for p in place(skin, stubs, builtins, visibility) if not p.hidden]
    W = math.ceil(max(p.x + p.w for p in placed))
    H = math.ceil(max(p.y + p.h for p in placed))
    big = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    for p in placed:
        layer = ImageDraw.Draw(big)
        if p.background:
            layer.rectangle([p.x * SS, p.y * SS, (p.x + p.w) * SS, (p.y + p.h) * SS], fill=p.background)
        p.draw(layer, p.x, p.y)
    return big.resize((W, H), Image.LANCZOS)


def window_position(opts: dict, w: int, h: int):
    def axis(value: str, anchor: str, screen: int, size: int, far: str) -> int:
        num = float(re.match(r"-?[\d.]*", value).group(0) or 0)
        pos = screen * num / 100 if "%" in value else num
        if far in value:
            pos = screen - pos
        a_num = float(re.match(r"[\d.]*", anchor).group(0) or 0)
        a = size * a_num / 100 if "%" in anchor else a_num
        return round(pos - a)
    return (axis(opts.get("WindowX", "0"), opts.get("AnchorX", "0"), SCREEN[0], w, "R"),
            axis(opts.get("WindowY", "0"), opts.get("AnchorY", "0"), SCREEN[1], h, "B"))


def render_desktop(out: Path, open_power: bool = False) -> None:
    desktop = Image.open(SKINS / "@Resources" / "Images" / "Wallpaper.png").convert("RGBA").resize(SCREEN, Image.LANCZOS)
    for config, items in read_ini(LAYOUT):
        if not config.startswith("Dotfield\\"):
            continue
        opts = dict(items)
        folder = config.split("\\", 1)[1]
        active = opts.get("Active") == "1" or (open_power and folder == "Power")
        if not active:
            continue
        img = render_skin(Skin(SKINS / folder / f"{folder}.ini"), STUBS, BUILTINS, LOADED)
        if folder == "Power":
            x, y = 0, 0
        else:
            x, y = window_position(opts, img.width, img.height)
        desktop.alpha_composite(img, (x, y))
    desktop.convert("RGB").save(out)


if __name__ == "__main__":
    mode, target = sys.argv[1], Path(sys.argv[2])
    render_desktop(target, open_power=(mode == "--power"))
