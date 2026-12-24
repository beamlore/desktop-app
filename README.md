<p align="center"><img src="docs/hero.png" alt="Beamlore, a launcher for BeamNG.drive" /></p>

**Pick a profile. Hit launch. Only those mods load.**

## Start

1. [Download Beamlore](https://github.com/beamlore/desktop-app/releases/latest) and install it
2. Drop your mod zips into the window
3. Press **Launch BeamNG**

The game is found through Steam. If not, Beamlore asks once.
Updates load by themselves. Press **Restart to update** when it shows up.

## What it does

- **Profiles**: one set of mods for rally, another for drifting
- **Conflicts**: shows which mods change the same files
- **Finds mods**: in Downloads and loose ones in the game folder
- **Servers**: search BeamMP, press Join
- **Share**: one file holds a profile and its mods
- **Log**: BeamNG errors, readable
- **The car**: click it, it dents

<p align="center"><img src="docs/mods.png" alt="The mod list" width="820" /></p>

## Keys

| | |
| --- | --- |
| `Ctrl 1` to `5` | Switch page |
| `Ctrl O` | Add mods |
| `Ctrl F` | Search |

## Build it

Needs [Node](https://nodejs.org), [pnpm](https://pnpm.io) and [Rust](https://rustup.rs).

```sh
pnpm install
pnpm tauri dev     # run
pnpm tauri build   # installer
```

## Release it

1. Raise `version` in `package.json`
2. Push to `main`

GitHub builds, signs and publishes it. Every installed Beamlore gets the update.

## Good to know

- Your mods stay in `%LOCALAPPDATA%\beamlore\library`
- Windows first. BeamMP works only there
- Not affiliated with BeamNG or BeamMP

[Something broken?](https://github.com/beamlore/desktop-app/issues/new)
