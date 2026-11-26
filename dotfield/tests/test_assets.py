import unittest

from fontTools.ttLib import TTFont
from PIL import Image

from paths import FONTS, IMAGES, LICENSES


def family(path):
    return TTFont(path)["name"].getDebugName(1)


class FontTests(unittest.TestCase):
    def test_dot_font_is_static_and_renamed(self):
        font = TTFont(FONTS / "DotfieldDot-Regular.ttf")
        self.assertEqual(font["name"].getDebugName(1), "Dotfield Dot")
        self.assertNotIn("fvar", font)

    def test_dot_font_vertical_metrics_agree(self):
        # DirectWrite uses win metrics here; the preview uses hhea. They must match.
        font = TTFont(FONTS / "DotfieldDot-Regular.ttf")
        self.assertEqual(font["OS/2"].usWinAscent, font["hhea"].ascent)
        self.assertEqual(font["OS/2"].usWinDescent, -font["hhea"].descent)

    def test_dot_font_covers_clock_and_menu_glyphs(self):
        cmap = TTFont(FONTS / "DotfieldDot-Regular.ttf").getBestCmap()
        for ch in "0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ°":
            self.assertIn(ord(ch), cmap, ch)

    def test_space_mono_families(self):
        self.assertEqual(family(FONTS / "SpaceMono-Regular.ttf"), "Space Mono")
        self.assertEqual(family(FONTS / "SpaceMono-Bold.ttf"), "Space Mono")

    def test_fonts_folder_holds_only_ttf(self):
        # Rainmeter tries to load every file in @Resources\Fonts as a font.
        names = sorted(p.name for p in FONTS.iterdir())
        self.assertTrue(names)
        self.assertTrue(all(n.endswith(".ttf") for n in names), names)


class ImageTests(unittest.TestCase):
    def test_wallpaper_size(self):
        self.assertEqual(Image.open(IMAGES / "Wallpaper.png").size, (2560, 1440))

    def test_dot_grid_exists(self):
        self.assertTrue((IMAGES / "DotGrid.png").is_file())


class LicenseTests(unittest.TestCase):
    def test_ofl_licenses_bundled(self):
        for name in ("OFL-Doto.txt", "OFL-SpaceMono.txt"):
            text = (LICENSES / name).read_text()
            self.assertIn("SIL Open Font License", text)


if __name__ == "__main__":
    unittest.main()
