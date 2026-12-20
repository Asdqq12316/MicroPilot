# MicroPilot 2.1.0 Beta

> ⚠️ **预发布版本（Beta）**：从 1.1.0 稳定线继续开发，包含仍在快速演进的插件系统。稳定使用建议继续选择 [v1.1.0](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.1.0)。

> 🚨 **插件系统破坏性更新预告**：插件系统目前处于 beta 阶段，**后续版本将对插件清单（`plugin.json`）、权限模型、宿主 API（`micropilot.*`）、包格式、安装目录与沙箱实现进行大规模破坏性更新**。旧插件可能需要改造或重新安装，请插件开发者锁定 `apiVersion` 并关注后续 Release Notes；普通用户升级后如遇插件失效，可在「设置 → 插件 → 修复工具」中进入安全模式并禁用或卸载旧插件。

## 下载

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `MicroPilot-Setup-2.1.0-beta.exe` | 139,332,067 字节（约 133 MB） | Windows 安装包（NSIS，x64）：可自选安装目录，创建桌面与开始菜单快捷方式，约 1 秒出现启动闪屏 |
| `MicroPilot-Portable-2.1.0-beta.exe` | 179,831,597 字节（约 171 MB） | 便携单文件版：无需安装，首次启动解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`，之后启动直接复用缓存 |
| `MicroPilot-CacheCleaner.exe` | 72,080 字节 | 便携版缓存清理工具（约 70 KB）：一键清除 `%LOCALAPPDATA%\MicroPilotPortable`，支持 `/S` 静默模式 |

两个主产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1、设备模拟器、语法检查脚本与 MCP stdio 桥接脚本，**无需安装 Python / Node.js 等任何前置环境**。安装包未做商业代码签名，首次运行 SmartScreen 提示时选择「更多信息 → 仍要运行」即可。

## 本次更新

### 1. MCP 连接接口（设置 → MCP 服务）

- 内置本地 **MCP（Model Context Protocol）** 服务：JSON-RPC 2.0 over Streamable HTTP，监听 `127.0.0.1:3927`（被占用时自动顺延端口），`POST /mcp`、`GET /health`，并附带 stdio 桥接脚本 `mcp-bridge.mjs`。
- **16 个工具**：`get_state`、`get_editor_text`、`set_editor_text`、`insert_editor_text`、`open_file`、`run_code`、`stop_run`、`connect_device`、`disconnect_device`、`list_device_files`、`read_device_file`、`write_device_file`、`list_project_files`、`read_project_file`、`write_project_file`、`get_output`。
- 设置页支持启停服务、修改端口、查看运行状态与请求统计、复制 HTTP / stdio 配置。
- **配置导出**：可导出 `mcp.json`（Streamable HTTP）、`mcp-stdio.json`（stdio 桥接，直接使用 MicroPilot 自带 Node 运行时，无需另装 Node.js），或一键导出配置包（两个配置 + `MCP-使用教程.md`）。
- **内置使用教程**：分步说明 + Cursor / Claude Desktop / VS Code / Claude Code 配置示例 + 验证方法 + 常见问题；完整文档见 [`docs/MCP.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/MCP.md)。

### 2. 性能优化设置（设置 → 性能）

- **性能模式**：一键关闭缩略图、粘性滚动、平滑滚动、连字、括号指导线等，语法检查延迟与外部修改检测间隔自动放宽。
- **界面动画与过渡**开关、**语法检查延迟**（200 / 520 / 1000 ms）、**外部修改检测间隔**（2.6s / 5s / 10s / 关闭）。
- **状态栏性能指标**：显示渲染进程 JS 堆内存与界面运行时长（每 2 秒刷新）。
- **启动耗时与内存**：查看上次启动各阶段耗时（加载配置 / 准备环境 / 构建界面 / 初始化编辑器 / 就绪）、主进程运行时间与内存；支持「清空输出缓存」与「重载界面并释放内存」。

### 3. 类 VS Code 的插件系统（设置 → 插件）

- **插件格式**：`<用户数据>/plugins/<id>/plugin.json` + 入口脚本（默认 `index.js`）+ 可选 `.css` 样式文件。
- **权限模型**：`commands`、`editor`、`ui`、`settings`、`storage`、`files`、`network`、`notifications`、`output`。插件仅能访问已授权 API，未授权 API 为 `undefined`。
- **丰富的界面与设置定制**（`ui` / `settings` 权限）：
  - 注入任意 CSS 修改界面样式（`ui.addStyle` / `ui.addStyleFile`）、覆盖主题变量与强调色；
  - 添加状态栏项（`ui.addStatusBarItem`，可绑定命令或点击回调）、向任意菜单追加菜单项（`ui.addMenuItem`）、访问 DOM（`ui.dom`）；
  - 读写全部设置并监听变化（`settings.get/set/onChange`）；
  - 读写编辑器与项目文件、独立持久化存储（`editor` / `files` / `storage`）。
