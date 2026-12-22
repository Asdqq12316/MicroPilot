# MicroPilot 1.3.0

> **正式版**：1.3.0 是 1.x 稳定线的最新正式版本，整合了 1.1.0 之后 2.1.0 Beta 与 2.2.0 Beta 的全部能力（MCP 连接接口、性能优化设置、插件系统与插件 UI 组件库、Thonny 文件逻辑系统插件、界面优化），并新增**界面图形图片化**。原 2.1.0 Beta / 2.2.0 Beta 预发布版本已被 1.3.0 取代，建议所有用户升级到 1.3.0。

## 下载

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `MicroPilot-Setup-1.3.0.exe` | 138,425,492 字节（约 132 MB） | Windows 安装包（NSIS，x64）：可自选安装目录，创建桌面与开始菜单快捷方式，约 1 秒出现启动闪屏 |
| `MicroPilot-Portable-1.3.0.exe` | 178,893,755 字节（约 171 MB） | 便携单文件版：无需安装，首次启动解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`，之后启动直接复用缓存 |
| `MicroPilot-CacheCleaner.exe` | 72,080 字节（约 70 KB） | 便携版缓存清理工具：一键清除 `%LOCALAPPDATA%\MicroPilotPortable`，支持 `/S` 静默模式 |

两个主产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1、设备模拟器、语法检查脚本与 MCP stdio 桥接脚本，**无需安装 Python / Node.js 等任何前置环境**。安装包未做商业代码签名，首次运行 SmartScreen 提示时选择「更多信息 → 仍要运行」即可。

## 自 1.1.0 起的更新总览

- **界面优化**：中性灰配色与单一低饱和强调色，系统字体，移除渐变、发光、毛玻璃与装饰性动画，统一 3–6px 圆角；精简文案与日志符号。
- **界面图形图片化（1.3.0 新增）**：Logo 与全部界面图标在构建时预渲染为 PNG 图片（4 套强调色 Logo、图标雪碧图），运行时直接显示图片而不是实时绘制 SVG；启动闪屏 Logo 同样改为图片并动态读取版本号。
- **插件 UI 组件库与宿主 API 扩展**：`micropilot.ui.kit`（Button / Input / Select / Table / Tabs / Dialog 等组件），侧栏面板、欢迎页、活动栏按钮挂载点，`filesystem` 权限与 `commands.execute/list`。
- **Thonny 文件逻辑（系统插件 `system-thonny`）**：左侧「此电脑」文件树 + Thonny 风格欢迎页与最近文件，设置中一键切换文件逻辑，运行前自动保存。
- **MCP 连接接口**：内置本地 MCP 服务（16 个工具），配置导出与内置使用教程。
- **性能优化设置**：性能模式、界面动画开关、语法检查延迟、外部修改检测间隔、状态栏性能指标、启动耗时与内存查看。
- **类 VS Code 的插件系统**：权限模型、界面与设置定制、静态安全扫描、沙箱、修复工具与审计日志。
- **便携版缓存清理工具**：`MicroPilot-CacheCleaner.exe` 与 `tools/clear-portable-cache.cmd`。
- **历史归档**：`v1.1.0` 源码移入 `history/v1.1.0/`。

## 1. 界面优化（保持原有布局与全部功能）

调研了常见界面设计问题与专业工具软件的做法，针对本项目逐项优化，详细对照表见 [`docs/UI_OPTIMIZATION.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/UI_OPTIMIZATION.md)：

- **配色**：深色主题由蓝黑改为中性灰（`#171717` / `#1b1b1b` / `#1e1e1e`），亮色主题同步改为中性灰；去掉青色第二强调色，每个视图只保留一个低饱和强调色（默认 `#4a7fb5`，可选蓝 / 紫 / 绿 / 琥珀）。
- **去掉装饰材质**：移除全部渐变（Logo、标题文字、启动页、欢迎页背景）、发光阴影、毛玻璃（`backdrop-filter`）与半透明卡片；浮层仅保留单一阴影层级。
- **去掉装饰动效**：删除脉冲点、流光（shimmer / shine）、按钮光晕、卡片悬浮上浮与 `cubic-bezier` 弹跳；只保留 hover、进度、加载旋转、Toast 等状态反馈动效（≤ 200ms）。
- **几何与层级**：统一 3–6px 圆角与细边框，取消胶囊按钮与多层卡片套卡片。
- **字体**：不再打包 `Inter` 与 `JetBrains Mono` 网络字体，界面使用系统字体栈（Segoe UI Variable / Segoe UI / Microsoft YaHei UI），等宽使用系统等宽字体。
- **启动闪屏重写**：中性灰背景、单色 Logo、纯色细进度条，保留真实分阶段进度与 5 步状态指示。
- **文案与符号**：精简欢迎页与功能清单中的营销化文案；日志中的 `▶ ✔ ✖ ⏹` 改为 `>`、`[完成]`、`[错误]`、`[停止]`；示例插件状态栏去掉 `✨`。
- 布局结构、快捷键、菜单与全部既有功能保持不变。

