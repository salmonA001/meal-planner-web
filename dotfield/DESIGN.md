# Dotfield — design

A Nothing-OS-inspired desktop for Windows, built as Rainmeter skins and shipped
as one double-click `.rmskin` installer. Own name and branding; inspired by the
dot-matrix look, not a copy of anyone's assets.

## Intent

The user saw a Linux "rice" (Hyprland + Quickshell) in the Nothing OS style and
wants the same feel on their Windows PC: dot-matrix type, black/white with one
red accent, dotted rings, halftone dot texture.

## Goals

- Clock skin: large dot-matrix `HH:MM`, date line (`SATURDAY · 24 OCTOBER · WEEK 43`),
  greeting `Good morning/afternoon/evening,` + user name.
- Weather skin: dotted ring with current temperature and condition (Open-Meteo, no key).
- Stats skin: CPU %, RAM used, disk %, network down/up, dotted rings + small CPU graph.
- Dock skin: vertical bar on the left — mini clock, launchers (Explorer, browser,
  terminal, Settings), red power dot.
- Power menu skin: full-screen overlay, dot-matrix LOCK / SLEEP / SHUT DOWN /
  REBOOT / LOG OUT that run the real commands, uptime ring, click-away or CANCEL
  closes (Rainmeter has no built-in key input, so no Esc).
- Black dot-halftone wallpaper.
- One `.rmskin` that installs fonts, skins and a layout that places everything.
  The dock applies the wallpaper once on first load (the installer copies only
  `.ini` files from a layout, so a layout wallpaper would not ship).

## Non-goals

- Lock screen, control center, wallpaper picker (Windows doesn't allow replacing
  these from Rainmeter).
- Music player (needs a third-party plugin). Can be added later.
- Any change to the meal planner app.

## Constraints

- Rainmeter 4.5+ on Windows 10/11. Built-in measures/plugins only.
- Can't run Rainmeter in the build container: verify by INI linting, by checking
  the `.rmskin` format, and by rendering a preview image of the layout.
- Fonts bundled in `@Resources\Fonts` (Rainmeter auto-loads them):
  Doto (OFL, static round-dot instance renamed "Dotfield Dot") and Space Mono (OFL).
- Dock icons use Segoe MDL2 Assets (ships with Windows 10/11).
- User settings (name, latitude, longitude, units) live in one file:
  `@Resources\Settings.inc`.

## Approaches considered

1. Web desktop — runs anywhere, testable here; not a real desktop.
2. Linux Quickshell config — real shell, but needs Linux + Hyprland.
3. **Windows Rainmeter skins (picked by user)** — real widgets on their actual
   desktop; can't replace lock screen / power UI of Windows itself.

## Decided

- Name: Dotfield. Palette: `#000000` bg, `#FFFFFF` text, `#8A8A8A` muted,
  `#1A1A1A` cards, `#D71921` accent.
- Source lives in `dotfield/` in this repo; the built `.rmskin` is delivered to the user.

## Left to the builder

- Exact pixel sizes/positions, ring geometry, graph style.
- Weather code → condition word mapping.
