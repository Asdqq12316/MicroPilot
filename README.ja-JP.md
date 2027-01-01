[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · **日本語** · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

ESP32 / ESP8266 / RP2040 向け MicroPython IDE（Windows x64）· Thonny の代替

Windows 10 / 11 x64 · インストーラー約 132 MB · Python 3.13 とデバイスシミュレーターを内蔵、環境設定不要

現在のプレリリース：**2.3.0 Beta（2.0 ベースライン最後のベータ版）**

[2.3.0 Beta をダウンロード](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 安定版](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

開発ボードがなくても使えます：内蔵デバイスシミュレーターで接続、REPL、実行、アップロード、ファイル管理をオフラインで完結できます。

- AI アシスタント：AI チャットパネルと VS Code 風のインライン補完を内蔵。OpenAI 互換 API（`/chat/completions` と `/models`）のみ対応し、Anthropic API は非対応。クラウドサービスやローカルサービス（Ollama など）に接続できます
- 多言語：UI は 10 言語対応（简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский）。初回起動時に選択し、スプラッシュと全ページに反映。README も 10 言語
- 操作性：10 段階モーションレベル（パフォーマンス ↔ スムーズ）、Professional / Vivid の 2 スタイル、空の新規プロジェクト、Thonny 風 2 ペインファイル管理（この PC + デバイスファイル）、デバイス上での直接ファイル作成
- 拡張：VS Code 風プラグインシステム（権限、UI コンポーネントキット、修復ツール）とローカル MCP エンドポイント

## ダウンロードとインストール

[Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) から最新版（64 ビット Windows）をダウンロード：

| ファイル | 説明 |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Windows インストーラー（NSIS、約 132 MB）。インストール先を選択でき、デスクトップとスタートメニューのショートカットを作成します |
| `MicroPilot-Portable-2.3.0-beta.exe` | 単一ファイルのポータブル版（約 171 MB）。インストール不要。初回起動時に `%LOCALAPPDATA%\MicroPilotPortable\app` へ展開し、以降はキャッシュを再利用します |
| `MicroPilot-CacheCleaner.exe` | ポータブル版キャッシュクリーナー（約 70 KB）。`%LOCALAPPDATA%\MicroPilotPortable` を一括削除、`/S` でサイレント実行 |

メインの 2 製品には Electron ランタイム、ポータブル Python 3.13.14、esptool 4.8.1、デバイスシミュレーター、構文チェック、MCP stdio ブリッジが同梱されており、事前環境は不要です。インストーラーはコード署名されていないため、初回実行時に SmartScreen が表示されたら「詳細情報 → 実行」を選択してください。

## 主な機能（全 80 項目）

- **UI と操作性**：段階的進捗付きスプラッシュ、ダーク / ライトテーマ、Professional / Vivid スタイル、4 アクセントカラーと UI ズーム、6 ビュー活動バー（AI アシスタント含む）、10 段階モーションレベル、10 言語 UI、読み込みスピナー修正
- **プロジェクトとファイル**：フォルダをプロジェクト化、ファイル操作、タブ編集、セッション復元、新規プロジェクトウィザード（空プロジェクトテンプレート付き）、空の新規プロジェクト、Thonny 風 2 ペイン管理（この PC + デバイスペイン）、ファイルロジックのワンクリック切替
- **編集と知能**：Monaco エディター、MicroPython 補完、インポート対応補完、シグネチャヘルプ、ホバードキュメント、スニペット、リアルタイム構文チェック、問題パネル、アウトラインとシンボル移動、プロジェクト検索、AI コードアシスタント（OpenAI 互換）、AI インライン補完
- **デバイスとシミュレーター**：内蔵シミュレーター、シリアル接続、段階的接続進捗、Raw REPL / Raw-Paste、デバイスファイル管理、デバイス上での直接ファイル作成、対等な接続入口、アップロード / 同期 / バックアップ、実行、停止・中断・ソフトリセット、対話型 REPL
- **ツールチェーンと実行**：PC 実行、出力パネル、ファームウェア書き込みウィザード、mip パッケージ管理、ツールチェーン自動検出、設定センター（9 セクション）、起動速度の最適化、MCP エンドポイントと設定エクスポート、プラグインシステムと UI キット、ポータブルキャッシュクリーナー

## クイックスタート

1. `MicroPilot-Setup-2.3.0-beta.exe` をダウンロードしてインストールするか、ポータブル版を実行します。
2. 初回起動時に UI 言語を選択します。以降はスプラッシュと全ページがその言語で表示されます。
3. ウェルカム画面で「内蔵シミュレーターに接続」（または「シリアルデバイスに接続…」）をクリック。開発ボード不要です。
4. プロジェクトを新規作成するかサンプルを開き、`F5` でデバイス上で実行、`Ctrl + F2` で停止します。

## ソースから実行

Node.js 18+ が必要です。Python ランタイムはリポジトリに同梱（`runtime/python/`）されているため、ローカルに Python をインストールする必要はありません。

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## ドキュメント

詳細と他言語版：[简体中文](README.md) · [English](README.en.md) · [機能一覧](README.md#功能特性) · [MCP ガイド](docs/MCP.md) · [プラグイン規約](docs/PLUGIN_RULES.md) · [バージョン履歴](history/README.md)

## ライセンス

[MIT License](LICENSE) でオープンソースです。
