"""Dotfield-Setup.exe: static checks, then real runs under Wine with fake PowerShell/Rainmeter.

Needs: makensis-built release/Dotfield-Setup-1.0.exe, wine, xvfb-run, go.
"""
import getpass
import os
import re
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

import paths  # noqa: F401
from paths import LAYOUT, PACKAGE, ROOT, SKINS

INSTALLER = ROOT / "installer"
NSI = INSTALLER / "Dotfield.nsi"
PS1 = INSTALLER / "get-rainmeter.ps1"
SETUP = ROOT / "release" / "Dotfield-Setup-1.0.exe"
UNINSTALL_KEY = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Dotfield"


class StaticTests(unittest.TestCase):
    def test_user_level_64bit_install_into_localappdata(self):
        nsi = NSI.read_text()
        self.assertIn("RequestExecutionLevel user", nsi)
        self.assertIn('InstallDir "$LOCALAPPDATA\\Dotfield"', nsi)
        self.assertIn("Target amd64-unicode", nsi)

    def test_setup_is_64bit_windows_exe(self):
        data = SETUP.read_bytes()
        self.assertEqual(data[:2], b"MZ")
        pe = int.from_bytes(data[0x3C:0x40], "little")
        self.assertEqual(data[pe:pe + 4], b"PE\0\0")
        self.assertEqual(int.from_bytes(data[pe + 4:pe + 6], "little"), 0x8664)

    def test_downloader_uses_latest_release_over_tls12(self):
        ps1 = PS1.read_text()
        self.assertIn("https://api.github.com/repos/rainmeter/rainmeter/releases/latest", ps1)
        self.assertIn("[Net.SecurityProtocolType]::Tls12", ps1)

    def test_downloader_requires_valid_signature(self):
        ps1 = PS1.read_text()
        self.assertIn("Get-AuthenticodeSignature", ps1)
        self.assertIn("-ne 'Valid'", ps1)

    def test_asset_pattern_picks_stable_installer_only(self):
        pattern = re.search(r"-match '([^']+)'", PS1.read_text()).group(1)
        self.assertRegex("Rainmeter-4.5.18.exe", pattern)
        self.assertNotRegex("Rainmeter-4.5.18.3727-prerelease.exe", pattern)
        self.assertNotRegex("Rainmeter-4.5.18.zip", pattern)


# ---------------------------------------------------------------- Wine end-to-end

TEMPLATE = None  # booted Wine prefix, copied per test class
FAKE = None      # fake.exe built from tests/fakes/fake.go
USER = getpass.getuser()


def setUpModule():
    global TEMPLATE, FAKE
    work = Path(tempfile.mkdtemp(prefix="dotfield-wine-"))
    FAKE = work / "fake.exe"
    subprocess.run(["go", "build", "-o", str(FAKE), str(Path(__file__).parent / "fakes" / "fake.go")],
                   env={**os.environ, "GOOS": "windows", "GOARCH": "amd64", "CGO_ENABLED": "0"},
                   check=True, cwd=work)
    TEMPLATE = work / "template"
    wine(TEMPLATE, "wineboot", "--init")


def tearDownModule():
    shutil.rmtree(TEMPLATE.parent, ignore_errors=True)


def wine_env(prefix: Path, extra_env=None) -> dict:
    # A clean environment: Wine 9 aborts at start-up ("free(): invalid pointer") with this
    # sandbox's full environment.
    return {"HOME": os.environ["HOME"], "PATH": "/usr/bin:/bin", "WINEPREFIX": str(prefix),
            "WINEDEBUG": "-all", "WINEDLLOVERRIDES": "mscoree=;mshtml=", **(extra_env or {})}


