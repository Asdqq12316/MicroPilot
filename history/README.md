# 历史版本归档（history）

这里保存 MicroPilot 早期版本的全部源代码文件，方便对照、回退或研究旧实现。每个子目录都是对应版本发布时的完整源码快照（与当时 Git 提交中的文件一一对应，不含 `node_modules/`、构建产物与安装包）。

> 说明：安装包（`.exe`）单文件超过 GitHub 仓库 100 MB 限制，因此不放入本目录，统一存放在 GitHub Releases，下表给出了下载入口与 SHA-256 校验值。

## 版本一览

| 版本 | 日期 | 状态 | 源码目录 | 安装包（GitHub Releases） |
| --- | --- | --- | --- | --- |
| **v2.3.0-beta** | 2027-01-01 | 预发布（2.0 基线最后一个测试版） | 仓库根目录 | [v2.3.0-beta Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) |
| **v1.4.0** | 2026-12-27 | 正式版（1.x 稳定线最新正式版） | 提交见对应 Release | [v1.4.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) |
| **v1.3.0** | 2026-12-22 | 已发布（1.x 稳定线上一正式版） | 提交 `4c1ddab` | [v1.3.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.3.0) |
| **v2.2.0-beta** | 2026-12-21 | 已发布（预发布，已被 v1.3.0 / v1.4.0 取代） | 提交 `c1de743` | [v2.2.0-beta Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.2.0-beta) |
| **v2.1.0-beta** | 2026-12-20 | 已发布（预发布，已被 v1.3.0 取代） | 提交 `6196900` | [v2.1.0-beta Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.1.0-beta) |
| **v1.1.0** | 2026-12-20 | 已归档（1.3.0 之前的 1.x 稳定版） | [`v1.1.0/`](v1.1.0/) | [v1.1.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.1.0) |
| **v1.0.0** | 2026-12-19 | 已归档 | [`v1.0.0/`](v1.0.0/) | [v1.0.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.0.0) |
| **v2.0.0-beta** | 2026-12-19 | 已归档（2.0 停止开发） | [`v2.0.0-beta/`](v2.0.0-beta/) | [v2.0.0-beta Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.0.0-beta) |

## v2.3.0-beta

- 定位：2.0 基线的最后一个测试版（预发布），也是 2.0 基线功能最完整的一版：修复旋转加载动画、编辑器更丝滑、新建空白工程、在设备上直接创建文件、OpenAI 兼容的 AI 助手与行内补全、Thonny 模式双窗格文件管理（此电脑 + 设备文件）、模拟器与串口连接入口对等、动效等级滑条（1–10 级）、全界面 10 种语言（首次启动选择，闪屏同步显示所选语言）、README 支持 10 种语言、启动速度进一步优化。功能清单 80 项，新功能测试 25 步，端到端测试 23 步。
- 发布说明：[`docs/release-notes-2.3.0-beta.md`](../docs/release-notes-2.3.0-beta.md)。
- 源码：仓库根目录（对应提交 `{{COMMIT}}`）。
- 安装包：
  - `MicroPilot-Setup-2.3.0-beta.exe` — 138,778,685 字节，SHA-256 `cd14452ef586e476d9dd9eea80c63b55b5dafa4a1352bf60c833d519d8af44eb`
  - `MicroPilot-Portable-2.3.0-beta.exe` — 179,290,913 字节，SHA-256 `9ec759b1b9de48726d2fc045ad871bfdeeaac94dc3237bd413c544721bda44ac`
- 下载：<https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta>
- 备注：预发布版本，仅用于 2.0 基线收尾验证；2.0 基线后续将进入 2.x 正式版开发。

## v1.4.0

- 定位：1.x 稳定线最新正式版，在 1.3.0 基础上修复并加固内置模拟器，并新增「专业 / 绚丽」双界面风格切换（可在「设置 → 外观」中选择，启动闪屏同步跟随）。功能清单 70 项，新功能测试 24 步，端到端测试 23 步。
- 发布说明：[`docs/release-notes-1.4.0.md`](../docs/release-notes-1.4.0.md)。
- 安装包：见 [v1.4.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0)。

