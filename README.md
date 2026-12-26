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
- **现代编辑器体验**：Monaco 智能补全（20+ MicroPython 模块，带中文说明）、函数签名提示、悬停文档、大纲、符号跳转、全局搜索、命令面板、暗 / 亮双主题，以及「专业 / 绚丽」双界面风格切换。
- **真正的工程化能力**：项目同步、设备备份、固件烧录向导、mip 包管理器、问题面板、自动保存、会话恢复、可拖拽面板与界面缩放。
- **70 项实用功能**，全部真实可用；核心路径由 23 步端到端测试与 24 步新功能测试覆盖。
- **1.4.0 新增**：修复并加固内置模拟器（旧进程延迟退出误伤新会话、启动失败反馈、握手重试）；「设置 → 外观」新增界面风格选择——**专业**（中性灰简洁风格）与**绚丽**（蓝色渐变、毛玻璃、圆角与 Inter 字体），暗色 / 亮色均适配，启动闪屏同步跟随。
- **1.3.0 新增**：界面图形图片化——Logo 与全部界面图标在构建时预渲染为 PNG 图片（4 套强调色 Logo、图标雪碧图），运行时直接显示图片而不是实时绘制 SVG；启动闪屏 Logo 同样改为图片并动态读取版本号。
- **1.3.0 包含（自 1.1.0 起）**：界面优化（中性灰配色、系统字体、无渐变 / 发光 / 毛玻璃）、插件 UI 组件库（`micropilot.ui.kit` 与侧栏面板 / 欢迎页挂载）、Thonny 文件逻辑系统插件（设置中一键切换）、本地 MCP 连接接口（含配置导出与内置教程）、性能优化设置、类 VS Code 的插件系统（权限、界面定制、安全扫描与修复工具）。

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

| 绚丽风格（欢迎页） | 绚丽风格（设置与编辑器） |
| --- | --- |
| ![绚丽风格欢迎页](screenshots/21-style-vivid-welcome.png) | ![绚丽风格编辑器](screenshots/23-style-vivid-editor.png) |

更多截图见 [`screenshots/`](screenshots/)。

历史版本源码与校验信息见 [`history/`](history/README.md)。

## 下载与安装

