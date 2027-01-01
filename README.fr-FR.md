[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · **Français** · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

IDE MicroPython pour ESP32 / ESP8266 / RP2040 (Windows x64) — alternative à Thonny

Windows 10 / 11 x64 · installateur environ 132 Mo · Python 3.13 et simulateur d’appareil intégrés, aucune configuration requise

Préversion actuelle : **2.3.0 Beta (dernière bêta de la base 2.0)**

[Télécharger 2.3.0 Beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 stable](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

Sans carte : le simulateur d’appareil intégré couvre la connexion, le REPL, l’exécution, l’envoi et la gestion de fichiers hors ligne.

- Assistant IA : panneau de chat intégré et complétion en ligne façon VS Code ; uniquement des API compatibles OpenAI (`/chat/completions` et `/models`, API Anthropic non prise en charge) ; fonctionne avec un service cloud ou local (Ollama, etc.)
- Langues : 10 langues d’interface (简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский), choisies au premier lancement et appliquées à l’écran de démarrage et à toutes les pages ; README également en 10 langues
- Confort : curseur de mouvement à 10 niveaux (performance ↔ fluide), styles Professional / Vivid, nouveau projet vide, gestion de fichiers en deux volets façon Thonny (Ce PC + Fichiers de l’appareil), création de fichiers directement sur l’appareil
- Extensibilité : système de plugins façon VS Code (permissions, kit de composants UI, outil de réparation) et point d’accès MCP local

## Téléchargement et installation

Téléchargez la dernière version depuis [Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) (Windows 64 bits) :

| Fichier | Description |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Installateur Windows (NSIS, environ 132 Mo) : choix du dossier d’installation, raccourcis sur le bureau et dans le menu Démarrer |
| `MicroPilot-Portable-2.3.0-beta.exe` | Version portable en un seul fichier (environ 171 Mo) : sans installation, extrait au premier lancement dans `%LOCALAPPDATA%\MicroPilotPortable\app` puis réutilise le cache |
| `MicroPilot-CacheCleaner.exe` | Nettoyeur de cache portable (environ 70 Ko) : supprime `%LOCALAPPDATA%\MicroPilotPortable`, mode silencieux `/S` |

Les deux versions principales intègrent Electron, Python 3.13.14 portable, esptool 4.8.1, le simulateur, le vérificateur de syntaxe et le pont stdio MCP : rien d’autre à installer. L’installateur n’est pas signé ; si SmartScreen avertit au premier lancement, cliquez sur « Informations complémentaires → Exécuter quand même ».

## Fonctionnalités (80 au total)

- **Interface et confort** : écran de démarrage avec progression réelle, thèmes sombre / clair, styles Professional / Vivid, 4 couleurs d’accent et zoom UI, barre d’activité à six vues (dont assistant IA), curseur de mouvement 1–10, 10 langues, correctif des indicateurs de chargement
- **Projets et fichiers** : dossier comme projet, opérations de fichiers, onglets, restauration de session, assistant de nouveau projet (modèle vide inclus), nouveau projet vide, gestion de fichiers en deux volets façon Thonny (Ce PC + appareil), bascule de logique de fichiers en un clic
- **Édition et intelligence** : éditeur Monaco, complétion MicroPython, complétion consciente des imports, aide aux signatures, doc au survol, extraits, vérification syntaxique en direct, panneau Problèmes, plan et aller au symbole, recherche globale, assistant de code IA (compatible OpenAI), complétion en ligne IA
- **Appareil et simulateur** : simulateur intégré, liaison série réelle, progression de connexion par étapes, Raw REPL / Raw-Paste, gestion des fichiers de l’appareil, création de fichiers directement sur l’appareil, entrées de connexion équivalentes, envoi / synchronisation / sauvegarde, exécution, arrêt / interruption / réinitialisation douce, REPL interactif
- **Chaîne d’outils et exécution** : exécution sur PC, panneau de sortie, assistant de flashage du firmware, gestionnaire de paquets mip, détection automatique de la chaîne d’outils, centre de réglages (neuf sections), démarrage plus rapide, point d’accès MCP et export de configuration, système de plugins et kit UI, nettoyeur de cache portable

## Démarrage rapide

1. Téléchargez `MicroPilot-Setup-2.3.0-beta.exe` et installez-le, ou lancez la version portable.
2. Choisissez la langue de l’interface au premier lancement : l’écran de démarrage et toutes les pages l’utiliseront ensuite.
3. Sur la page d’accueil, cliquez sur « Connecter le simulateur intégré » (ou « Connecter un appareil série… ») — aucune carte requise.
4. Créez un projet ou ouvrez un exemple, appuyez sur `F5` pour exécuter sur l’appareil, `Ctrl + F2` pour arrêter.

## Lancer depuis les sources

Node.js 18+ requis. Le runtime Python est déjà dans le dépôt (`runtime/python/`), aucun Python local n’est nécessaire.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## Documentation

Documentation complète et autres langues : [简体中文](README.md) · [English](README.en.md) · [Liste des fonctions](README.md#功能特性) · [Guide MCP](docs/MCP.md) · [Règles des plugins](docs/PLUGIN_RULES.md) · [Historique](history/README.md)

## Licence

Projet open source sous [MIT License](LICENSE).
