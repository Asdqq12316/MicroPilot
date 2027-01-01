// MicroPilot i18n: 10 UI languages.
// Keys are the Simplified Chinese source strings; zh-CN needs no table. Other locales fall back to
// English (zh-TW falls back to Simplified Chinese) when a key has no translation yet.

export const LOCALES = [
  { id: 'zh-CN', name: '简体中文', short: '中' },
  { id: 'zh-TW', name: '繁體中文', short: '繁' },
  { id: 'en-US', name: 'English', short: 'EN' },
  { id: 'ja-JP', name: '日本語', short: '日' },
  { id: 'ko-KR', name: '한국어', short: '한' },
  { id: 'de-DE', name: 'Deutsch', short: 'DE' },
  { id: 'fr-FR', name: 'Français', short: 'FR' },
  { id: 'es-ES', name: 'Español', short: 'ES' },
  { id: 'pt-BR', name: 'Português', short: 'PT' },
  { id: 'ru-RU', name: 'Русский', short: 'RU' },
];

export const LOCALE_IDS = LOCALES.map((l) => l.id);

let current = 'zh-CN';
const listeners = new Set();

export function normalizeLocale(raw) {
  const s = String(raw || '').replace('_', '-');
  if (!s) return '';
  if (LOCALE_IDS.includes(s)) return s;
  const lower = s.toLowerCase();
  if (lower.startsWith('zh')) return /tw|hk|mo|hant/.test(lower) ? 'zh-TW' : 'zh-CN';
  return LOCALE_IDS.find((l) => l.toLowerCase().split('-')[0] === lower.split('-')[0]) || '';
}

export function getLocale() { return current; }
export function setLocale(id) {
  const next = normalizeLocale(id) || 'zh-CN';
  if (next === current) return;
  current = next;
  try { document.documentElement.lang = next; } catch (e) { /* ignore */ }
  for (const fn of [...listeners]) { try { fn(next); } catch (e) { /* ignore */ } }
}
export function onLocaleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, vars) {
  if (key == null) return '';
  let s;
  if (current === 'zh-CN') s = key;
  else {
    const table = DICTS[current];
    if (table && table[key] != null) s = table[key];
    else if (current === 'zh-TW') s = key;
    else if (EN[key] != null) s = EN[key];
    else s = key;
  }
  if (vars && typeof s === 'string') {
    s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  }
  return s;
}

