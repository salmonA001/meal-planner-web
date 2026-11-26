import unittest

import paths  # noqa: F401
from paths import SKIN_FILES
from preview import BUILTINS, STUBS, place, render_skin
from rmini import Skin
from test_rmini import write_skin

STYLE = "[Variables]\nFontMono=Space Mono\n"


def fixture(body: str) -> Skin:
    root = write_skin({"@Resources/Style.inc": STYLE, "T/T.ini": "[Variables]\n@Include=#@#Style.inc\n\n" + body})
    return Skin(root / "T" / "T.ini")


class PlacementTests(unittest.TestCase):
    def test_R_offsets_from_previous_bottom(self):
        skin = fixture(
            "[A]\nMeter=Shape\nY=5\nShape=Rectangle 0,0,40,20 | StrokeWidth 0\n\n"
            "[B]\nMeter=Shape\nY=10R\nShape=Rectangle 0,0,40,20 | StrokeWidth 0\n"
        )
        placed = {p.name: p for p in place(skin, {}, BUILTINS)}
        self.assertEqual(placed["B"].y, 35)

    def test_r_offsets_from_previous_anchor(self):
        skin = fixture(
            "[A]\nMeter=String\nX=50\nW=20\nH=10\nStringAlign=Center\nFontFace=#FontMono#\nText=x\n\n"
            "[B]\nMeter=Shape\nX=5r\nShape=Rectangle 0,0,4,4 | StrokeWidth 0\n"
        )
        placed = {p.name: p for p in place(skin, {}, BUILTINS)}
        self.assertEqual(placed["A"].x, 40)   # drawn box shifted by alignment
        self.assertEqual(placed["B"].x, 55)   # relative to A's raw X (50)

    def test_center_center_alignment(self):
        skin = fixture("[A]\nMeter=String\nX=50\nY=50\nW=20\nH=10\nStringAlign=CenterCenter\nFontFace=#FontMono#\nText=x\n")
        a = place(skin, {}, BUILTINS)[0]
        self.assertEqual((a.x, a.y, a.w, a.h), (40, 45, 20, 10))

    def test_accurate_text_has_no_side_padding(self):
        # Canvas.cpp: the fontSize/6 side offset only applies when AccurateText=0.
        body = "[A]\nMeter=String\nFontFace=#FontMono#\nFontSize=30\nText=WW\n"
        gdi = place(fixture(body), {}, BUILTINS)[0]
        accurate = place(fixture("[Rainmeter]\nAccurateText=1\n\n" + body), {}, BUILTINS)[0]
        self.assertAlmostEqual(gdi.w - accurate.w, 2 * 40 / 6, places=3)

    def test_formula_position(self):
        skin = fixture("[A]\nMeter=Shape\nX=(10*3)\nShape=Rectangle 0,0,4,4 | StrokeWidth 0\n")
        self.assertEqual(place(skin, {}, BUILTINS)[0].x, 30)


class RenderTests(unittest.TestCase):
    def test_window_is_union_of_meters(self):
        skin = fixture("[A]\nMeter=Shape\nShape=Rectangle 0,0,100,50 | Fill Color 255,255,255,255 | StrokeWidth 0\n")
        img = render_skin(skin, {}, BUILTINS)
        self.assertEqual(img.size, (100, 50))
        self.assertEqual(img.getpixel((50, 25))[:3], (255, 255, 255))

    def test_shape_from_meter_style_is_drawn(self):
        skin = fixture(
            "[StyleBox]\nShape=Rectangle 0,0,40,40 | Fill Color 255,255,255,255 | StrokeWidth 0\n\n"
            "[A]\nMeter=Shape\nMeterStyle=StyleBox\nShape2=Rectangle 60,0,10,10 | StrokeWidth 0\n"
        )
        img = render_skin(skin, {}, BUILTINS)
        self.assertEqual(img.size, (70, 40))
        self.assertEqual(img.getpixel((20, 20))[:3], (255, 255, 255))

    def test_dotted_ring_draws_dots(self):
        skin = fixture(
            "[A]\nMeter=Shape\nShape=Ellipse 50,50,40 | Fill Color 0,0,0,0 | StrokeWidth 4 "
            "| Stroke Color 255,255,255,255 | StrokeDashes 0,3 | StrokeDashCap Round\n"
        )
        img = render_skin(skin, {}, BUILTINS)
        self.assertGreater(img.getpixel((50, 10))[3], 100)  # a dot at the top of the ring
        self.assertEqual(img.getpixel((50, 50))[3], 0)      # hollow centre

    def test_every_real_skin_renders(self):
        for path in SKIN_FILES:
            with self.subTest(skin=path.parent.name):
                img = render_skin(Skin(path), STUBS, BUILTINS)
                self.assertGreater(img.size[0], 10)
                self.assertIsNotNone(img.getbbox())


if __name__ == "__main__":
    unittest.main()
