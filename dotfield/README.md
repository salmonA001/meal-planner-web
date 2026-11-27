# Dotfield

A dot-matrix desktop for Windows, inspired by Nothing OS: big dotted clock, black and white with one red accent, dotted rings. Built as [Rainmeter](https://www.rainmeter.net) skins.

![Dotfield desktop](preview/desktop.png)

![Dotfield power menu](preview/power-menu.png)

*Previews are rendered from the skin files on Linux, where the Windows icon font is missing — the dock icons show as squares here and as folder / globe / terminal / gear / power icons on Windows.*

## Install

**Easiest — one exe:** download [`release/Dotfield-Setup-1.0.exe`](release/Dotfield-Setup-1.0.exe) and double-click it.

- Windows shows "Windows protected your PC" because the exe isn't code-signed: click **More info → Run anyway**.
- It needs internet: it downloads the official Rainmeter (checking its digital signature) and installs everything into `%LOCALAPPDATA%\Dotfield`. No admin rights.
- Dotfield starts right away and at every sign-in. Start menu: **Dotfield** and **Dotfield settings**. Uninstall from **Settings → Apps**.
- Already use Rainmeter? Setup stops and asks you to use the `.rmskin` below instead (two Rainmeters can't run at once).

**Already have Rainmeter 4.5+:** download [`release/Dotfield_1.0.rmskin`](release/Dotfield_1.0.rmskin), double-click it, press **Install**. This loads the Dotfield layout, replacing the skins you have open; bring your old ones back from **Rainmeter → Manage → Layouts → @Backup**.

On first load Dotfield sets its black dot wallpaper (once — change it any time).

## Settings

Open **Start → Dotfield settings** (exe install) or `Documents\Rainmeter\Skins\Dotfield\@Resources\Settings.inc` (.rmskin install) in Notepad, save, then click the red dot at the top of the dock to refresh.

| Setting | What it does | Default |
|---|---|---|
| `UserName` | Name under the greeting | `friend` |
| `Latitude`, `Longitude` | Weather location, decimal degrees | London |
| `TempUnit` | `celsius` or `fahrenheit` | `celsius` |
| `TimeFormat` | `%H:%M` (24-hour) or `%#I:%M` (12-hour) | `%H:%M` |
| `HomePage` | Dock browser button | `https://www.google.com` |
| `Terminal` | Dock terminal button (`cmd.exe` if you don't have Windows Terminal) | `wt.exe` |
| `WallpaperApplied` | Set to `0` to apply the Dotfield wallpaper again | `1` after first run |

Reinstalling (exe or `.rmskin`) keeps these values.

## What's on screen

- **Clock** — dot-matrix time, date and week, greeting by time of day.
- **Weather** — temperature, condition, today's high/low from [Open-Meteo](https://open-meteo.com) (free, no key). Shows `--` while offline.
- **Stats** — CPU, RAM, C: disk as dotted rings; CPU graph; network down/up.
- **Dock** — mini clock; Files, Browser, Terminal, Settings; red power button.
- **Power menu** — LOCK, SLEEP, SHUT DOWN, REBOOT, LOG OUT and an uptime ring. Click an option to run it straight away (no second confirmation); click anywhere else or CANCEL to close.

The widgets live on the desktop layer, so **Win + D** shows them. Drag any of them to move it.

Not included: lock screen and control center (Windows doesn't let Rainmeter replace them) and a music player (needs a third-party plugin).

## Build from source

```bash
pip install fonttools pillow                 # plus: makensis (NSIS 3), and for tests wine, xvfb, go
python3 tools/make_assets.py                 # fonts, wallpaper, dot grid, installer art
python3 build.py                             # release/Dotfield_1.0.rmskin + release/Dotfield-Setup-1.0.exe
python3 -m unittest discover -s tests        # lint, logic, package, and Wine runs of the installer
python3 tools/preview.py --desktop preview/desktop.png
python3 tools/preview.py --power preview/power-menu.png
```

The installer tests run the real `Dotfield-Setup-1.0.exe` under Wine with a stand-in for PowerShell and Rainmeter (`tests/fakes/fake.go`), since the build machine can't download Rainmeter.

## Credits

Fonts: [Doto](https://github.com/oliverlalan/Doto) (round-dot instance, renamed "Dotfield Dot") and [Space Mono](https://github.com/googlefonts/spacemono), both SIL Open Font License — see `@Resources/Licenses`.