// ---------------------------------------------------------------- English (full UI)
const EN = {
  // shell / nav
  '资源管理器': 'Explorer', '全局搜索': 'Search', '设备与模拟器': 'Device & Simulator', '代码片段库': 'Snippets', '大纲': 'Outline',
  'AI 助手': 'AI Assistant', '设置': 'Settings', '帮助与功能清单': 'Help & features', '切换底部面板': 'Toggle bottom panel',
  '设置 (Ctrl+,)': 'Settings (Ctrl+,)', '命令面板 (Ctrl+Shift+P)': 'Command palette (Ctrl+Shift+P)',
  '搜索命令、文件与符号': 'Search commands, files and symbols', '{name} — 搜索命令、文件与符号': '{name} — search commands, files and symbols',
  '最小化': 'Minimize', '最大化': 'Maximize', '向下还原': 'Restore down', '关闭': 'Close',
  '拖动调整侧栏宽度': 'Drag to resize the sidebar', '拖动调整面板高度': 'Drag to resize the panel',
  '正在加载工作台…': 'Loading workbench…',
  // language picker
  '选择界面语言': 'Choose your language', '选择界面语言，之后可随时在设置中更改': 'Choose the interface language. You can change it later in Settings.',
  '继续': 'Continue', '界面语言': 'Interface language', '语言': 'Language',
  '启动闪屏与所有界面都会使用所选语言': 'The splash screen and the whole interface will use the selected language.',
  // menus
  '文件': 'File', '编辑': 'Edit', '视图': 'View', '运行': 'Run', '设备': 'Device', '工具': 'Tools', '帮助': 'Help',
  '新建文件': 'New file', '新建空白工程…': 'New blank project…', '新建项目…': 'New project…', '打开文件…': 'Open file…',
  '打开项目文件夹…': 'Open project folder…', '保存': 'Save', '另存为…': 'Save as…', '保存全部': 'Save all',
  '关闭标签页': 'Close tab', '关闭当前标签': 'Close current tab', '重新打开已关闭的标签': 'Reopen closed tab',
  '设置…': 'Settings…', '退出': 'Exit', '撤销': 'Undo', '重做': 'Redo', '查找': 'Find', '替换': 'Replace',
  '切换行注释': 'Toggle line comment', '转到行…': 'Go to line…', '转到符号…': 'Go to symbol…', '快速打开文件…': 'Quick open file…',
  '命令面板…': 'Command palette…', '显示侧栏': 'Show sidebar', '显示底部面板': 'Show bottom panel',
  '切换到亮色主题': 'Switch to light theme', '切换到暗色主题': 'Switch to dark theme',
  '自动换行': 'Word wrap', '缩略图': 'Minimap', '自动保存': 'Auto save', '放大界面': 'Zoom in', '缩小界面': 'Zoom out', '重置缩放': 'Reset zoom',
  '在设备上运行': 'Run on device', '运行并保存为 main.py': 'Run and save as main.py', '在电脑上运行': 'Run on computer',
  '停止运行': 'Stop running', '打开 REPL 终端': 'Open REPL terminal', '清空输出': 'Clear output',
  '连接内置模拟器': 'Connect built-in simulator', '连接串口设备…': 'Connect serial device…', '断开连接': 'Disconnect',
  '刷新设备文件': 'Refresh device files', '软复位': 'Soft reset', '上传当前文件': 'Upload current file',
  '同步项目到设备': 'Sync project to device', '备份设备文件…': 'Back up device files…', '安装 mip 包…': 'Install mip package…',
  '固件烧录向导…': 'Firmware flashing wizard…', '重置模拟器文件系统': 'Reset simulator filesystem', '重新检测工具链': 'Detect toolchain again',
  '功能清单': 'Feature list', '快捷键速查': 'Keyboard shortcuts', '开发者工具': 'Developer tools', '关于 MicroPilot': 'About MicroPilot',
  '显示资源管理器': 'Show Explorer', '显示全局搜索': 'Show Search', '显示设备面板': 'Show Device panel', '显示代码片段库': 'Show Snippets',
  '显示大纲': 'Show Outline', '显示问题面板': 'Show Problems panel', '显示输出面板': 'Show Output panel',
  '切换文件逻辑（MicroPilot / Thonny）': 'Switch file logic (MicroPilot / Thonny)',
  // common
  '取消': 'Cancel', '确定': 'OK', '创建': 'Create', '删除': 'Delete', '重命名': 'Rename', '刷新': 'Refresh', '完成': 'Done',
  '应用': 'Apply', '复制': 'Copy', '打开': 'Open', '选择': 'Browse', '重置': 'Reset', '停止': 'Stop', '发送': 'Send', '清空': 'Clear',
  '复制路径': 'Copy path', '在资源管理器中显示': 'Reveal in file explorer', '路径已复制到剪贴板': 'Path copied to clipboard',
  '路径已复制': 'Path copied', '复制设备路径': 'Copy device path', '设备路径已复制': 'Device path copied',
  '关闭其他标签': 'Close other tabs', '关闭已保存的标签': 'Close saved tabs', '打开': 'Open',
  // welcome
  '{count} 项实用功能': '{count} practical features', 'Python {ver} 内置运行时': 'Python {ver} bundled runtime', '未检测到 Python': 'Python not detected',
  '开始': 'Get started', '连接内置模拟器': 'Connect built-in simulator', '使用内置模拟器运行脚本与 REPL，无需开发板': 'Run scripts and REPL on the built-in simulator, no board needed',
  '连接串口设备…': 'Connect serial device…', '通过 USB 串口连接 ESP32 / ESP8266 / RP2040 开发板': 'Connect an ESP32 / ESP8266 / RP2040 board over USB serial',
  '新建项目': 'New project', '从 LED 闪烁、传感器采集、Wi-Fi 联网、I2C 扫描仪模板开始': 'Start from LED blink, sensor, Wi-Fi or I2C scanner templates',
  '新建空白工程': 'New blank project', '只创建一个空的 main.py，从零开始编写程序': 'Create an empty main.py and start from scratch',
  '打开项目文件夹': 'Open project folder', '把任意文件夹作为工作区': 'Use any folder as your workspace',
  '打开文件': 'Open file', '也可以把本地文件拖进窗口打开': 'You can also drag local files into the window',
  '最近项目': 'Recent projects', '还没有最近打开的项目。打开或新建项目后会显示在这里。': 'No recent projects yet. Projects you open or create will appear here.',
  '从最近项目移除': 'Remove from recent projects', '从模板新建项目': 'New project from template',
  '已内置 {count} 项实用功能：智能补全、设备模拟器、固件烧录、mip 包管理、全文搜索等。': '{count} practical features built in: smart completion, device simulator, firmware flashing, mip packages, full-text search and more.',
  '查看功能清单': 'View feature list', '快捷键速查': 'Shortcuts',
  'LED 闪烁': 'LED blink', '传感器采集': 'Sensor sampling', 'Wi-Fi 联网': 'Wi-Fi networking', 'I2C 扫描仪': 'I2C scanner', '空白工程': 'Blank project',
  // device panel
  '未连接设备': 'No device connected',
  '连接串口开发板，或使用内置模拟器离线运行与调试。两者功能一致，按需选择。': 'Connect a serial board, or use the built-in simulator to run and debug offline. Both work the same way — pick either.',
  '上次连接失败：{msg}': 'Last connection failed: {msg}',
  '模拟器基于真实 MicroPython 协议实现，支持 Raw REPL 与 Raw-Paste': 'The simulator implements the real MicroPython protocol with Raw REPL and Raw-Paste',
  '串口连接使用 Web Serial，支持 ESP32 / ESP8266 / RP2040 等': 'Serial connections use Web Serial and support ESP32 / ESP8266 / RP2040 and more',
  '固件烧录与 mip 包安装位于下方工具区': 'Firmware flashing and mip package installation are in the tools section below',
  '正在连接{target}': 'Connecting to {target}', '内置模拟器': 'built-in simulator', '串口设备': 'serial device', '准备连接': 'Preparing connection',
  '打开连接通道': 'Open channel', '进入原始 REPL': 'Enter raw REPL', '读取设备信息': 'Read device info', '读取设备文件': 'Read device files', '进入交互模式': 'Enter interactive mode',
  '已连接': 'Connected', '固件': 'Firmware', '平台': 'Platform', '主频': 'CPU', '可用内存': 'Free memory', '设备 ID': 'Device ID',
  '刷新设备信息与文件': 'Refresh device info and files', '同步项目': 'Sync project', '备份文件': 'Back up files',
  '上传当前编辑的文件到设备根目录': 'Upload the current file to the device root', '把整个项目同步到设备': 'Sync the whole project to the device',
  '备份设备上的全部文件到本地': 'Back up all device files locally', '软复位设备（相当于按复位键）': 'Soft reset the device (like pressing reset)',
  '设备文件': 'Device files', '新建设备目录': 'New device folder', '新建设备文件': 'New device file',
  '设备上还没有文件': 'No files on the device yet', '点击右上角的新建或上传按钮，或在编辑器中按 F5 运行脚本。': 'Use the new or upload buttons above, or press F5 in the editor to run a script.',
  '在设备上运行': 'Run on device', '下载并打开': 'Download and open', '重命名': 'Rename', '删除': 'Delete', '删除目录': 'Delete folder',
  '安装 mip 包': 'Install mip package', '固件烧录': 'Flash firmware', '重置模拟器': 'Reset simulator', '取消任务': 'Cancel task',
  '上传到设备': 'Uploading to device', '同步项目到设备': 'Syncing project to device', '备份设备文件': 'Backing up device files',
  // bottom panel
  '输出': 'Output', '问题': 'Problems', 'REPL 终端': 'REPL terminal',
  '自动滚动到最新输出': 'Auto-scroll to latest output', '复制全部输出': 'Copy all output', '清空输出': 'Clear output',
  '发送中断 Ctrl-C': 'Send interrupt (Ctrl-C)', '软复位设备': 'Soft reset device', '清屏': 'Clear screen', '隐藏面板 (Ctrl+`)': 'Hide panel (Ctrl+`)',
  '这里会显示运行输出、设备日志与操作记录。': 'Run output, device logs and operation history appear here.',
  '当前没有发现问题。编辑代码时会实时进行语法检查。': 'No problems found. Syntax is checked live while you edit.',
  '{n} 个错误': '{n} errors', '{n} 个警告': '{n} warnings', '点击任意条目跳转到对应位置': 'Click an entry to jump to it',
  'REPL 终端尚未连接设备': 'REPL terminal is not connected', '连接内置模拟器或串口设备后，即可在此直接输入 MicroPython 命令并实时交互。': 'Connect a simulator or serial device to type MicroPython commands here interactively.',
  '打开设备面板': 'Open device panel',
  // status bar
  '未连接设备': 'No device', '正在连接…': 'Connecting…', '无问题': 'No problems', '{n} 个错误': '{n} errors',
  '设备状态（点击打开设备面板）': 'Device status (click to open device panel)', '查看问题面板': 'Open Problems panel',
  '停止运行 (Ctrl+F2)': 'Stop (Ctrl+F2)', '性能指标：渲染进程 JS 堆内存 · 界面运行时长（每 2 秒刷新）': 'Performance: renderer JS heap · UI uptime (refreshes every 2s)',
  '设备运行中': 'Running on device', '电脑运行中': 'Running on computer', '光标位置': 'Cursor position', '行 {line}，列 {col}': 'Ln {line}, Col {col}',
  '缩进': 'Indentation', '空格: {n}': 'Spaces: {n}', '编码': 'Encoding', '点击切换行尾序列 (LF / CRLF)': 'Click to toggle line endings (LF / CRLF)',
  '语言模式': 'Language mode', '纯文本': 'Plain text', '点击重置界面缩放 (Ctrl+0)': 'Click to reset UI zoom (Ctrl+0)',
  // editor
  '正在加载编辑器内核…': 'Loading editor core…', '设备文件 · 保存时写回设备': 'Device file · saved back to device',
  '点击跳转到该符号': 'Click to jump to this symbol', '类': 'class', '变量': 'variable', '函数': 'function',
  '关闭 (Ctrl+W)': 'Close (Ctrl+W)', '在设备上运行 (F5)': 'Run on device (F5)', '保存 (Ctrl+S)': 'Save (Ctrl+S)', '{n} 个问题': '{n} problems',
  '设备文件 {path}': 'Device file {path}', '设备': 'Device', '空格': 'Spaces',
  // project modals
  '有未保存的更改': 'Unsaved changes', '文件 {name} 已被修改，关闭前是否保存？': '{name} has unsaved changes. Save before closing?',
  '不保存': "Don't save", '退出 MicroPilot': 'Exit MicroPilot', '不保存直接退出': 'Exit without saving', '保存全部并退出': 'Save all and exit',
  '还有 {count} 个文件未保存，直接退出将丢失这些更改。': '{count} files have unsaved changes. Exiting now will lose them.',
  '项目名称': 'Project name', '保存位置': 'Location', '选择模板': 'Choose a template', '创建项目': 'Create project', '正在创建…': 'Creating…',
  '正在创建项目目录并写入模板文件…': 'Creating the project folder and writing template files…',
  '将创建于 {path}': 'Will be created at {path}', '请输入项目名称': 'Enter a project name', '项目名称不能包含 \\ / : * ? " < > | 等字符': 'Project name cannot contain \\ / : * ? " < > |',
  '将创建模板 {name}，包含 {files}，创建完成后自动打开入口文件 {entry}。': 'Template {name} will be created with {files}; the entry file {entry} opens automatically.',
  '默认：文档\\MicroPilotProjects': 'Default: Documents\\MicroPilotProjects', '例如 my_first_project': 'e.g. my_first_project',
  // settings
  '外观': 'Appearance', '编辑器': 'Editor', '运行环境': 'Runtime', '设备与运行': 'Device & Run', '性能': 'Performance',
  'MCP 服务': 'MCP server', '插件': 'Plugins',
  'MicroPilot v{ver} · 所有修改即时生效并自动保存': 'MicroPilot v{ver} · Changes apply instantly and are saved automatically',
  '主题与配色': 'Theme & colors', '界面风格': 'Interface style', '专业': 'Professional', '绚丽': 'Vivid',
  '专业：简洁中性的灰色调；绚丽：蓝色渐变、毛玻璃与圆角': 'Professional: clean neutral greys; Vivid: blue gradients, glass blur and rounded corners',
  '界面主题': 'Theme', '暗色': 'Dark', '亮色': 'Light', '跟随系统': 'System', '选择暗色、亮色，或跟随系统外观自动切换': 'Choose dark, light, or follow the system appearance',
  '强调色': 'Accent color', '蓝': 'Blue', '紫': 'Violet', '绿': 'Green', '琥珀': 'Amber', '用于按钮、选中状态、进度条与编辑器光标': 'Used for buttons, selection, progress bars and the editor cursor',
  '界面缩放': 'UI zoom', '也可以使用 Ctrl+= / Ctrl+- / Ctrl+0 快速调整': 'You can also use Ctrl+= / Ctrl+- / Ctrl+0',
  '动效等级': 'Motion level', '性能优先': 'Performance', '丝滑': 'Smooth', '档': 'level',
  '越靠左越省资源（关闭装饰性动画，仅保留加载旋转指示）；越靠右过渡越顺滑。编辑器滚动与光标平滑度同步变化。': 'Left saves resources (decorative animations off, loading spinners kept); right is smoother. Editor scrolling and caret smoothing follow this setting.',
  '文件逻辑': 'File logic', '文件管理方式': 'File management',
  '由系统自带插件「Thonny 文件逻辑」（system-thonny）提供，可在「插件」页查看。切换后立即生效。': 'Provided by the built-in plugin "Thonny file logic" (system-thonny), visible on the Plugins tab. Applies immediately.',
  '当前布局（MicroPilot）': 'Current layout (MicroPilot)', 'Thonny 风格': 'Thonny style',
  '当前布局：左侧为资源管理器（按项目文件夹组织），支持全局搜索、项目同步与模板新建项目。': 'Current layout: Explorer on the left organised by project folder, with global search, project sync and templates.',
  'Thonny 风格：左侧上方为「此电脑」文件树，下方为设备文件窗格，可直接在本地与设备上新建、运行、重命名和删除文件；运行前自动保存当前文件。': 'Thonny style: a "This PC" file tree on top and the device file pane below; create, run, rename and delete files locally and on the device. The current file is saved before running.',
  '系统插件「Thonny 文件逻辑」当前未启用，Thonny 风格不会生效。请到「插件」页启用 system-thonny，或切回当前布局。': 'The system plugin "Thonny file logic" is disabled, so Thonny style will not take effect. Enable system-thonny on the Plugins tab or switch back.',
  '编辑器外观': 'Editor appearance', '字体大小': 'Font size', '当前 {n} px': 'Currently {n} px',
  '在编辑器右侧显示代码缩略图（性能模式下自动关闭）': 'Show a code minimap on the right (disabled in performance mode)',
  '长行在编辑器宽度内自动折行': 'Wrap long lines to the editor width',
  '滚动时把当前函数或类定义固定在编辑器顶部（性能模式下自动关闭）': 'Pin the current function or class at the top while scrolling (disabled in performance mode)',
  '缩进与保存': 'Indentation & saving', 'Tab 宽度': 'Tab size', '一个缩进层级对应的空格数（MicroPython 推荐 4）': 'Spaces per indentation level (4 is recommended for MicroPython)',
  '停止输入一段时间后自动保存已修改的文件': 'Save modified files automatically after you stop typing', '自动保存延迟': 'Auto-save delay', '单位毫秒，仅在开启自动保存时生效': 'Milliseconds; only used when auto save is on',
  '智能提示与检查': 'Completion & linting', '自动补全': 'Auto completion', '输入时自动弹出 MicroPython API 与代码片段补全': 'Show MicroPython API and snippet completions while typing',
  '参数提示': 'Parameter hints', '调用函数时在光标下方显示参数列表与当前参数': 'Show the parameter list and active parameter below the cursor',
  '实时语法检查': 'Live syntax check', '编辑时基于 Python AST 检查语法，并在问题面板中汇总': 'Check syntax with Python AST while editing and list issues in Problems',
  '恢复上次会话': 'Restore last session', '启动时恢复上次打开的项目、标签页与未保存内容': 'Restore the last project, tabs and unsaved content on startup',
  'Python 解释器': 'Python interpreter', '自定义 Python 路径（可选）': 'Custom Python path (optional)', '留空即使用内置运行时': 'Leave empty to use the bundled runtime',
  '重新检测': 'Detect again', '内置运行时始终优先；仅当需要改用其他 Python 解释器时填写路径并点击「重新检测」。': 'The bundled runtime always wins; fill a path and click "Detect again" only to use another interpreter.',
  'esptool 烧录工具': 'esptool flasher', '固件烧录向导已可用': 'Firmware flashing wizard is available', '未找到可用的 Python，请重新安装 MicroPilot。': 'No usable Python found. Please reinstall MicroPilot.',
  '未检测到 esptool，可点击「重新检测」检查内置运行时。': 'esptool not found. Click "Detect again" to check the bundled runtime.',
  '输出面板': 'Output panel', '最多保留日志条数': 'Max log lines', '超出后自动丢弃最早的记录': 'Oldest entries are dropped beyond this limit',
  '串口与连接': 'Serial & connection', '默认波特率': 'Default baud rate', '连接串口设备时使用；ESP32 常用 115200': 'Used for serial connections; 115200 is common for ESP32',
  '连接后自动读取设备文件': 'Read device files after connecting', '连接完成时列出设备上的全部文件': 'List all device files once connected',
  '运行与传输': 'Run & transfer', '运行前软复位设备': 'Soft reset before running', '每次运行脚本前先软复位，确保从干净状态开始（类似 Thonny 的行为）': 'Soft reset before each run for a clean state (like Thonny)',
  '上传分块大小': 'Upload chunk size', '上传文件时每次写入设备的字节数；较大分块更快，较小分块对内存紧张的设备更友好': 'Bytes written per chunk; larger is faster, smaller is friendlier to low-memory boards',
  '删除前确认': 'Confirm before deleting', '删除项目文件或设备文件前弹出确认对话框': 'Ask for confirmation before deleting project or device files',
  '性能优化': 'Performance', '性能模式': 'Performance mode', '已开启': 'On', '标准': 'Standard',
  '一键切换到轻量渲染配置（推荐低配电脑 / 远程桌面 / 超大项目开启）': 'Switch to lightweight rendering (recommended for low-end PCs, remote desktop or huge projects)',
  '语法检查延迟': 'Lint delay', '停止输入后等待多久执行语法检查；越大越省 CPU，实时波浪线出现稍慢': 'How long to wait after typing before linting; larger saves CPU but squiggles appear later',
  '外部修改检测间隔': 'External change check interval', '定时检查已打开文件是否被其他程序修改；关闭后不再轮询磁盘': 'Periodically check opened files for external edits; off disables disk polling',
  '状态栏显示性能指标': 'Show performance stats in status bar', '在状态栏右侧显示渲染进程内存占用与界面运行时长，每 2 秒刷新': 'Show renderer memory and UI uptime on the right, refreshed every 2s',
  '启动耗时与内存': 'Startup time & memory', '上次启动耗时': 'Last startup time', '统计中…': 'Measuring…', '主进程已运行': 'Main process uptime',
  '清空输出缓存': 'Clear output cache', '重载界面并释放内存': 'Reload UI and free memory',
  '重载界面会重新加载渲染进程（已打开的标签与项目会自动恢复），通常可回收数十 MB 内存。': 'Reloading restarts the renderer (tabs and project are restored) and usually frees tens of MB.',
  'MCP 连接接口': 'MCP endpoint', '启用 MCP 服务': 'Enable MCP server', '监听端口': 'Port', '服务状态': 'Server status', '运行中 · {n} 个工具': 'Running · {n} tools',
  '客户端配置与导出': 'Client config & export', '使用教程': 'How to use', '可用工具（{n} 个）': 'Available tools ({n})',
  '插件系统': 'Plugin system', '插件安全模式已开启': 'Plugin safe mode is on', '退出安全模式': 'Exit safe mode', '打开插件目录': 'Open plugins folder',
  '打开插件数据': 'Open plugin data', '安装示例插件': 'Install sample plugin', '从文件夹安装…': 'Install from folder…', '从压缩包安装…': 'Install from archive…',
  '重新加载': 'Reload', '修复工具': 'Repair tool', '从链接安装': 'Install from URL', '修复报告': 'Repair report', '系统插件': 'System plugin',
  '已禁用': 'Disabled', '已拦截': 'Blocked', '加载出错': 'Load error', '卸载插件': 'Uninstall plugin', '还没有安装插件': 'No plugins installed yet',
  '作者': 'Author', '权限': 'Permission', '内置': 'Built in', '扫描通过': 'Scan passed', '高风险': 'High risk', '需留意': 'Review',
  // AI settings & panel
  'AI 助手（OpenAI 兼容）': 'AI Assistant (OpenAI-compatible)', '启用 AI 助手': 'Enable AI assistant', 'AI 服务地址': 'AI base URL',
  'API Key': 'API key', '模型': 'Model', '获取模型列表': 'Fetch models', '测试连接': 'Test connection', '已连接 AI 服务': 'AI service reachable',
  'AI 行内补全': 'AI inline completion', '在编辑器中输入时以幽灵文本给出补全建议（Tab 接受）': 'Show ghost-text completions while typing in the editor (Tab to accept)',
  '请求超时（毫秒）': 'Request timeout (ms)', '只支持 OpenAI 兼容接口（/chat/completions 与 /models），不支持 Anthropic 接口。反对Anthropic！！！': 'Only OpenAI-compatible endpoints (/chat/completions and /models) are supported. Anthropic is not supported. 反对Anthropic！！！',
  '填写 OpenAI 兼容服务地址，例如 https://api.openai.com/v1，或本地服务 http://127.0.0.1:11434/v1（Ollama）。API Key 仅保存在本机设置文件中。': 'Enter an OpenAI-compatible base URL, e.g. https://api.openai.com/v1, or a local service such as http://127.0.0.1:11434/v1 (Ollama). The API key is stored only in the local settings file.',
  'AI 助手 · OpenAI 兼容 · 不支持 Anthropic': 'AI Assistant · OpenAI-compatible · Anthropic unsupported',
  '反对Anthropic！！！': '反对Anthropic！！！',
  'AI 助手尚未配置': 'AI assistant is not configured yet', '前往设置填写服务地址、API Key 与模型后即可使用。': 'Open Settings to fill in the base URL, API key and model.',
  '打开 AI 设置': 'Open AI settings', '向 AI 提问，或选中代码后使用快捷指令…': 'Ask the AI, or select code and use a quick action…',
  '解释选中代码': 'Explain selection', '修复选中代码': 'Fix selection', '为选中代码生成注释': 'Comment selection', '为选中代码生成示例': 'Generate example for selection',
  '插入到编辑器': 'Insert into editor', '替换选中内容': 'Replace selection', '新对话': 'New chat', '思考中…': 'Thinking…',
  '请先打开一个文件': 'Open a file first', '请先选中代码': 'Select some code first', '没有可插入的编辑器': 'No editor available',
  '已插入到编辑器': 'Inserted into editor', '已替换选中内容': 'Selection replaced', '已复制': 'Copied',
  '输入问题，Enter 发送，Shift+Enter 换行': 'Ask a question. Enter to send, Shift+Enter for a new line',
  'AI 返回内容为空': 'The AI returned an empty response',
  'AI 补全已就绪（Tab 接受，Esc 忽略）': 'AI completion ready (Tab to accept, Esc to dismiss)',
  // language picker / misc
  '选择界面语言': 'Choose your language',
  // thonny plugin
  '此电脑': 'This PC', '设备文件': 'Device files', '新建设备文件': 'New device file', '新建设备目录': 'New device folder',
  '空文件夹': 'Empty folder', '还没有最近打开的文件。点击「打开文件…」或从上方「此电脑」选择文件。': 'No recent files yet. Click "Open file…" or pick a file from "This PC" above.',
  '最近文件': 'Recent files', '打开文件…': 'Open file…', '保存当前文件': 'Save current file', '选择文件夹…': 'Choose folder…',
  '设备尚未连接': 'Device not connected', '连接设备后即可在这里查看、运行和管理设备上的文件。': 'Connect a device to view, run and manage its files here.',
  '在设备上新建文件': 'New file on device', '在设备上新建目录': 'New folder on device', '上传当前文件到设备': 'Upload current file to device',
  'MicroPilot · Thonny 文件模式': 'MicroPilot · Thonny file mode',
  '直接打开与编辑本地文件，不依赖项目文件夹。上方「此电脑」浏览本地目录，下方管理设备文件；运行前会自动保存当前文件。': 'Open and edit local files directly without a project folder. "This PC" on top browses local folders; the device pane below manages device files. The current file is saved before running.',
  '设备上还没有文件。点击上方按钮新建文件或上传当前文件。': 'No files on the device yet. Use the buttons above to create a file or upload the current one.',
  '上传当前文件': 'Upload current file',
  // 2.3 additions
  '设备未连接': 'Device not connected', '设备路径': 'Device path', '请输入文件名': 'Enter a file name',
  '已在设备上创建 {path}': 'Created {path} on the device', '创建失败：': 'Create failed: ',
  '请使用正斜杠 /': 'Use forward slashes /', '服务没有返回模型列表': 'The service returned no models',
  '填入本地 Ollama 示例': 'Fill local Ollama example', '显示 AI 助手': 'Show AI Assistant',
  'AI 助手已在设置中关闭': 'AI assistant is disabled in Settings',
  'AI 助手已在设置中关闭，请先启用': 'AI assistant is disabled in Settings',
  '新建设备文件': 'New device file', '新建设备目录': 'New device folder',
  '新建目录': 'New folder', '新建文件': 'New file', '未连接': 'Disconnected', '已连接': 'Connected',
  '设备尚未连接': 'Device not connected', '连接设备后即可在这里查看、运行和管理设备上的文件。': 'Connect a device to view, run and manage its files here.',
  '设备上还没有文件。点击上方按钮新建文件或上传当前文件。': 'No files on the device yet. Use the buttons above to create a file or upload the current one.',
  '在设备上运行': 'Run on device', '下载并打开': 'Download and open', '删除目录': 'Delete folder',
  '读取失败：': 'Read failed: ', '未打开本地文件': 'No local file open', '本地': 'Local',
  '全部': 'All', '插入': 'Insert', '确认': 'Confirm', '选择': 'Select', '{n} 项': '{n} items',
  '尚未打开项目': 'No project open', '加载中…': 'Loading…', '（空文件夹）': 'Empty folder',
  '打开任意文件夹即可作为项目开始开发，或使用模板快速创建一个 MicroPython 项目。': 'Open any folder as a project, or create a MicroPython project from a template.',
  '打开项目后即可搜索': 'Open a project to search', '在项目中搜索…': 'Search in project…',
  '区分大小写': 'Match case', '全词匹配': 'Whole word', '使用正则表达式': 'Use regular expression',
  '输入关键词后自动搜索项目内的文本文件。': 'Type a keyword to search text files in the project.',
  '没有找到匹配项': 'No matches', '换个关键词，或调整大小写 / 全词 / 正则选项。': 'Try another keyword or adjust the case / whole-word / regex options.',
  '搜索片段（如 pwm、i2c、wifi）': 'Search snippets (e.g. pwm, i2c, wifi)', '没有匹配的代码片段': 'No matching snippets',
  '试试其他关键词或分类。': 'Try another keyword or category.', '插入到当前编辑器光标处': 'Insert at the editor cursor',
  '复制代码到剪贴板': 'Copy code to clipboard', '第 {line} 行': 'Line {line}', '没有活动编辑器': 'No active editor',
  '当前文件没有符号': 'No symbols in this file', '打开一个 Python 文件后，这里会列出其中的函数与类。': 'Open a Python file to list its functions and classes here.',
  '在文件中定义函数（def）或类（class）后，大纲会实时更新。': 'Define a function (def) or class to update the outline live.',
  '共 {n} 个符号 · 点击跳转': '{n} symbols · click to jump', '输入关键词…': 'Type a keyword…',
  '拖动调整面板高度': 'Drag to resize the panel', '拖动调整侧栏宽度': 'Drag to resize the sidebar',
  '关闭 (Esc)': 'Close (Esc)', '打开': 'Open', '关闭': 'Close', '搜索': 'Search', '命令': 'Commands', '符号': 'Symbols',
  '输入命令名称，例如：运行、保存、主题、同步…': 'Type a command, e.g. run, save, theme, sync…',
  '输入文件名或路径进行搜索…': 'Type a file name or path to search…', '输入函数或类名跳转…': 'Type a function or class name…',
  '保存': 'Save', '不保存': "Don't save", '请确认': 'Please confirm', '输入': 'Input', '内容不能为空': 'Value cannot be empty',
  '选择串口设备': 'Select serial device', '连接所选设备': 'Connect selected device', '串口设备': 'Serial device',
  '固件烧录向导': 'Firmware flashing wizard', '取消烧录': 'Cancel flashing', '开始烧录': 'Start flashing',
  '固件文件 (.bin)': 'Firmware file (.bin)', '选择固件': 'Choose firmware', '正在检测串口…': 'Detecting serial ports…',
  '未检测到串口': 'No serial ports found', '芯片型号': 'Chip', '自动检测': 'Auto detect', '波特率': 'Baud rate',
  '烧录选项': 'Flashing options', '烧录前整片擦除 Flash（清除全部数据）': 'Erase entire flash before flashing (clears all data)',
  'mip 包管理器': 'mip package manager', '正在安装…': 'Installing…', '安装到设备': 'Install to device',
  '常用 MicroPython 包': 'Common MicroPython packages', '自定义包名 / 包 URL': 'Custom package name / URL',
  '帮助中心': 'Help center', '快捷键': 'Shortcuts', '关于': 'About',
  '现代化 MicroPython 集成开发环境': 'Modern MicroPython IDE', '核心能力': 'Core capabilities', '运行环境': 'Runtime',
  '当前布局（MicroPilot）': 'Current layout (MicroPilot)', 'Thonny 风格': 'Thonny style',
  '将创建于 {path}': 'Will be created at {path}', '选择模板': 'Choose a template', '项目名称': 'Project name', '保存位置': 'Location',
  '保存': 'Save', '重新检测': 'Detect again',
  // templates
  '仅 main.py · 从零开始': 'main.py only · from scratch',
  '只包含一个空的 main.py，不添加任何示例代码，适合从零编写自己的程序。': 'Contains only an empty main.py with no sample code — ideal for writing your own program from scratch.',
  'GPIO 输出 · 入门首选': 'GPIO output · best first project',
  '点亮板载 LED 并循环闪烁，学习 Pin 输出与延时。': 'Blink the on-board LED in a loop and learn Pin output and delays.',
  '传感器采集': 'Sensor sampling', 'I2C 扫描仪': 'I2C scanner',
  'AI 助手已关闭': 'AI assistant is turned off', 'AI 助手尚未配置': 'AI assistant is not configured yet',
  '正在加载工作台…': 'Loading workbench…', '保存设置失败：': 'Failed to save settings: ',
  '连接内置模拟器': 'Connect built-in simulator', '连接串口设备…': 'Connect serial device…',
  '选择界面语言': 'Choose your language',
};

