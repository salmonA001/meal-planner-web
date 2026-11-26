# Dotfield

A dot-matrix desktop for Windows, inspired by Nothing OS: big dotted clock, black and white with one red accent, dotted rings. Built as [Rainmeter](https://www.rainmeter.net) skins.

![Dotfield desktop](preview/desktop.png)

![Dotfield power menu](preview/power-menu.png)

*Previews are rendered from the skin files on Linux, where the Windows icon font is missing — the dock icons show as squares here and as folder / globe / terminal / gear / power icons on Windows.*

## Install

1. Install **Rainmeter 4.5 or newer** from rainmeter.net.
2. Download [`release/Dotfield_1.0.rmskin`](release/Dotfield_1.0.rmskin), double-click it, press **Install**.

Installing loads the Dotfield layout, which replaces the Rainmeter skins you have open now. Rainmeter saves your previous layout: bring it back from **Rainmeter → Manage → Layouts → @Backup**. On first load Dotfield also sets its black dot wallpaper (once — change it any time).

## Settings

Edit `Documents\Rainmeter\Skins\Dotfield\@Resources\Settings.inc` in Notepad (or right-click a Dotfield skin → **Edit skin** and open the file next to it), save, then click the red dot at the top of the dock to refresh.

| Setting | What it does | Default |
|---|---|---|
| `UserName` | Name under the greeting | `friend` |
| `Latitude`, `Longitude` | Weather location, decimal degrees | London |
| `TempUnit` | `celsius` or `fahrenheit` | `celsius` |
| `TimeFormat` | `%H:%M` (24-hour) or `%#I:%M` (12-hour) | `%H:%M` |
| `HomePage` | Dock browser button | `https://www.google.com` |
| `Terminal` | Dock terminal button (`cmd.exe` if you don't have Windows Terminal) | `wt.exe` |
| `WallpaperApplied` | Set to `0` to apply the Dotfield wallpaper again | `1` after first run |

Reinstalling a newer `.rmskin` keeps these values.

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
pip install fonttools pillow
python3 tools/make_assets.py                 # fonts, wallpaper, dot grid
python3 build.py                             # release/Dotfield_1.0.rmskin
python3 -m unittest discover -s tests        # lint + logic + package checks
python3 tools/preview.py --desktop preview/desktop.png
python3 tools/preview.py --power preview/power-menu.png
```

## Credits

Fonts: [Doto](https://github.com/oliverlalan/Doto) (round-dot instance, renamed "Dotfield Dot") and [Space Mono](https://github.com/googlefonts/spacemono), both SIL Open Font License — see `@Resources/Licenses`.