- **安装方式**：安装示例插件、从文件夹安装、从 `.zip` 压缩包安装、从链接安装（GitHub 仓库地址 / `.zip` 直链 / `plugin.json` 直链）。
- **插件管理与修复工具**：
  - 静态安全扫描：拦截 `require`、`child_process`、`ipcRenderer`、`process`、`eval`、`new Function`、`WebSocket`、`XMLHttpRequest`、系统命令等高风险代码（标记「已拦截」，不执行）；对直接访问 `document`/`window`/`fetch`/`localStorage` 等写法给出中风险提示。
  - 沙箱：屏蔽 `window`、`document`、`require`、`process`、`fetch`、`localStorage` 等全局，仅暴露授权后的宿主 API。
  - 管理页展示权限徽章、安全扫描等级与发现项、命令列表与加载错误；支持启用 / 禁用、卸载、重新加载、打开插件目录与插件数据目录。
  - **修复工具**：一键进入安全模式（暂停全部插件）、禁用全部插件、清空所有插件私有存储、将损坏插件移动到 `plugins-quarantine/` 隔离，并输出修复报告；支持一键退出安全模式。
  - 审计日志：`plugin-audit.log` 记录安装 / 卸载 / 修复操作。

### 4. 便携版缓存清理工具

- 新增 `MicroPilot-CacheCleaner.exe`（NSIS 编译的单文件工具，约 70 KB）：双击清理 `%LOCALAPPDATA%\MicroPilotPortable` 缓存并提示结果；支持 `/S` 静默模式。
- 仓库同时提供 `tools/clear-portable-cache.cmd` 脚本（可带 `/S` 参数）。

### 5. 其他变更

- 从 1.1.0 稳定线继续开发，保留启动优化（立即显示闪屏、并行工具链检测）与便携版缓存启动器。
- `v1.1.0` 源码已移入 [`history/v1.1.0/`](https://github.com/Asdqq12316/MicroPilot/tree/main/history/v1.1.0)，`history/` 现收录 `v1.0.0`、`v1.1.0`、`v2.0.0-beta` 三个版本。
- 功能清单扩展至 **64 项**；设置中心现有 7 组（外观、编辑器、运行环境、设备与运行、性能、MCP 服务、插件）。
- 新增文档：[`docs/MCP.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/MCP.md)、[`docs/PLUGIN_RULES.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGIN_RULES.md)、[`docs/PLUGINS.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGINS.md)。

## 插件规则摘要（完整版见 docs/PLUGIN_RULES.md）

插件经用户启用后**可以**：修改所有界面元素（样式、状态栏、菜单、主题变量、DOM）、读写编辑器与项目文件、修改软件设置、注册命令、使用独立存储、经宿主 API 发起受限 GET 请求。

插件**不得**：

1. 调用 `require`、`child_process`、`process`、`ipcRenderer`、`eval`、`new Function`、`WebSocket`、`XMLHttpRequest` 或执行系统命令 / 修改注册表（静态扫描直接拦截）；
2. 窃取或外传用户源码、设置、设备信息、凭据、Token；
3. 批量删除或破坏用户数据，篡改与功能无关的设置；
4. 自我复制、静默安装其他插件或绕过安全模式 / 插件管理；
5. 干扰安全机制或访问插件目录之外的文件；
6. 静默执行危险操作（写入文件、运行设备代码、修改关键设置应有用户操作触发或提示）；
7. 混淆、压缩或加密入口脚本；使用网络权限须在描述中说明域名与用途。

违反规则的插件将被阻止加载，或由「修复工具」隔离；用户可随时禁用或卸载任意插件。**从链接 / 压缩包安装等同于运行第三方代码，请仅安装可信来源的插件。**

## 验证

- 新功能测试（`npm run test:features`，19 步）：开发版与打包版均全部通过，`failed: 0, consoleErrors: 0`。覆盖 MCP 握手 / 工具调用 / stdio 桥接 / 配置导出与教程、性能设置与状态栏指标、插件示例 / 命令 / 界面钩子 / 存储 / 启停卸载、文件夹安装、权限裁剪与沙箱、安全扫描拦截、修复工具、本地 HTTP 上的 zip 链接安装。
- 端到端回归（`scripts/e2e.mjs`，20 步）：全部通过，渲染进程控制台无错误。
- 安装包静默安装 / 启动 / 卸载流程验证通过。

## SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `MicroPilot-Setup-2.1.0-beta.exe` | `3aa1763091460ac6843fec9e2035fa079d8cea324ece475990854fbb58c814a3` |
| `MicroPilot-Portable-2.1.0-beta.exe` | `48579ce8d9130fcdeb74c3a0943d45ee930aaa25dd9b5fb2e52020ba96905c39` |
| `MicroPilot-CacheCleaner.exe` | `63f83ddc846918156ce4eb3245f348eab95f4ff8212b2248333fe0970d783203` |

## 升级说明

- 安装版直接覆盖安装即可，设置、项目与插件数据保留在 `%APPDATA%\MicroPilot`。
- 便携版升级会自动替换 `%LOCALAPPDATA%\MicroPilotPortable\app` 缓存；如遇异常可运行 `MicroPilot-CacheCleaner.exe` 清理缓存后重新启动。
- 插件系统为 beta 规范，后续版本可能发生破坏性变更，请勿在插件中存放不可恢复的数据。
