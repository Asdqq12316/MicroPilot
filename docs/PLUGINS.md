# MicroPilot 插件开发文档（2.2.0-beta）

> **破坏性更新声明**：插件系统处于 beta 阶段，后续版本将对清单字段、权限模型、宿主 API、包格式与沙箱实现进行大规模破坏性更新。请锁定 `apiVersion` 并关注 Release Notes。
>
> 插件行为规范与安全规则见 [`docs/PLUGIN_RULES.md`](PLUGIN_RULES.md)。

## 1. 目录结构

插件安装在 `<用户数据>/plugins/<id>/`（Windows 下用户数据目录通常为 `%APPDATA%\MicroPilot`）：

```
<userData>/plugins/my-plugin/
├── plugin.json      # 清单（必需）
├── index.js         # 入口脚本（默认，可由 main 指定）
└── style.css        # 可选：样式文件，经 ui.addStyleFile('style.css') 注入
```

相关目录：

| 路径 | 说明 |
| --- | --- |
| `<userData>/plugins/` | 插件安装目录 |
| `<userData>/plugin-data/<id>.json` | 插件私有存储（由 `micropilot.storage` 自动维护，上限 512 KB） |
| `<userData>/plugins-quarantine/` | 修复工具隔离的损坏插件 |
| `<userData>/plugin-audit.log` | 插件安装 / 卸载 / 修复审计日志（JSON Lines） |

## 2. 清单 `plugin.json`

