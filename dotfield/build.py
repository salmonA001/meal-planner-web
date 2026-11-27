"""Build release/Dotfield_1.0.rmskin from package/ and release/Dotfield-Setup-1.0.exe (needs makensis).

An .rmskin is a zip with RMSKIN.ini at its root, followed by a 16-byte footer:
int64 zip size, uint8 flags, "RMSKIN\\0" (Rainmeter DialogPackage.cpp / DialogInstall.h).
"""
import io
import struct
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PACKAGE = ROOT / "package"
OUT = ROOT / "release" / "Dotfield_1.0.rmskin"
FIXED_TIME = (2026, 1, 1, 0, 0, 0)  # reproducible output


def build_rmskin() -> Path:
    files = sorted(p for p in PACKAGE.rglob("*") if p.is_file())
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as z:
        for path in files:
            info = zipfile.ZipInfo(path.relative_to(PACKAGE).as_posix(), FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, path.read_bytes())
    data = buffer.getvalue()
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_bytes(data + struct.pack("<qB7s", len(data), 0, b"RMSKIN\0"))
    return OUT


def build_installer() -> Path:
    subprocess.run(["makensis", "-V2", str(ROOT / "installer" / "Dotfield.nsi")], check=True)
    return ROOT / "release" / "Dotfield-Setup-1.0.exe"


if __name__ == "__main__":
    print(build_rmskin())
    print(build_installer())
