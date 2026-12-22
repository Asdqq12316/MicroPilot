# MicroPilot 2.2.0 Beta

> ⚠️ **预发布版本（Beta）**：在 2.1.0-beta 基础上继续迭代。2.2.0 Beta 的全部内容已包含在正式版 [v1.3.0](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.3.0) 中，建议使用 1.3.0。

> 🚨 **插件系统破坏性更新预告**：插件系统目前处于 beta 阶段，**后续版本将对插件清单（`plugin.json`）、权限模型、宿主 API（`micropilot.*`）、包格式、安装目录与沙箱实现进行大规模破坏性更新**。旧插件可能需要改造或重新安装，请插件开发者锁定 `apiVersion` 并关注后续 Release Notes；普通用户升级后如遇插件失效，可在「设置 → 插件 → 修复工具」中进入安全模式并禁用或卸载旧插件。

## 下载

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `MicroPilot-Setup-2.2.0-beta.exe` | 138,210,899 字节（约 132 MB） | Windows 安装包（NSIS，x64）：可自选安装目录，创建桌面与开始菜单快捷方式 |
| `MicroPilot-Portable-2.2.0-beta.exe` | 178,679,527 字节（约 170 MB） | 便携单文件版：无需安装，首次启动解压到 `%LOCALAPPDATA%\MicroPilotPortable\app`，之后启动直接复用缓存 |
| `MicroPilot-CacheCleaner.exe` | 72,080 字节 | 便携版缓存清理工具：一键清除 `%LOCALAPPDATA%\MicroPilotPortable`，支持 `/S` 静默模式 |

两个主产物均自带 Electron 运行时、便携 Python 3.13.14、esptool 4.8.1、设备模拟器、语法检查脚本与 MCP stdio 桥接脚本，**无需安装 Python / Node.js 等任何前置环境**。安装包未做商业代码签名，首次运行 SmartScreen 提示时选择「更多信息 → 仍要运行」即可。

## 本次更新

### 1. 界面优化（保持原有布局与全部功能）