```json
{
  "id": "my-plugin",
  "name": "我的插件",
  "version": "1.0.0",
  "description": "一句话说明插件功能",
  "author": "你的名字",
  "homepage": "https://github.com/you/my-plugin",
  "main": "index.js",
  "apiVersion": "2",
  "permissions": ["commands", "editor", "ui", "settings", "storage", "notifications", "output"],
  "styles": ["style.css"]
}
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 插件唯一标识，仅允许字母、数字、`.`、`_`、`-`，最长 49 字符，需与安装目录一致 |
| `name` | 是 | 显示名称 |
| `version` | 是 | 语义化版本号 |
| `description` | 否 | 功能描述 |
| `author` | 否 | 作者 |
| `homepage` | 否 | 仓库或主页链接 |
| `main` | 否 | 入口脚本，默认 `index.js` |
| `apiVersion` | 否 | 插件规范版本，2.2 建议填 `"2"`；缺省按 `"1"` 旧版规范处理 |
| `permissions` | 否 | 权限数组，见下表；`"*"` 或 `"all"` 申请全部权限。**缺省时按旧版最小权限运行** |
| `styles` | 否 | 样式文件列表（相对插件目录的 `.css`）；插件目录顶层的 `.css` 也会被读取 |
| `contributes` | 否 | 预留的声明式贡献点（当前版本以 API 注册为准） |

### 权限

| 权限 | 能力 | 未授权时 |
| --- | --- | --- |
| `commands` | `micropilot.commands.register` | 始终可用 |
| `notifications` | `micropilot.notify.*` | 始终可用 |
| `output` | `micropilot.output.*` | 始终可用 |
| `editor` | `micropilot.editor.*` | `micropilot.editor` 为 `undefined` |
| `ui` | `micropilot.ui.*` | `micropilot.ui` 为 `undefined` |
| `settings` | `micropilot.settings.*` | `micropilot.settings` 为 `undefined` |
| `storage` | `micropilot.storage.*` | `micropilot.storage` 为 `undefined` |
| `files` | `micropilot.files.*`（项目内文件） | `micropilot.files` 为 `undefined` |
| `filesystem` | `micropilot.fsx.*`、`micropilot.workspace.*`（本地文件与宿主动作） | `micropilot.fsx` / `micropilot.workspace` 为 `undefined` |
| `network` | `micropilot.net.*` | `micropilot.net` 为 `undefined` |

## 3. 入口脚本

入口通过 CommonJS 风格导出 `activate(micropilot)`，可返回清理函数或调用 `micropilot.registerCleanup(fn)`：

```js
module.exports = {
  activate(micropilot) {
    micropilot.commands.register('hello', '打个招呼', () => {
      const name = micropilot.editor.getFileName() || 'main.py';
      micropilot.editor.insertText('# hello from my-plugin · ' + name + '\n');
      micropilot.notify.success('已插入注释');
    });

    const status = micropilot.ui.addStatusBarItem({
      id: 'my-status',
      text: '我的插件',
      tooltip: '点击执行',
      command: 'hello',
    });
    const style = micropilot.ui.addStyleFile('style.css');

    micropilot.registerCleanup(() => {
      status.dispose();
      style.dispose();
    });
  },
};
```

- 脚本在 `"use strict"` 沙箱中执行，`window`、`document`、`require`、`process`、`fetch`、`localStorage` 等全局被屏蔽为 `undefined`。
- `activate` 可以是 `async` 函数；激活失败会在插件管理页显示「加载出错」及错误信息，并回收已创建的资源。
- 禁用、卸载或重新加载插件时，所有 `dispose()` / 清理函数会按逆序执行，命令、样式、状态栏项、菜单项与事件监听会被移除。

## 4. 宿主 API（`micropilot`）

### 基础

| 成员 | 说明 |
| --- | --- |
| `micropilot.version` | 宿主 API 版本字符串（`"2.2"`） |
| `micropilot.plugin` | `{ id, name, version, dir, apiVersion, system }` |
| `micropilot.registerCleanup(fn)` | 注册清理函数，插件卸载 / 禁用 / 重载时调用 |

### `commands`（始终可用）

- `register(id, title, run)` → `{ dispose() }`：注册命令，`id` 在插件内唯一；`run` 可返回 Promise。命令出现在命令面板「插件」分类中。
- `execute(idOrTitle)`：执行本插件已注册的命令，返回 `boolean`。
- `list()`：返回本插件已注册命令 `[{ id, title }]`。

### `output` / `notify`（始终可用）

- `output.log/info/warn/error(text)`：写入输出面板（前缀 `[插件] `）。
- `notify.info/success/warn/error(message)`：界面 Toast 通知。

### `editor`（权限 `editor`）

| 方法 | 说明 |
| --- | --- |
| `getText()` | 当前标签页文本 |
| `setText(text)` | 替换当前编辑器全部内容（无标签页时新建未命名文件） |
| `insertText(text)` | 在光标处插入文本 |
| `replaceSelection(text)` | 替换当前选区（等价于替换全部） |
| `getSelection()` | `{ text, startLine, startColumn, endLine, endColumn }` |
| `getFileName()` / `getFilePath()` / `getLineCount()` | 当前文件信息 |
| `openFile(path)` | 打开项目内相对路径或绝对路径文件，返回 `Promise<boolean>` |

### `ui`（权限 `ui`）—— 修改界面元素

| 方法 | 说明 |
| --- | --- |
| `addStyle(css)` → `{ dispose() }` | 向页面注入 `<style data-plugin="<id>">`，可用于修改任意界面样式 |
| `addStyleFile(name)` → `{ dispose() }` | 注入插件目录内的样式文件（来自 `plugin.json.styles` 或顶层 `.css`） |
| `addStatusBarItem({ id, text, tooltip, command, onClick })` → `{ dispose(), update(patch) }` | 在状态栏添加按钮；点击时执行同插件命令或 `onClick` |
| `updateStatusBarItem(id, patch)` | 更新状态栏项文本 / 提示 |
| `addMenuItem({ menu, id, label, run, command, order })` → `{ dispose() }` | 向菜单（`文件` / `编辑` / `视图` / `运行` / `设备` / `工具` / `帮助`）追加菜单项；`command` 可引用已注册命令 ID |
| `setAccent(color)` | 覆盖主题强调色（清理时恢复） |
| `setThemeVar(name, value)` | 覆盖 CSS 变量（如 `--bg-editor`、`--font-mono`），`name` 须为 `--xxx` 形式 |
| `dom.query(selector)` / `dom.queryAll(selector)` | 查询界面 DOM 元素 |
| `dom.document` / `dom.window` | 原生 `document` / `window` 对象（获得 `ui` 权限后可用） |
| `kit` | 内置 UI 组件库，见下节 |
| `registerSidebarPanel({ id, title, icon, order, mode, render })` → `{ dispose(), update(patch) }` | 注册侧栏面板，并在活动栏添加按钮；`icon` 为内置图标名（`monitor`、`folder`、`files`、`puzzle`、`cpu`、`terminal`、`search`、`settings`、`file`、`code`、`list`、`grid`、`drive`、`info`、`package`、`wrench`、`book`）；`mode` 可为 `'thonny'` 或 `'micro'`，限定只在对应文件逻辑下显示；`render` 返回 React 节点 |
| `registerWelcome({ id, mode, render })` → `{ dispose() }` | 注册自定义欢迎页（没有打开文件时显示）；`mode` 同上 |
| `addBodyClass(name)` → `{ set(on), dispose() }` | 切换 `document.body` 上的样式类，插件卸载 / 重载时自动移除 |

#### 插件 UI 组件库（`micropilot.ui.kit`）

组件库与宿主共用同一套 `.pk-*` 样式，自动跟随主题、强调色与界面缩放，插件不需要自带 CSS，也不需要打包 React。插件脚本用 `const K = micropilot.ui.kit; const h = K.h;` 以 `h(Component, props, ...children)` 方式书写界面：

| 分类 | 成员 |
| --- | --- |
| 基础 | `h`（`React.createElement`）、`React`、`useState`、`useEffect`、`useMemo`、`useCallback`、`useRef`、`Glyph({ name, size })` |
| 按钮与表单 | `Button({ variant: 'primary' \| 'danger' \| 'ghost', size: 'sm' \| 'xs', icon, disabled, onClick })`、`IconButton({ title, icon })`、`Input({ value, onChange, mono, placeholder })`、`Textarea`、`Select({ options: [{ value, label }], value, onChange })`、`Checkbox({ checked, onChange, label })`、`Field({ label, hint })`、`Form({ onSubmit })` |
| 容器与文本 | `Panel({ title, subtitle, actions })`、`Section({ title })`、`Toolbar`、`Text({ muted })`、`Title`、`KV({ items: [{ k, v }] })`、`Empty`、`Spinner` |
| 数据展示 | `List({ items: [{ id, title, subtitle, icon, selected, onClick, actions }], empty })`、`Table({ columns: [{ key, title, mono, render }], rows })`、`Tabs({ tabs: [{ id, title, render }], active, onChange })`、`Badge({ color: 'accent' \| 'green' \| 'red' \| 'yellow' })` |
| 浮层 | `Dialog({ open, title, onClose, footer, width })`、`Menu({ x, y, items: [{ label, icon, onClick, danger, sep }], onClose })` |

示例（注册一个使用组件库的侧栏面板）：

```js
module.exports = {
  activate(micropilot) {
    const K = micropilot.ui.kit;
    const h = K.h;
    function MyPanel() {
      const [n, setN] = K.useState(0);
      return h('div', { className: 'pk-root' },
        h(K.Panel, { title: '我的面板', subtitle: 'ui.kit' },
          h(K.Button, { variant: 'primary', onClick: () => setN(n + 1) }, '计数 ' + n),
          h(K.List, { items: [{ id: 'a', title: '条目 A', subtitle: '点击', onClick: () => setN(n + 1) }] })));
    }
    micropilot.ui.registerSidebarPanel({ id: 'my-panel', title: '我的面板', icon: 'puzzle', order: 50, render: () => h(MyPanel) });
  },
};
```

> 面板的 `render` 返回 React 元素即可（如 `() => h(MyPanel)`）；在组件内使用 `K.useState` 等 Hook 时请保持与普通 React 函数组件相同的规则。渲染异常会被宿主的错误边界捕获并在面板内显示错误信息，不会导致主界面崩溃。

### `settings`（权限 `settings`）

| 方法 | 说明 |
| --- | --- |
| `get(key, fallback)` | 读取设置项 |
| `getAll()` | 获取全部设置副本 |
| `set(key, value)` / `set({ ... })` | 修改设置并持久化，返回 `Promise<完整设置>` |
| `onChange(cb)` | 监听设置变化，返回取消订阅函数 |

### `storage`（权限 `storage`）

`get(key, fallback)`、`set(key, value)`、`delete(key)`、`keys()`、`clear()`、`all()`。数据同步写入内存快照并异步持久化到 `plugin-data/<id>.json`，重新加载后保留。

### `files`（权限 `files`）

| 方法 | 说明 |
| --- | --- |
| `getProjectPath()` | 当前项目根目录（未打开项目时为空字符串） |
| `listFiles(limit?)` | 列出项目文件 |
| `readFile(rel)` | 读取项目内文件内容 |
| `writeFile(rel, content)` | 写入项目内文件（自动刷新资源管理器） |
| `openFile(rel)` | 在编辑器中打开项目内文件 |

仅接受项目内相对路径；绝对路径、`..`、盘符路径会被拒绝。

### `fsx`（权限 `filesystem`）—— 本地文件系统

| 方法 | 说明 |
| --- | --- |
| `roots()` | 返回根节点列表 `[{ name, path, icon, isDir }]`：用户目录、桌面、文档、下载与全部磁盘盘符 |
| `listDir(path)` | 列出目录内容 `[{ name, path, isDir, size, mtime, ext, hidden }]` |
| `stat(path)` | `{ exists, isDir, size, mtime }` |
| `readFile(path)` / `writeFile(path, content)` | 读取 / 写入文本文件（UTF-8） |
| `createFile(path, content)` / `createDir(path)` | 新建文件 / 文件夹（已存在时报错） |
| `rename(oldPath, newPath)` / `trash(path)` / `reveal(path)` | 重命名、移入系统回收站、在资源管理器中显示 |
| `openFile(path)` | 在编辑器中打开本地文件，返回 `Promise<boolean>` |
| `activeFile()` | 当前活动标签页的本地文件路径（未打开文件时为空字符串） |
| `recentFiles()` | 最近文件列表 `[{ path, name, at }]`（与设置项 `recentFiles` 同步，最多 20 条） |

### `workspace`（权限 `filesystem`）—— 宿主动作

`openFileDialog()`、`openFolderDialog()`、`openProject(path)`、`openPath(path)`、`newUntitled()`、`saveActive()`、`newProject()`、`connectSim()`、`getFileMode()`（`'micro' | 'thonny'`）、`setFileMode(mode)`、`showPanel(panelId)`（显示指定侧栏面板并展开侧栏）。

### `net`（权限 `network`）

- `getText(url)` → `Promise<string>`：发起 http/https GET，返回文本（12 秒超时，最多 1 MB）。
- `request(url)` → `Promise<{ ok, status, text }>`。

## 4.1 系统插件（system-thonny）

MicroPilot 2.2 起内置一个系统插件 **Thonny 文件逻辑**：

- 位置：`<用户数据>/plugins/system-thonny/`，由主进程在启动与列出插件时自动写入 / 更新，清单包含 `"system": true`。
- 能力：权限 `commands`、`editor`、`ui`、`settings`、`filesystem`、`notifications`、`output`；使用 `micropilot.ui.kit` 与 `fsx` / `workspace` 注册「此电脑」侧栏面板（`id: thonny-files`，`mode: 'thonny'`）与 Thonny 风格欢迎页，并通过 `addBodyClass('mp-thonny-mode')` 切换布局。
- 规则：
  - 不可卸载（`uninstall('system-thonny')` 会报错），不能通过安装功能覆盖（`id` 以 `system-` 开头或清单声明 `system: true` 的插件会被拒绝安装）；
  - 不参与静态安全扫描拦截，不参与修复工具的「禁用全部」与隔离，安全模式下仍会加载；
  - 用户仍可在插件管理页显式禁用它（禁用时若处于 Thonny 风格会自动切回当前布局）；
  - 通过设置项 `fileMode`（`'micro'` / `'thonny'`）控制是否启用 Thonny 文件逻辑，设置页「外观 → 文件逻辑」提供切换按钮。
- 参考实现即 `electron/lib/plugins.cjs` 中的 `SYSTEM_THONNY_SOURCE`，可作为开发复杂 UI 插件的完整示例。

## 5. 安装与分发

- **文件夹**：`plugin.json` 位于根目录，安装时复制到 `plugins/<id>/`（自动过滤 `node_modules`、`.git`、`__pycache__`）。
- **zip 压缩包**：根目录或单层文件夹内包含 `plugin.json` 即可。
- **链接安装**：GitHub 仓库地址、`.zip` 直链、`plugin.json` 直链（见 `docs/PLUGIN_RULES.md` 第四节）。

建议发布仓库结构：

```
my-plugin/
├── plugin.json
├── index.js
├── style.css
└── README.md
```

用户可直接在「设置 → 插件」粘贴 `https://github.com/<你>/<仓库>` 安装。

