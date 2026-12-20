# MicroPilot

**现代化 MicroPython 集成开发环境** —— 比 Thonny 更现代、更顺手的 MicroPython IDE，面向 ESP32 / ESP8266 / RP2040 等开发板。

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078d4.svg)
![Electron](https://img.shields.io/badge/Electron-45-47848f.svg)
![React](https://img.shields.io/badge/React-18-61dafb.svg)
![Zero Dependency](https://img.shields.io/badge/runtime-zero--dependency-brightgreen.svg)

MicroPilot 基于 Electron + React + Monaco Editor + xterm.js 构建，内置**无需硬件的设备模拟器**与**便携 Python 运行时**，安装后开箱即可完成「写代码 → 运行 → 调试 → 上传 → 管理设备文件」的完整流程。

- **零依赖、开箱即用**：安装包与便携版已内置便携 Python 3.13.14 与 esptool 4.8.1，电脑端运行、实时语法检查、设备模拟器、固件烧录全部离线可用，**目标电脑无需安装 Python、Node.js 或任何其他环境**。
- **自带设备模拟器**：没有开发板也能完整体验连接、REPL、运行、上传、同步、备份等全部流程；模拟器文件系统持久化保存。
- **现代编辑器体验**：Monaco 智能补全（20+ MicroPython 模块，带中文说明）、函数签名提示、悬停文档、大纲、符号跳转、全局搜索、命令面板、暗 / 亮双主题。
- **真正的工程化能力**：项目同步、设备备份、固件烧录向导、mip 包管理器、问题面板、自动保存、会话恢复、可拖拽面板与界面缩放。
- **58 项实用功能**，全部真实可用，核心路径由 20 步端到端自动化测试覆盖。

![欢迎页](screenshots/01-welcome.png)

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

更多截图见 [`screenshots/`](screenshots/)。

历史版本源码与校验信息见 [`history/`](history/README.md)。

## 下载与安装

前往 [Releases](https://github.com/Asdqq12316/MicroPilot/releases) 页面下载最新版本（64 位 Windows）：

| 产物 | 说明 |
| --- | --- |
| `MicroPilot-Setup-1.1.0.exe` | **Windows 安装包**（NSIS，约 133 MB）。双击安装，可自选安装目录，自动创建桌面与开始菜单快捷方式，可在「Windows 设置 → 应用」或安装目录下的 `Uninstall MicroPilot.exe` 卸载。安装后双击图标约 1 秒内出现启动闪屏。 |
| `MicroPilot-Portable-1.1.0.exe` | **便携单文件版**（约 171 MB）。双击直接运行，无需安装。首次启动时启动器窗口会在 1 秒内出现并把运行文件解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`（本机约 25 秒，视磁盘与杀毒软件而定），**之后每次启动直接复用缓存，约 1 秒内出现启动闪屏**。 |

> 两个产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1 以及模拟器与语法检查脚本，**无需任何前置环境**。
>
> 安装包未做商业代码签名，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」，点击「更多信息 → 仍要运行」即可。
>
> 早期版本（`v1.0.0`、`v2.0.0-beta`）的源码已归档到 [`history/`](history/README.md)，对应安装包可在 [Releases](https://github.com/Asdqq12316/MicroPilot/releases) 中下载。

**系统要求**：Windows 10 / 11（x64）。macOS 与 Linux 需从源码运行（见下文）。

## 1.1.0 更新内容

- **启动速度优化（重点）**：Electron 就绪后**立即创建并显示启动闪屏**，不再等待协议注册、IPC 注册或闪屏页面加载完成；工具链检测（Python / esptool 探测）改为后台并行执行，与工作区准备、界面构建重叠，不再阻塞主窗口创建；闪屏最短展示时间由 2.3 秒缩短到 1.5 秒；主窗口构建与工具链探测并发去重，避免重复启动 Python 进程。
  - 实测（本机）：免安装目录版双击后约 **0.4~0.5 秒**出现启动窗口、约 3.8 秒进入主界面（此前需等待约 3.5 秒才出现闪屏）；便携版二次启动约 **1 秒内**出现启动闪屏。
  - 新增启动诊断：设置环境变量 `MICROPILOT_STARTUP_LOG=<文件路径>` 后，主进程会把各阶段耗时（毫秒时间戳）写入该文件，便于定位慢启动环节。
- **便携版启动器重写**：不再使用 electron-builder 默认的 portable 目标（每次启动都重新解压整个应用到临时目录，本机需 50 秒以上且没有任何窗口反馈），改为自定义 NSIS 缓存启动器（`build/portable.nsi` + `scripts/build-portable.mjs`）：首次启动立即显示解压进度窗口并缓存到本地，后续启动只比对版本号后直接拉起 `MicroPilot.exe`；版本升级时自动清理旧缓存重新解压。
- **历史版本归档**：新增 [`history/`](history/README.md) 目录，保存 `v1.0.0` 与 `v2.0.0-beta` 的全部源码文件及校验信息；**`2.0.0-beta` 已停止开发**，后续以 1.x 稳定线为主。
- 其余功能与 1.0.0 保持一致（58 项实用功能），版本号升级为 `1.1.0`。

## 功能特性

应用内「帮助 → 功能清单」可查看同样的列表。

<details open>
<summary><b>界面与体验（10）</b></summary>

1. 启动闪屏与真实分阶段进度
2. 现代化无边框窗口（自定义标题栏）
3. 暗色 / 亮色双主题（可跟随系统）
4. 强调色与界面缩放（`Ctrl+=` / `Ctrl+-` / `Ctrl+0`）
5. 可拖拽面板尺寸（侧栏宽度、底部面板高度，自动记忆）
6. 五视图活动栏（资源管理器、搜索、设备、片段、大纲）
7. 信息丰富的状态栏（设备、编码、行尾、光标、缩进、问题数、任务进度）
8. 欢迎页（连接模拟器、打开项目、新建项目、最近项目、模板）
9. 统一通知（Toast）与危险操作确认弹窗
10. 应用内功能清单与快捷键速查

</details>

<details open>
<summary><b>项目与文件（10）</b></summary>

11. 文件夹即项目（资源管理器按需懒加载目录树）
12. 完整文件操作（新建文件/文件夹、重命名、删除到回收站、在资源管理器显示、复制路径）
13. 标签页编辑（未保存圆点、关闭确认、切换保留撤销历史与视图状态）
14. 保存 / 另存为 / 保存全部
15. 重新打开已关闭标签（`Ctrl+Shift+T`，含未保存内容）
16. 会话恢复（项目、打开的文件、活动标签）
17. 最近项目（最多 10 个）
18. 新建项目向导（LED 闪烁、传感器采集、Wi-Fi 联网、I2C 扫描仪模板）
19. 拖拽打开文件
20. 外部修改自动重载

</details>

<details open>
<summary><b>编辑与智能（16）</b></summary>

21. Monaco 代码编辑器（括号着色、折叠、多光标、查找替换、撤销重做）
22. MicroPython 智能补全（20+ 模块、类成员、内置函数、关键字，带中文说明）
23. 补全感知 import（别名与 `from … import` 符号解析）
24. 函数签名提示
25. 悬停 API 文档
26. 代码片段补全（`fori`、`def`、`try`、`with`、`pinout` 等前缀展开）
27. 可搜索代码片段库（25 条常用 MicroPython 片段）
28. 实时语法检查（Python AST，波浪线标注）
29. 问题面板（跨文件错误与警告，点击跳转）
30. 大纲与转到符号（函数、类、顶层变量；`Ctrl+Shift+O`）
31. 快速打开文件（`Ctrl+P` 模糊搜索）
32. 全局命令面板（`Ctrl+Shift+P` / `F1`）
33. 项目全文搜索（大小写、全词、正则，按文件分组，点击跳转）
34. 转到行（`Ctrl+G`）与 LF / CRLF 行尾切换
35. 编辑器选项（缩略图、自动换行、粘性滚动、字体大小、Tab 宽度）
36. 自动保存（可配置延迟）

</details>

<details open>
<summary><b>设备与模拟器（13）</b></summary>

37. 内置设备模拟器（无需开发板，文件系统持久化）
38. 真实串口连接（Web Serial，自定义串口选择弹窗显示 VID/PID 与厂商）
39. 分步连接进度（打开连接 → 进入 Raw REPL → 读取设备信息 → 读取文件 → 进入交互模式）
40. Raw REPL 与 Raw-Paste（带流控的高速传输，不支持时自动回退标准 Raw REPL）
41. 设备信息面板（固件、平台、芯片、主频、可用内存、Flash 使用）
42. 设备文件管理器（运行、下载并打开、重命名、删除、新建目录）
43. 上传当前文件（分块 Base64 传输、逐块进度、写入大小校验）
44. 同步整个项目（按相对路径上传，显示总进度与当前文件，可取消）
45. 备份设备文件（全部文件含二进制，保留目录结构，可取消）
46. 一键运行脚本（`F5` 流式输出 stdout，显示传输/运行进度）
47. 运行并保存为 `main.py`（`Ctrl+F5`，方便脱机自启动）
48. 停止、中断与软复位（`Ctrl+F2` / 软复位按钮）
49. 交互式 REPL 终端（xterm.js，清屏、中断、软复位）

</details>

<details open>
<summary><b>工具链与运行（9）</b></summary>

50. 电脑端运行脚本（`Shift+F5`，使用内置 CPython 流式输出，可停止）
51. 输出面板（时间戳与级别、自动滚动、清空、一键复制）
52. 固件烧录向导（集成内置 esptool：固件、串口、芯片、波特率、整片擦除、进度与日志、可取消）
53. mip 包管理器（常用包一键选择或自定义包名，安装日志与进度）
54. 工具链自动检测（内置便携 Python 3.13 运行时与 esptool 4.8.1，无需安装任何环境；启动时自动检测并支持自定义 Python 路径）
55. 设置中心（外观、编辑器、运行环境、设备）
56. 完整快捷键体系
57. 重置模拟器（清空模拟器文件系统）
58. 退出保护与单实例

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

# 2. 构建界面并启动（推荐）
npm start

# 3. 已构建过界面时直接启动
npm run app

# 4. 开发模式（Vite 热更新 + Electron）
npm run dev

# 5. 端到端自动化测试（Playwright 驱动真实 Electron 窗口）
npm run test:e2e
```

启动时会显示带真实进度的启动闪屏（加载配置 → 准备环境 → 构建界面 → 初始化编辑器 → 就绪）；如需查看各阶段耗时，可设置 `MICROPILOT_STARTUP_LOG=<文件路径>`。

> 若终端环境中全局设置了 `ELECTRON_RUN_AS_NODE=1`，Electron 会以 Node 模式启动并直接退出；启动或测试前请先清除该环境变量。

## 打包发布

```bash
# 生成应用图标（build/icon.ico、build/icon.png，纯 JS 绘制，无需额外依赖）
npm run icon

# 仅生成免安装目录（release/win-unpacked/），便于快速验证
npm run pack

# 生成 NSIS 安装包与便携单文件 exe（输出到 release/）
npm run dist

# 仅重新编译便携版（使用 release/win-unpacked，可指定 --app-dir 与 --out）
npm run portable
```

- 打包配置位于 `package.json` 的 `build` 字段（electron-builder 26）：`dist/` 与 `electron/` 打入 `app.asar`，`runtime/python/` 复制到 `resources/python/`，`electron/python/` 复制到 `resources/python-scripts/`；图标与安装器资源来自 `build/`。
- 安装包由 electron-builder 的 `nsis` 目标生成；便携版 exe 由 `scripts/build-portable.mjs` 调用 NSIS（使用 electron-builder 缓存中的 makensis）编译 `build/portable.nsi` 生成，采用本地缓存启动，详见上文 1.1.0 更新内容。
- 网络受限时可使用镜像环境变量：
  - `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`
  - `ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/`
  - `CSC_IDENTITY_AUTO_DISCOVERY=false`（跳过代码签名探测）
- 更新内置运行时：下载 Windows embeddable 版 Python 解压到 `runtime/python/`，在 `python313._pth` 中追加 `Lib\site-packages` 与 `import site`，再执行 `pip install --target runtime/python/Lib/site-packages esptool==4.8.1` 安装 esptool。
- 安装包支持静默安装与自定义目录：`MicroPilot-Setup-1.1.0.exe /S /D=<安装目录>`；卸载：`"<安装目录>\Uninstall MicroPilot.exe" /S`。
- 发布到 GitHub Releases：`GH_TOKEN=<token> npm run release:github -- --repo Asdqq12316/MicroPilot --tag v1.1.0 --name "MicroPilot 1.1.0" --body-file docs/release-notes-1.1.0.md --prerelease false --assets release/MicroPilot-Setup-1.1.0.exe,release/MicroPilot-Portable-1.1.0.exe`（脚本支持 `--dry-run` 仅校验 Token、仓库与产物）。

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
  lib/                    fsapi / store / tools / pyapi / flash / projects / sim
  python/                 mp_simulator.py（设备模拟器）、check_syntax.py（打包时复制到 resources/python-scripts）
src/                      渲染进程（React）
  App.jsx                 全局状态编排、快捷键、菜单与业务流程
  components/             标题栏、活动栏、各侧栏面板、编辑器区、底部面板、弹窗等
  device/                 DeviceService（协议、文件传输）与传输层（Web Serial / 模拟器）
  lib/                    模糊匹配、符号解析、快捷键、格式化工具
  data/                   补全数据、代码片段、功能清单
  monaco.js               Monaco 主题、补全、悬停、签名与符号提供器
  styles/                 设计变量与组件样式
runtime/python/           内置便携 Python 3.13.14 运行时与 esptool 4.8.1（随包分发，约 39 MB）
build/                    应用图标（icon.ico / icon.png）、portable.nsi（便携版缓存启动器脚本）等打包资源
scripts/                  e2e.mjs（端到端测试）、make-icon.mjs（图标生成）、build-portable.mjs（便携版编译）、publish-release.mjs（GitHub 发布）
history/                  历史版本归档（v1.0.0、v2.0.0-beta 完整源码快照与说明，不参与构建）
release/                  打包输出（不纳入版本库）：安装包、便携 exe、win-unpacked
screenshots/              界面截图（由 E2E 运行时自动截取）
```

## 测试

`npm run test:e2e` 会启动真实 Electron 窗口，依次验证 20 个步骤：

欢迎页 → 连接模拟器（含进度）→ REPL → 模板项目创建 → `F5` 运行与流式输出 → 语法错误与问题面板 → 无限循环中断 → 上传 / 同步 / 备份 → 设备文件管理 → 资源管理器增删改 → 全文搜索 → 命令面板切换主题 → 快速打开 → 设置 → 帮助 → 大纲与代码片段 → 未命名文件另存为 → 断开连接，并确认渲染进程无控制台错误。测试使用隔离的临时用户数据目录，不影响正式数据；截图默认保存到 `screenshots/`。

同一套 E2E 也可直接测试打包后的可执行文件（`MP_E2E_SHOTS` 可把截图输出到其他目录，避免覆盖文档截图）：

```bash
# 测试免安装目录版（先执行 npm run pack 生成 release/win-unpacked/）
MP_E2E_EXE=release/win-unpacked/MicroPilot.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# 测试安装版（先安装，再把路径指向安装目录下的 MicroPilot.exe）
MP_E2E_EXE="C:/Users/<用户名>/AppData/Local/Programs/MicroPilot/MicroPilot.exe" MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e

# 测试便携版（首次启动会解压到本地缓存，后续启动直接复用）
MP_E2E_EXE=release/MicroPilot-Portable-1.1.0.exe MP_E2E_SHOTS=/tmp/mp-shots npm run test:e2e
```

## 数据存储与卸载

- 应用设置保存在用户数据目录的 `settings.json`（主题、字体、缩进、串口波特率、自定义 Python 路径、最近项目等）。
- 模拟器文件系统保存在用户数据目录的 `simulator_fs/`，可在设备面板「重置模拟器」一键清空。
- 卸载安装版时默认保留用户数据（设置、模拟器文件系统），如需彻底清除可手动删除 `%APPDATA%\MicroPilot`。
- 便携版会把运行文件缓存到 `%LOCALAPPDATA%\MicroPilotPortable\app`（按版本校验，升级时自动替换），删除该目录不影响设置与模拟器数据，下次启动会重新解压。
- 电脑端运行、语法检查、模拟器与固件烧录默认全部使用内置 Python 运行时与内置 esptool；mip 安装在设备端由 MicroPython 固件执行。

## 问题反馈

遇到 Bug 或有功能建议，欢迎在 [Issues](https://github.com/Asdqq12316/MicroPilot/issues) 中反馈；也欢迎 Star 支持这个项目。

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