前往 [Releases](https://github.com/Asdqq12316/MicroPilot/releases) 页面下载最新版本（64 位 Windows）：

| 产物 | 说明 |
| --- | --- |
| `MicroPilot-Setup-1.4.0.exe` | **Windows 安装包**（NSIS，138,749,758 字节 / 约 132 MB）。双击安装，可自选安装目录，自动创建桌面与开始菜单快捷方式，可在「Windows 设置 → 应用」或安装目录下的 `Uninstall MicroPilot.exe` 卸载。安装后双击图标约 1 秒内出现启动闪屏。 |
| `MicroPilot-Portable-1.4.0.exe` | **便携单文件版**（179,256,005 字节 / 约 171 MB）。双击直接运行，无需安装。首次启动时启动器窗口会在 1 秒内出现并把运行文件解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`（本机约 25 秒，视磁盘与杀毒软件而定），**之后每次启动直接复用缓存，约 1 秒内出现启动闪屏**。 |
| `MicroPilot-CacheCleaner.exe` | **便携版缓存清理工具**（约 70 KB，同时收录在仓库 [`tools/`](tools/)）。一键清除 `%LOCALAPPDATA%\MicroPilotPortable` 缓存，也可使用 `tools/clear-portable-cache.cmd`。 |

> 两个主产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1 以及模拟器、语法检查脚本与 MCP stdio 桥接脚本，**无需任何前置环境**。
>
> 安装包未做商业代码签名，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」，点击「更多信息 → 仍要运行」即可。
>
> **1.4.0 为 1.x 稳定线最新正式版**，在 1.3.0 基础上修复并加固内置模拟器，新增「专业 / 绚丽」界面风格选择；1.3.0 已整合 1.1.0 之后 2.1.0 Beta 与 2.2.0 Beta 的全部功能（含界面图形图片化），建议升级到 1.4.0。
>
> 早期版本（`v1.0.0`、`v1.1.0`、`v2.0.0-beta`）的源码已归档到 [`history/`](history/README.md)，对应安装包可在 [Releases](https://github.com/Asdqq12316/MicroPilot/releases) 中下载。

**系统要求**：Windows 10 / 11（x64）。macOS 与 Linux 需从源码运行（见下文）。

## 1.4.0 更新内容（包含自 1.3.0 起全部变更）

完整说明见 [`docs/release-notes-1.4.0.md`](docs/release-notes-1.4.0.md)。1.3.0 及更早版本的全部内容（界面图形图片化、界面优化、插件 UI 组件库、Thonny 文件逻辑、MCP 连接接口、性能优化设置、插件系统与便携版缓存清理工具）均已包含在 1.4.0 中，详见 [`docs/release-notes-1.3.0.md`](docs/release-notes-1.3.0.md)。

- **修复并加固内置模拟器**：修复旧模拟器进程延迟退出时向新会话误发退出事件、导致快速断开/重连后模拟器被误判为已退出的问题；隔离旧进程监听并增加 `spawn` 失败反馈与缺失运行时/脚本的明确提示；连接握手超时自动重试一次；修正过时的「未找到 Python，请在设置中配置 Python 路径」提示（现已内置 Python 运行时）。
- **界面风格选择（专业 / 绚丽）**：「设置 → 外观 → 界面风格」可随时切换并持久保存。专业为当前的中性灰简洁风格；绚丽恢复早期蓝色渐变、发光、毛玻璃、圆角与 Inter / JetBrains Mono 字体，欢迎页图标与模板配色同步点亮。暗色 / 亮色主题、4 套强调色与界面缩放均对两种风格生效；启动闪屏同步采用所选风格，Logo 仍为预渲染 PNG 图片。

## 1.3.0 更新内容（包含自 1.1.0 起全部变更）

1.3.0 是 1.x 稳定线上一正式版本，包含 1.1.0 之后 2.1.0 Beta、2.2.0 Beta 与 1.3.0 的全部内容，完整说明见 [`docs/release-notes-1.3.0.md`](docs/release-notes-1.3.0.md)。

- **界面图形图片化（1.3.0 新增）**：Logo 与全部界面图标在构建时预渲染为 PNG 图片（4 套强调色 Logo、92 个图标的 4x 雪碧图），运行时直接显示图片而不是实时绘制 SVG；启动闪屏 Logo 改为图片，版本号从 `app.getVersion()` 动态读取。
- **界面优化**：调研常见界面设计问题并逐项优化（完整对照见 [`docs/UI_OPTIMIZATION.md`](docs/UI_OPTIMIZATION.md)）——中性灰主题与单一低饱和强调色，移除全部渐变、发光、毛玻璃与装饰性动画，统一 3–6px 圆角；不再打包 Inter 字体，改用系统字体栈；重写启动闪屏；精简欢迎页文案；日志去掉 `▶ ✔ ✖ ⏹` 表情符号；布局与全部功能保持不变。
- **插件自带 UI 组件库**：`micropilot.ui.kit` 提供与宿主风格一致的组件（`Button`、`IconButton`、`Input`、`Textarea`、`Select`、`Checkbox`、`Field`、`Form`、`Panel`、`Section`、`Toolbar`、`List`、`Table`、`Tabs`、`Dialog`、`Menu`、`Badge`、`KV`、`Empty`、`Spinner`、`Glyph` 与 React Hooks），无需自带 CSS；新增 `ui.registerSidebarPanel`、`ui.registerWelcome`、`ui.addBodyClass`；新增 `filesystem` 权限（`micropilot.fsx` 本地文件与 `micropilot.workspace` 宿主动作）；`commands.execute/list`；示例插件新增使用组件库的「示例面板」。
- **Thonny 文件逻辑（系统自带插件 `system-thonny`）**：在「设置 → 外观 → 文件逻辑」中切换 `当前布局（MicroPilot）` 与 `Thonny 风格`。Thonny 风格下隐藏资源管理器与全局搜索，左侧显示系统插件提供的「此电脑」文件树（用户目录、桌面、文档、下载与全部磁盘），无打开文件时显示 Thonny 风格欢迎页与最近文件；运行前自动保存当前文件；系统插件不可卸载、不参与修复工具禁用与隔离，也可在命令面板搜索「切换文件逻辑」。
- **MCP 连接接口**：内置本地 MCP（Model Context Protocol）服务，监听 `127.0.0.1:3927`（被占用时自动顺延），JSON-RPC 2.0 over Streamable HTTP（`POST /mcp`、`GET /health`），附带 stdio 桥接脚本 `scripts/mcp-bridge.mjs`。共 16 个工具：`get_state`、`get_editor_text`、`set_editor_text`、`insert_editor_text`、`open_file`、`run_code`、`stop_run`、`connect_device`、`disconnect_device`、`list_device_files`、`read_device_file`、`write_device_file`、`list_project_files`、`read_project_file`、`write_project_file`、`get_output`。设置页「MCP 服务」支持启停、修改端口、查看状态与请求统计、一键复制 HTTP / stdio 配置；可导出 `mcp.json`、`mcp-stdio.json` 或配置包（两个配置 + `MCP-使用教程.md`），并内置分步教程与 Cursor / Claude Desktop / VS Code / Claude Code 配置示例，完整文档见 [`docs/MCP.md`](docs/MCP.md)。
- **性能优化设置**：设置页新增「性能」分组——性能模式（关闭缩略图、粘性滚动、平滑滚动与动画等）、界面动画开关、语法检查延迟（200 / 520 / 1000 ms）、外部修改检测间隔、状态栏性能指标（JS 堆内存与运行时长）；可查看上次启动各阶段耗时，并支持清空输出缓存与重载界面释放内存。
- **类 VS Code 的插件系统**：插件目录 `<用户数据>/plugins/<id>/`（`plugin.json` + 入口脚本，默认 `index.js`）；支持安装示例插件、从文件夹安装、从 `.zip` 压缩包安装、从 GitHub 仓库 / `.zip` / `plugin.json` 链接安装、启用 / 禁用、卸载、重新加载。权限模型包含 `commands`、`editor`、`ui`、`settings`、`storage`、`files`、`network`、`notifications`、`output`、`filesystem`；经 `ui` 权限可注入 CSS、添加状态栏项、追加菜单项、覆盖主题变量、注册侧栏面板与欢迎页；经 `settings` 权限可读写全部设置并监听变化；主进程静态扫描拦截高风险代码，沙箱屏蔽 `window` / `document` / `require` / `process` / `fetch` 等全局；管理页显示权限徽章、扫描等级与发现项；「修复工具」一键进入安全模式、禁用全部插件、清空插件存储并隔离损坏插件，支持安全模式退出与 `plugin-audit.log` 审计日志。插件规则与开发文档见 [`docs/PLUGIN_RULES.md`](docs/PLUGIN_RULES.md)、[`docs/PLUGINS.md`](docs/PLUGINS.md)。
- **便携版缓存清理工具**：新增 `tools/MicroPilot-CacheCleaner.exe`（NSIS 编译的单文件工具，支持 `/S` 静默模式）与 `tools/clear-portable-cache.cmd`，一键清理 `%LOCALAPPDATA%\MicroPilotPortable` 缓存；同时随 Release 附件发布。
- **历史归档**：`v1.1.0` 源码已移入 [`history/v1.1.0/`](history/v1.1.0/)；`history/` 现收录 `v1.0.0`、`v1.1.0`、`v2.0.0-beta` 三个版本的完整源码快照。
- **其他**：版本号升级为 `1.3.0`（1.x 稳定线），保留 1.1.0 的启动优化与便携版缓存启动器；功能清单扩展至 **69 项**，新功能测试扩展至 **22 步**；新增 `docs/UI_OPTIMIZATION.md`、`docs/MCP.md`、`docs/PLUGIN_RULES.md`、`docs/PLUGINS.md`。

> 插件系统说明：插件系统已随 1.3.0 进入稳定线，后续版本仍可能对插件清单、权限模型与宿主 API 进行调整，请插件开发者锁定 `apiVersion` 并关注 Release Notes；升级后如遇插件失效，可在「设置 → 插件 → 修复工具」中进入安全模式并禁用或卸载旧插件。

<details>
<summary>历史版本更新内容（1.1.0 / 2.1.0 Beta / 2.2.0 Beta，已包含在 1.3.0 中）</summary>

- **2.2.0 Beta**：界面优化（保持原有布局与全部功能）、插件 UI 组件库与宿主 API 扩展、Thonny 文件逻辑系统插件；功能清单 68 项，新功能测试 21 步。
- **2.1.0 Beta**：MCP 连接接口（16 个工具、配置导出与内置教程）、性能优化设置、类 VS Code 的插件系统（权限、界面定制、安全扫描与修复工具）、便携版缓存清理工具；功能清单 64 项，新功能测试 19 步。
- **1.1.0**：启动速度优化（Electron 就绪后立即显示启动闪屏、工具链检测后台并行、闪屏最短展示 1.5 秒）；便携版启动器重写为自定义 NSIS 缓存启动器（首次解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`，后续启动约 0.5 秒）；新增 `history/` 历史版本归档目录；功能与 1.0.0 一致（58 项）。

</details>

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

## 许可证

本项目基于 [MIT License](LICENSE) 开源。
