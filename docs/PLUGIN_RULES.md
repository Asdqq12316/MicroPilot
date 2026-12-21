# MicroPilot 插件规则（Plugin Rules）

> 适用版本：MicroPilot 2.1.0-beta 及后续 2.x 版本
>
> **重要声明：插件系统仍处于快速演进阶段，后续版本将进行大规模破坏性更新。** 包括但不限于：`plugin.json` 清单字段、权限模型、宿主 API（`micropilot.*`）、包格式、安装目录结构、沙箱实现与安全扫描规则都可能发生不兼容变更。插件开发者请务必在清单中声明 `apiVersion`，并在升级 MicroPilot 前阅读对应版本的 Release Notes；普通用户升级后如遇插件失效，可在「设置 → 插件 → 修复工具」中进入安全模式并禁用或卸载旧插件。

---

## 一、插件可以做什么

插件运行在 MicroPilot 渲染进程的受限沙箱中，通过宿主 API 按清单声明的权限访问能力。经用户启用后，插件**可以**：

- **修改所有界面元素**：注入自定义 CSS（`micropilot.ui.addStyle` / `addStyleFile`）、添加状态栏项（`addStatusBarItem`）、向菜单追加菜单项（`addMenuItem`）、修改主题 CSS 变量与强调色（`setAccent` / `setThemeVar`），以及在获得 `ui` 权限后通过 `micropilot.ui.dom` 查询和操作 DOM。
- **修改脚本与编辑器内容**：读取、替换、插入当前编辑器文本，读取选区、文件名与行数，打开项目内文件（`micropilot.editor.*`）。
- **修改软件设置**：读取与修改任意设置项（`micropilot.settings.get/set/onChange`），例如主题、缩进、自动保存、性能模式等。
- **注册命令与菜单**：命令进入命令面板（`Ctrl+Shift+P`）的「插件」分类，并可加入「工具」等菜单。
- **读写项目文件**：仅限当前打开项目内的相对路径（禁止 `..` 与绝对路径）。
- **使用插件私有存储**：每个插件在 `<用户数据>/plugin-data/<id>.json` 拥有独立存储（上限 512 KB）。
- **发起网络请求**：仅能通过 `micropilot.net.getText/request` 发起 http/https GET（12 秒超时，返回内容截断至 1 MB）。
- **输出日志与通知**：写入输出面板（前缀 `[插件]`）与界面 Toast 通知。

## 二、禁止行为与安全边界

以下行为被视为高风险，**静态安全扫描会在加载前拦截（`security.level = high`），插件不会被激活**，并在插件管理页标记为「已拦截」：

| 高风险行为 | 扫描规则示例 |
| --- | --- |
| 调用 `require()` 加载外部模块 | `require(` |
| 访问 Node.js / Electron 主进程能力 | `child_process`、`process.`、`ipcRenderer`、`electron` |
| 动态执行代码 | `eval(`、`new Function(` |
| 直接网络通信 | `WebSocket`、`XMLHttpRequest`、`navigator.sendBeacon` |
| 执行系统命令 / 修改注册表 | `execSync`、`spawnSync`、`execFile`、`powershell`、`cmd.exe`、`reg add`、`schtasks` |
| 直接访问文件系统或网络模块 | `fs.`、`os.`、`net.`、`http.` 等读写/执行调用 |

此外，沙箱会把 `window`、`document`、`globalThis`、`fetch`、`XMLHttpRequest`、`WebSocket`、`Function`、`require`、`process`、`electron`、`ipcRenderer`、`localStorage`、`sessionStorage`、`navigator`、`location`、`alert`、`self`、`top`、`parent` 等全局标识符屏蔽为 `undefined`，插件只能通过 `micropilot.*` API 获得授权能力（需要 DOM 时使用 `micropilot.ui.dom`）。

以下写法会被标记为**中风险**（`security.level = medium`，允许加载但会在管理页提示，用户可自行决定是否启用）：

- 直接访问 `document.`、`window.`、`navigator`；
- 直接调用 `fetch(`、动态 `import(`；
- 直接使用 `localStorage` / `sessionStorage`；
- 包含大量十六进制转义（`\xNN`）或 `atob(` 等可能用于混淆代码的写法。

### 强制规则

1. **最小权限**：只声明插件实际需要的权限，不得申请与功能无关的权限（尤其是 `ui`、`settings`、`files`、`network`）。
2. **不得窃取或外传数据**：不得读取用户源码、设置、设备信息后通过 `micropilot.net` 或任何方式外传；不得收集凭据、Token、Cookie。
3. **不得破坏用户数据**：不得批量删除项目文件、篡改与插件功能无关的设置；修改设置前应提示用户，并提供恢复方式。
4. **不得自我复制或持久化驻留**：不得在用户未确认的情况下写入新的插件、修改 `pluginsDisabled` / `pluginsSafeMode` 等安全设置，或尝试绕过安全模式。
5. **不得干扰安全机制**：不得伪造安全扫描结果、篡改插件目录之外的文件或尝试访问主进程。
6. **不得静默执行危险操作**：运行设备代码、写入项目文件、修改关键设置前应有明确的用户操作触发或提示。
7. **代码应可读**：禁止混淆、压缩或加密入口脚本；建议开源并填写仓库地址（`homepage`）。
8. **网络访问须透明**：使用 `network` 权限时，须在插件描述中说明访问的域名与用途。

违反上述规则的插件将被阻止加载或由修复工具隔离；对于已安装插件，用户可随时在插件管理页禁用或卸载。

## 三、权限清单

