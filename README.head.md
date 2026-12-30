**简体中文** · [English](README.en.md)

# MicroPilot

MicroPython IDE for ESP32 / ESP8266 / RP2040（Windows x64）

Windows 10 / 11 x64 · 安装包约 132 MB · 自带 Python 3.13 与设备模拟器，不用配置任何环境

[下载 1.4.0](https://github.com/Asdqq12316/MicroPilot/releases/latest) · [三分钟上手](#三分钟上手) · [和-thonny-的区别](#和-thonny-的区别) · [从源码运行](#从源码运行)

![欢迎页](screenshots/01-welcome.png)

没有开发板也能用：内置设备模拟器，连接、REPL、运行、上传、文件管理都能离线走完。

- 不用装环境：安装包与便携版自带 Python 3.13.14、esptool 4.8.1 和模拟器脚本
- 编辑器：Monaco 补全（20+ MicroPython 模块，带中文说明）、函数签名、悬停文档、大纲、全局搜索、命令面板
- 工程功能：项目同步、设备备份、固件烧录向导、mip 包管理、问题面板、自动保存、会话恢复
- 界面：暗 / 亮主题，专业 / 绚丽两种界面风格，4 套强调色与界面缩放
- 扩展：类 VS Code 的插件系统（权限、UI 组件库、修复工具）与本地 MCP 接口

## 和 Thonny 的区别

| | MicroPilot | Thonny |
| --- | --- | --- |
| 设备模拟器 | 内置，没有开发板也能运行和调试 | 无 |
| 运行环境 | 安装包自带 Python 与 esptool | 需要自行安装 Python |
| 自动化接口 | 本地 MCP（HTTP），可被外部工具调用 | 无 |
| 界面 | 暗 / 亮主题，专业 / 绚丽两套风格 | 单一界面 |
| 固件烧录 | 内置 esptool 烧录向导 | 需另行安装 esptool |

## 三分钟上手

1. 下载 `MicroPilot-Setup-1.4.0.exe` 并安装，或直接运行便携版。
2. 打开后，在欢迎页点击「连接内置模拟器」，不需要开发板。
3. 新建项目或打开示例，按 `F5` 在设备上运行，`Ctrl + F2` 停止。
4. 接上真实开发板时，在「设备与模拟器」面板选择串口并连接，其余操作相同。

## 界面预览

| 连接模拟器并运行 | 问题面板与语法检查 |
| --- | --- |
| ![运行输出](screenshots/05-run-output.png) | ![问题面板](screenshots/06-problems.png) |

| 设备文件管理 | 交互式 REPL |
| --- | --- |
| ![设备文件管理](screenshots/09-device-file-manager.png) | ![REPL](screenshots/03-repl.png) |

| 亮色主题 | 命令面板 |
| --- | --- |
| ![亮色主题](screenshots/13-light-theme.png) | ![命令面板](screenshots/12-palette.png) |

| 大纲与代码片段 | 设置中心（内置运行时） |
| --- | --- |
| ![大纲](screenshots/18-outline.png) | ![设置](screenshots/15-settings-runtime.png) |

| 绚丽风格（欢迎页） | 绚丽风格（设置与编辑器） |
| --- | --- |
| ![绚丽风格欢迎页](screenshots/21-style-vivid-welcome.png) | ![绚丽风格编辑器](screenshots/23-style-vivid-editor.png) |

更多截图见 [`screenshots/`](screenshots/)。历史版本源码与校验信息见 [`history/`](history/README.md)。

## 下载与安装

前往 [Releases](https://github.com/Asdqq12316/MicroPilot/releases/latest) 下载最新版本（64 位 Windows）：

| 产物 | 说明 |
| --- | --- |
| `MicroPilot-Setup-1.4.0.exe` | Windows 安装包（NSIS，约 132 MB）。双击安装，可自选安装目录，自动创建桌面与开始菜单快捷方式，可在「Windows 设置 → 应用」或安装目录下的 `Uninstall MicroPilot.exe` 卸载。安装后双击图标约 1 秒内出现启动闪屏。 |
| `MicroPilot-Portable-1.4.0.exe` | 便携单文件版（约 171 MB）。双击直接运行，无需安装。首次启动时启动器会在 1 秒内出现并把运行文件解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`（约 25 秒，视磁盘与杀毒软件而定），之后启动直接复用缓存。 |
| `MicroPilot-CacheCleaner.exe` | 便携版缓存清理工具（约 70 KB，源码在 [`tools/`](tools/)）。一键清除 `%LOCALAPPDATA%\MicroPilotPortable` 缓存，支持 `/S` 静默模式。 |

两个主产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1 以及模拟器、语法检查脚本与 MCP stdio 桥接脚本，无需任何前置环境。校验值见对应 Release 页面。

安装包未做商业代码签名，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」，点击「更多信息 → 仍要运行」即可。

**系统要求**：Windows 10 / 11（x64）。macOS 与 Linux 需从源码运行。

**版本说明**：当前正式版为 1.4.0。2.1.0 Beta 与 2.2.0 Beta 的改动已全部包含在 1.3.0 / 1.4.0 中，预发布版本不再维护。早期版本（`v1.0.0`、`v1.1.0`、`v2.0.0-beta`）的源码已归档到 [`history/`](history/README.md)。

## 更新日志

**1.4.0**（当前正式版）

- 修复并加固内置模拟器：旧进程的退出事件不再影响新会话，快速断开 / 重连后模拟器保持可用；启动模拟器时等待子进程真正就绪再返回，失败时给出明确原因；连接握手超时自动重试一次；修正过时的「未找到 Python，请在设置中配置 Python 路径」提示（现已内置 Python 运行时）。
- 新增界面风格选择：设置 → 外观 → 界面风格，可在「专业」（中性色、简洁的桌面风格）与「绚丽」（蓝色渐变、毛玻璃、圆角、Inter / JetBrains Mono 字体）之间切换；暗色 / 亮色主题、4 套强调色与界面缩放均对两种风格生效，启动闪屏同步跟随。

**1.3.0**

- 界面图形图片化（Logo 与图标改为构建期预渲染 PNG）、界面优化（中性灰配色、系统字体、移除装饰性动效）、插件 UI 组件库、Thonny 文件逻辑系统插件、MCP 连接接口、性能优化设置、类 VS Code 插件系统、便携版缓存清理工具。

完整说明见 [`docs/release-notes-1.4.0.md`](docs/release-notes-1.4.0.md) 与 [`docs/release-notes-1.3.0.md`](docs/release-notes-1.3.0.md)。

> 插件系统说明：后续版本仍可能对插件清单、权限模型与宿主 API 进行调整，请插件开发者锁定 `apiVersion` 并关注 Release Notes；升级后如遇插件失效，可在「设置 → 插件 → 修复工具」中进入安全模式并禁用或卸载旧插件。

