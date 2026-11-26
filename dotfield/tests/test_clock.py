import unittest

import paths  # noqa: F401
from paths import SKINS
from rmcalc import calc, substitute
from rmini import Skin


def clock():
    return Skin(SKINS / "Clock" / "Clock.ini")


def greeting(skin: Skin, hour: int) -> str:
    value = calc(skin.get("MeasureGreeting", "Formula"), {"MeasureHour": hour})
    regexp = skin.get("MeasureGreeting", "RegExpSubstitute") == "1"
    return substitute(f"{value:.0f}", skin.get("MeasureGreeting", "Substitute"), regexp)


class GreetingTests(unittest.TestCase):
    def test_greeting_by_hour(self):
        skin = clock()
        expected = {
            0: "Good night,", 4: "Good night,", 5: "Good morning,", 11: "Good morning,",
            12: "Good afternoon,", 17: "Good afternoon,", 18: "Good evening,", 23: "Good evening,",
        }
        for hour, text in expected.items():
            with self.subTest(hour=hour):
                self.assertEqual(greeting(skin, hour), text)

    def test_hour_measure_has_numeric_hour(self):
        # Time measures with Format get their number from the formatted text (wcstod).
        self.assertEqual(clock().get("MeasureHour", "Format"), "%#H")


class ClockTextTests(unittest.TestCase):
    def test_time_uses_setting(self):
        self.assertEqual(clock().get("MeasureTime", "Format", resolve=False), "#TimeFormat#")

    def test_date_line(self):
        skin = clock()
        self.assertEqual(skin.get("MeasureDay", "Format"), "%A")
        self.assertEqual(skin.get("MeasureDate", "Format"), "%#d %B")
        self.assertEqual(skin.get("MeasureWeek", "Format"), "%V")
        self.assertEqual(skin.get("MeterDate", "Text"), "%1  [\\x00B7]  %2  [\\x00B7]  WEEK %3")

    def test_name_line_uses_setting(self):
        self.assertEqual(clock().get("MeterName", "Text", resolve=False), "#UserName#.")


if __name__ == "__main__":
    unittest.main()