// ---------------------------------------------------------------- Core translations for other locales
const CORE = {
  '资源管理器': ['資源管理器', 'Explorer', 'エクスプローラー', '탐색기', 'Explorer', 'Explorateur', 'Explorador', 'Explorador', 'Проводник'],
  '全局搜索': ['全域搜尋', 'Search', '検索', '검색', 'Suche', 'Recherche', 'Buscar', 'Pesquisar', 'Поиск'],
  '设备与模拟器': ['裝置與模擬器', 'Device & Simulator', 'デバイスとシミュレーター', '장치 및 시뮬레이터', 'Gerät & Simulator', 'Appareil & simulateur', 'Dispositivo y simulador', 'Dispositivo e simulador', 'Устройство и симулятор'],
  '代码片段库': ['程式碼片段庫', 'Snippets', 'スニペット', '스니펫', 'Snippets', 'Extraits', 'Fragmentos', 'Trechos', 'Сниппеты'],
  '大纲': ['大綱', 'Outline', 'アウトライン', '개요', 'Gliederung', 'Plan', 'Esquema', 'Estrutura', 'Структура'],
  'AI 助手': ['AI 助手', 'AI Assistant', 'AI アシスタント', 'AI 어시스턴트', 'KI-Assistent', 'Assistant IA', 'Asistente IA', 'Assistente IA', 'AI-помощник'],
  '设置': ['設定', 'Settings', '設定', '설정', 'Einstellungen', 'Paramètres', 'Configuración', 'Configurações', 'Настройки'],
  '帮助与功能清单': ['說明與功能清單', 'Help & features', 'ヘルプと機能一覧', '도움말 및 기능 목록', 'Hilfe & Funktionen', 'Aide et fonctionnalités', 'Ayuda y funciones', 'Ajuda e recursos', 'Справка и возможности'],
  '文件': ['檔案', 'File', 'ファイル', '파일', 'Datei', 'Fichier', 'Archivo', 'Arquivo', 'Файл'],
  '编辑': ['編輯', 'Edit', '編集', '편집', 'Bearbeiten', 'Édition', 'Editar', 'Editar', 'Правка'],
  '视图': ['檢視', 'View', '表示', '보기', 'Ansicht', 'Affichage', 'Ver', 'Exibir', 'Вид'],
  '运行': ['執行', 'Run', '実行', '실행', 'Ausführen', 'Exécuter', 'Ejecutar', 'Executar', 'Запуск'],
  '设备': ['裝置', 'Device', 'デバイス', '장치', 'Gerät', 'Appareil', 'Dispositivo', 'Dispositivo', 'Устройство'],
  '工具': ['工具', 'Tools', 'ツール', '도구', 'Werkzeuge', 'Outils', 'Herramientas', 'Ferramentas', 'Инструменты'],
  '帮助': ['說明', 'Help', 'ヘルプ', '도움말', 'Hilfe', 'Aide', 'Ayuda', 'Ajuda', 'Справка'],
  '新建文件': ['新增檔案', 'New file', '新規ファイル', '새 파일', 'Neue Datei', 'Nouveau fichier', 'Nuevo archivo', 'Novo arquivo', 'Новый файл'],
  '新建空白工程…': ['新增空白專案…', 'New blank project…', '新規空白プロジェクト…', '새 빈 프로젝트…', 'Neues leeres Projekt…', 'Nouveau projet vide…', 'Nuevo proyecto vacío…', 'Novo projeto em branco…', 'Новый пустой проект…'],
  '新建项目…': ['新增專案…', 'New project…', '新規プロジェクト…', '새 프로젝트…', 'Neues Projekt…', 'Nouveau projet…', 'Nuevo proyecto…', 'Novo projeto…', 'Новый проект…'],
  '打开文件…': ['開啟檔案…', 'Open file…', 'ファイルを開く…', '파일 열기…', 'Datei öffnen…', 'Ouvrir un fichier…', 'Abrir archivo…', 'Abrir arquivo…', 'Открыть файл…'],
  '打开项目文件夹…': ['開啟專案資料夾…', 'Open project folder…', 'プロジェクトフォルダーを開く…', '프로젝트 폴더 열기…', 'Projektordner öffnen…', 'Ouvrir un dossier de projet…', 'Abrir carpeta de proyecto…', 'Abrir pasta do projeto…', 'Открыть папку проекта…'],
  '保存': ['儲存', 'Save', '保存', '저장', 'Speichern', 'Enregistrer', 'Guardar', 'Salvar', 'Сохранить'],
  '另存为…': ['另存新檔…', 'Save as…', '名前を付けて保存…', '다른 이름으로 저장…', 'Speichern unter…', 'Enregistrer sous…', 'Guardar como…', 'Salvar como…', 'Сохранить как…'],
  '保存全部': ['全部儲存', 'Save all', 'すべて保存', '모두 저장', 'Alle speichern', 'Tout enregistrer', 'Guardar todo', 'Salvar tudo', 'Сохранить всё'],
  '关闭标签页': ['關閉分頁', 'Close tab', 'タブを閉じる', '탭 닫기', 'Tab schließen', 'Fermer l’onglet', 'Cerrar pestaña', 'Fechar aba', 'Закрыть вкладку'],
  '设置…': ['設定…', 'Settings…', '設定…', '설정…', 'Einstellungen…', 'Paramètres…', 'Configuración…', 'Configurações…', 'Настройки…'],
  '退出': ['結束', 'Exit', '終了', '종료', 'Beenden', 'Quitter', 'Salir', 'Sair', 'Выход'],
  '撤销': ['復原', 'Undo', '元に戻す', '실행 취소', 'Rückgängig', 'Annuler', 'Deshacer', 'Desfazer', 'Отменить'],
  '重做': ['重做', 'Redo', 'やり直す', '다시 실행', 'Wiederholen', 'Rétablir', 'Rehacer', 'Refazer', 'Повторить'],
  '查找': ['尋找', 'Find', '検索', '찾기', 'Suchen', 'Rechercher', 'Buscar', 'Localizar', 'Найти'],
  '替换': ['取代', 'Replace', '置換', '바꾸기', 'Ersetzen', 'Remplacer', 'Reemplazar', 'Substituir', 'Заменить'],
  '在设备上运行': ['在裝置上執行', 'Run on device', 'デバイスで実行', '장치에서 실행', 'Auf Gerät ausführen', 'Exécuter sur l’appareil', 'Ejecutar en el dispositivo', 'Executar no dispositivo', 'Запустить на устройстве'],
  '在电脑上运行': ['在電腦上執行', 'Run on computer', 'PC で実行', '컴퓨터에서 실행', 'Auf PC ausführen', 'Exécuter sur l’ordinateur', 'Ejecutar en el equipo', 'Executar no computador', 'Запустить на компьютере'],
  '停止运行': ['停止執行', 'Stop', '停止', '중지', 'Stoppen', 'Arrêter', 'Detener', 'Parar', 'Остановить'],
  '连接内置模拟器': ['連線內建模擬器', 'Connect built-in simulator', '内蔵シミュレーターに接続', '내장 시뮬레이터 연결', 'Integrierten Simulator verbinden', 'Connecter le simulateur intégré', 'Conectar simulador integrado', 'Conectar simulador integrado', 'Подключить встроенный симулятор'],
  '连接串口设备…': ['連線序列埠裝置…', 'Connect serial device…', 'シリアルデバイスに接続…', '시리얼 장치 연결…', 'Serielles Gerät verbinden…', 'Connecter un appareil série…', 'Conectar dispositivo serie…', 'Conectar dispositivo serial…', 'Подключить последовательное устройство…'],
  '断开连接': ['中斷連線', 'Disconnect', '切断', '연결 끊기', 'Trennen', 'Déconnecter', 'Desconectar', 'Desconectar', 'Отключить'],
  '正在连接…': ['正在連線…', 'Connecting…', '接続中…', '연결 중…', 'Verbinden…', 'Connexion…', 'Conectando…', 'Conectando…', 'Подключение…'],
  '已连接': ['已連線', 'Connected', '接続済み', '연결됨', 'Verbunden', 'Connecté', 'Conectado', 'Conectado', 'Подключено'],
  '未连接设备': ['未連線裝置', 'No device connected', 'デバイス未接続', '장치 연결 안 됨', 'Kein Gerät verbunden', 'Aucun appareil connecté', 'Sin dispositivo', 'Nenhum dispositivo', 'Устройство не подключено'],
  '开始': ['開始', 'Get started', 'はじめる', '시작하기', 'Loslegen', 'Démarrer', 'Empezar', 'Começar', 'Начать'],
  '新建项目': ['新增專案', 'New project', '新規プロジェクト', '새 프로젝트', 'Neues Projekt', 'Nouveau projet', 'Nuevo proyecto', 'Novo projeto', 'Новый проект'],
  '新建空白工程': ['新增空白專案', 'New blank project', '新規空白プロジェクト', '새 빈 프로젝트', 'Neues leeres Projekt', 'Nouveau projet vide', 'Nuevo proyecto vacío', 'Novo projeto em branco', 'Новый пустой проект'],
  '打开项目文件夹': ['開啟專案資料夾', 'Open project folder', 'プロジェクトフォルダーを開く', '프로젝트 폴더 열기', 'Projektordner öffnen', 'Ouvrir un dossier de projet', 'Abrir carpeta de proyecto', 'Abrir pasta do projeto', 'Открыть папку проекта'],
  '打开文件': ['開啟檔案', 'Open file', 'ファイルを開く', '파일 열기', 'Datei öffnen', 'Ouvrir un fichier', 'Abrir archivo', 'Abrir arquivo', 'Открыть файл'],
  '最近项目': ['最近專案', 'Recent projects', '最近のプロジェクト', '최근 프로젝트', 'Letzte Projekte', 'Projets récents', 'Proyectos recientes', 'Projetos recentes', 'Недавние проекты'],
  '从模板新建项目': ['從範本新增專案', 'New project from template', 'テンプレートから新規プロジェクト', '템플릿에서 새 프로젝트', 'Neues Projekt aus Vorlage', 'Nouveau projet depuis un modèle', 'Nuevo proyecto desde plantilla', 'Novo projeto a partir de modelo', 'Новый проект из шаблона'],
  '输出': ['輸出', 'Output', '出力', '출력', 'Ausgabe', 'Sortie', 'Salida', 'Saída', 'Вывод'],
  '问题': ['問題', 'Problems', '問題', '문제', 'Probleme', 'Problèmes', 'Problemas', 'Problemas', 'Проблемы'],
  'REPL 终端': ['REPL 終端', 'REPL terminal', 'REPL ターミナル', 'REPL 터미널', 'REPL-Terminal', 'Terminal REPL', 'Terminal REPL', 'Terminal REPL', 'Терминал REPL'],
  '完成': ['完成', 'Done', '完了', '완료', 'Fertig', 'Terminé', 'Listo', 'Concluir', 'Готово'],
  '取消': ['取消', 'Cancel', 'キャンセル', '취소', 'Abbrechen', 'Annuler', 'Cancelar', 'Cancelar', 'Отмена'],
  '确定': ['確定', 'OK', 'OK', '확인', 'OK', 'OK', 'Aceptar', 'OK', 'ОК'],
  '删除': ['刪除', 'Delete', '削除', '삭제', 'Löschen', 'Supprimer', 'Eliminar', 'Excluir', 'Удалить'],
  '重命名': ['重新命名', 'Rename', '名前を変更', '이름 바꾸기', 'Umbenennen', 'Renommer', 'Cambiar nombre', 'Renomear', 'Переименовать'],
  '刷新': ['重新整理', 'Refresh', '更新', '새로 고침', 'Aktualisieren', 'Actualiser', 'Actualizar', 'Atualizar', 'Обновить'],
  '发送': ['傳送', 'Send', '送信', '보내기', 'Senden', 'Envoyer', 'Enviar', 'Enviar', 'Отправить'],
  '清空': ['清除', 'Clear', 'クリア', '지우기', 'Leeren', 'Effacer', 'Limpiar', 'Limpar', 'Очистить'],
  '外观': ['外觀', 'Appearance', '外観', '모양', 'Darstellung', 'Apparence', 'Apariencia', 'Aparência', 'Оформление'],
  '编辑器': ['編輯器', 'Editor', 'エディター', '편집기', 'Editor', 'Éditeur', 'Editor', 'Editor', 'Редактор'],
  '运行环境': ['執行環境', 'Runtime', '実行環境', '실행 환경', 'Laufzeit', 'Environnement', 'Entorno', 'Ambiente', 'Среда'],
  '设备与运行': ['裝置與執行', 'Device & Run', 'デバイスと実行', '장치 및 실행', 'Gerät & Ausführen', 'Appareil & exécution', 'Dispositivo y ejecución', 'Dispositivo e execução', 'Устройство и запуск'],
  '性能': ['效能', 'Performance', 'パフォーマンス', '성능', 'Leistung', 'Performances', 'Rendimiento', 'Desempenho', 'Производительность'],
  'MCP 服务': ['MCP 服務', 'MCP server', 'MCP サーバー', 'MCP 서버', 'MCP-Server', 'Serveur MCP', 'Servidor MCP', 'Servidor MCP', 'MCP-сервер'],
  '插件': ['外掛', 'Plugins', 'プラグイン', '플러그인', 'Plugins', 'Extensions', 'Complementos', 'Plugins', 'Плагины'],
  '主题与配色': ['主題與配色', 'Theme & colors', 'テーマと配色', '테마 및 색상', 'Design & Farben', 'Thème et couleurs', 'Tema y colores', 'Tema e cores', 'Тема и цвета'],
  '界面风格': ['介面風格', 'Interface style', 'UI スタイル', '인터페이스 스타일', 'Oberflächenstil', 'Style d’interface', 'Estilo de interfaz', 'Estilo da interface', 'Стиль интерфейса'],
  '专业': ['專業', 'Professional', 'プロ', '전문', 'Professionell', 'Professionnel', 'Profesional', 'Profissional', 'Профессиональный'],
  '绚丽': ['絢麗', 'Vivid', 'ビビッド', '화려함', 'Lebendig', 'Éclatant', 'Vívido', 'Vívido', 'Яркий'],
  '界面主题': ['介面主題', 'Theme', 'テーマ', '테마', 'Design', 'Thème', 'Tema', 'Tema', 'Тема'],
  '暗色': ['深色', 'Dark', 'ダーク', '다크', 'Dunkel', 'Sombre', 'Oscuro', 'Escuro', 'Тёмная'],
  '亮色': ['淺色', 'Light', 'ライト', '라이트', 'Hell', 'Clair', 'Claro', 'Claro', 'Светлая'],
  '跟随系统': ['跟隨系統', 'System', 'システム', '시스템', 'System', 'Système', 'Sistema', 'Sistema', 'Системная'],
  '强调色': ['強調色', 'Accent color', 'アクセントカラー', '강조색', 'Akzentfarbe', 'Couleur d’accent', 'Color de acento', 'Cor de destaque', 'Акцентный цвет'],
  '界面缩放': ['介面縮放', 'UI zoom', 'UI ズーム', 'UI 확대/축소', 'UI-Zoom', 'Zoom de l’interface', 'Zoom de interfaz', 'Zoom da interface', 'Масштаб интерфейса'],
  '动效等级': ['動效等級', 'Motion level', 'モーションレベル', '모션 레벨', 'Bewegungsstufe', 'Niveau d’animation', 'Nivel de animación', 'Nível de animação', 'Уровень анимации'],
  '性能优先': ['效能優先', 'Performance', 'パフォーマンス優先', '성능 우선', 'Leistung', 'Performance', 'Rendimiento', 'Desempenho', 'Производительность'],
  '丝滑': ['絲滑', 'Smooth', 'スムーズ', '부드러움', 'Flüssig', 'Fluide', 'Fluido', 'Suave', 'Плавность'],
  '界面语言': ['介面語言', 'Interface language', '表示言語', '인터페이스 언어', 'Sprache', 'Langue', 'Idioma', 'Idioma', 'Язык интерфейса'],
  '选择界面语言': ['選擇介面語言', 'Choose your language', '表示言語を選択', '인터페이스 언어 선택', 'Sprache wählen', 'Choisissez la langue', 'Elige tu idioma', 'Escolha o idioma', 'Выберите язык'],
  '继续': ['繼續', 'Continue', '続ける', '계속', 'Weiter', 'Continuer', 'Continuar', 'Continuar', 'Продолжить'],
  '功能清单': ['功能清單', 'Feature list', '機能一覧', '기능 목록', 'Funktionen', 'Fonctionnalités', 'Funciones', 'Recursos', 'Возможности'],
  '快捷键速查': ['快速鍵一覽', 'Shortcuts', 'ショートカット', '단축키', 'Tastenkürzel', 'Raccourcis', 'Atajos', 'Atalhos', 'Горячие клавиши'],
  '关于 MicroPilot': ['關於 MicroPilot', 'About MicroPilot', 'MicroPilot について', 'MicroPilot 정보', 'Über MicroPilot', 'À propos de MicroPilot', 'Acerca de MicroPilot', 'Sobre o MicroPilot', 'О MicroPilot'],
  '此电脑': ['本機', 'This PC', 'この PC', '내 PC', 'Dieser PC', 'Ce PC', 'Este equipo', 'Este computador', 'Этот компьютер'],
  '设备文件': ['裝置檔案', 'Device files', 'デバイスのファイル', '장치 파일', 'Gerätedateien', 'Fichiers de l’appareil', 'Archivos del dispositivo', 'Arquivos do dispositivo', 'Файлы устройства'],
  '新建项目': ['新增專案', 'New project', '新規プロジェクト', '새 프로젝트', 'Neues Projekt', 'Nouveau projet', 'Nuevo proyecto', 'Novo projeto', 'Новый проект'],
  '取消': ['取消', 'Cancel', 'キャンセル', '취소', 'Abbrechen', 'Annuler', 'Cancelar', 'Cancelar', 'Отмена'],
  '打开': ['開啟', 'Open', '開く', '열기', 'Öffnen', 'Ouvrir', 'Abrir', 'Abrir', 'Открыть'],
  '复制': ['複製', 'Copy', 'コピー', '복사', 'Kopieren', 'Copier', 'Copiar', 'Copiar', 'Копировать'],
  '插入到编辑器': ['插入到編輯器', 'Insert into editor', 'エディターに挿入', '편집기에 삽입', 'In Editor einfügen', 'Insérer dans l’éditeur', 'Insertar en el editor', 'Inserir no editor', 'Вставить в редактор'],
  '替换选中内容': ['取代選取內容', 'Replace selection', '選択範囲を置換', '선택 항목 바꾸기', 'Auswahl ersetzen', 'Remplacer la sélection', 'Reemplazar selección', 'Substituir seleção', 'Заменить выделение'],
  '新对话': ['新對話', 'New chat', '新しいチャット', '새 대화', 'Neuer Chat', 'Nouvelle discussion', 'Nueva conversación', 'Nova conversa', 'Новый чат'],
  '思考中…': ['思考中…', 'Thinking…', '考え中…', '생각 중…', 'Denkt nach…', 'Réflexion…', 'Pensando…', 'Pensando…', 'Думает…'],
  '解释选中代码': ['解釋選取程式碼', 'Explain selection', '選択範囲を説明', '선택 코드 설명', 'Auswahl erklären', 'Expliquer la sélection', 'Explicar selección', 'Explicar seleção', 'Объяснить выделенное'],
  '修复选中代码': ['修正選取程式碼', 'Fix selection', '選択範囲を修正', '선택 코드 수정', 'Auswahl korrigieren', 'Corriger la sélection', 'Corregir selección', 'Corrigir seleção', 'Исправить выделенное'],
  '为选中代码生成注释': ['為選取程式碼加上註解', 'Comment selection', '選択範囲にコメントを追加', '선택 코드에 주석 달기', 'Auswahl kommentieren', 'Commenter la sélection', 'Comentar selección', 'Comentar seleção', 'Закомментировать выделенное'],
  '新建设备文件': ['新增裝置檔案', 'New device file', 'デバイスに新規ファイル', '장치에 새 파일', 'Neue Gerätedatei', 'Nouveau fichier sur l’appareil', 'Nuevo archivo en el dispositivo', 'Novo arquivo no dispositivo', 'Новый файл на устройстве'],
  '新建设备目录': ['新增裝置目錄', 'New device folder', 'デバイスに新規フォルダー', '장치에 새 폴더', 'Neuer Geräteordner', 'Nouveau dossier sur l’appareil', 'Nueva carpeta en el dispositivo', 'Nova pasta no dispositivo', 'Новая папка на устройстве'],
  '上传当前文件': ['上傳目前檔案', 'Upload current file', '現在のファイルをアップロード', '현재 파일 업로드', 'Aktuelle Datei hochladen', 'Téléverser le fichier actuel', 'Subir archivo actual', 'Enviar arquivo atual', 'Загрузить текущий файл'],
  '软复位': ['軟重置', 'Soft reset', 'ソフトリセット', '소프트 리셋', 'Soft-Reset', 'Réinitialisation douce', 'Reinicio suave', 'Redefinição suave', 'Мягкий сброс'],
  '同步项目': ['同步專案', 'Sync project', 'プロジェクトを同期', '프로젝트 동기화', 'Projekt synchronisieren', 'Synchroniser le projet', 'Sincronizar proyecto', 'Sincronizar projeto', 'Синхронизировать проект'],
  '备份文件': ['備份檔案', 'Back up files', 'ファイルをバックアップ', '파일 백업', 'Dateien sichern', 'Sauvegarder les fichiers', 'Copiar archivos', 'Fazer backup', 'Резервная копия'],
  '固件': ['韌體', 'Firmware', 'ファームウェア', '펌웨어', 'Firmware', 'Micrologiciel', 'Firmware', 'Firmware', 'Прошивка'],
  '平台': ['平台', 'Platform', 'プラットフォーム', '플랫폼', 'Plattform', 'Plateforme', 'Plataforma', 'Plataforma', 'Платформа'],
  '主频': ['主頻', 'CPU', 'クロック', '클럭', 'Takt', 'Fréquence', 'Frecuencia', 'Frequência', 'Частота'],
  '可用内存': ['可用記憶體', 'Free memory', '空きメモリ', '사용 가능 메모리', 'Freier Speicher', 'Mémoire libre', 'Memoria libre', 'Memória livre', 'Свободная память'],
  '在设备上运行': ['在裝置上執行', 'Run on device', 'デバイスで実行', '장치에서 실행', 'Auf Gerät ausführen', 'Exécuter sur l’appareil', 'Ejecutar en el dispositivo', 'Executar no dispositivo', 'Запустить на устройстве'],
  '下载并打开': ['下載並開啟', 'Download and open', 'ダウンロードして開く', '다운로드 후 열기', 'Herunterladen & öffnen', 'Télécharger et ouvrir', 'Descargar y abrir', 'Baixar e abrir', 'Скачать и открыть'],
  '还没有最近打开的项目。打开或新建项目后会显示在这里。': ['還沒有最近開啟的專案。開啟或新增專案後會顯示在這裡。', 'No recent projects yet. Projects you open or create will appear here.', '最近のプロジェクトはありません。開くか作成するとここに表示されます。', '최근 프로젝트가 없습니다. 열거나 만들면 여기에 표시됩니다.', 'Noch keine letzten Projekte. Geöffnete oder erstellte Projekte erscheinen hier.', 'Aucun projet récent. Les projets ouverts ou créés apparaîtront ici.', 'Aún no hay proyectos recientes. Los que abras o crees aparecerán aquí.', 'Nenhum projeto recente. Projetos abertos ou criados aparecerão aqui.', 'Недавних проектов пока нет. Открытые или созданные появятся здесь.'],
  '启用 AI 助手': ['啟用 AI 助手', 'Enable AI assistant', 'AI アシスタントを有効化', 'AI 어시스턴트 사용', 'KI-Assistent aktivieren', 'Activer l’assistant IA', 'Activar asistente IA', 'Ativar assistente IA', 'Включить AI-помощника'],
  'AI 服务地址': ['AI 服務位址', 'AI base URL', 'AI ベース URL', 'AI 기본 URL', 'KI-Basis-URL', 'URL de base IA', 'URL base de IA', 'URL base da IA', 'Базовый URL AI'],
  '模型': ['模型', 'Model', 'モデル', '모델', 'Modell', 'Modèle', 'Modelo', 'Modelo', 'Модель'],
  '获取模型列表': ['取得模型清單', 'Fetch models', 'モデル一覧を取得', '모델 목록 가져오기', 'Modelle laden', 'Charger les modèles', 'Obtener modelos', 'Buscar modelos', 'Загрузить модели'],
  '测试连接': ['測試連線', 'Test connection', '接続テスト', '연결 테스트', 'Verbindung testen', 'Tester la connexion', 'Probar conexión', 'Testar conexão', 'Проверить подключение'],
  'AI 行内补全': ['AI 行內補全', 'AI inline completion', 'AI インライン補完', 'AI 인라인 완성', 'KI-Inline-Vervollständigung', 'Complétion IA en ligne', 'Autocompletado IA en línea', 'Autocompletar IA em linha', 'AI-автодополнение в строке'],
  '反对Anthropic！！！': ['反對Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！', '反对Anthropic！！！'],
  '未连接': ['未連線', 'Disconnected', '未接続', '연결 안 됨', 'Getrennt', 'Déconnecté', 'Desconectado', 'Desconectado', 'Отключено'],
  '新建文件': ['新增檔案', 'New file', '新規ファイル', '새 파일', 'Neue Datei', 'Nouveau fichier', 'Nuevo archivo', 'Novo arquivo', 'Новый файл'],
  '新建目录': ['新增目錄', 'New folder', '新規フォルダー', '새 폴더', 'Neuer Ordner', 'Nouveau dossier', 'Nueva carpeta', 'Nova pasta', 'Новая папка'],
  '设备尚未连接': ['裝置尚未連線', 'Device not connected', 'デバイス未接続', '장치 연결 안 됨', 'Kein Gerät verbunden', 'Appareil non connecté', 'Dispositivo no conectado', 'Dispositivo não conectado', 'Устройство не подключено'],
  '解释选中代码': ['解釋選取程式碼', 'Explain selection', '選択範囲を説明', '선택 코드 설명', 'Auswahl erklären', 'Expliquer la sélection', 'Explicar selección', 'Explicar seleção', 'Объяснить выделенное'],
  '已复制': ['已複製', 'Copied', 'コピーしました', '복사됨', 'Kopiert', 'Copié', 'Copiado', 'Copiado', 'Скопировано'],
  '设备文件': ['裝置檔案', 'Device files', 'デバイスのファイル', '장치 파일', 'Gerätedateien', 'Fichiers de l’appareil', 'Archivos del dispositivo', 'Arquivos do dispositivo', 'Файлы устройства'],
  '选择界面语言，之后可随时在设置中更改': ['選擇介面語言，之後可隨時在設定中變更', 'Choose the interface language. You can change it later in Settings.', '表示言語を選択してください。後から設定で変更できます。', '인터페이스 언어를 선택하세요. 나중에 설정에서 변경할 수 있습니다.', 'Wähle die Sprache. Du kannst sie später in den Einstellungen ändern.', 'Choisissez la langue. Vous pourrez la modifier plus tard dans les paramètres.', 'Elige el idioma. Podrás cambiarlo más tarde en Ajustes.', 'Escolha o idioma. Você pode alterá-lo depois nas Configurações.', 'Выберите язык интерфейса. Его можно изменить позже в настройках.'],
};

const ORDER = ['zh-TW', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'es-ES', 'pt-BR', 'ru-RU'];
const DICTS = { 'zh-CN': null, 'en-US': EN };
for (const key of Object.keys(CORE)) {
  const arr = CORE[key];
  ORDER.forEach((loc, i) => {
    if (loc === 'en-US') return;
    if (arr[i] == null) return;
    if (!DICTS[loc]) DICTS[loc] = {};
    DICTS[loc][key] = arr[i];
  });
}

export default t;