调研了常见界面设计问题与专业工具软件的做法，针对本项目逐项优化，详细对照表见 [`docs/UI_OPTIMIZATION.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/UI_OPTIMIZATION.md)：

- **配色**：深色主题由蓝黑改为中性灰（`#171717` / `#1b1b1b` / `#1e1e1e`），亮色主题同步改为中性灰；去掉青色第二强调色，每个视图只保留一个低饱和强调色（默认 `#4a7fb5`，可选蓝 / 紫 / 绿 / 琥珀）。
- **去掉装饰材质**：移除全部渐变（Logo、标题文字、启动页、欢迎页背景）、发光阴影、毛玻璃（`backdrop-filter`）与半透明卡片；浮层仅保留单一阴影层级。
- **去掉装饰动效**：删除脉冲点、流光（shimmer / shine）、按钮光晕、卡片悬浮上浮与 `cubic-bezier` 弹跳；只保留 hover、进度、加载旋转、Toast 等状态反馈动效（≤ 200ms）。
- **几何与层级**：统一 3–6px 圆角与细边框，取消胶囊按钮与多层卡片套卡片。
- **字体**：不再打包 `Inter` 与 `JetBrains Mono` 网络字体，界面使用系统字体栈（Segoe UI Variable / Segoe UI / Microsoft YaHei UI），等宽使用系统等宽字体。
- **启动闪屏重写**：中性灰背景、单色 Logo、纯色细进度条，保留真实分阶段进度与 5 步状态指示。
- **文案与符号**：精简欢迎页与功能清单中的营销化文案；日志中的 `▶ ✔ ✖ ⏹` 改为 `>`、`[完成]`、`[错误]`、`[停止]`；示例插件状态栏去掉 `✨`。
- 布局结构、快捷键、菜单与全部既有功能保持不变。

### 2. 插件自带 UI 组件库与宿主 API 扩展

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
- **示例插件更新（2.2.0）**：新增「示例面板」侧栏面板，演示按钮计数、输入框、下拉框、复选框、列表、表格、详情、标签页与对话框；状态栏文案去掉表情符号。
- 插件管理页的权限徽章新增「本地文件」，修复工具与安全模式不会禁用或隔离系统插件。

### 3. Thonny 文件逻辑（系统自带插件 `system-thonny`）

- 新增系统插件 **Thonny 文件逻辑**（`<用户数据>/plugins/system-thonny/`，随应用自动安装与更新，标记为「系统插件」，**不可卸载**，不参与修复工具的禁用与隔离）。
- **设置 → 外观 → 文件逻辑** 新增切换项：`当前布局（MicroPilot）` / `Thonny 风格`（设置项 `fileMode: 'micro' | 'thonny'`），修改即时生效并自动保存：
  - **当前布局**：与 2.1 相同的资源管理器、全局搜索、项目模板、项目同步等逻辑；
  - **Thonny 风格**：左侧活动栏隐藏资源管理器与全局搜索，显示系统插件提供的「此电脑」文件树——根节点为用户目录、桌面、文档、下载与全部磁盘盘符，按需展开目录、点击文件直接打开；不依赖项目文件夹；状态栏隐藏项目名。
- **Thonny 风格欢迎页**：无打开文件时显示「打开文件… / 新建文件 / 保存当前文件 / 连接内置模拟器」与最近文件列表（`recentFiles` 记录最近打开或保存的本地文件，最多 20 条）。
- **运行前自动保存**：Thonny 模式下按 F5 / Shift+F5 运行前，若当前文件有未保存修改会先保存（未命名文件弹出保存对话框，取消则中止运行），与 Thonny 的行为一致。
- 系统插件同时注册命令「切换文件逻辑（MicroPilot / Thonny）」，可在命令面板（`Ctrl+Shift+P`）中直接切换。
- 若在插件页禁用了 `system-thonny`，设置页会提示并自动回退到当前布局；重新启用后即可恢复。

### 4. 其他变更

- 版本号升级为 `2.2.0-beta`；功能清单扩展至 **68 项**（新增：克制的界面设计、Thonny 文件逻辑（系统插件）、一键切换文件逻辑、插件 UI 组件库）。
- 新功能测试扩展至 **21 步**（新增 UI 组件库面板交互、Thonny 文件模式切换 / 此电脑文件树 / 最近文件 / Thonny 欢迎页），端到端回归保持 **20 步**。
- 新增文档 [`docs/UI_OPTIMIZATION.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/UI_OPTIMIZATION.md)；更新 [`docs/PLUGINS.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGINS.md)、[`docs/PLUGIN_RULES.md`](https://github.com/Asdqq12316/MicroPilot/blob/main/docs/PLUGIN_RULES.md)、`README.md` 与 `history/README.md`。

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

- 新功能测试（`npm run test:features`，21 步）：开发版与打包版均全部通过，`failed: 0, consoleErrors: 0`。在 2.1 的 MCP / 性能 / 插件用例基础上，新增 UI 组件库侧栏面板交互、系统插件 `system-thonny` 清单与不可卸载校验、Thonny 模式切换、此电脑文件树、最近文件记录与 Thonny 欢迎页测试。
- 端到端回归（`scripts/e2e.mjs`，20 步）：全部通过，渲染进程控制台无错误。
- 安装包静默安装 / 启动 / 卸载流程验证通过。

## SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `MicroPilot-Setup-2.2.0-beta.exe` | `edd86856a034b2caaca0404ee3de5c3f09e5c1b09b225320588467b3e9cdb559` |
| `MicroPilot-Portable-2.2.0-beta.exe` | `71f206d792bb437306d2d65ff4848e0a82aae612c12522e46ce390128ebcc1ec` |
| `MicroPilot-CacheCleaner.exe` | `63f83ddc846918156ce4eb3245f348eab95f4ff8212b2248333fe0970d783203` |

## 升级说明

- 安装版直接覆盖安装即可，设置、项目与插件数据保留在 `%APPDATA%\MicroPilot`；首次启动会自动写入系统插件 `plugins/system-thonny/`。
- 便携版升级会自动替换 `%LOCALAPPDATA%\MicroPilotPortable\app` 缓存；如遇异常可运行 `MicroPilot-CacheCleaner.exe` 清理缓存后重新启动。
- 插件系统为 beta 规范，后续版本可能发生破坏性变更，请勿在插件中存放不可恢复的数据。
