import struct
import unittest
import zipfile

import paths  # noqa: F401
from paths import LAYOUT, PACKAGE, RELEASE, SKIN_FILES, SKINS
from rmini import read_ini

SKIN_NAMES = ["Clock", "Dock", "Power", "Stats", "Weather"]


def layout():
    return {name: dict(opts) for name, opts in read_ini(LAYOUT)}


class LayoutTests(unittest.TestCase):
    def test_all_five_skins_exist(self):
        self.assertEqual([p.parent.name for p in SKIN_FILES], SKIN_NAMES)

    def test_layout_lists_every_skin(self):
        configs = {k for k in layout() if k.startswith("Dotfield\\")}
        self.assertEqual(configs, {f"Dotfield\\{n}" for n in SKIN_NAMES})

    def test_power_menu_starts_closed_and_topmost(self):
        power = layout()["Dotfield\\Power"]
        self.assertEqual(power["Active"], "0")
        self.assertEqual(power["AlwaysOnTop"], "2")

    def test_desktop_skins_active_on_desktop_layer(self):
        for name in ("Clock", "Dock", "Stats", "Weather"):
            with self.subTest(skin=name):
                opts = layout()[f"Dotfield\\{name}"]
                self.assertEqual(opts["Active"], "1")
                self.assertEqual(opts["AlwaysOnTop"], "-2")

    def test_right_column_anchored_to_screen_edge(self):
        lay = layout()
        self.assertEqual((lay["Dotfield\\Stats"]["WindowX"], lay["Dotfield\\Stats"]["AnchorX"]), ("40R", "100%"))
        self.assertEqual(lay["Dotfield\\Weather"]["WindowX"], "440R")

    def test_layout_has_only_ini_files(self):
        # The installer copies only .ini files from Layouts\<name>\.
        files = [p.name for p in LAYOUT.parent.iterdir()]
        self.assertEqual(files, ["Rainmeter.ini"])


class RmskinIniTests(unittest.TestCase):
    def test_options(self):
        opts = dict(read_ini(PACKAGE / "RMSKIN.ini")[0][1])
        self.assertEqual(read_ini(PACKAGE / "RMSKIN.ini")[0][0], "rmskin")
        self.assertEqual(opts["Name"], "Dotfield")
        self.assertEqual(opts["LoadType"], "Layout")
        self.assertEqual(opts["Load"], "Dotfield")
        self.assertEqual(opts["VariableFiles"], "Dotfield\\@Resources\\Settings.inc")
        self.assertEqual(opts["MinimumRainmeter"], "4.5.0")


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.data = RELEASE.read_bytes()

    def test_footer(self):
        size, flags, key = struct.unpack("<qB7s", self.data[-16:])
        self.assertEqual(key, b"RMSKIN\0")
        self.assertEqual(flags, 0)
        self.assertEqual(size, len(self.data) - 16)

    def test_zip_matches_package_tree(self):
        with zipfile.ZipFile(RELEASE) as z:
            names = z.namelist()
            expected = sorted(p.relative_to(PACKAGE).as_posix() for p in PACKAGE.rglob("*") if p.is_file())
            self.assertEqual(sorted(names), expected)
            for name in names:
                with self.subTest(file=name):
                    self.assertEqual(z.read(name), (PACKAGE / name).read_bytes(), "release is stale: run build.py")

    def test_rmskin_ini_at_root_and_no_folder_entries(self):
        with zipfile.ZipFile(RELEASE) as z:
            self.assertIn("RMSKIN.ini", z.namelist())
            self.assertFalse([n for n in z.namelist() if n.endswith("/")])

    def test_fonts_folder_only_ttf_in_release(self):
        with zipfile.ZipFile(RELEASE) as z:
            fonts = [n for n in z.namelist() if n.startswith("Skins/Dotfield/@Resources/Fonts/")]
            self.assertTrue(fonts)
            self.assertTrue(all(n.endswith(".ttf") for n in fonts), fonts)


if __name__ == "__main__":
    unittest.main()
