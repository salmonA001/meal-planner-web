import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / "tools"
PACKAGE = ROOT / "package"
SKINS = PACKAGE / "Skins" / "Dotfield"
RESOURCES = SKINS / "@Resources"
FONTS = RESOURCES / "Fonts"
IMAGES = RESOURCES / "Images"
LICENSES = RESOURCES / "Licenses"
LAYOUT = PACKAGE / "Layouts" / "Dotfield" / "Rainmeter.ini"
RELEASE = ROOT / "release" / "Dotfield_1.0.rmskin"
FIXTURES = Path(__file__).resolve().parent / "fixtures"

SKIN_FILES = sorted(SKINS.glob("*/*.ini"))

sys.path.insert(0, str(TOOLS))