插件在 `plugin.json` 的 `permissions` 数组中声明权限；`"*"` 或 `"all"` 表示申请全部权限（不建议）。未声明 `permissions` 的旧版插件按最小兼容权限运行（`commands`、`editor`、`notifications`、`output`），无法使用界面、设置、存储、文件与网络 API。

| 权限 | 对应 API | 说明 |
| --- | --- | --- |
| `commands` | `micropilot.commands` | 注册命令（始终可用） |
| `notifications` | `micropilot.notify` | 界面通知（始终可用） |
| `output` | `micropilot.output` | 输出面板日志（始终可用） |
| `editor` | `micropilot.editor` | 读写当前编辑器内容、读取选区与文件名、打开项目文件 |
| `ui` | `micropilot.ui` | 注入样式、状态栏项、菜单项、主题变量、DOM 访问、注册侧栏面板与欢迎页、使用内置 UI 组件库 `ui.kit` |
| `settings` | `micropilot.settings` | 读取 / 修改设置并监听变化 |
| `storage` | `micropilot.storage` | 插件私有键值存储（持久化到 `plugin-data/<id>.json`） |
| `files` | `micropilot.files` | 读写当前项目内的文件（相对路径，禁止越界） |
| `filesystem` | `micropilot.fsx` / `micropilot.workspace` | 浏览与打开本地文件、最近文件，调用宿主的打开 / 保存 / 连接设备等动作；仅系统插件与明确声明的插件可用 |
| `network` | `micropilot.net` | 通过主进程发起 http/https GET 请求 |

未知权限名称会被忽略并在插件管理页提示。

> **系统插件**：`system-thonny` 为 MicroPilot 内置系统插件（提供 Thonny 文件逻辑），标记为「系统插件」，不可卸载，不参与修复工具的禁用与隔离，安全模式下仍会加载；任何插件不得使用 `system-` 开头的 ID 或声明 `"system": true`，否则安装会被拒绝。

## 四、安装来源与信任

支持以下安装方式（均在「设置 → 插件」中操作）：

1. **安装示例插件**：内置 `hello-plugin`，用于体验与学习。
2. **从文件夹安装**：选择包含 `plugin.json` 的文件夹，复制到 `<用户数据>/plugins/<id>/`。
3. **从压缩包安装**：选择 `.zip` 压缩包，自动解压并定位 `plugin.json`（根目录或单层文件夹内）。
4. **从链接安装**：
   - GitHub 仓库：`https://github.com/<用户>/<仓库>`（自动尝试 `main` / `master` 分支，支持 `/tree/<分支>/<子目录>`）；
   - `.zip` 直链：`https://.../plugin.zip`；
   - `plugin.json` 直链：连同 `main` 入口与 `styles` 样式文件一起下载（要求同源）。
5. **手动放入**：直接把插件文件夹放进插件目录后点击「重新加载」。

安装与卸载操作会记录到 `<用户数据>/plugin-audit.log`（时间、动作、插件 ID / 来源）。**从链接或压缩包安装等同于运行第三方代码**：请仅安装可信来源的插件，安装前确认权限清单与安全扫描结果。示例插件、官方文档不构成对第三方插件安全性的担保。

## 五、插件管理与修复工具

设置页「插件」分组提供完整的插件管理能力：

- **列表与搜索**：显示插件名称、版本、作者、API 版本、权限徽章、命令列表、安全扫描等级与发现项、加载错误。
- **启用 / 禁用**：开关即时生效，禁用后插件命令、菜单、状态栏项与样式立即移除。
- **卸载**：删除插件目录及其私有存储。
- **重新加载**：重新扫描插件目录并重新执行已启用插件。
- **打开插件目录 / 打开插件数据**：便于手动检查与清理。
- **修复工具**（一键恢复）：
  1. 开启**插件安全模式**（`pluginsSafeMode = true`），所有插件暂停加载；
  2. 禁用全部已安装插件（写入 `pluginsDisabled`）；
  3. 清空所有插件私有存储（`plugin-data/`）；
  4. 将 `plugin.json` 损坏或入口缺失的插件移动到 `<用户数据>/plugins-quarantine/<id>-<时间戳>/` 隔离；
  5. 生成修复报告并写入审计日志。
- **安全模式**：开启时设置页顶部显示提示条，可一键「退出安全模式」；安全模式下任何插件代码都不会执行，适合排查故障或恶意插件。

## 五点五、插件 UI 规范（2.2）

- 插件界面应优先使用 `micropilot.ui.kit` 提供的组件（按钮、输入框、下拉框、复选框、列表、表格、标签页、对话框、菜单、徽标、KV 等），不要自行引入框架或打包 React。
- 组件统一使用 `.pk-*` 样式类，自动适配暗 / 亮主题、强调色与界面缩放；如需自定义样式，请只修改自己挂载的节点，不要覆盖宿主全局样式或隐藏安全相关按钮。
- 插件界面不得伪装成系统弹窗诱导用户输入凭据，不得在未说明用途时修改文件或设置。

## 六、版本与兼容

- 插件清单建议声明 `"apiVersion": "2"`（2.1 规范）；未声明的按旧版规范（`apiVersion: "1"`）加载。
- 插件版本号遵循语义化版本（`主版本.次版本.修订号`）。
- **再次提醒**：2.1 插件规范为 beta 版本，后续版本将进行大规模破坏性更新，届时旧插件可能需要改造或重新安装；请以各版本 Release Notes 与 `docs/PLUGINS.md` 为准。

## 七、相关文档

- 插件开发文档与 API 参考：[`docs/PLUGINS.md`](PLUGINS.md)
- MCP 使用教程：[`docs/MCP.md`](MCP.md)
- 发布说明：[`docs/release-notes-2.1.0-beta.md`](release-notes-2.1.0-beta.md)
