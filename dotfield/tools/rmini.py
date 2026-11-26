"""Minimal reader for Rainmeter skin INI files: sections, @Include, MeterStyle, #Variables#."""
import re
from dataclasses import dataclass, field
from pathlib import Path

VARIABLE = re.compile(r"#([A-Za-z0-9_@]+)#")


def read_ini(path: Path) -> list:
    """[(section, [(key, value), ...]), ...] in file order. Comments dropped, outer quotes stripped."""
    sections = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith(";"):
            continue
        if line.startswith("[") and line.endswith("]"):
            sections.append((line[1:-1], []))
            continue
        key, sep, value = line.partition("=")
        if not sep:
            raise ValueError(f"{path}: not key=value: {raw!r}")
        if not sections:
            raise ValueError(f"{path}: option before any section: {raw!r}")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        sections[-1][1].append((key.strip(), value))
    return sections


@dataclass
class Section:
    name: str
    options: dict = field(default_factory=dict)  # lower key -> (key, value)

    def get(self, key: str):
        hit = self.options.get(key.lower())
        return hit[1] if hit else None

    @property
    def kind(self):
        if self.get("Meter"):
            return "meter"
        if self.get("Measure"):
            return "measure"
        return "other"


class Skin:
    def __init__(self, path: Path):
        self.path = path
        self.resources = path.parent.parent / "@Resources"
        self.sections: dict = {}  # lower name -> Section
        self.order: list = []
        self.files: list = []
        self._load(path)
        variables = self.sections.get("variables")
        self.variables = {k: v for k, (_, v) in variables.options.items()} if variables else {}

    def _load(self, path: Path):
        self.files.append(path)
        for name, options in read_ini(path):
            section = self.sections.get(name.lower())
            if section is None:
                section = self.sections[name.lower()] = Section(name)
                self.order.append(name.lower())
            for key, value in options:
                if key.lower().startswith("@include"):
                    self._load(Path(value.replace("#@#", str(self.resources) + "/").replace("\\", "/")))
                else:
                    section.options[key.lower()] = (key, value)

    def section(self, name: str) -> Section:
        return self.sections[name.lower()]

    def styles(self, name: str) -> list:
        value = self.section(name).get("MeterStyle")
        return [s.strip() for s in value.split("|")] if value else []

    def get(self, name: str, key: str, resolve: bool = True):
        """Option value: the section's own, else the last style that defines it."""
        value = self.section(name).get(key)
        if value is None:
            for style in reversed(self.styles(name)):
                if style.lower() in self.sections:
                    value = self.sections[style.lower()].get(key)
                    if value is not None:
                        break
        if value is None or not resolve:
            return value
        return self.resolve(value, current_section=name)

    def shape_keys(self, name: str) -> list:
        """Shape, Shape2, ... read in order with MeterStyle fallback, stopping at the first gap
        (MeterShape::ReadOptions)."""
        keys, i = [], 1
        while self.get(name, "Shape" if i == 1 else f"Shape{i}", resolve=False) is not None:
            keys.append("Shape" if i == 1 else f"Shape{i}")
            i += 1
        return keys

    def resolve(self, text: str, current_section: str = "", builtins: dict = None) -> str:
        known = {"currentsection": current_section, "@": str(self.resources) + "\\"}
        known.update({k.lower(): v for k, v in (builtins or {}).items()})
        for _ in range(10):
            def swap(m):
                key = m.group(1).lower()
                if key in known:
                    return known[key]
                return self.variables.get(key, m.group(0))
            new = VARIABLE.sub(swap, text)
            if new == text:
                return new
            text = new
        raise ValueError(f"variable recursion in {text!r}")

    def meters(self) -> list:
        return [self.sections[n] for n in self.order if self.sections[n].kind == "meter"]

    def measures(self) -> list:
        return [self.sections[n] for n in self.order if self.sections[n].kind == "measure"]
