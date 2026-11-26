"""Static checks for Dotfield skins, based on Rainmeter 4.5.18 behaviour."""
import re

from rmini import VARIABLE, Skin

ALLOWED_FONTS = {"Dotfield Dot", "Space Mono", "Segoe MDL2 Assets"}
ALLOWED_BANGS = {
    "!SetOption", "!UpdateMeter", "!UpdateMeasure", "!Redraw", "!ActivateConfig",
    "!DeactivateConfig", "!SetWallpaper", "!WriteKeyValue", "!Move", "!ZPos", "!Draggable",
    "!SetVariable", "!ShowMeter", "!HideMeter", "!ShowMeterGroup", "!HideMeterGroup", "!Refresh",
}
SHAPES = {"Rectangle", "Ellipse", "Arc", "Line"}
SHAPE_MODIFIERS = {
    "Fill", "Stroke", "StrokeWidth", "StrokeDashes", "StrokeDashCap", "StrokeStartCap",
    "StrokeEndCap", "StrokeLineJoin", "StrokeDashOffset", "Rotate", "Offset", "Scale", "Skew",
}
BUILTIN_VARIABLES = {
    "@", "crlf", "currentsection", "currentconfig", "currentpath", "currentfile", "rootconfigpath",
    "skinspath", "workareax", "workareay", "workareawidth", "workareaheight",
    "screenareax", "screenareay", "screenareawidth", "screenareaheight",
}
CALC_WORDS = {
    "sin", "cos", "tan", "asin", "acos", "atan", "atan2", "abs", "clamp", "round", "min", "max",
    "floor", "ceil", "sqrt", "exp", "log", "ln", "frac", "trunc", "rad", "deg", "sgn", "pi", "e",
}
SECTION_VARIABLE = re.compile(r"\[([A-Za-z_][A-Za-z0-9_]*)(?::[^\]]*)?\]")
IDENTIFIER = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
NO_SECTION_VARS = {"regexp", "substitute", "format", "url"}


def is_action(key: str) -> bool:
    return re.fullmatch(r".*action\d*", key.lower()) is not None


def options(skin: Skin):
    for section in skin.sections.values():
        for key, value in section.options.values():
            yield section, key, value


def non_ascii(skin: Skin) -> list:
    out = []
    for path in skin.files:
        for n, line in enumerate(path.read_bytes().splitlines(), 1):
            if any(b > 127 for b in line):
                out.append(f"{path.name}:{n}: non-ASCII character (use [\\xNNNN])")
    return out


def structure(skin: Skin) -> list:
    out = [f"missing [{s}]" for s in ("Rainmeter", "Metadata") if s.lower() not in skin.sections]
    names = {p.name for p in skin.files}
    out += [f"missing @Include of {inc}" for inc in ("Settings.inc", "Style.inc") if inc not in names]
    return out


def undefined_variables(skin: Skin) -> list:
    out = []
    for section, key, value in options(skin):
        for name in VARIABLE.findall(value):
            if name.lower() not in BUILTIN_VARIABLES and name.lower() not in skin.variables:
                out.append(f"[{section.name}] {key}: undefined variable #{name}#")
    return out


def missing_refs(skin: Skin) -> list:
    out = []
    for section, key, value in options(skin):
        k = key.lower()
        if k == "meterstyle":
            out += [f"[{section.name}] MeterStyle {s} not found"
                    for s in skin.styles(section.name) if s.lower() not in skin.sections]
        elif re.fullmatch(r"measurename\d*", k):
            target = skin.sections.get(value.lower())
            if target is None or target.kind != "measure":
                out.append(f"[{section.name}] {key}: measure {value} not found")
        if k not in NO_SECTION_VARS:
            for name in SECTION_VARIABLE.findall(value):
                if name.lower() not in skin.sections:
                    out.append(f"[{section.name}] {key}: section [{name}] not found")
        if (k == "formula" and section.get("Measure") == "Calc") or re.fullmatch(r"ifcondition\d*", k):
            bare = VARIABLE.sub("0", SECTION_VARIABLE.sub("0", value))
            for word in IDENTIFIER.findall(bare):
                if word.lower() not in CALC_WORDS and skin.sections.get(word.lower(), None) is None:
                    out.append(f"[{section.name}] {key}: unknown name {word}")
    return out


def bad_fonts(skin: Skin) -> list:
    out = []
    for meter in skin.meters():
        if meter.get("Meter") == "String":
            font = skin.get(meter.name, "FontFace") or "Arial"
            if font not in ALLOWED_FONTS:
                out.append(f"[{meter.name}] FontFace {font} is not bundled")
    return out


def bad_shapes(skin: Skin) -> list:
    out = []
    for meter in skin.meters():
        if meter.get("Meter") != "Shape":
            continue
        for key in skin.shape_keys(meter.name):
            value = skin.get(meter.name, key, resolve=False)
            parts = [p.strip() for p in value.split("|")]
            kind = parts[0].split(" ", 1)[0]
            if kind not in SHAPES:
                out.append(f"[{meter.name}] {key}: unknown shape {kind}")
            for modifier in parts[1:]:
                word = modifier.split(" ", 1)[0]
                if word not in SHAPE_MODIFIERS:
                    out.append(f"[{meter.name}] {key}: unknown modifier {word}")
    return out


def split_action(action: str):
    """Top-level [...] groups of an action, or None if brackets are unbalanced/stray text."""
    groups, depth, start, quoted = [], 0, 0, False
    for i, ch in enumerate(action):
        if ch == '"' and depth == 1:
            quoted = not quoted
        if quoted:
            continue
        if ch == "[":
            if depth == 0:
                start = i + 1
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth < 0:
                return None
            if depth == 0:
                groups.append(action[start:i])
        elif depth == 0 and not ch.isspace():
            return None
    return groups if depth == 0 and not quoted else None


def bad_actions(skin: Skin) -> list:
    out = []
    for section, key, value in options(skin):
        if not is_action(key):
            continue
        groups = split_action(value)
        if groups is None:
            out.append(f"[{section.name}] {key}: unbalanced or stray text in action")
            continue
        for group in groups:
            if group.startswith("!"):
                bang = group.split(" ", 1)[0]
                if bang not in ALLOWED_BANGS:
                    out.append(f"[{section.name}] {key}: unknown bang {bang}")
            elif not group.startswith('"'):
                out.append(f"[{section.name}] {key}: action is neither a bang nor a quoted program")
    return out


def dynamic_vars(skin: Skin) -> list:
    out = []
    for section in skin.sections.values():
        if section.kind == "other":
            continue
        uses = any(
            SECTION_VARIABLE.search(v)
            for k, v in section.options.values()
            if not is_action(k) and k.lower() not in NO_SECTION_VARS
        )
        if uses and section.get("DynamicVariables") != "1":
            out.append(f"[{section.name}] uses section variables without DynamicVariables=1")
    return out


def problems(skin: Skin) -> list:
    return (non_ascii(skin) + structure(skin) + undefined_variables(skin) + missing_refs(skin)
            + bad_fonts(skin) + bad_shapes(skin) + bad_actions(skin) + dynamic_vars(skin))
