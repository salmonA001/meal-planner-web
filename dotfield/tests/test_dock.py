import re
import unittest

import lint
import paths  # noqa: F401
from paths import SKINS
from rmcalc import calc, substitute
from rmini import Skin


def dock():
    return Skin(SKINS / "Dock" / "Dock.ini")


class LauncherTests(unittest.TestCase):
    def test_launchers(self):
        skin = dock()
        expected = {
            "MeterFiles": ("[\\xE8B7]", '["explorer.exe"]'),
            "MeterBrowser": ("[\\xE774]", '["#HomePage#"]'),
            "MeterTerminal": ("[\\xE756]", '["#Terminal#"]'),
            "MeterSettings": ("[\\xE713]", '["ms-settings:"]'),
        }
        for meter, (glyph, action) in expected.items():
            with self.subTest(meter=meter):
                self.assertEqual(skin.get(meter, "Text"), glyph)
                self.assertEqual(skin.get(meter, "LeftMouseUpAction", resolve=False), action)
                self.assertIn("StyleIcon", skin.styles(meter))
                self.assertTrue(skin.get(meter, "ToolTipText"))

    def test_power_opens_power_menu(self):
        self.assertEqual(dock().get("MeterPower", "LeftMouseUpAction"),
                         '[!ActivateConfig "Dotfield\\Power" "Power.ini"]')

    def test_logo_refreshes_all_skins(self):
        self.assertEqual(dock().get("MeterLogo", "LeftMouseUpAction"), "[!Refresh *]")


class SizeTests(unittest.TestCase):
    def test_bar_spans_work_area(self):
        shape = dock().get("MeterBar", "Shape", resolve=False)
        self.assertIn("(#WORKAREAHEIGHT# - 24)", shape)


class ClockTests(unittest.TestCase):
    def test_mini_clock_follows_time_setting_on_two_lines(self):
        skin = dock()
        self.assertEqual(skin.get("MeasureDockTime", "Format", resolve=False), "#TimeFormat#")
        option = skin.get("MeasureDockTime", "Substitute", resolve=False)
        regexp = skin.get("MeasureDockTime", "RegExpSubstitute") == "1"
        for shown, expected in (("16:54", "16\n54"), ("4:05 PM", "4\n05")):
            with self.subTest(shown=shown):
                self.assertEqual(substitute(shown, option.replace("#CRLF#", "\n"), regexp), expected)


class WallpaperTests(unittest.TestCase):
    def test_applies_wallpaper_once(self):
        skin = dock()
        self.assertEqual(skin.get("MeasureFirstRun", "UpdateDivider"), "-1")
        formula = skin.get("MeasureFirstRun", "Formula", resolve=False)
        self.assertEqual(formula, "#WallpaperApplied#")
        condition = skin.get("MeasureFirstRun", "IfCondition")
        self.assertEqual(calc(condition.replace("=", "=="), {"MeasureFirstRun": 0}), 1)
        self.assertEqual(calc(condition.replace("=", "=="), {"MeasureFirstRun": 1}), 0)
        action = skin.get("MeasureFirstRun", "IfTrueAction", resolve=False)
        groups = lint.split_action(action)
        self.assertEqual(groups, [
            '!SetWallpaper "#@#Images\\Wallpaper.png" Fill',
            '!WriteKeyValue Variables WallpaperApplied 1 "#@#Settings.inc"',
        ])

    def test_wallpaper_file_shipped(self):
        path = re.search(r'"#@#(.*?)"', dock().get("MeasureFirstRun", "IfTrueAction", resolve=False)).group(1)
        self.assertTrue((SKINS / "@Resources" / path.replace("\\", "/")).is_file())


if __name__ == "__main__":
    unittest.main()
