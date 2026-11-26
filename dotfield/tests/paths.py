from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "package"
SKINS = PACKAGE / "Skins" / "Dotfield"
RESOURCES = SKINS / "@Resources"
FONTS = RESOURCES / "Fonts"
IMAGES = RESOURCES / "Images"
LICENSES = RESOURCES / "Licenses"
LAYOUT = PACKAGE / "Layouts" / "Dotfield" / "Rainmeter.ini"
RELEASE = ROOT / "release" / "Dotfield_1.0.rmskin"
