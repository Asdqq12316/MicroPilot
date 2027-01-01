[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · **Español** · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

IDE de MicroPython para ESP32 / ESP8266 / RP2040 (Windows x64) — alternativa a Thonny

Windows 10 / 11 x64 · instalador de unos 132 MB · incluye Python 3.13 y simulador de dispositivo, sin configurar nada

Preversión actual: **2.3.0 Beta (última beta de la base 2.0)**

[Descargar 2.3.0 Beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 estable](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

Sin placa: el simulador integrado cubre conexión, REPL, ejecución, subida y gestión de archivos sin conexión.

- Asistente de IA: panel de chat integrado y autocompletado en línea estilo VS Code; solo API compatibles con OpenAI (`/chat/completions` y `/models`, API de Anthropic no compatible); funciona con servicios en la nube o locales (Ollama, etc.)
- Idiomas: 10 idiomas de interfaz (简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский), se elige al iniciar y se aplica a la pantalla de bienvenida y a todas las páginas; README también en 10 idiomas
- Experiencia: deslizador de movimiento de 10 niveles (rendimiento ↔ fluido), estilos Professional / Vivid, nuevo proyecto vacío, gestión de archivos en dos paneles estilo Thonny (Este equipo + Archivos del dispositivo), crear archivos directamente en el dispositivo
- Extensibilidad: sistema de plugins estilo VS Code (permisos, kit de UI, herramienta de reparación) y punto de acceso MCP local

## Descarga e instalación

Descarga la última versión en [Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) (Windows de 64 bits):

| Archivo | Descripción |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Instalador de Windows (NSIS, unos 132 MB): permite elegir carpeta y crea accesos directos en escritorio y menú Inicio |
| `MicroPilot-Portable-2.3.0-beta.exe` | Versión portátil en un solo archivo (unos 171 MB): sin instalación, se extrae en `%LOCALAPPDATA%\MicroPilotPortable\app` la primera vez y luego reutiliza la caché |
| `MicroPilot-CacheCleaner.exe` | Limpiador de caché portátil (unos 70 KB): borra `%LOCALAPPDATA%\MicroPilotPortable`, admite modo silencioso `/S` |

Ambas versiones principales incluyen Electron, Python 3.13.14 portátil, esptool 4.8.1, el simulador, el verificador de sintaxis y el puente stdio de MCP: no hay que instalar nada más. El instalador no está firmado; si SmartScreen avisa la primera vez, elige «Más información → Ejecutar de todas formas».

## Funciones (80 en total)

- **Interfaz y experiencia**: pantalla de inicio con progreso real, temas oscuro / claro, estilos Professional / Vivid, 4 colores de acento y zoom de UI, barra de actividades con seis vistas (incluye asistente de IA), deslizador de movimiento 1–10, 10 idiomas de interfaz, corrección de indicadores de carga
- **Proyectos y archivos**: carpeta como proyecto, operaciones de archivos, pestañas, restauración de sesión, asistente de nuevo proyecto (con plantilla vacía), nuevo proyecto vacío, gestión de archivos en dos paneles estilo Thonny (Este equipo + dispositivo), cambio de lógica de archivos con un clic
- **Edición e inteligencia**: editor Monaco, autocompletado de MicroPython, autocompletado consciente de imports, ayuda de firmas, documentación al pasar el ratón, fragmentos, comprobación de sintaxis en vivo, panel de Problemas, esquema e ir a símbolo, búsqueda global, asistente de código IA (compatible con OpenAI), autocompletado en línea IA
- **Dispositivo y simulador**: simulador integrado, conexión serie real, progreso de conexión por pasos, Raw REPL / Raw-Paste, gestor de archivos del dispositivo, crear archivos directamente en el dispositivo, accesos de conexión equivalentes, subir / sincronizar / copia de seguridad, ejecutar, detener / interrumpir / reinicio suave, REPL interactivo
- **Cadena de herramientas y ejecución**: ejecutar en PC, panel de salida, asistente de grabación de firmware, gestor de paquetes mip, detección automática de herramientas, centro de ajustes (nueve secciones), arranque más rápido, punto MCP y exportación de configuración, sistema de plugins y kit de UI, limpiador de caché portátil

## Inicio rápido

1. Descarga e instala `MicroPilot-Setup-2.3.0-beta.exe`, o ejecuta la versión portátil.
2. Elige el idioma de la interfaz al iniciar: la pantalla de bienvenida y todas las páginas lo usarán después.
3. En la página de bienvenida haz clic en «Conectar simulador integrado» (o «Conectar dispositivo serie…»); no hace falta placa.
4. Crea un proyecto o abre un ejemplo, pulsa `F5` para ejecutar en el dispositivo y `Ctrl + F2` para detener.

## Ejecutar desde el código fuente

Requiere Node.js 18+. El entorno de Python ya está en el repositorio (`runtime/python/`), no hace falta instalar Python localmente.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## Documentación

Documentación completa y otros idiomas: [简体中文](README.md) · [English](README.en.md) · [Lista de funciones](README.md#功能特性) · [Guía MCP](docs/MCP.md) · [Reglas de plugins](docs/PLUGIN_RULES.md) · [Historial](history/README.md)

## Licencia

Código abierto bajo [MIT License](LICENSE).