## 2. 界面图形图片化（1.3.0 新增）

- **Logo 图片化**：标题栏、欢迎页、关于弹窗与启动闪屏的 Logo 改为预渲染的 PNG 图片（256×256，蓝 / 紫 / 绿 / 琥珀 4 套强调色），切换强调色时直接切换对应图片。
- **图标图片化**：界面使用的 92 个图标在构建时由 `scripts/make-ui-assets.mjs` 预渲染为一张 4x 分辨率的 PNG 雪碧图（`src/assets/icons.png`），运行时通过 CSS `mask` 显示并按 `currentColor` 着色，**不再在界面中实时绘制 SVG 图标**；新增图标只需在 `src/lib/icon-names.json` 中登记后运行 `npm run ui-assets`。
- **启动闪屏**：闪屏 Logo 改为 `electron/assets/logo.png` 图片，版本号改为从主进程 `app.getVersion()` 动态读取，不再写死在页面中。
- **效果**：界面图形全部来自静态图片资源，绘制更轻量、显示更稳定；布局、配色、悬停与主题切换行为与之前保持一致。

## 3. 插件自带 UI 组件库与宿主 API 扩展

- **`micropilot.ui.kit`（权限 `ui`）**：与宿主风格一致的 React 组件库，插件无需自带 CSS 或打包 React：
  - 基础：`h`（`React.createElement`）、`React`、`useState` / `useEffect` / `useMemo` / `useCallback` / `useRef`、`Glyph`（内置图标）；
  - 控件：`Button`、`IconButton`、`Input`、`Textarea`、`Select`、`Checkbox`、`Field`、`Form`、`Toolbar`、`Badge`；
  - 容器：`Panel`、`Section`、`Text`、`Title`、`List`、`Table`、`Tabs`、`Dialog`、`Menu`、`KV`、`Empty`、`Spinner`；
  - 样式类统一为 `.pk-*`，自动跟随主题、强调色与界面缩放。
- **界面挂载点**：
  - `ui.registerSidebarPanel({ id, title, icon, order, mode, render })`：注册侧栏面板与活动栏按钮（`mode: 'thonny' | 'micro'` 可限定只在某文件逻辑下显示）；
  - `ui.registerWelcome({ id, mode, render })`：注册自定义欢迎页（无打开文件时显示）；
  - `ui.addBodyClass(name)` → `{ set(on), dispose() }`：切换 `body` 上的样式类。
- **新权限 `filesystem`**：`micropilot.fsx` 提供本地文件系统能力（`roots`、`listDir`、`stat`、`readFile`、`writeFile`、`createFile`、`createDir`、`rename`、`trash`、`reveal`、`openFile`、`activeFile`、`recentFiles`），`micropilot.workspace` 提供打开文件 / 文件夹对话框、新建文件、保存、连接模拟器、读取 / 切换文件逻辑、切换侧栏面板等宿主动作。
- **命令 API**：`commands.execute(idOrTitle)`、`commands.list()`；`micropilot.version` 为 `"2.2"`。
- **示例插件更新**：新增「示例面板」侧栏面板，演示按钮计数、输入框、下拉框、复选框、列表、表格、详情、标签页与对话框；状态栏文案去掉表情符号。
- 插件管理页的权限徽章新增「本地文件」，修复工具与安全模式不会禁用或隔离系统插件。

## 4. Thonny 文件逻辑（系统自带插件 `system-thonny`）

- 新增系统插件 **Thonny 文件逻辑**（`<用户数据>/plugins/system-thonny/`，随应用自动安装与更新，标记为「系统插件」，**不可卸载**，不参与修复工具的禁用与隔离）。
- **设置 → 外观 → 文件逻辑** 新增切换项：`当前布局（MicroPilot）` / `Thonny 风格`（设置项 `fileMode: 'micro' | 'thonny'`），修改即时生效并自动保存：
  - **当前布局**：与之前相同的资源管理器、全局搜索、项目模板、项目同步等逻辑；
  - **Thonny 风格**：左侧活动栏隐藏资源管理器与全局搜索，显示系统插件提供的「此电脑」文件树——根节点为用户目录、桌面、文档、下载与全部磁盘盘符，按需展开目录、点击文件直接打开；不依赖项目文件夹；状态栏隐藏项目名。
