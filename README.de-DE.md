[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · **Deutsch** · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

MicroPython-IDE für ESP32 / ESP8266 / RP2040 (Windows x64) — eine Thonny-Alternative

Windows 10 / 11 x64 · Installer ca. 132 MB · bringt Python 3.13 und einen Gerätesimulator mit, keine Einrichtung nötig

Aktuelle Vorabversion: **2.3.0 Beta (letzte Beta der 2.0-Basis)**

[2.3.0 Beta herunterladen](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 stabil](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

Kein Board nötig: Der eingebaute Gerätesimulator deckt Verbinden, REPL, Ausführen, Hochladen und Dateiverwaltung offline ab.

- KI-Assistent: integriertes Chat-Panel und VS-Code-artige Inline-Vervollständigung; nur OpenAI-kompatible Schnittstellen (`/chat/completions` und `/models`, Anthropic-API nicht unterstützt); nutzbar mit Cloud-Diensten oder lokalen Servern wie Ollama
- Sprachen: 10 Oberflächensprachen (简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский), beim ersten Start gewählt und für Splashscreen und alle Seiten verwendet; README ebenfalls in 10 Sprachen
- Bedienung: 10-stufiger Bewegungsregler (Leistung ↔ flüssig), Stile Professional / Vivid, neues leeres Projekt, Thonny-artige geteilte Dateiverwaltung (Dieser PC + Gerätedateien), Dateien direkt auf dem Gerät anlegen
- Erweiterbarkeit: VS-Code-ähnliches Plugin-System (Berechtigungen, UI-Kit, Reparaturtool) und lokaler MCP-Endpunkt

## Download und Installation

Neueste Builds unter [Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) (64-Bit-Windows):

| Datei | Beschreibung |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Windows-Installer (NSIS, ca. 132 MB): Installationsordner wählbar, erstellt Desktop- und Startmenü-Verknüpfungen |
| `MicroPilot-Portable-2.3.0-beta.exe` | Portable Einzeldatei (ca. 171 MB): keine Installation, entpackt beim ersten Start nach `%LOCALAPPDATA%\MicroPilotPortable\app` und nutzt danach den Cache |
| `MicroPilot-CacheCleaner.exe` | Cache-Reiniger für die Portable-Version (ca. 70 KB): löscht `%LOCALAPPDATA%\MicroPilotPortable`, unterstützt `/S` für den stillen Modus |

Beide Hauptbuilds enthalten Electron, portables Python 3.13.14, esptool 4.8.1, den Gerätesimulator, das Syntaxprüf-Skript und die MCP-stdio-Bridge — es muss nichts installiert werden. Der Installer ist nicht signiert; falls SmartScreen beim ersten Start warnt, „Weitere Informationen → Trotzdem ausführen“ wählen.

## Funktionen (80 insgesamt)

- **Oberfläche & Bedienung**: Splashscreen mit echten Phasen, Dunkel-/Hell-Themes, Stile Professional / Vivid, 4 Akzentfarben und UI-Zoom, Aktivitätsleiste mit sechs Ansichten (inkl. KI-Assistent), 10-stufiger Bewegungsregler, 10 UI-Sprachen, Fix für Lade-Spinner
- **Projekte & Dateien**: Ordner als Projekt, Dateioperationen, Tabs, Sitzungswiederherstellung, Assistent für neue Projekte (mit leeren Vorlagen), neues leeres Projekt, Thonny-artige geteilte Dateiverwaltung (Dieser PC + Gerätebereich), Dateilogik per Klick umschalten
- **Bearbeiten & Intelligenz**: Monaco-Editor, MicroPython-Vervollständigung, import-bewusste Vervollständigung, Signaturhilfe, Hover-Doku, Snippets, Live-Syntaxprüfung, Probleme-Panel, Gliederung und Symbolsuche, Projektweite Suche, KI-Code-Assistent (OpenAI-kompatibel), KI-Inline-Vervollständigung
- **Gerät & Simulator**: eingebauter Simulator, echte serielle Verbindung, schrittweiser Verbindungsfortschritt, Raw REPL / Raw-Paste, Gerätedateiverwaltung, Dateien direkt auf dem Gerät anlegen, gleichwertige Verbindungseingänge, Hochladen / Synchronisieren / Sichern, Skript ausführen, Stopp / Abbruch / Soft-Reset, interaktives REPL
- **Toolchain & Ausführung**: Ausführen auf dem PC, Ausgabefenster, Firmware-Flash-Assistent, mip-Paketverwaltung, automatische Toolchain-Erkennung, Einstellungszentrum (neun Bereiche), schnellere Startzeit, MCP-Endpunkt mit Konfigurationsexport, Plugin-System und UI-Kit, Portable-Cache-Reiniger

## Schnellstart

1. `MicroPilot-Setup-2.3.0-beta.exe` herunterladen und installieren oder die Portable-Version starten.
2. Beim ersten Start die Oberflächensprache wählen; Splashscreen und alle Seiten verwenden sie danach.
3. Auf der Willkommensseite „Integrierten Simulator verbinden“ (oder „Serielles Gerät verbinden…“) klicken — kein Board nötig.
4. Projekt anlegen oder Beispiel öffnen, `F5` zum Ausführen auf dem Gerät, `Ctrl + F2` zum Stoppen.

## Aus dem Quellcode starten

Node.js 18+ erforderlich. Die Python-Laufzeit liegt bereits im Repository (`runtime/python/`), daher ist kein lokales Python nötig.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## Dokumentation

Ausführliche Dokumentation und weitere Sprachen: [简体中文](README.md) · [English](README.en.md) · [Funktionsliste](README.md#功能特性) · [MCP-Anleitung](docs/MCP.md) · [Plugin-Regeln](docs/PLUGIN_RULES.md) · [Versionshistorie](history/README.md)

## Lizenz

Open Source unter der [MIT License](LICENSE).
