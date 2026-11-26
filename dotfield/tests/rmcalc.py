"""Evaluate the bits of Rainmeter logic the skins rely on, so tests can check them."""
import math
import re

PAIR = re.compile(r'"([^"]*)":"([^"]*)"')


def calc(formula: str, names: dict) -> float:
    """Rainmeter Calc formula (comparisons yield 1/0) with measure values from `names`."""
    funcs = {"clamp": lambda x, lo, hi: max(lo, min(hi, x)), "sin": math.sin, "cos": math.cos,
             "pi": math.pi, "round": round, "min": min, "max": max}
    lookup = {**funcs, **{k.lower(): v for k, v in names.items()}}
    py = re.sub(r"[A-Za-z_][A-Za-z0-9_]*", lambda m: f"_[{m.group(0).lower()!r}]", formula)
    return float(eval(py, {"__builtins__": {}}, {"_": lookup}))  # noqa: S307


def substitute(text: str, option: str, regexp: bool) -> str:
    """Apply a Substitute option ("a":"b","c":"d") the way Rainmeter does, pair by pair.

    The INI reader strips the outer quotes; Rainmeter (Measure::ReadOptions) puts them back.
    """
    if not ((option[:1] == '"' and option[-1:] == "'") or (option[:1] == "'" and option[-1:] == '"')):
        option = f'"{option}"'
    for old, new in PAIR.findall(option):
        text = re.sub(old, new, text) if regexp else text.replace(old, new)
    return text


def pcre_to_python(pattern: str) -> str:
    """Rainmeter WebParser patterns start with (?siU); U makes quantifiers lazy."""
    flags = re.match(r"\(\?([a-zA-Z]+)\)", pattern)
    body = pattern[flags.end():] if flags else pattern
    letters = flags.group(1) if flags else ""
    if "U" in letters:
        body = re.sub(r"(?<!\\)([*+?]|\{\d+(?:,\d*)?\})(\?)?",
                      lambda m: m.group(1) if m.group(2) else m.group(1) + "?", body)
    kept = "".join(c for c in letters if c in "imsx")
    return (f"(?{kept})" if kept else "") + body
