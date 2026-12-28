<p align="center"><img src="docs/hero.png" alt="Beamlore, a launcher for BeamNG.drive" /></p>

**Pick a profile. Hit launch. Only those mods load.**

## Start

1. [Download Beamlore](https://github.com/beamlore/desktop-app/releases/latest/download/Beamlore-Installer.exe) and press **Install**
2. Drop your mod zips into the window
3. Press **Launch BeamNG**

The game is found through Steam. If not, Beamlore asks once.
Updates load by themselves. Press **Restart to update** when it shows up.

## What it does

- **Profiles**: one set of mods for rally, another for drifting
- **Conflicts**: shows which mods change the same files
- **Finds mods**: in Downloads and loose ones in the game folder
- **Servers**: search BeamMP, press Join. Beamlore installs BeamMP for you
- **Share**: one file holds a profile and its mods
- **VR**: one switch next to the launch button, in single player and on servers
- **Discord**: your profile shows car, map, server and crashes
- **Log**: BeamNG errors, readable
- **The car**: click it, it dents

<p align="center"><img src="docs/mods.png" alt="The mod list" width="820" /></p>

## In the game

Beamlore also drives along:

- **Rewind**: crashed? One key and you are back before it, repaired and at full speed
- **Crash**: time slows down, you see speed, g and your record
- **Menu**: your mod cars, time of day, slow motion

Everything works in freeroam. On servers and in career it stays out of the way.

<p align="center"><img src="docs/crash.jpg" alt="A crash with speed and g shown by Beamlore" width="820" /></p>

## Keys

| | |
| --- | --- |
| `Backspace` | Rewind, in the game |
| `F6` | Beamlore menu, in the game |
| `Ctrl 1` to `5` | Switch page |
| `Ctrl O` | Add mods |
| `Ctrl F` | Search |

## Build it

Needs [Node](https://nodejs.org), [pnpm](https://pnpm.io) and [Rust](https://rustup.rs).

```sh
pnpm install
pnpm tauri dev     # run
pnpm tauri build   # app and plain setup
cd installer && cargo build --release   # the installer people see
```

The car in the installer comes from the app. After changing it: `node installer/art/render.mjs`

## Release it

1. Raise `version` in `package.json`
2. Merge it into `main`

GitHub builds, signs and publishes it. Every installed Beamlore gets the update.

## Good to know

- Your mods stay in `%LOCALAPPDATA%\beamlore\library`
- Windows first. BeamMP works only there
- Not affiliated with BeamNG or BeamMP

[Something broken?](https://github.com/beamlore/desktop-app/issues/new)
