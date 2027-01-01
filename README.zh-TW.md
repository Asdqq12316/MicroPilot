[简体中文](README.md) · **繁體中文** · [English](README.en.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

適用於 ESP32 / ESP8266 / RP2040 的 MicroPython IDE（Windows x64）· Thonny 替代方案

Windows 10 / 11 x64 · 安裝包約 132 MB · 內建 Python 3.13 與裝置模擬器，無需設定任何環境

目前預先發布：**2.3.0 Beta（2.0 基線最後一個測試版）**

[下載 2.3.0 Beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [下載 1.4.0 正式版](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

沒有開發板也能用：內建裝置模擬器，連線、REPL、執行、上傳與檔案管理都能離線完成。

- AI 助手：內建 AI 對話面板與類似 VS Code 的行內程式碼補全，只支援 OpenAI 相容介面（`/chat/completions` 與 `/models`，不支援 Anthropic 介面），可連接雲端服務或本機模型服務（如 Ollama）
- 多語言：介面支援 10 種語言（簡中 / 繁中 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский），首次啟動選擇，閃屏與所有頁面同步；README 也提供 10 種語言
- 介面與體驗：10 級動效滑桿（效能 ↔ 流暢）、專業 / 絢麗兩種介面風格、新建空白工程、Thonny 雙窗格檔案管理（本機 + 裝置檔案）、直接在裝置上建立檔案
- 擴充：類 VS Code 外掛系統（權限、UI 元件庫、修復工具）與本機 MCP 介面

## 下載與安裝

前往 [Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) 下載（64 位元 Windows）：

| 檔案 | 說明 |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Windows 安裝包（NSIS，約 132 MB）：可自選安裝目錄，自動建立桌面與開始功能表捷徑 |
| `MicroPilot-Portable-2.3.0-beta.exe` | 可攜單檔版（約 171 MB）：免安裝，首次啟動解壓到 `%LOCALAPPDATA%\MicroPilotPortable\app`，之後直接重用快取 |
| `MicroPilot-CacheCleaner.exe` | 可攜版快取清理工具（約 70 KB）：一鍵清除 `%LOCALAPPDATA%\MicroPilotPortable`，支援 `/S` 靜默模式 |

兩個主要產物皆內建 Electron 執行環境、可攜 Python 3.13.14、esptool 4.8.1、裝置模擬器、語法檢查腳本與 MCP stdio 橋接腳本，無需安裝任何前置環境。安裝包未做商業程式碼簽章，首次執行 SmartScreen 提示時選擇「更多資訊 → 仍要執行」即可。

## 主要功能（共 80 項）

- **介面與體驗**：啟動閃屏與真實分階段進度、暗色 / 亮色主題、專業 / 絢麗風格、4 套強調色與介面縮放、六視圖活動列（含 AI 助手）、10 級動效滑桿、10 種語言介面、載入旋轉動畫修復
- **專案與檔案**：資料夾即專案、完整檔案操作、分頁編輯、工作階段恢復、新建專案向導（含空白工程模板）、新建空白工程、Thonny 雙窗格檔案管理（本機 + 裝置窗格）、一鍵切換檔案邏輯
- **編輯與智慧**：Monaco 編輯器、MicroPython 智慧補全、函式簽名提示、懸停文件、即時語法檢查、問題面板、大綱與符號跳轉、全域搜尋、AI 程式碼助手（OpenAI 相容）、AI 行內程式碼補全
- **裝置與模擬器**：內建裝置模擬器、真實序列埠連線、分步連線進度、Raw REPL / Raw-Paste、裝置檔案管理、直接在裝置上建立檔案、連線入口對等、上傳 / 同步 / 備份、一鍵執行、停止中斷與軟重設、互動式 REPL
- **工具鏈與執行**：電腦端執行、輸出面板、韌體燒錄向導、mip 套件管理、工具鏈自動偵測、設定中心（九組設定）、啟動速度最佳化、MCP 連接介面與設定匯出、外掛系統與 UI 元件庫、可攜版快取清理工具

## 快速開始

1. 下載 `MicroPilot-Setup-2.3.0-beta.exe` 並安裝，或直接執行可攜版。
2. 首次啟動時選擇介面語言，之後閃屏與所有頁面都會使用所選語言。
3. 在歡迎頁點擊「連接內建模擬器」（或「連接序列埠裝置…」），不需要開發板。
4. 新建工程或開啟範例，按 `F5` 在裝置上執行，`Ctrl + F2` 停止。

## 從原始碼執行

需要 Node.js 18+。專案已內建 Python 執行環境（`runtime/python/`），從原始碼執行同樣無需本機安裝 Python。

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## 文件

完整說明與其他語言版本：[简体中文](README.md) · [English](README.en.md) · [功能清單](README.md#功能特性) · [MCP 教學](docs/MCP.md) · [外掛規則](docs/PLUGIN_RULES.md) · [版本歷程](history/README.md)

## 授權

本專案基於 [MIT License](LICENSE) 開源。
