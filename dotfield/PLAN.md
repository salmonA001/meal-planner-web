# Dotfield Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `dist/Dotfield_1.0.rmskin`, a Rainmeter package that installs a Nothing-OS-style dot-matrix desktop on Windows.

**Architecture:** Five Rainmeter skins (Clock, Weather, Stats, Dock, Power) under one root config `Dotfield`, sharing `@Resources/Style.inc` + `@Resources/Settings.inc`. A layout places them. `build.py` zips `package/` and appends the 16-byte RMSKIN footer. A Python test suite lints the INI files against Rainmeter's rules (verified in Rainmeter 4.5.18 source) and checks the package; `tools/preview.py` renders the skins to PNG with sample values for visual checks.

**Tech Stack:** Rainmeter 4.5 INI skins (built-in measures only), Python 3 stdlib + fontTools + Pillow for tooling/tests.

**Spec:** `dotfield/DESIGN.md`

## Global Constraints

- All `.ini`/`.inc` files are pure ASCII; non-ASCII chars use Rainmeter char refs `[\xNNNN]`.
- Fonts: family names exactly `Dotfield Dot` and `Space Mono`; icon font `Segoe MDL2 Assets`. Only `.ttf` files inside `@Resources/Fonts` (Rainmeter tries to load every file there).
- Palette: bg `0,0,0`, text `255,255,255`, muted `138,138,138`, card `20,20,20`, accent `215,25,33`.
- Settings live only in `@Resources/Settings.inc`: `UserName`, `Latitude`, `Longitude`, `TempUnit`, `TimeFormat`, `HomePage`, `Terminal`, `WallpaperApplied`.
- RMSKIN footer: `<int64 zip_size><uint8 flags=0><"RMSKIN\0">` (16 bytes); `RMSKIN.ini` at zip root, section `[rmskin]`, `LoadType=Layout`, `Load=Dotfield`.
- Layout files: only `.ini` inside `Layouts/Dotfield/` is installed (so wallpaper is applied via `!SetWallpaper`, once).

## Review Focus

- Weather offline / API down: weather skin shows `--` and keeps working; no error spam that breaks other skins.
- Power menu misclick: overlay closes on click outside options; options act only on click.
- Different screen sizes: right-side skins anchored to the right edge (`WindowX=40R`, `AnchorX=100%`), dock height from `#WORKAREAHEIGHT#`.
- Desktop PC without battery: no battery measure used anywhere.
- First run sets wallpaper exactly once (`WallpaperApplied` written to 1).

---

### Task 1: Assets (fonts, images, licenses)

**Files:** Create `tools/make_assets.py`, outputs into `package/Skins/Dotfield/@Resources/{Fonts,Images,Licenses}`. Test `tests/test_assets.py`.

- [ ] Test: `DotfieldDot-Regular.ttf` has name ID 1 == `Dotfield Dot`, no `fvar`; has glyphs for `0-9 : A-Z`. `SpaceMono-Regular.ttf`/`SpaceMono-Bold.ttf` family `Space Mono`. Fonts dir contains only `.ttf`. `Images/Wallpaper.png` is 2560x1440, `Images/DotGrid.png` exists. Licenses dir has `OFL-Doto.txt`, `OFL-SpaceMono.txt`.
- [ ] Implement `make_assets.py`: instance Doto at `ROND=100`, weight picked by preview; rename; write halftone wallpaper (black, dot radius growing toward bottom-right quarter circle) and dot-grid texture.
- [ ] Run tests, commit.

### Task 2: Shared includes, lint suite, preview renderer

**Files:** `package/Skins/Dotfield/@Resources/{Style.inc,Settings.inc}`, `tests/rmini.py` (INI loader: includes, variables, styles), `tests/test_skins.py`, `tools/preview.py`.

- [ ] Lint tests (run over every skin): ASCII-only; includes Settings+Style; `[Rainmeter]` + `[Metadata]`; every `MeterStyle`, `MeasureName*`, `[Section]` ref and `#Var#` resolves (built-ins: `@`, `CURRENTSECTION`, `CURRENTCONFIG`, `WORKAREA*`, `SCREENAREA*`); every `FontFace` in the allowed set; every `Shape*` starts with `Rectangle|Ellipse|Arc|Line`; every bang in actions is in the allowed list and brackets balance.
- [ ] `preview.py <skin.ini> <out.png>` renders String/Shape/Image meters with stub measure values; `preview.py --desktop out.png` composes all active skins at layout positions on the wallpaper (1920x1080).
- [ ] Commit.

### Task 3: Clock skin (`Clock/Clock.ini`)

