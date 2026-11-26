import re
import unittest
from urllib.parse import parse_qs, urlparse

import paths  # noqa: F401
from paths import FIXTURES, SKINS
from rmcalc import calc, pcre_to_python, substitute
from rmini import Skin


def weather():
    return Skin(SKINS / "Weather" / "Weather.ini")


def parse(fixture: str):
    skin = weather()
    pattern = pcre_to_python(skin.get("MeasureWeather", "RegExp"))
    return re.search(pattern, (FIXTURES / fixture).read_text()).groups()


def condition(code: str) -> str:
    skin = weather()
    return substitute(code, skin.get("MeasureCondition", "Substitute"),
                      skin.get("MeasureCondition", "RegExpSubstitute") == "1")


class ParseTests(unittest.TestCase):
    def test_parses_current_and_daily(self):
        self.assertEqual(parse("open-meteo.json"), ("13.2", "3", "14.1", "6.0"))

    def test_parses_negative_temps_and_two_digit_code(self):
        self.assertEqual(parse("open-meteo-cold.json"), ("-3.4", "45", "-1.2", "-7.8"))

    def test_child_measures_point_at_capture_groups(self):
        skin = weather()
        for name, index in (("MeasureTemp", "1"), ("MeasureCondition", "2"),
                            ("MeasureHigh", "3"), ("MeasureLow", "4")):
            with self.subTest(measure=name):
                self.assertEqual(skin.get(name, "URL"), "[MeasureWeather]")
                self.assertEqual(skin.get(name, "StringIndex"), index)


class RequestTests(unittest.TestCase):
    def test_url_asks_for_what_the_regexp_reads(self):
        url = urlparse(weather().get("MeasureWeather", "URL"))
        q = parse_qs(url.query)
        self.assertEqual(url.netloc, "api.open-meteo.com")
        self.assertEqual(q["current"], ["temperature_2m,weather_code"])
        self.assertEqual(q["daily"], ["temperature_2m_max,temperature_2m_min"])
        self.assertEqual(q["forecast_days"], ["1"])
        self.assertEqual(q["latitude"], ["51.5072"])
        self.assertEqual(q["temperature_unit"], ["celsius"])

    def test_refreshes_every_15_minutes(self):
        skin = weather()
        update_ms = int(skin.get("Rainmeter", "Update"))
        self.assertEqual(int(skin.get("MeasureWeather", "UpdateRate")) * update_ms, 15 * 60 * 1000)


class ConditionTests(unittest.TestCase):
    def test_wmo_codes_to_words(self):
        expected = {"0": "CLEAR", "1": "PARTLY CLOUDY", "2": "PARTLY CLOUDY", "3": "CLOUDY",
                    "45": "FOG", "48": "FOG", "53": "DRIZZLE", "61": "RAIN", "82": "RAIN",
                    "71": "SNOW", "86": "SNOW", "95": "STORM", "99": "STORM", "": "--"}
        for code, word in expected.items():
            with self.subTest(code=code):
                self.assertEqual(condition(code), word)


class RoundingTests(unittest.TestCase):
    def test_temperatures_rounded_for_display(self):
        skin = weather()
        self.assertEqual(calc(skin.get("MeasureTempRound", "Formula"), {"MeasureTemp": 13.6}), 14)
        self.assertEqual(calc(skin.get("MeasureHighRound", "Formula"), {"MeasureHigh": -1.2}), -1)
        self.assertEqual(calc(skin.get("MeasureLowRound", "Formula"), {"MeasureLow": 6.0}), 6)


class OfflineTests(unittest.TestCase):
    def test_numbers_hidden_until_data_arrives(self):
        skin = weather()
        self.assertEqual(skin.get("MeterTemp", "Hidden"), "1")
        self.assertEqual(skin.get("MeterNoData", "Hidden"), None)

    def test_finish_shows_numbers_and_errors_hide_them(self):
        skin = weather()
        finish = skin.get("MeasureWeather", "FinishAction")
        self.assertIn("[!ShowMeterGroup WeatherData]", finish)
        self.assertIn("[!HideMeter MeterNoData]", finish)
        for key in ("OnConnectErrorAction", "OnRegExpErrorAction"):
            with self.subTest(action=key):
                action = skin.get("MeasureWeather", key)
                self.assertIn("[!HideMeterGroup WeatherData]", action)
                self.assertIn("[!ShowMeter MeterNoData]", action)


if __name__ == "__main__":
    unittest.main()
