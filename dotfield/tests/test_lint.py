"""The lint rules must catch the mistakes they exist for."""
import unittest

import lint
from paths import SKIN_FILES
from rmini import Skin
from test_rmini import write_skin

STYLE = "[Variables]\nFontMono=Space Mono\n"
SETTINGS = "[Variables]\nUserName=friend\nFlag=0\n"
HEAD = (
    "[Rainmeter]\nUpdate=1000\n\n[Metadata]\nName=T\n\n"
    "[Variables]\n@Include=#@#Settings.inc\n@Include2=#@#Style.inc\n\n"
)


def skin_from(body: str) -> Skin:
    root = write_skin({
        "@Resources/Style.inc": STYLE,
        "@Resources/Settings.inc": SETTINGS,
        "T/T.ini": HEAD + body,
    })
    return Skin(root / "T" / "T.ini")


GOOD = (
    "[MeasureCPU]\nMeasure=CPU\n\n"
    "[MeasureFrac]\nMeasure=Calc\nFormula=Clamp(MeasureCPU / 100, 0, 0.999)\n\n"
    "[MeasureFlag]\nMeasure=Calc\nFormula=#Flag#\nIfCondition=MeasureFlag = 0\n\n"
    "[MeterText]\nMeter=String\nMeasureName=MeasureCPU\nFontFace=#FontMono#\nText=#UserName# %1[\\x00B0]\n"
    "LeftMouseUpAction=[!SetOption MeterText Text \"x\"][!UpdateMeter MeterText][!Redraw]\n\n"
    "[MeterRing]\nMeter=Shape\nShape=Arc 50,10,(50+40*Sin(2*PI*[MeasureFrac])),(50-40*Cos(2*PI*[MeasureFrac])) | StrokeWidth 3\n"
    "DynamicVariables=1\n"
)


class LintRuleTests(unittest.TestCase):
    def test_clean_skin_has_no_problems(self):
        self.assertEqual(lint.problems(skin_from(GOOD)), [])

    def test_non_ascii_text_flagged(self):
        self.assertTrue(lint.problems(skin_from(GOOD + "[MeterX]\nMeter=String\nText=13°\n")))

    def test_undefined_variable_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("#UserName#", "#UserNam#")))
        self.assertTrue(any("UserNam" in p for p in found), found)

    def test_missing_measure_name_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("MeasureName=MeasureCPU", "MeasureName=MeasureCPx")))
        self.assertTrue(any("MeasureCPx" in p for p in found), found)

    def test_missing_section_variable_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("[MeasureFrac])),", "[MeasureFrc])),")))
        self.assertTrue(any("MeasureFrc" in p for p in found), found)

    def test_unknown_calc_identifier_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("Clamp(MeasureCPU", "Clamp(MeasureGPU")))
        self.assertTrue(any("MeasureGPU" in p for p in found), found)

    def test_missing_meter_style_flagged(self):
        found = lint.problems(skin_from(GOOD + "[MeterY]\nMeter=String\nMeterStyle=StyleNope\n"))
        self.assertTrue(any("StyleNope" in p for p in found), found)

    def test_font_outside_bundle_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("FontFace=#FontMono#", "FontFace=Arial")))
        self.assertTrue(any("Arial" in p for p in found), found)

    def test_unknown_shape_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("Shape=Arc", "Shape=Circle")))
        self.assertTrue(any("Circle" in p for p in found), found)

    def test_unknown_shape_in_meter_style_flagged(self):
        found = lint.problems(skin_from(GOOD + "[StyleS]\nShape=Circle 1,1,1\n\n[MeterS]\nMeter=Shape\nMeterStyle=StyleS\n"))
        self.assertTrue(any("Circle" in p for p in found), found)

    def test_unknown_bang_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("[!Redraw]", "[!Redrw]")))
        self.assertTrue(any("!Redrw" in p for p in found), found)

    def test_unbalanced_action_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("[!Redraw]", "[!Redraw")))
        self.assertTrue(any("unbalanced" in p for p in found), found)

    def test_section_variable_without_dynamic_variables_flagged(self):
        found = lint.problems(skin_from(GOOD.replace("DynamicVariables=1\n", "")))
        self.assertTrue(any("DynamicVariables" in p for p in found), found)

    def test_missing_includes_flagged(self):
        root = write_skin({"T/T.ini": "[Rainmeter]\nUpdate=1000\n\n[Metadata]\nName=T\n"})
        found = lint.problems(Skin(root / "T" / "T.ini"))
        self.assertTrue(any("Settings.inc" in p for p in found), found)


class RealSkinsLintTests(unittest.TestCase):
    def test_every_skin_is_clean(self):
        for path in SKIN_FILES:
            with self.subTest(skin=path.parent.name):
                self.assertEqual(lint.problems(Skin(path)), [])


if __name__ == "__main__":
    unittest.main()
