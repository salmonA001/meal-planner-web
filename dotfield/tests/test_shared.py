import unittest

import paths  # noqa: F401
from paths import RESOURCES
from rmini import read_ini


def variables(name):
    return {k: v for section, opts in read_ini(RESOURCES / name) if section == "Variables" for k, v in opts}


class SettingsTests(unittest.TestCase):
    def test_settings_keys(self):
        self.assertEqual(
            sorted(variables("Settings.inc")),
            sorted(["UserName", "Latitude", "Longitude", "TempUnit", "TimeFormat",
                    "HomePage", "Terminal", "WallpaperApplied"]),
        )

    def test_wallpaper_not_applied_yet(self):
        self.assertEqual(variables("Settings.inc")["WallpaperApplied"], "0")


class StyleTests(unittest.TestCase):
    def test_palette(self):
        v = variables("Style.inc")
        self.assertEqual(v["ColorText"], "255,255,255,255")
        self.assertEqual(v["ColorMuted"], "138,138,138,255")
        self.assertEqual(v["ColorCard"], "20,20,20,235")
        self.assertEqual(v["ColorAccent"], "215,25,33,255")

    def test_fonts(self):
        v = variables("Style.inc")
        self.assertEqual(v["FontDot"], "Dotfield Dot")
        self.assertEqual(v["FontMono"], "Space Mono")
        self.assertEqual(v["FontIcon"], "Segoe MDL2 Assets")

    def test_styles_present(self):
        sections = [s for s, _ in read_ini(RESOURCES / "Style.inc")]
        for name in ("StyleDot", "StyleText", "StyleLabel", "StyleIcon"):
            self.assertIn(name, sections)


if __name__ == "__main__":
    unittest.main()