## v1.3.0

- 定位：1.x 稳定线正式版（已被 v1.4.0 取代），整合 2.1.0 Beta 与 2.2.0 Beta 的全部能力，并新增界面图形图片化（Logo 与全部界面图标改为构建期预渲染的 PNG 图片，运行时不再实时绘制 SVG）。功能清单 69 项，新功能测试 22 步，端到端测试 20 步。
- 发布说明：[`docs/release-notes-1.3.0.md`](../docs/release-notes-1.3.0.md)。
- 安装包：见 [v1.3.0 Release](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.3.0)。
- 备注：v2.1.0-beta 与 v2.2.0-beta 的全部内容均已包含在 v1.3.0 中，源码可在对应提交查看。

## v1.1.0

- 定位：1.x 稳定线版本，重点优化启动速度（Electron 就绪后立即显示启动闪屏、工具链检测后台并行、闪屏最短展示 1.5 秒），便携版改为自定义 NSIS 缓存启动器（`%LOCALAPPDATA%\MicroPilotPortable\app`，二次启动约 0.5 秒）；功能与 1.0.0 一致（58 项）。
- 源码：`history/v1.1.0/`（对应提交 `83d8588`）。
- 安装包：
  - `MicroPilot-Setup-1.1.0.exe` — 139,282,904 字节，SHA-256 `06d8680f9f3deac15f3728e1713bc3e6306b4904f44f8dfd323858cfac085b6a`
  - `MicroPilot-Portable-1.1.0.exe` — 179,795,412 字节，SHA-256 `3e27e999b12c0d4ed4321fd1c21699b1beae5e29509ea2e6d8b8ac79b42c9cd8`
- 下载：<https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.1.0>
- 备注：便携版缓存可用 `tools/MicroPilot-CacheCleaner.exe` 或 `tools/clear-portable-cache.cmd` 清理（2.1.0-beta 起提供）。

## v1.0.0

- 定位：首个正式版，零依赖 MicroPython IDE（内置 Python 3.13.14 + esptool 4.8.1、设备模拟器、58 项实用功能）。
- 源码：`history/v1.0.0/`（对应提交 `eda4b7f`）。
- 安装包：
  - `MicroPilot-Setup-1.0.0.exe` — 139,296,433 字节，SHA-256 `7ed554c9002ae8cd886ff3ab04e33cfec12a268b937063d60286dc8736a5e21f`
  - `MicroPilot-Portable-1.0.0.exe` — 126,312,527 字节，SHA-256 `e38e3d2820c6cee64755eedf77ace9abd3ac3109a0ce53e66fdef11ba4a64d1e`
- 下载：<https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.0.0>

## v2.0.0-beta

- 定位：预发布实验版本，在 1.0.0 基础上试验性加入 MCP 连接接口（16 个工具）、性能优化设置与简单插件系统；因 2.0 方向调整已停止开发，仅作存档。
- 源码：`history/v2.0.0-beta/`（对应提交 `c2418e3`），其中 `docs/release-notes-2.0.0-beta.md` 为该版本发布说明。
- 安装包：
  - `MicroPilot-Setup-2.0.0-beta.exe` — 139,302,270 字节，SHA-256 `7d4e6bdf9e4dc59ff41c44d19949b648609f8a3039f32a117d9b9b5682fe6012`
  - `MicroPilot-Portable-2.0.0-beta.exe` — 126,326,724 字节，SHA-256 `7c0ff85c7a7148fe4e64df1dd25e33731ad036dea62050f47c774344047de937`
- 下载：<https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.0.0-beta>

## 约定

- `history/` 内的文件为只读归档，不参与当前版本的构建与测试，也不随安装包分发。
- 后续新版本若需要归档旧版本，请按 `history/v<版本号>/` 的格式新增目录，并在此处补充索引。