- [ ] Measures: `MeasureTime` (Format `#TimeFormat#`), `MeasureDay` (`%A`), `MeasureDate` (`%#d %B`), `MeasureWeek` (`%V`), `MeasureHour` (`%#H`), `MeasureGreeting` (Calc → 0..3, RegExp substitute to `Good night,|Good morning,|Good afternoon,|Good evening,`; boundaries 5/12/18).
- [ ] Meters: dot time, date label `%1 [\x00B7] %2 [\x00B7] WEEK %3` uppercase, greeting + `#UserName#.` in muted.
- [ ] Test: greeting mapping table (hours 0,4,5,11,12,17,18,23) via Python re-implementation of Formula+Substitute parsed from the INI. Lint passes. Preview looks right. Commit.

### Task 4: Weather skin (`Weather/Weather.ini`)

- [ ] WebParser to Open-Meteo (`current=temperature_2m,weather_code`, `daily=temperature_2m_max,temperature_2m_min`, `forecast_days=1`, `timezone=auto`, `temperature_unit=#TempUnit#`), `UpdateRate=900`. Child measures temp/code/max/min. Code→word via RegExp `Substitute`.
- [ ] Meters: card circle, dotted ring, temp `13[\x00B0]`, condition word, `H 14 L 6`.
- [ ] Tests: the skin's RegExp (PCRE `(?siU)` converted) parses `tests/fixtures/open-meteo.json` into `13.2, 3, 14.1, 6.0`; substitute maps 0/2/3/45/61/71/95 to `CLEAR/PARTLY CLOUDY/CLOUDY/FOG/RAIN/SNOW/STORM`. Commit.

### Task 5: Stats skin (`Stats/Stats.ini`)

- [ ] Measures: `MeasureCPU` (CPU), `MeasureRAM` + `MeasureRAMTotal` (PhysicalMemory), `MeasureDisk` + `MeasureDiskTotal` (FreeDiskSpace C:, InvertMeasure), `MeasureNetIn`/`MeasureNetOut`; Calc fractions clamped to `[0, 0.999]`.
- [ ] Meters: card, three dotted progress rings (dim full ring + bright Arc to `(cx + r*Sin(2*PI*f), cy - r*Cos(2*PI*f))`, large-arc flag when f > 0.5), values, labels, CPU line graph over dot grid, net down/up.
- [ ] Test: arc endpoint math helper from INI formula at f = 0.25/0.5/0.75. Commit.

### Task 6: Dock skin (`Dock/Dock.ini`)

- [ ] Height `(#WORKAREAHEIGHT# - 24)`, width 52. Mini clock (HH / MM), launchers (Segoe MDL2: Explorer `E8B7`, browser `E774`, terminal `E756`, settings `E713`), power dot (`!ActivateConfig "Dotfield\Power" "Power.ini"`). Hover → white.
- [ ] First-run wallpaper: Calc on `#WallpaperApplied#`, `IfCondition` → `!SetWallpaper "#@#Images\Wallpaper.png" Fill` + `!WriteKeyValue Variables WallpaperApplied 1 "#@#Settings.inc"`.
- [ ] Commit.

### Task 7: Power skin (`Power/Power.ini`)

- [ ] Full-screen backdrop (`#SCREENAREAWIDTH#` x `#SCREENAREAHEIGHT#`, black 92%), click → `!DeactivateConfig`. `OnRefreshAction` moves to `#SCREENAREAX#,#SCREENAREAY#` and `!ZPos 2`.
- [ ] Options (dot font, muted; hover white + red dot): LOCK `rundll32.exe user32.dll,LockWorkStation`; SLEEP `powershell ... -File "#@#Scripts\Sleep.ps1"`; SHUT DOWN `shutdown.exe /s /t 0`; REBOOT `shutdown.exe /r /t 0`; LOG OUT `shutdown.exe /l`.
- [ ] Uptime ring (Uptime measure, `AddDaysToHours=1`, `Format=%3!02i!:%2!02i!`), hint line.
- [ ] Commit.

### Task 8: Layout, package, docs

- [ ] `Layouts/Dotfield/Rainmeter.ini`: Dock `12,12`; Clock `120,15%`; Weather/Stats `WindowX=40R AnchorX=100%`, Y `120` / `300`; Power `Active=0`. `RMSKIN.ini`.
- [ ] `build.py` → `dist/Dotfield_1.0.rmskin`. Package tests per Global Constraints.
- [ ] `README.md`: install, settings, uninstall. Desktop preview PNG. Commit, push, send `.rmskin` + preview.

---

## Installer addendum

### Task 9: `installer/` + Wine end-to-end tests

**Files:** Create `installer/Dotfield.nsi`, `installer/get-rainmeter.ps1`, `tests/fakes/fake.go`, `tests/test_installer.py`. Modify `build.py` (also run `makensis`), `README.md`.

- [ ] Tests first: static (exec level, install dir, Rainmeter args, signature check, asset regex) and Wine e2e (fresh install layout + args + shortcuts + registry + launch; reinstall keeps `Settings.inc`; failed download aborts and leaves no folder; system Rainmeter aborts; uninstall removes everything).
- [ ] Implement NSIS script + PowerShell downloader; build `release/Dotfield-Setup-1.0.exe`.
- [ ] Full suite green, commit, push, send exe.
