import math
import re
import unittest

import paths  # noqa: F401
from paths import SKINS
from rmcalc import calc
from rmini import Skin

RINGS = {"MeterRingCPU": "MeasureCPUFrac", "MeterRingRAM": "MeasureRAMFrac", "MeterRingDisk": "MeasureDiskFrac"}


def stats():
    return Skin(SKINS / "Stats" / "Stats.ini")


def arc_params(skin: Skin, meter: str, frac: float) -> list:
    shape = skin.get(meter, "Shape3")
    kind, _, rest = shape.split("|")[0].strip().partition(" ")
    assert kind == "Arc", shape
    rest = re.sub(r"\[(Measure\w+)\]", lambda m: str(frac), rest)
    params, depth, cur = [], 0, ""
    for ch in rest:
        depth += ch == "("
        depth -= ch == ")"
        if ch == "," and depth == 0:
            params.append(cur)
            cur = ""
        else:
            cur += ch
    params.append(cur)
    return [calc(p.replace("PI", "pi"), {}) for p in params]


class RingGeometryTests(unittest.TestCase):
    def test_progress_arc_tracks_fraction(self):
        skin = stats()
        c, r = float(skin.variables["ringc"]), float(skin.variables["ringr"])
        cases = {0.25: (c + r, c, 1), 0.5: (c, c + r, 1), 0.75: (c - r, c, 0)}
        for meter, measure in RINGS.items():
            self.assertIn(f"[{measure}]", skin.get(meter, "Shape3"))
            for frac, (x2, y2, small) in cases.items():
                with self.subTest(meter=meter, frac=frac):
                    p = arc_params(skin, meter, frac)
                    self.assertEqual((p[0], p[1]), (c, c - r))          # starts at 12 o'clock
                    self.assertAlmostEqual(p[2], x2, places=6)
                    self.assertAlmostEqual(p[3], y2, places=6)
                    self.assertEqual(p[7], 1)                           # clockwise
                    self.assertEqual(p[8], small)                       # large arc past halfway

    def test_rings_are_dynamic(self):
        skin = stats()
        for meter in RINGS:
            self.assertEqual(skin.get(meter, "DynamicVariables"), "1")


class FractionTests(unittest.TestCase):
    def test_fractions_clamped_below_full_circle(self):
        skin = stats()
        f = lambda name, **v: calc(skin.get(name, "Formula"), v)  # noqa: E731
        self.assertEqual(f("MeasureCPUFrac", MeasureCPU=100), 0.999)
        self.assertEqual(f("MeasureCPUFrac", MeasureCPU=-1), 0)
        self.assertAlmostEqual(f("MeasureRAMFrac", MeasureRAM=8, MeasureRAMTotal=16), 0.5)
        self.assertAlmostEqual(f("MeasureDiskFrac", MeasureDisk=1, MeasureDiskTotal=4), 0.25)

    def test_zero_totals_do_not_divide_by_zero(self):
        skin = stats()
        self.assertEqual(calc(skin.get("MeasureRAMFrac", "Formula"), {"MeasureRAM": 0, "MeasureRAMTotal": 0}), 0)
        self.assertEqual(calc(skin.get("MeasureDiskFrac", "Formula"), {"MeasureDisk": 0, "MeasureDiskTotal": 0}), 0)


class MeasureSetupTests(unittest.TestCase):
    def test_disk_measures_used_space_on_c(self):
        skin = stats()
        self.assertEqual(skin.get("MeasureDisk", "Drive"), "C:")
        self.assertEqual(skin.get("MeasureDisk", "InvertMeasure"), "1")
        self.assertEqual(skin.get("MeasureDiskTotal", "Total"), "1")

    def test_ram_text_in_gigabytes(self):
        skin = stats()
        self.assertEqual(skin.get("MeterRAMValue", "Scale"), str(2 ** 30))
        self.assertEqual(skin.get("MeterRAMValue", "NumOfDecimals"), "1")

    def test_net_text_autoscaled(self):
        skin = stats()
        for meter in ("MeterNetIn", "MeterNetOut"):
            self.assertEqual(skin.get(meter, "AutoScale"), "1")



class DotAlignmentTests(unittest.TestCase):
    def test_dot_spacing_divides_half_circle(self):
        # Dim ring = two half arcs from 12 o'clock; progress starts at 12 o'clock too.
        # Dots line up only if pi*R is a whole number of dot steps.
        skin = stats()
        r, w, gap = (float(skin.variables[k]) for k in ("ringr", "ringw", "ringgap"))
        steps = math.pi * r / (gap * w)
        self.assertAlmostEqual(steps, round(steps), places=3)


if __name__ == "__main__":
    unittest.main()
