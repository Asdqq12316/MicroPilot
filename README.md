**简体中文** · [English](README.en.md)

# MicroPilot

MicroPython IDE for ESP32 / ESP8266 / RP2040（Windows x64）· Thonny 替代

Windows 10 / 11 x64 · 安装包约 132 MB · 自带 Python 3.13 与设备模拟器，不用配置任何环境

[下载 1.4.0](https://github.com/Asdqq12316/MicroPilot/releases/latest) · [三分钟上手](#三分钟上手) · [和-thonny-的区别](#和-thonny-的区别) · [从源码运行](#从源码运行)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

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

## 功能特性

应用内「帮助 → 功能清单」可查看同样的列表（共 70 项）。

<details open>
<summary><b>界面与体验（13）</b></summary>

1. 启动闪屏与真实分阶段进度
2. 现代化无边框窗口
3. 暗色 / 亮色双主题
4. 强调色与界面缩放
5. 界面风格：专业 / 绚丽
6. 专业风格（简洁克制）
7. 界面图形图片化
8. 可拖拽面板尺寸
9. 五视图活动栏
10. 信息丰富的状态栏
11. 欢迎页
12. 统一通知与确认弹窗
13. 应用内功能清单与快捷键速查

</details>

<details>
<summary><b>项目与文件（12）</b></summary>

14. 文件夹即项目
15. 完整文件操作
16. 标签页编辑
17. 保存 / 另存为 / 保存全部
18. 重新打开已关闭标签
19. 会话恢复
20. 最近项目
21. 新建项目向导
22. 拖拽打开文件
23. 外部修改自动重载
24. Thonny 文件逻辑（系统插件）
25. 一键切换文件逻辑

</details>

<details>
<summary><b>编辑与智能（16）</b></summary>

26. Monaco 代码编辑器
27. MicroPython 智能补全
28. 补全感知 import
29. 函数签名提示
30. 悬停 API 文档
31. 代码片段补全
32. 可搜索代码片段库
33. 实时语法检查
34. 问题面板
35. 大纲与转到符号
36. 快速打开文件
37. 全局命令面板
38. 项目全文搜索
39. 转到行与行尾切换
40. 编辑器选项
41. 自动保存

</details>

<details>
<summary><b>设备与模拟器（13）</b></summary>

42. 内置设备模拟器
43. 真实串口连接
44. 分步连接进度
45. Raw REPL 与 Raw-Paste
46. 设备信息面板
47. 设备文件管理器
48. 上传当前文件
49. 同步整个项目
50. 备份设备文件
51. 一键运行脚本
52. 运行并保存为 main.py
53. 停止、中断与软复位
54. 交互式 REPL 终端

</details>

<details>
<summary><b>工具链与运行（16）</b></summary>

55. 电脑端运行脚本
56. 输出面板
57. 固件烧录向导
58. mip 包管理器
59. 工具链自动检测
60. 设置中心
61. 完整快捷键体系
62. 重置模拟器
63. 退出保护与单实例
64. MCP 连接接口
65. MCP 配置导出与内置教程
66. 性能优化设置
67. 插件系统
68. 插件权限与修复工具
69. 插件 UI 组件库
70. 便携版缓存清理工具

</details>

## 零依赖方案

MicroPilot 把原本需要用户自行准备的所有运行环境都内置到了应用中：

| 能力 | 传统方案 | MicroPilot 的实现 |
| --- | --- | --- |
| 电脑端运行脚本 | 本机安装 Python | 内置便携 CPython 3.13.14（Windows embeddable 版），`Shift+F5` 流式输出 |
| 实时语法检查 | 本机安装 Python | 使用内置 Python 运行 `check_syntax.py`（AST 检查，返回 JSON） |
| 设备模拟器 | 需真实开发板 | 内置 Python 运行 `mp_simulator.py`，逐字节模拟 MicroPython 协议 |
| 固件烧录 | 手动安装 esptool | 内置 Python 已安装 esptool 4.8.1 及全部依赖，`python -m esptool` 直接调用 |

- 运行时查找顺序（`electron/lib/tools.cjs`）：**内置运行时始终优先**（安装版为 `resources/python/`，开发版为 `runtime/python/`）→ 设置中指定的自定义 Python 路径 → 环境变量 `MICROPILOT_PYTHON` → 系统 `python` / `python3` / `py -3` → 常见安装目录。
- 打包时 `runtime/python/` 被复制到 `resources/python/`，`electron/python/` 中的 `mp_simulator.py` 与 `check_syntax.py` 被复制到 `resources/python-scripts/`（位于 `app.asar` 之外，供 Python 直接读取）。
- 设置 → 运行环境 中会显示 `Python 3.13.14 · 内置运行时` 与 `esptool 4.8.1`，也可按需填写自定义 Python 路径。

## 从源码运行

环境要求：**Node.js 18+**（Windows / macOS / Linux）。项目已内置 Python 运行时（`runtime/python/`），从源码运行同样无需本机安装 Python。

```bash
# 0. 克隆仓库
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot

# 1. 安装依赖（若 Electron 二进制下载缓慢，可使用镜像）
npm install
# 仅当 electron 二进制未下载成功时执行：
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ node node_modules/electron/install.js

# 2. 预渲染界面图片资源（Logo 与图标雪碧图，输出到 src/assets/）
npm run ui-assets

# 3. 构建界面并启动（推荐）
npm start

# 4. 已构建过界面时直接启动
npm run app

# 5. 开发模式（Vite 热更新 + Electron）
npm run dev

# 6. 端到端自动化测试（Playwright 驱动真实 Electron 窗口）
npm run test:e2e

# 7. 新功能测试（界面图形 / MCP / 性能 / 插件 / 系统插件 / 界面风格 / 模拟器，24 步）
npm run test:features
```

启动时会显示带真实进度的启动闪屏（加载配置 → 准备环境 → 构建界面 → 初始化编辑器 → 就绪）；如需查看各阶段耗时，可设置 `MICROPILOT_STARTUP_LOG=<文件路径>`。

> 若终端环境中全局设置了 `ELECTRON_RUN_AS_NODE=1`，Electron 会以 Node 模式启动并直接退出；启动或测试前请先清除该环境变量。

## 打包发布

```bash
# 预渲染界面图片资源（src/assets/icons.png、logo-*.png 与 electron/assets/logo.png）
npm run ui-assets

# 生成应用图标（build/icon.ico、build/icon.png，纯 JS 绘制，无需额外依赖）
npm run icon

# 仅生成免安装目录（release/win-unpacked/），便于快速验证
npm run pack

# 生成 NSIS 安装包与便携单文件 exe（输出到 release/）
npm run dist

# 仅重新编译便携版（使用 release/win-unpacked，可指定 --app-dir 与 --out）
npm run portable

# 编译便携版缓存清理工具（输出 tools/MicroPilot-CacheCleaner.exe）
npm run cleaner
```

- 打包配置位于 `package.json` 的 `build` 字段（electron-builder 26）：`dist/` 与 `electron/` 打入 `app.asar`，`runtime/python/` 复制到 `resources/python/`，`electron/python/` 复制到 `resources/python-scripts/`，`scripts/mcp-bridge.mjs` 复制到 `resources/mcp-bridge.mjs`；图标与安装器资源来自 `build/`。
- 安装包由 electron-builder 的 `nsis` 目标生成；便携版 exe 由 `scripts/build-portable.mjs` 调用 NSIS（使用 electron-builder 缓存中的 makensis）编译 `build/portable.nsi` 生成，采用本地缓存启动，详见上文 1.1.0 更新内容。
- 网络受限时可使用镜像环境变量：
  - `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`
  - `ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/`
  - `CSC_IDENTITY_AUTO_DISCOVERY=false`（跳过代码签名探测）
- 更新内置运行时：下载 Windows embeddable 版 Python 解压到 `runtime/python/`，在 `python313._pth` 中追加 `Lib\site-packages` 与 `import site`，再执行 `pip install --target runtime/python/Lib/site-packages esptool==4.8.1` 安装 esptool。
- 安装包支持静默安装与自定义目录：`MicroPilot-Setup-1.4.0.exe /S /D=<安装目录>`；卸载：`"<安装目录>\Uninstall MicroPilot.exe" /S`。
- 发布到 GitHub Releases：`GH_TOKEN=<token> npm run release:github -- --repo Asdqq12316/MicroPilot --tag v1.4.0 --name "MicroPilot 1.4.0" --body-file docs/release-notes-1.4.0.md --assets release/MicroPilot-Setup-1.4.0.exe,release/MicroPilot-Portable-1.4.0.exe,tools/MicroPilot-CacheCleaner.exe`（正式版默认不带 `--prerelease`，脚本会将其设为 Latest；支持 `--dry-run` 仅校验 Token、仓库与产物）。

## 快捷键

| 快捷键 | 功能 |
| --- | --- |
| `F5` | 在设备上运行当前脚本 |
| `Ctrl + F5` | 在设备上运行并保存为 `/main.py` |
| `Shift + F5` | 在电脑上用内置 CPython 运行 |
| `Ctrl + F2` | 停止运行 / 中断设备程序 |
| `` Ctrl + ` `` | 显示或隐藏底部面板 |
| `Ctrl + Shift + R` | 设备软复位 |
| `Ctrl + N` | 新建未命名文件 |
| `Ctrl + O` | 打开文件 |
| `Ctrl + Alt + O` | 打开项目文件夹 |
| `Ctrl + S` / `Ctrl + Shift + S` / `Ctrl + Alt + S` | 保存 / 另存为 / 保存全部 |
| `Ctrl + W` / `Ctrl + Shift + T` | 关闭当前标签 / 重新打开已关闭的标签 |
| `Ctrl + P` | 快速打开项目文件 |
| `Ctrl + Space` | 触发代码补全 |
| `Ctrl + /` | 切换行注释 |
| `Ctrl + F` / `Ctrl + H` / `Ctrl + G` | 查找 / 替换 / 转到行 |
| `Ctrl + Shift + O` | 转到符号（大纲） |
| `Ctrl + Shift + P` / `F1` | 命令面板 |
| `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` | 放大 / 缩小 / 重置界面缩放 |
| `Ctrl + B` | 显示或隐藏侧栏 |
| `Ctrl + ,` | 打开设置 |
| `F2` | 重命名当前文件（资源管理器） |
| `Esc` | 关闭弹窗 / 面板 |

## 技术架构

```
┌──────────────────────────── 渲染进程（React + Vite + Monaco + xterm.js）───────────────────────────┐
│  标题栏 / 活动栏 / 资源管理器 / 搜索 / 设备面板 / 片段 / 大纲 / 编辑器标签 / 底部面板 / 状态栏 / 弹窗    │
│  DeviceService（Raw REPL、Raw-Paste、文件传输、上传 / 同步 / 备份）                                 │
└───────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                            │ window.api（contextBridge + IPC）
┌───────────────────────────────────────────┴───────────────────────────────────────────────────────┐
│  主进程（Electron）                                                                                │
│  main.cjs：无边框窗口、启动闪屏、app:// 协议、菜单、单实例、退出保护                                │
│  lib/：fsapi（文件系统）· store（设置/会话）· tools（工具链检测）· pyapi（电脑端运行/语法检查）        │
│        flash（esptool 固件烧录）· sim（模拟器进程）· projects（项目模板）                            │
│  resources/python/（内置 Python 3.13.14 + esptool）· resources/python-scripts/（模拟器、语法检查）    │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 设备协议说明

- **Raw REPL**：`Ctrl-A` 进入，`Ctrl-B` 退出，`Ctrl-C` 中断；命令以 `\x04` 结束，设备返回 `OK`，随后输出 stdout、`\x04`、stderr、`\x04>`。
- **Raw-Paste**：进入 Raw REPL 后发送 `\x05A\x01`，设备回复 `R\x01` + 2 字节小端窗口大小 + 1 个 `\x01` 流控令牌（初始可发送 2 个窗口）；发送方按窗口发送并在窗口耗尽时等待 `\x01` 补充；发送 `\x04` 结束并等待设备 `\x04` 确认，随后流式读取输出。设备不支持时自动回退到标准 Raw REPL。
- **内置模拟器**（`electron/python/mp_simulator.py`）：以子进程方式运行，通过 IPC 与渲染进程通信，逐字节模拟友好 REPL、Raw REPL 与 Raw-Paste（窗口 128 字节），并模拟 `machine`、`time`、`os`、`network`、`neopixel`、`dht`、`urequests`、`gc` 等常用模块；用户脚本在 CPython 中执行，stdout 实时流式回传，支持 `Ctrl-C` 中断与软复位。

### 目录结构

```
electron/                 主进程与本地能力
  main.cjs                窗口、启动流程、IPC、协议服务
  preload.cjs             contextBridge 暴露的 window.api
  splash.html             启动闪屏
  assets/logo.png         启动闪屏 Logo 图片（预渲染 PNG）
  lib/                    fsapi / store / tools / pyapi / flash / projects / sim / mcp（MCP 服务）/ mcp-docs（配置与教程）/ plugins（插件管理）
  python/                 mp_simulator.py（设备模拟器）、check_syntax.py（打包时复制到 resources/python-scripts）
src/                      渲染进程（React）
  App.jsx                 全局状态编排、快捷键、菜单与业务流程
  components/             标题栏、活动栏、各侧栏面板、编辑器区、底部面板、弹窗等
  device/                 DeviceService（协议、文件传输）与传输层（Web Serial / 模拟器）
  lib/                    模糊匹配、符号解析、快捷键、格式化工具、plugins（插件宿主与沙箱）
  data/                   补全数据、代码片段、功能清单
  assets/                 预渲染界面图片（icons.png 图标雪碧图、logo-*.png 4 套强调色 Logo）
  lib/icons.jsx           由雪碧图驱动的图标组件（自动生成，请勿手改）
  monaco.js               Monaco 主题、补全、悬停、签名与符号提供器
  styles/                 设计变量与组件样式
runtime/python/           内置便携 Python 3.13.14 运行时与 esptool 4.8.1（随包分发，约 39 MB）
build/                    应用图标（icon.ico / icon.png）、portable.nsi（便携版缓存启动器脚本）、cache-cleaner.nsi（缓存清理工具脚本）等打包资源
scripts/                  e2e.mjs（端到端测试）、feature-test.mjs（界面图形 / MCP / 性能 / 插件功能测试）、make-icon.mjs、make-ui-assets.mjs（预渲染界面图片）、build-portable.mjs、build-cache-cleaner.mjs、mcp-bridge.mjs（MCP stdio 桥接）、publish-release.mjs（GitHub 发布）
docs/                     文档：UI_OPTIMIZATION.md（界面优化记录）、MCP.md（MCP 教程）、PLUGIN_RULES.md（插件规则）、PLUGINS.md（插件开发文档）、release-notes-*.md
tools/                    便携版缓存清理工具（MicroPilot-CacheCleaner.exe、clear-portable-cache.cmd）
history/                  历史版本归档（v1.0.0、v1.1.0、v2.0.0-beta 完整源码快照与说明，不参与构建）
release/                  打包输出（不纳入版本库）：安装包、便携 exe、win-unpacked
screenshots/              界面截图（由 E2E 运行时自动截取）
```

## 测试

`npm run test:e2e` 会启动真实 Electron 窗口，依次验证 23 个步骤：

欢迎页 → 绚丽风格切换与截图 → 连接模拟器（含进度）→ REPL → 模板项目创建 → `F5` 运行与流式输出 → 语法错误与问题面板 → 无限循环中断 → 上传 / 同步 / 备份 → 设备文件管理 → 资源管理器增删改 → 全文搜索 → 命令面板切换主题 → 快速打开 → 设置 → 帮助 → 大纲与代码片段 → 未命名文件另存为 → 断开连接 → 绚丽风格编辑器与设置截图，并确认渲染进程无控制台错误。测试使用隔离的临时用户数据目录，不影响正式数据；截图默认保存到 `screenshots/`。

同一套 E2E 也可直接测试打包后的可执行文件（`MP_E2E_SHOTS` 可把截图输出到其他目录，避免覆盖文档截图）：

```bash
# 测试免安装目录版（先执行 npm run pack 生成 release/win-unpacked/）
MP_E2E_EXE=release/win-unpacked/MicroPilot.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# 测试安装版（先安装，再把路径指向安装目录下的 MicroPilot.exe）
MP_E2E_EXE="C:/Users/<用户名>/AppData/Local/Programs/MicroPilot/MicroPilot.exe" MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# 测试便携版（首次启动会解压到本地缓存，后续启动直接复用）
MP_E2E_EXE=release/MicroPilot-Portable-1.4.0.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e
```

### 新功能测试（MCP / 性能 / 插件 / 系统插件）

`npm run test:features` 共 24 步，覆盖：界面图形图片化（Logo 为已加载的图片、图标使用预渲染雪碧图、标题栏 / 活动栏 / 欢迎页无运行时 SVG）、MCP 握手与工具调用、编辑器与设备文件读写、运行代码、stdio 桥接、MCP 配置生成 / 导出 / 教程、MCP 启停与换端口、性能设置与状态栏指标、插件示例安装 / 命令 / 界面钩子（状态栏、样式、存储）/ 启停卸载、UI 组件库侧栏面板交互、文件夹安装、权限裁剪与沙箱、静态扫描拦截高风险插件、修复工具（安全模式 / 清空存储 / 禁用全部）、本地 HTTP 服务上的 zip 链接安装、系统插件 `system-thonny`（清单校验 / 不可卸载 / Thonny 模式切换 / 此电脑文件树 / 最近文件 / Thonny 欢迎页）、界面风格「专业 / 绚丽」切换与暗/亮 token 校验、内置模拟器快速断开重连后会话与 REPL 仍可用，并检查渲染进程控制台无错误。

```bash
# 开发版
npm run test:features

# 打包版（免安装目录版或安装后的 exe）
MP_FEATURE_EXE=release/win-unpacked/MicroPilot.exe node scripts/feature-test.mjs
```

## 数据存储与卸载

- 应用设置保存在用户数据目录的 `settings.json`（界面风格、主题、字体、缩进、串口波特率、自定义 Python 路径、最近项目，以及 `perfMode` / `animations` / `lintDebounce` / `watcherInterval` / `perfShowStats`、`mcpEnabled` / `mcpPort`、`pluginsDisabled` / `pluginsSafeMode` 等）。
- 模拟器文件系统保存在用户数据目录的 `simulator_fs/`，可在设备面板「重置模拟器」一键清空。
- 插件保存在 `plugins/`，插件私有存储在 `plugin-data/`，被隔离的损坏插件在 `plugins-quarantine/`，审计日志为 `plugin-audit.log`。
- 卸载安装版时默认保留用户数据（设置、模拟器文件系统、插件），如需彻底清除可手动删除 `%APPDATA%\MicroPilot`。
- 便携版会把运行文件缓存到 `%LOCALAPPDATA%\MicroPilotPortable\app`（按版本校验，升级时自动替换），删除该目录不影响设置与模拟器数据，下次启动会重新解压。可使用 `MicroPilot-CacheCleaner.exe`（或 `tools/clear-portable-cache.cmd`、`MicroPilot-CacheCleaner.exe /S`）一键清理缓存。
- 电脑端运行、语法检查、模拟器与固件烧录默认全部使用内置 Python 运行时与内置 esptool；mip 安装在设备端由 MicroPython 固件执行。

## 问题反馈

遇到 Bug 或有功能建议，欢迎在 [Issues](https://github.com/Asdqq12316/MicroPilot/issues) 中反馈；也欢迎 Star 支持这个项目。

## 关键词

MicroPython IDE、MicroPython 开发环境、Thonny 替代、ESP32 IDE、ESP8266 编辑器、RP2040、ESP32 开发工具、MicroPython 中文、单片机 IDE、串口 REPL、固件烧录、设备模拟器、mip 包管理、Windows 开发环境

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
