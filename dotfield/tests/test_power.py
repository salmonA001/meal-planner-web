import unittest

import lint
import paths  # noqa: F401
from paths import RESOURCES, SKINS
from rmini import Skin

OPTIONS = {
    "MeterLock": ("Lock", '"rundll32.exe" user32.dll,LockWorkStation'),
    "MeterSleep": ("Sleep", '"powershell.exe" -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "#@#Scripts\\Sleep.ps1"'),
    "MeterShutdown": ("Shut down", '"shutdown.exe" /s /t 0'),
    "MeterReboot": ("Reboot", '"shutdown.exe" /r /t 0'),
    "MeterLogout": ("Log out", '"shutdown.exe" /l'),
}


def power():
    return Skin(SKINS / "Power" / "Power.ini")


class OptionTests(unittest.TestCase):
    def test_options_run_command_then_close(self):
        skin = power()
        for meter, (label, command) in OPTIONS.items():
            with self.subTest(meter=meter):
                self.assertEqual(skin.get(meter, "Text"), label)
                groups = lint.split_action(skin.get(meter, "LeftMouseUpAction", resolve=False))
                self.assertEqual(groups, [command, "!DeactivateConfig"])

    def test_options_highlight_on_hover(self):
        skin = power()
        for meter in OPTIONS:
            with self.subTest(meter=meter):
                self.assertIn("StylePowerOption", skin.styles(meter))
        over = skin.get("StylePowerOption", "MouseOverAction", resolve=False)
        leave = skin.get("StylePowerOption", "MouseLeaveAction", resolve=False)
        self.assertIn('FontColor "#ColorText#"', over)
        self.assertIn("[!ShowMeter MeterSelect]", over)
        self.assertIn('FontColor "#ColorMuted#"', leave)
        self.assertIn("[!HideMeter MeterSelect]", leave)
        self.assertEqual(skin.get("MeterSelect", "Hidden"), "1")

    def test_sleep_script_suspends(self):
        script = (RESOURCES / "Scripts" / "Sleep.ps1").read_text()
        self.assertIn("SetSuspendState", script)
        self.assertIn("[System.Windows.Forms.PowerState]::Suspend", script)


class OverlayTests(unittest.TestCase):
    def test_backdrop_covers_screen_and_click_cancels(self):
        skin = power()
        shape = skin.get("MeterBackdrop", "Shape", resolve=False)
        self.assertTrue(shape.startswith("Rectangle 0,0,#SCREENAREAWIDTH#,#SCREENAREAHEIGHT#"))
        self.assertEqual(skin.get("MeterBackdrop", "LeftMouseUpAction"), "[!DeactivateConfig]")
        self.assertEqual(skin.get("MeterCancel", "LeftMouseUpAction"), "[!DeactivateConfig]")

    def test_opens_topmost_at_screen_origin(self):
        self.assertEqual(power().get("Rainmeter", "OnRefreshAction", resolve=False),
                         "[!Move #SCREENAREAX# #SCREENAREAY#][!ZPos 2][!Draggable 0]")


class UptimeTests(unittest.TestCase):
    def test_uptime_hours_minutes(self):
        skin = power()
        self.assertEqual(skin.get("MeasureUptime", "Measure"), "Uptime")
        self.assertEqual(skin.get("MeasureUptime", "Format"), "%3!02i!:%2!02i!")
        self.assertEqual(skin.get("MeasureUptime", "AddDaysToHours"), "1")


if __name__ == "__main__":
    unittest.main()
