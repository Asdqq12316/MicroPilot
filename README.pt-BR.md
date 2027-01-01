[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · **Português** · [Русский](README.ru-RU.md)

# MicroPilot

IDE MicroPython para ESP32 / ESP8266 / RP2040 (Windows x64) — alternativa ao Thonny

Windows 10 / 11 x64 · instalador com cerca de 132 MB · inclui Python 3.13 e simulador de dispositivo, sem precisar configurar nada

Pré-lançamento atual: **2.3.0 Beta (último beta da base 2.0)**

[Baixar 2.3.0 Beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 estável](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

Sem placa: o simulador integrado cobre conexão, REPL, execução, upload e gerenciamento de arquivos offline.

- Assistente de IA: painel de chat integrado e autocompletar em linha estilo VS Code; apenas APIs compatíveis com OpenAI (`/chat/completions` e `/models`, API da Anthropic não suportada); funciona com serviços na nuvem ou locais (Ollama etc.)
- Idiomas: 10 idiomas de interface (简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский), escolhido na primeira execução e aplicado à tela de abertura e a todas as páginas; README também em 10 idiomas
- Experiência: controle de movimento de 10 níveis (desempenho ↔ suave), estilos Professional / Vivid, novo projeto em branco, gerenciamento de arquivos em dois painéis estilo Thonny (Este computador + Arquivos do dispositivo), criar arquivos diretamente no dispositivo
- Extensibilidade: sistema de plugins estilo VS Code (permissões, kit de UI, ferramenta de reparo) e endpoint MCP local

## Download e instalação

Baixe a versão mais recente em [Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) (Windows 64 bits):

| Arquivo | Descrição |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Instalador do Windows (NSIS, cerca de 132 MB): escolha a pasta de instalação, cria atalhos na área de trabalho e no menu Iniciar |
| `MicroPilot-Portable-2.3.0-beta.exe` | Versão portátil em arquivo único (cerca de 171 MB): sem instalação, extrai na primeira execução para `%LOCALAPPDATA%\MicroPilotPortable\app` e depois reutiliza o cache |
| `MicroPilot-CacheCleaner.exe` | Limpador de cache portátil (cerca de 70 KB): apaga `%LOCALAPPDATA%\MicroPilotPortable`, com modo silencioso `/S` |

As duas versões principais incluem Electron, Python 3.13.14 portátil, esptool 4.8.1, o simulador, o verificador de sintaxe e a ponte stdio do MCP — nada mais precisa ser instalado. O instalador não é assinado; se o SmartScreen avisar na primeira execução, escolha "Mais informações → Executar assim mesmo".

## Recursos (80 no total)

- **Interface e experiência**: tela de abertura com progresso real, temas escuro / claro, estilos Professional / Vivid, 4 cores de destaque e zoom da UI, barra de atividades com seis visões (inclui assistente de IA), controle de movimento 1–10, 10 idiomas de interface, correção dos indicadores de carregamento
- **Projetos e arquivos**: pasta como projeto, operações de arquivos, abas, restauração de sessão, assistente de novo projeto (com modelo em branco), novo projeto em branco, gerenciamento em dois painéis estilo Thonny (Este computador + dispositivo), troca de lógica de arquivos em um clique
- **Edição e inteligência**: editor Monaco, autocompletar MicroPython, autocompletar ciente de imports, ajuda de assinaturas, documentação ao passar o mouse, snippets, verificação de sintaxe ao vivo, painel de Problemas, estrutura e ir para símbolo, busca global, assistente de código IA (compatível com OpenAI), autocompletar em linha IA
- **Dispositivo e simulador**: simulador integrado, conexão serial real, progresso de conexão em etapas, Raw REPL / Raw-Paste, gerenciador de arquivos do dispositivo, criar arquivos diretamente no dispositivo, entradas de conexão equivalentes, upload / sincronização / backup, executar, parar / interromper / reset suave, REPL interativo
- **Toolchain e execução**: executar no PC, painel de saída, assistente de gravação de firmware, gerenciador de pacotes mip, detecção automática de ferramentas, central de configurações (nove seções), inicialização mais rápida, endpoint MCP e exportação de configuração, sistema de plugins e kit de UI, limpador de cache portátil

## Início rápido

1. Baixe e instale o `MicroPilot-Setup-2.3.0-beta.exe` ou execute a versão portátil.
2. Escolha o idioma da interface na primeira execução: a tela de abertura e todas as páginas passarão a usá-lo.
3. Na página de boas-vindas clique em "Conectar simulador integrado" (ou "Conectar dispositivo serial…"); não precisa de placa.
4. Crie um projeto ou abra um exemplo, pressione `F5` para executar no dispositivo e `Ctrl + F2` para parar.

## Executar a partir do código-fonte

Requer Node.js 18+. O runtime Python já está no repositório (`runtime/python/`), então não é preciso instalar Python localmente.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## Documentação

Documentação completa e outros idiomas: [简体中文](README.md) · [English](README.en.md) · [Lista de recursos](README.md#功能特性) · [Guia MCP](docs/MCP.md) · [Regras de plugins](docs/PLUGIN_RULES.md) · [Histórico](history/README.md)

## Licença

Código aberto sob [MIT License](LICENSE).
