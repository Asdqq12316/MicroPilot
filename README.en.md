[简体中文](README.md) · [繁體中文](README.zh-TW.md) · **English** · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

A MicroPython IDE for ESP32 / ESP8266 / RP2040 on Windows x64 — a Thonny alternative.

Windows 10 / 11 x64 · installer about 132 MB · ships with Python 3.13 and a built-in device simulator, no environment setup needed

Current pre-release: **2.3.0 Beta (the last beta on the 2.0 baseline)**

[Download 2.3.0 Beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [Download 1.4.0 stable](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [Quick start](#quick-start) · [Compared with Thonny](#compared-with-thonny) · [Run from source](#run-from-source) · [中文文档](README.md)

![MicroPilot MicroPython IDE welcome screen](screenshots/01-welcome.png)

No board required: the built-in device simulator covers connect, REPL, run, upload and file management offline.

- No setup: the installer and portable build bundle Python 3.13.14, esptool 4.8.1 and the simulator scripts
- Editor: Monaco completion for 20+ MicroPython modules, signature help, hover docs, outline, global search, command palette
- Project tools: project sync, device backup, firmware flashing wizard, mip package manager, problems panel, autosave, session restore
- Appearance: dark / light themes, two interface styles (Professional / Vivid), four accent colours, UI zoom
- AI assistant: built-in chat panel and VS Code-like inline completion; OpenAI-compatible endpoints only (`/chat/completions` and `/models`, Anthropic API not supported); works with cloud services or local servers such as Ollama
- Languages: 10 UI languages (简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский), chosen on first launch and applied to the splash screen and every page; README is available in 10 languages too
- Experience: 10-level motion slider (performance ↔ smooth), blank project, Thonny-style split file manager (This PC + Device files), creating files directly on the device
- Extensibility: a VS Code-like plugin system (permissions, UI component kit, repair tool) and a local MCP endpoint

## Compared with Thonny

| | MicroPilot | Thonny |
| --- | --- | --- |
| Device simulator | Built in; run and debug without a board | None |
| Runtime | Bundled Python and esptool | Install Python yourself |
| Automation | Local MCP over HTTP, usable by external tools | None |
| Interface | Dark / light, Professional / Vivid styles | Single interface |
| Firmware flashing | Built-in esptool wizard | Install esptool separately |

## Quick start

1. Download `MicroPilot-Setup-2.3.0-beta.exe` and install it, or run the portable build. Choose your interface language on first launch.
2. On the welcome screen click "连接内置模拟器" (Connect built-in simulator); no board needed.
3. Create a project or open a sample, press `F5` to run on the device, `Ctrl + F2` to stop.
4. With a real board, pick the serial port in the Device & Simulator panel and connect; everything else works the same.

## Screenshots

| Run on the simulator | Problems panel and linting |
| --- | --- |
| ![Run output](screenshots/05-run-output.png) | ![Problems](screenshots/06-problems.png) |

| Device file manager | Interactive REPL |
| --- | --- |
| ![Device files](screenshots/09-device-file-manager.png) | ![REPL](screenshots/03-repl.png) |

| Light theme | Command palette |
| --- | --- |
| ![Light theme](screenshots/13-light-theme.png) | ![Palette](screenshots/12-palette.png) |

| Outline and snippets | Settings (bundled runtime) |
| --- | --- |
| ![Outline](screenshots/18-outline.png) | ![Settings](screenshots/15-settings-runtime.png) |

| Vivid style (welcome) | Vivid style (editor) |
| --- | --- |
| ![Vivid welcome](screenshots/21-style-vivid-welcome.png) | ![Vivid editor](screenshots/23-style-vivid-editor.png) |

More screenshots in [`screenshots/`](screenshots/). Archived source snapshots of earlier versions are in [`history/`](history/README.md).

## Download and install

Get the latest build from [Releases](https://github.com/Asdqq12316/MicroPilot/releases/latest) (64-bit Windows):

| File | Notes |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Windows installer (NSIS, about 132 MB). Choose the install directory; creates desktop and Start menu shortcuts; uninstall from Windows Settings → Apps or `Uninstall MicroPilot.exe`. |
| `MicroPilot-Portable-2.3.0-beta.exe` | Single-file portable build (about 171 MB). On first launch the launcher extracts the app to `%LOCALAPPDATA%\MicroPilotPortable\app` (about 25 s); later launches reuse the cache. |
| `MicroPilot-CacheCleaner.exe` | Portable cache cleaner (about 70 KB, source in [`tools/`](tools/)). Clears `%LOCALAPPDATA%\MicroPilotPortable`; supports `/S` for silent mode. |

Both main builds bundle the Electron runtime, portable Python 3.13.14, esptool 4.8.1, the simulator, the syntax checker and the MCP stdio bridge. Nothing else needs to be installed. Checksums are listed on each Release page.

The installer is not code-signed, so Windows SmartScreen may show "Windows protected your PC" on first run; click "More info" → "Run anyway".

**Requirements**: Windows 10 / 11 x64. macOS and Linux need to run from source.

**Versions**: the latest stable release is 1.4.0; the latest pre-release is **2.3.0 Beta**, the last beta on the 2.0 baseline. It includes everything from 1.4.0 plus the AI assistant, 10 UI languages, the motion slider, blank projects, the Thonny split file manager, creating files on the device and faster startup. Source snapshots of `v1.0.0`, `v1.1.0` and `v2.0.0-beta` are archived in [`history/`](history/README.md).

## Changelog

**2.3.0 Beta** (pre-release · last beta on the 2.0 baseline)

- Fixed all loading spinners (`.spin` / `.spinner` / `.btn-spin`) stopping under performance mode and low motion levels; loading indicators always rotate now.
- Smoother editor: scrolling, caret blinking and smooth caret animation follow the motion level.
- New "New blank project" (welcome page, File menu, command palette) that creates only an empty `main.py`.
- Create files directly on the device from the device panel and the Thonny device file pane; the new file opens for editing right away.
- New AI assistant panel and AI inline completion (OpenAI-compatible; cloud or local services such as Ollama; Anthropic API not supported). New Settings → AI page: base URL, API key, model, fetch models, test connection, inline completion toggle and timeout, plus a one-click preset for local Ollama; reasoning models are supported (test connection and completion automatically retry with a larger token budget when output is truncated).
- Thonny-style file logic is now a split pane: "This PC" file tree and current folder on top, "Device files" pane below (new file / new folder / upload current file / run / download and open / rename / delete).
- In the disconnected device page, REPL placeholder and Thonny welcome page, the built-in simulator and serial device entries have equal weight.
- New 1–10 "Motion level" slider under Settings → Performance to trade performance for smooth animation.
- 10 UI languages: choose on first launch, the splash screen and every page use the selected language, and it can be changed anytime in Settings; README available in 10 languages.
- Faster startup: the UI renders first, plugins / session / toolchain load asynchronously, MCP starts in the background, and the minimum splash time is shorter.
- Feature list now 80 items; Settings has nine sections; version bumped to `2.3.0-beta`.

Full notes: [`docs/release-notes-2.3.0-beta.md`](docs/release-notes-2.3.0-beta.md) (Chinese).

**1.4.0** (latest stable)

- Fixed and hardened the built-in simulator: exit events from an old simulator process no longer reach a new session, so a quick disconnect / reconnect keeps the simulator usable; `sim:start` now waits until the child process is actually ready and reports a clear reason on failure; the handshake retries once on timeout; the outdated "Python not found, set the Python path" message was replaced (Python is bundled).
- New interface style setting under Settings → Appearance → Interface style: **Professional** (neutral, plain desktop look) and **Vivid** (blue gradients, frosted panels, rounded corners, Inter / JetBrains Mono). Dark / light themes, four accent colours and UI zoom all apply to both styles; the splash screen follows the selected style.

**1.3.0**

- Pre-rendered UI images (logo and icons are PNGs generated at build time), UI cleanup (neutral grey palette, system fonts, no decorative effects), plugin UI component kit, Thonny-style file logic system plugin, local MCP endpoint, performance settings, VS Code-like plugin system, portable cache cleaner.

Full notes for 1.4.0 and 1.3.0: [`docs/release-notes-1.4.0.md`](docs/release-notes-1.4.0.md), [`docs/release-notes-1.3.0.md`](docs/release-notes-1.3.0.md) (Chinese).

> Plugin system: plugin manifests, the permission model and host APIs may still change in future releases. Pin `apiVersion` and watch the release notes; if a plugin breaks after an upgrade, use Settings → Plugins → Repair tool to enter safe mode and disable or remove it.

## Features

80 features, all working; the same list is available in the app under Help → Feature list. Main groups:

- **Interface (16)**: splash with real staged progress, frameless window, dark / light themes, accent colours and UI zoom, Professional / Vivid styles, pre-rendered UI images, resizable panels, six-view activity bar (with AI assistant), status bar, welcome page, unified notifications and confirm dialogs, in-app feature list and shortcut reference, 10-level motion slider, 10-language UI, loading spinner fix.
- **Projects and files (14)**: folder-as-project, file operations, tabbed editing, save / save as / save all, reopen closed tab, session restore, recent projects, new project wizard (with blank template), new blank project, drag and drop, external change reload, Thonny file logic system plugin, Thonny-style split file manager (This PC + Device pane), one-click switch of file logic.
- **Editing (18)**: Monaco editor, MicroPython completion, import-aware completion, signature help, hover docs, snippets and searchable snippet library, live syntax check, problems panel, outline and go-to-symbol, quick open, command palette, project-wide search, go-to-line, editor options, autosave, AI code assistant (OpenAI-compatible), AI inline completion.
- **Device and simulator (15)**: built-in simulator, real serial connection, staged connect progress, Raw REPL and Raw-Paste, device info panel, device file manager, create files directly on the device, equal connection entries, upload current file, sync project, backup device files, run script, run and save as `main.py`, stop / interrupt / soft reset, interactive REPL terminal.
- **Toolchain and runtime (17)**: run script on PC, output panel, firmware flashing wizard, mip package manager, toolchain detection, settings center (nine sections), faster startup, full shortcut set, simulator reset, exit guard and single instance, MCP endpoint, MCP config export and built-in tutorial, performance settings, plugin system, plugin permissions and repair tool, plugin UI component kit, portable cache cleaner.

## Zero-dependency setup

| Capability | Usual setup | How MicroPilot does it |
| --- | --- | --- |
| Run script on PC | Install Python locally | Bundled portable CPython 3.13.14 (Windows embeddable), streamed output with `Shift + F5` |
| Live syntax check | Install Python locally | Bundled Python runs `check_syntax.py` (AST check, JSON result) |
| Device simulator | A real board | Bundled Python runs `mp_simulator.py`, emulating the MicroPython protocol byte for byte |
| Firmware flashing | Install esptool manually | Bundled Python includes esptool 4.8.1 and its dependencies |

- Runtime lookup order (`electron/lib/tools.cjs`): bundled runtime first (`resources/python/` in the installed app, `runtime/python/` in development) → custom Python path from settings → `MICROPILOT_PYTHON` → system `python` / `python3` / `py -3` → common install locations.
- At packaging time `runtime/python/` is copied to `resources/python/`; `mp_simulator.py` and `check_syntax.py` go to `resources/python-scripts/` (outside `app.asar` so Python can read them).
- Settings → Runtime shows `Python 3.13.14 · bundled` and `esptool 4.8.1`.

## Run from source

Requires **Node.js 18+** (Windows / macOS / Linux). The Python runtime is already in the repo (`runtime/python/`), so no local Python is needed.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot

# 1. install dependencies
npm install
# only if the Electron binary did not download:
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ node node_modules/electron/install.js

# 2. pre-render UI images (logo and icon sprite into src/assets/)
npm run ui-assets

# 3. build the UI and start
npm start

# 4. start again without rebuilding
npm run app

# 5. dev mode (Vite HMR + Electron)
npm run dev

# 6. end-to-end test (Playwright drives a real Electron window)
npm run test:e2e

# 7. feature test (UI images / MCP / performance / plugins / system plugin / AI / languages / motion / simulator, 25 steps)
npm run test:features
```

The splash screen shows real staged progress (load settings → prepare runtime → build UI → init editor → ready). Set `MICROPILOT_STARTUP_LOG=<file>` to log stage timings.

> If `ELECTRON_RUN_AS_NODE=1` is set globally in your shell, Electron starts in Node mode and exits; clear it before starting or testing.

## Build and release

```bash
npm run ui-assets   # pre-render icons.png, logo-*.png and electron/assets/logo.png
npm run icon        # generate build/icon.ico and build/icon.png (pure JS)
npm run pack        # unpacked directory only (release/win-unpacked/)
npm run dist        # NSIS installer + portable exe into release/
npm run portable    # rebuild the portable exe from release/win-unpacked
npm run cleaner     # build tools/MicroPilot-CacheCleaner.exe
```

- Packaging is configured in the `build` field of `package.json` (electron-builder 26): `dist/` and `electron/` go into `app.asar`; `runtime/python/` → `resources/python/`; `electron/python/` → `resources/python-scripts/`; `scripts/mcp-bridge.mjs` → `resources/mcp-bridge.mjs`.
- The portable exe is compiled by `scripts/build-portable.mjs` (NSIS from the electron-builder cache) using `build/portable.nsi`.
- Mirrors for restricted networks: `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`, `ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/`, `CSC_IDENTITY_AUTO_DISCOVERY=false`.
- Silent install: `MicroPilot-Setup-1.4.0.exe /S /D=<dir>`; uninstall: `"<dir>\Uninstall MicroPilot.exe" /S`.

## Shortcuts

| Keys | Action |
| --- | --- |
| `F5` | Run current script on the device |
| `Ctrl + F5` | Run on the device and save as `/main.py` |
| `Shift + F5` | Run on the PC with the bundled CPython |
| `Ctrl + F2` | Stop / interrupt the running program |
| `` Ctrl + ` `` | Toggle bottom panel |
| `Ctrl + Shift + R` | Soft reset the device |
| `Ctrl + N` / `Ctrl + O` / `Ctrl + Alt + O` | New file / open file / open project folder |
| `Ctrl + S` / `Ctrl + Shift + S` / `Ctrl + Alt + S` | Save / save as / save all |
| `Ctrl + W` / `Ctrl + Shift + T` | Close tab / reopen closed tab |
| `Ctrl + P` | Quick open project file |
| `Ctrl + Space` | Trigger completion |
| `Ctrl + /` | Toggle line comment |
| `Ctrl + F` / `Ctrl + H` / `Ctrl + G` | Find / replace / go to line |
| `Ctrl + Shift + O` | Go to symbol (outline) |
| `Ctrl + Shift + P` / `F1` | Command palette |
| `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` | Zoom in / out / reset UI zoom |
| `Ctrl + B` | Toggle sidebar |
| `Ctrl + ,` | Open settings |
| `F2` | Rename file in the explorer |
| `Esc` | Close dialog / panel |

## Architecture

```
Renderer (React + Vite + Monaco + xterm.js)
  title bar / activity bar / explorer / search / device panel / snippets / outline /
  editor tabs / bottom panel / status bar / dialogs
  DeviceService (Raw REPL, Raw-Paste, file transfer, upload / sync / backup)
        │ window.api (contextBridge + IPC)
Main process (Electron)
  main.cjs: frameless window, splash, app:// protocol, menus, single instance, exit guard
  lib/: fsapi · store · tools · pyapi · flash · sim · projects · mcp · mcp-docs · plugins
  resources/python/ (bundled Python 3.13.14 + esptool)
  resources/python-scripts/ (simulator, syntax checker)
```

### Device protocol

- **Raw REPL**: `Ctrl-A` to enter, `Ctrl-B` to exit, `Ctrl-C` to interrupt; commands end with `\x04`, the device replies `OK`, then stdout, `\x04`, stderr, `\x04>`.
- **Raw-Paste**: after entering Raw REPL send `\x05A\x01`; the device replies `R\x01` + 2-byte little-endian window size + a `\x01` flow token. Data is sent window by window; `\x04` ends the stream and waits for the device's `\x04`. Falls back to plain Raw REPL when unsupported.
- **Built-in simulator** (`electron/python/mp_simulator.py`): runs as a child process, talks to the renderer over IPC, emulates friendly REPL, Raw REPL and Raw-Paste (128-byte window) byte for byte, and emulates `machine`, `time`, `os`, `network`, `neopixel`, `dht`, `urequests`, `gc` and more. User scripts run in CPython with streamed stdout, `Ctrl-C` interrupt and soft reset.

### Repository layout

```
electron/                  main process and local capabilities
  main.cjs                 window, startup, IPC, protocol server
  preload.cjs              window.api via contextBridge
  splash.html              splash screen
  assets/logo.png          pre-rendered logo image
  lib/                     fsapi / store / tools / pyapi / flash / projects / sim / mcp / mcp-docs / plugins
  python/                  mp_simulator.py, check_syntax.py (copied to resources/python-scripts)
src/                       renderer (React)
  App.jsx                  global state, shortcuts, menus, workflows
  components/              title bar, activity bar, side panels, editor area, bottom panel, dialogs
  device/                  DeviceService and transports (Web Serial / simulator)
  lib/                     fuzzy match, symbols, shortcuts, formatters, plugin host and sandbox
  data/                    completion data, snippets, feature list
  assets/                  pre-rendered images (icons.png sprite, logo-*.png)
  lib/icons.jsx            icon component driven by the sprite (generated, do not edit)
  monaco.js                Monaco themes, completion, hover, signature and symbol providers
  styles/                  design tokens and component styles
runtime/python/            bundled portable Python 3.13.14 and esptool 4.8.1 (about 39 MB)
build/                     icon.ico / icon.png, portable.nsi, cache-cleaner.nsi
scripts/                   e2e.mjs, feature-test.mjs, make-icon.mjs, make-ui-assets.mjs,
                           build-portable.mjs, build-cache-cleaner.mjs, mcp-bridge.mjs, publish-release.mjs
docs/                      UI_OPTIMIZATION.md, MCP.md, PLUGIN_RULES.md, PLUGINS.md, release notes
tools/                     portable cache cleaner
history/                   source snapshots of earlier versions (not part of the build)
screenshots/               UI screenshots captured by the E2E run
```

## Tests

`npm run test:e2e` starts a real Electron window and runs 23 steps:

welcome → Vivid style switch and screenshots → connect the simulator (with progress) → REPL → create project from template → `F5` run with streamed output → syntax error and problems panel → interrupt an infinite loop → upload / sync / backup → device file manager → explorer create / edit / delete → project-wide search → theme switch via command palette → quick open → settings → help → outline and snippets → save untitled file as → disconnect → Vivid style editor and settings screenshots, and checks that the renderer logs no console errors. Tests use an isolated temporary user data directory; screenshots go to `screenshots/` by default.

The same E2E suite can test a packaged build (`MP_E2E_SHOTS` writes screenshots elsewhere):

```bash
# unpacked build (run npm run pack first)
MP_E2E_EXE=release/win-unpacked/MicroPilot.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# installed build
MP_E2E_EXE="C:/Users/<user>/AppData/Local/Programs/MicroPilot/MicroPilot.exe" MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# portable build
MP_E2E_EXE=release/MicroPilot-Portable-2.3.0-beta.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e
```

`npm run test:features` runs 25 steps covering pre-rendered UI images, MCP handshake and tools, editor and device file access, running code, the stdio bridge, MCP config export and tutorial, MCP enable / disable and port change, performance settings and status bar metrics, example plugin install / commands / UI hooks / enable / disable / uninstall, UI kit sidebar panel, folder install, permission trimming and sandbox, static scan blocking risky plugins, the repair tool, zip install from a local HTTP server, the `system-thonny` system plugin (including the split This PC + device panes), motion slider and loading spinner (still rotating at level 1), 10-language switch, AI assistant against a local mock OpenAI-compatible server (models / chat / complete / test connection, Anthropic endpoint rejected), blank project template, new file on device, Professional / Vivid style tokens in dark and light themes, and simulator quick reconnect with a working REPL.

```bash
npm run test:features
MP_FEATURE_EXE=release/win-unpacked/MicroPilot.exe node scripts/feature-test.mjs
```

## Data and uninstall

- Settings live in `settings.json` in the user data directory (interface style, theme, fonts, indentation, baud rate, custom Python path, recent projects, `language`, `motion` (1–10) / `perfMode` / `animations` / `lintDebounce` / `watcherInterval` / `perfShowStats`, `aiEnabled` / `aiBaseUrl` / `aiApiKey` / `aiModel` / `aiInlineComplete` / `aiTimeoutMs`, `mcpEnabled` / `mcpPort`, `pluginsDisabled` / `pluginsSafeMode`, ...).
- The simulator file system is in `simulator_fs/` and can be cleared from the device panel (Reset simulator).
- Plugins live in `plugins/`, private plugin storage in `plugin-data/`, quarantined plugins in `plugins-quarantine/`, audit log in `plugin-audit.log`.
- Uninstalling keeps user data by default; delete `%APPDATA%\MicroPilot` to remove everything.
- The portable build caches the app in `%LOCALAPPDATA%\MicroPilotPortable\app` (versioned, replaced on upgrade). Deleting it does not affect settings or simulator data; use `MicroPilot-CacheCleaner.exe` to clear it.

## Feedback

Bugs and feature requests: open an [issue](https://github.com/Asdqq12316/MicroPilot/issues).

## Keywords

MicroPython IDE, MicroPython editor, Thonny alternative, ESP32 IDE, ESP8266 editor, RP2040, ESP32 development tool, device simulator, serial REPL, firmware flashing, mip package manager, AI completion, OpenAI-compatible, multilingual, Windows IDE

## License

[MIT](LICENSE)
