import tempfile
import unittest
from pathlib import Path

import paths  # noqa: F401  (puts tools/ on sys.path)
from rmini import Skin


def write_skin(files: dict) -> Path:
    root = Path(tempfile.mkdtemp())
    for name, text in files.items():
        p = root / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    return root


class LoaderTests(unittest.TestCase):
    def setUp(self):
        self.root = write_skin({
            "@Resources/Style.inc": "[Variables]\nColorText=255,255,255,255\n\n[StyleText]\nFontSize=11\nFontColor=#ColorText#\n",
            "Clock/Clock.ini": (
                "[Rainmeter]\nUpdate=1000\n\n"
                "[Variables]\n@Include=#@#Style.inc\nSize=(10*2)\n\n"
                "; comment\n[MeterA]\nMeter=String\nMeterStyle=StyleText\nFontSize=#Size#\nText=\"quoted\"\n"
            ),
        })
        self.skin = Skin(self.root / "Clock" / "Clock.ini")

    def test_include_merges_sections_and_variables(self):
        self.assertIn("styletext", self.skin.sections)
        self.assertEqual(self.skin.variables["colortext"], "255,255,255,255")

    def test_meter_option_beats_style_option(self):
        self.assertEqual(self.skin.get("MeterA", "FontSize"), "(10*2)")

    def test_style_option_used_when_meter_lacks_it(self):
        self.assertEqual(self.skin.get("MeterA", "FontColor"), "255,255,255,255")

    def test_outer_quotes_stripped(self):
        self.assertEqual(self.skin.get("MeterA", "Text"), "quoted")

    def test_meters_listed_in_file_order(self):
        self.assertEqual([s.name for s in self.skin.meters()], ["MeterA"])

    def test_unknown_variable_left_in_place(self):
        self.assertEqual(self.skin.resolve("#Nope#"), "#Nope#")


if __name__ == "__main__":
    unittest.main()