## 6. 安全扫描与沙箱

加载前主进程会对入口脚本做静态扫描（去除注释后匹配）：

- **高风险（拦截）**：`require(`、`child_process`、`ipcRenderer`、`process.`、`eval(`、`new Function(`、`WebSocket`、`XMLHttpRequest`、`sendBeacon`、`execSync`/`spawnSync`/`execFile`、`powershell`/`cmd.exe`/`reg add`/`schtasks`、直接 `fs.`/`net.` 等模块调用。
- **中风险（提示）**：`document.`、`window.`、`fetch(`、`localStorage`/`sessionStorage`、`navigator`、动态 `import(`、十六进制转义、`atob(`。

高风险插件会在管理页显示「已拦截」并拒绝执行；中风险插件可运行但会列出发现项，建议改写为使用宿主 API。

## 6.1 权限补充（2.2）

- 2.2 新增 `filesystem` 权限（本地文件与宿主动作，见 `fsx` / `workspace`），`ALL_PERMISSIONS` 现为 `commands`、`editor`、`ui`、`settings`、`storage`、`files`、`filesystem`、`network`、`notifications`、`output`。
- 静态扫描规则不变：高风险写法仍直接拦截；`fsx` 由宿主执行并返回数据，插件脚本中无需出现 `require`、`process`、`document` 等关键字。

## 7. 旧版兼容（apiVersion 1）

2.0.0-beta 风格的旧插件（无 `permissions`、无 `apiVersion`）仍可加载：默认获得 `commands`、`editor`、`notifications`、`output` 权限，原有 `micropilot.commands.register`、`editor.getText/setText/insertText/getFileName`、`output.*`、`notify.*` 保持兼容。插件管理页会显示「旧版规范」标记。

## 8. 调试建议

- 在插件中调用 `micropilot.output.info(...)` 输出调试信息，或按 `Ctrl+Shift+I` 打开开发者工具查看控制台。
- 修改插件文件后，在「设置 → 插件」点击「重新加载」。
- 插件出错时先点「修复工具」进入安全模式，再逐个启用以定位问题；审计日志位于 `<userData>/plugin-audit.log`。