- **Thonny 风格欢迎页**：无打开文件时显示「打开文件… / 新建文件 / 保存当前文件 / 连接内置模拟器」与最近文件列表（`recentFiles` 记录最近打开或保存的本地文件，最多 20 条）。
- **运行前自动保存**：Thonny 模式下按 F5 / Shift+F5 运行前，若当前文件有未保存修改会先保存（未命名文件弹出保存对话框，取消则中止运行），与 Thonny 的行为一致。
- 系统插件同时注册命令「切换文件逻辑（MicroPilot / Thonny）」，可在命令面板（`Ctrl+Shift+P`）中直接切换。
- 若在插件页禁用了 `system-thonny`，设置页会提示并自动回退到当前布局；重新启用后即可恢复。

## 5. MCP 连接接口（设置 → MCP 服务）

- 内置本地 **MCP（Model Context Protocol）** 服务：JSON-RPC 2.0 over Streamable HTTP，监听 `127.0.0.1:3927`（被占用时自动顺延端口），`POST /mcp`、`GET /health`，并附带 stdio 桥接脚本 `mcp-bridge.mjs`。
- **16 个工具**：`get_state`、`get_editor_text`、`set_editor_text`、`insert_editor_text`、`open_file`、`run_code`、`stop_run`、`connect_device`、`disconnect_device`、`list_device_files`、`read_device_file`、`write_device_file`、`list_project_files`、`read_project_file`、`write_project_file`、`get_output`。
- 设置页支持启停服务、修改端口、查看运行状态与请求统计、复制 HTTP / stdio 配置。
- **配置导出**：可导出 `mcp.json`（Streamable HTTP）、`mcp-stdio.json`（stdio 桥接，直接使用 MicroPilot 自带 Node 运行时，无需另装 Node.js），或一键导出配置包（两个配置 + `MCP-使用教程.md`）。
- **内置使用教程**：分步说明 + Cursor / Claude Desktop / VS Code / Claude Code 配置示例 + 验证方法 + 常见问题；完整文档见 [`docs/MCP.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/MCP.md)。

## 6. 性能优化设置（设置 → 性能）

- **性能模式**：一键关闭缩略图、粘性滚动、平滑滚动、连字、括号指导线等，语法检查延迟与外部修改检测间隔自动放宽。
- **界面动画与过渡**开关、**语法检查延迟**（200 / 520 / 1000 ms）、**外部修改检测间隔**（2.6s / 5s / 10s / 关闭）。
- **状态栏性能指标**：显示渲染进程 JS 堆内存与界面运行时长（每 2 秒刷新）。
- **启动耗时与内存**：查看上次启动各阶段耗时（加载配置 / 准备环境 / 构建界面 / 初始化编辑器 / 就绪）、主进程运行时间与内存；支持「清空输出缓存」与「重载界面并释放内存」。

## 7. 类 VS Code 的插件系统（设置 → 插件）

- **插件格式**：`<用户数据>/plugins/<id>/plugin.json` + 入口脚本（默认 `index.js`）+ 可选 `.css` 样式文件。
- **权限模型**：`commands`、`editor`、`ui`、`settings`、`storage`、`files`、`network`、`notifications`、`output`、`filesystem`。插件仅能访问已授权 API，未授权 API 为 `undefined`。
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

## 8. 便携版缓存清理工具

- `MicroPilot-CacheCleaner.exe`（NSIS 编译的单文件工具，约 70 KB）：双击清理 `%LOCALAPPDATA%\MicroPilotPortable` 缓存并提示结果；支持 `/S` 静默模式。
- 仓库同时提供 `tools/clear-portable-cache.cmd` 脚本（可带 `/S` 参数）。

## 9. 其他变更

- 版本号升级为 `1.3.0`（1.x 稳定线）；功能清单扩展至 **69 项**（新增：克制的界面设计、界面图形图片化、Thonny 文件逻辑（系统插件）、一键切换文件逻辑、插件 UI 组件库、MCP 连接接口、MCP 配置导出与内置教程、性能优化设置、插件系统、插件权限与修复工具、便携版缓存清理工具等）。
- 新功能测试扩展至 **22 步**（新增界面图形图片化断言：标题栏 Logo 为图片且已加载、图标使用预渲染雪碧图、标题栏 / 活动栏 / 欢迎页无运行时 SVG），端到端回归保持 **20 步**。
- 新增 [`docs/UI_OPTIMIZATION.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/UI_OPTIMIZATION.md)、[`docs/MCP.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/MCP.md)、[`docs/PLUGIN_RULES.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGIN_RULES.md)、[`docs/PLUGINS.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGINS.md)；更新 `README.md` 与 `history/README.md`。
- `v1.1.0` 源码已移入 [`history/v1.1.0/`](https://github.com/Asdqq12316/MicroPilot/tree/main/history/v1.1.0)，`history/` 收录 `v1.0.0`、`v1.1.0`、`v2.0.0-beta` 三个版本的完整源码快照。

## 插件规则摘要（完整版见 docs/PLUGIN_RULES.md）

插件经用户启用后**可以**：修改所有界面元素（样式、状态栏、菜单、主题变量、DOM、侧栏面板与欢迎页）、使用内置 UI 组件库、读写编辑器与项目文件、经 `filesystem` 权限打开 / 读写本地文件、修改软件设置、注册命令、使用独立存储、经宿主 API 发起受限 GET 请求。

插件**不得**：

1. 调用 `require`、`child_process`、`process`、`ipcRenderer`、`eval`、`new Function`、`WebSocket`、`XMLHttpRequest` 或执行系统命令 / 修改注册表（静态扫描直接拦截）；
2. 窃取或外传用户源码、设置、设备信息、凭据、Token；
3. 批量删除或破坏用户数据，篡改与功能无关的设置；
4. 自我复制、静默安装其他插件、冒充系统插件（`id` 以 `system-` 开头或声明 `system: true` 的插件会被拒绝安装）或绕过安全模式 / 插件管理；
5. 干扰安全机制或访问插件目录之外的文件；
6. 静默执行危险操作（写入文件、运行设备代码、修改关键设置应有用户操作触发或提示）；
7. 混淆、压缩或加密入口脚本；使用网络权限须在描述中说明域名与用途。

违反规则的插件将被阻止加载，或由「修复工具」隔离；用户可随时禁用或卸载任意用户插件。**从链接 / 压缩包安装等同于运行第三方代码，请仅安装可信来源的插件。**

## 验证

- 新功能测试（`npm run test:features`，22 步）：开发版、免安装目录版与静默安装后的安装版均全部通过，`failed: 0, consoleErrors: 0`。覆盖界面图形图片化、MCP 握手 / 工具调用 / stdio 桥接 / 配置导出与教程、性能设置与状态栏指标、插件示例 / 命令 / 界面钩子 / 存储 / 启停卸载、UI 组件库侧栏面板交互、文件夹安装、权限裁剪与沙箱、安全扫描拦截、修复工具、本地 HTTP 上的 zip 链接安装、系统插件 `system-thonny`（清单校验 / 不可卸载 / Thonny 模式切换 / 此电脑文件树 / 最近文件 / Thonny 欢迎页）。
- 端到端回归（`scripts/e2e.mjs`，20 步）：开发版与免安装目录版均全部通过，渲染进程控制台无错误。
- 启动闪屏检查：打包版闪屏 Logo 为 PNG 图片且加载成功（256px），版本号显示 `v1.3.0`，页面内无 SVG。
- 安装包静默安装 / 启动 / 卸载流程验证通过：安装 603 个文件（约 408.7 MB），桌面与开始菜单快捷方式、卸载注册表项正常创建；卸载后安装目录、快捷方式与注册表项全部清除。

## SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `MicroPilot-Setup-1.3.0.exe` | `57952e26c2842c3ca6f080c7a07e1bae8e7dc09b8736937504f7ad45f5dee264` |
| `MicroPilot-Portable-1.3.0.exe` | `13c3e83935a1c6a670375b5a30d3040ecc241768c31d322f7752d1b2e6a6b944` |
| `MicroPilot-CacheCleaner.exe` | `63f83ddc846918156ce4eb3245f348eab95f4ff8212b2248333fe0970d783203` |

## 升级说明

- 安装版直接覆盖安装即可，设置、项目与插件数据保留在 `%APPDATA%\MicroPilot`；首次启动会自动写入系统插件 `plugins/system-thonny/`。
- 便携版升级会自动替换 `%LOCALAPPDATA%\MicroPilotPortable\app` 缓存；如遇异常可运行 `MicroPilot-CacheCleaner.exe` 清理缓存后重新启动。
- 插件系统已随 1.3.0 进入稳定线，后续版本仍可能对插件清单、权限模型与宿主 API 进行调整，请锁定 `apiVersion` 并关注 Release Notes。