def wine(prefix: Path, *cmd, extra_env=None) -> int:
    env = wine_env(prefix, extra_env)
    result = subprocess.run(["xvfb-run", "-a", "wine", *cmd], env=env, timeout=600,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    subprocess.run(["wineserver", "-w"], env=env, timeout=600)
    return result.returncode


def new_prefix() -> Path:
    prefix = Path(tempfile.mkdtemp(prefix="dotfield-prefix-")) / "p"
    shutil.copytree(TEMPLATE, prefix, symlinks=True)
    for system in ("system32", "syswow64"):
        target = prefix / "drive_c" / "windows" / system / "WindowsPowerShell" / "v1.0"
        target.mkdir(parents=True, exist_ok=True)
        shutil.copy(FAKE, target / "powershell.exe")
    return prefix


def user_dir(prefix: Path) -> Path:
    return prefix / "drive_c" / "users" / USER


def install_dir(prefix: Path) -> Path:
    return user_dir(prefix) / "AppData" / "Local" / "Dotfield"


def programs(prefix: Path) -> Path:
    return user_dir(prefix) / "AppData" / "Roaming" / "Microsoft" / "Windows" / "Start Menu" / "Programs"


def startup(prefix: Path) -> Path:
    """The Startup folder; Wine spells it "StartUp" and Linux paths are case-sensitive."""
    return next(d for d in programs(prefix).iterdir() if d.name.lower() == "startup")


def reg_query(prefix: Path, key: str) -> str:
    out = subprocess.run(["wine", "reg", "query", key], env=wine_env(prefix), stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT, timeout=120)
    return out.stdout.decode(errors="replace") if out.returncode == 0 else ""


class FreshInstallTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prefix = new_prefix()
        cls.code = wine(cls.prefix, str(SETUP), "/S")
        cls.rm = install_dir(cls.prefix) / "Rainmeter"

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.prefix.parent, ignore_errors=True)

    def test_exit_code_zero(self):
        self.assertEqual(self.code, 0)

    def test_rainmeter_installed_portable_and_silent(self):
        args = (self.rm / "setup-args.txt").read_text()
        self.assertEqual(args, f"/S /PORTABLE=1 /RESTART=0 /D=C:\\users\\{USER}\\AppData\\Local\\Dotfield\\Rainmeter")

    def test_dotfield_layout_is_rainmeter_settings(self):
        self.assertEqual((self.rm / "Rainmeter.ini").read_bytes(), LAYOUT.read_bytes())

    def test_skins_and_layout_copied(self):
        for src in (PACKAGE / "Skins").rglob("*"):
            if src.is_file():
                rel = src.relative_to(PACKAGE / "Skins")
                with self.subTest(file=str(rel)):
                    self.assertEqual((self.rm / "Skins" / rel).read_bytes(), src.read_bytes())
        self.assertEqual((self.rm / "Layouts" / "Dotfield" / "Rainmeter.ini").read_bytes(), LAYOUT.read_bytes())

    def test_shortcuts(self):
        self.assertTrue((startup(self.prefix) / "Dotfield.lnk").is_file())
        self.assertTrue((programs(self.prefix) / "Dotfield.lnk").is_file())
        self.assertTrue((programs(self.prefix) / "Dotfield settings.lnk").is_file())

    def test_apps_and_features_entry(self):
        entry = reg_query(self.prefix, UNINSTALL_KEY)
        self.assertIn("Dotfield", entry)
        self.assertIn("Uninstall.exe", entry)
        self.assertTrue((install_dir(self.prefix) / "Uninstall.exe").is_file())

    def test_dotfield_started(self):
        self.assertTrue((self.rm / "launched.txt").is_file())


class ReinstallTests(unittest.TestCase):
    def test_reinstall_keeps_user_settings_and_positions(self):
        prefix = new_prefix()
        try:
            self.assertEqual(wine(prefix, str(SETUP), "/S"), 0)
            rm = install_dir(prefix) / "Rainmeter"
            settings = rm / "Skins" / "Dotfield" / "@Resources" / "Settings.inc"
            settings.write_text(settings.read_text().replace("UserName=friend", "UserName=Sam"))
            (rm / "Rainmeter.ini").write_text("[Dotfield\\Clock]\nActive=1\nWindowX=999\n")
            (rm / "Skins" / "Dotfield" / "Clock" / "Clock.ini").unlink()

            self.assertEqual(wine(prefix, str(SETUP), "/S"), 0)

            self.assertIn("UserName=Sam", settings.read_text())
            self.assertIn("WindowX=999", (rm / "Rainmeter.ini").read_text())
            self.assertEqual((rm / "Skins" / "Dotfield" / "Clock" / "Clock.ini").read_bytes(),
                             (SKINS / "Clock" / "Clock.ini").read_bytes())
        finally:
            shutil.rmtree(prefix.parent, ignore_errors=True)


class FailureTests(unittest.TestCase):
    def test_failed_download_aborts_and_leaves_nothing(self):
        prefix = new_prefix()
        try:
            code = wine(prefix, str(SETUP), "/S", extra_env={"DOTFIELD_FAKE_DOWNLOAD": "fail"})
            self.assertNotEqual(code, 0)
            self.assertFalse(install_dir(prefix).exists())
            self.assertFalse((startup(prefix) / "Dotfield.lnk").exists())
        finally:
            shutil.rmtree(prefix.parent, ignore_errors=True)

    def test_system_wide_rainmeter_blocks_install(self):
        prefix = new_prefix()
        try:
            self.assertEqual(wine(prefix, "reg", "add", r"HKLM\SOFTWARE\Rainmeter", "/ve", "/d",
                                  r"C:\Program Files\Rainmeter", "/f"), 0)
            self.assertNotEqual(wine(prefix, str(SETUP), "/S"), 0)
            self.assertFalse(install_dir(prefix).exists())
        finally:
            shutil.rmtree(prefix.parent, ignore_errors=True)


class UninstallTests(unittest.TestCase):
    def test_uninstall_removes_everything(self):
        prefix = new_prefix()
        try:
            self.assertEqual(wine(prefix, str(SETUP), "/S"), 0)
            uninstaller = install_dir(prefix) / "Uninstall.exe"
            wine(prefix, str(uninstaller), "/S")
            deadline = time.time() + 60
            while install_dir(prefix).exists() and time.time() < deadline:
                time.sleep(1)
            self.assertFalse(install_dir(prefix).exists())
            for link in (startup(prefix) / "Dotfield.lnk", programs(prefix) / "Dotfield.lnk",
                         programs(prefix) / "Dotfield settings.lnk"):
                with self.subTest(link=link.name):
                    self.assertFalse(link.exists())
            self.assertEqual(reg_query(prefix, UNINSTALL_KEY), "")
        finally:
            shutil.rmtree(prefix.parent, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
