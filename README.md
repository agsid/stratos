<p align="center"><img src="src/assets/logo.svg" width="180" alt="Stratos"></p>

<h1 align="center">Stratos</h1>
<p align="center"><b>Calm interface. Layered protection.</b></p>

A calm, private browser for kids and students, built on Chromium (Electron).

- **Shields**: blocks ads, trackers and cookie banners (EasyList, EasyPrivacy, uBlock Origin lists), blocks third-party cookies, strips tracking parameters from links, sends Global Privacy Control.
- **Sidebar**: floating vertical tabs, pinned apps on top, workspaces with their own colors, Media / Downloads / History views. Collapses to a favicon strip and expands on hover.
- **Ctrl+T**: search box over a blurred page, with open tabs, top sites, history and suggestions.
- **Chrome extensions**: install from the Chrome Web Store; buttons appear at the top of the sidebar.
- **Island**: a black pill at the top center. It shows what's playing (hover or click for controls), and toasts and "Copied" notes grow out of it.
- **Screenshots**: `Ctrl+Shift+X`, right-click → Screenshot…, or the camera in the island: drag an area (or click for the whole page). It's copied to the clipboard, with a Save button.
- **Dev tools**: `Ctrl+D` turns the buddy into a bar with phone/tablet views, rotate, a docked console, screenshots and hard reload. Localhost / LAN / file:// pages (and device views) get an orange glow.
- **Memory saver**: idle background tabs unload after 30 minutes (configurable).
- **Settings**: `Ctrl+,` or the gear button.

## Download

Get the latest build from [Releases](https://github.com/agsid/stratos/releases/latest):

- **Windows**: [`Stratos-Setup.exe`](https://github.com/agsid/stratos/releases/latest/download/Stratos-Setup.exe). Run it: Stratos installs for your user (no admin needed) and opens.
- **Linux**: [`Stratos.AppImage`](https://github.com/agsid/stratos/releases/latest/download/Stratos.AppImage). Run `chmod +x Stratos.AppImage`, then open it.

Stratos updates itself after that: it checks for new releases, downloads them in the background
and installs them the next time it's closed (Settings › About shows the status).

## Run from source

```sh
npm install
npm start
```

## Build

| Command | Output |
| --- | --- |
| `npm run install:linux` | Builds the AppImage and installs it for the current user (`~/.local/share/stratos/Stratos.AppImage`, app menu entry, `stratos` command) |
| `npm run dist:linux` | `dist/Stratos.AppImage` |
| `npm run dist:win` | `dist/Stratos-Setup.exe` (needs Wine when built on Linux; releases are built on GitHub instead) |
| `npm run release` | Bumps the patch version, tags it and pushes: GitHub Actions builds Windows + Linux and publishes the release, and installed copies update to it |

## Layout

```
src/main/main.js        browser process: tabs, shields, extensions, settings, history
src/preload/            bridges between pages and the browser process
src/renderer/           sidebar UI, Ctrl+T box, new tab and settings pages
src/assets/icon.png     window icon
build/                  app icons and the Linux install script
```

User data (settings, history, filter cache) lives in `~/.config/Stratos` (Linux) or `%APPDATA%\Stratos` (Windows).

## Credits

Stratos is built on open-source work:

- [Chromium](https://www.chromium.org/) and [Electron](https://www.electronjs.org/)
- Ad blocking: [Ghostery's adblocker](https://github.com/ghostery/adblocker) (MPL-2.0), using the [uBlock Origin](https://github.com/uBlockOrigin/uAssets) filter lists (GPL-3.0), [EasyList and EasyPrivacy](https://easylist.to/)
- Chrome extensions: [electron-chrome-extensions and electron-chrome-web-store](https://github.com/samuelmaddock/electron-browser-shell)
