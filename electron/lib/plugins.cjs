'use strict';
// MicroPilot 2.1 plugin manager (main process).
// Plugins live in <userData>/plugins/<id>/ with plugin.json + entry file (default index.js).
// The renderer executes plugin code through a permission-gated host API (src/lib/plugins.js);
// this module owns installation, storage, static security scanning, quarantine and repair.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { app, dialog, shell } = require('electron');

const ALL_PERMISSIONS = ['commands', 'editor', 'ui', 'settings', 'storage', 'files', 'filesystem', 'network', 'notifications', 'output'];
const LEGACY_PERMISSIONS = ['commands', 'editor', 'notifications', 'output'];
const SYSTEM_THONNY_ID = 'system-thonny';
const MAX_DOWNLOAD_BYTES = 30 * 1024 * 1024;
const MAX_STORAGE_BYTES = 512 * 1024;

function rootDir() { return path.join(app.getPath('userData'), 'plugins'); }
function dataDir() { return path.join(app.getPath('userData'), 'plugin-data'); }
function quarantineDir() { return path.join(app.getPath('userData'), 'plugins-quarantine'); }
function logFile() { return path.join(app.getPath('userData'), 'plugin-audit.log'); }

function ensureDir() {
  fs.mkdirSync(rootDir(), { recursive: true });
  return rootDir();
}

function safeId(id) {
  const s = String(id == null ? '' : id).trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,48}$/i.test(s)) throw new Error('插件 ID 不合法：' + s);
  return s;
}

function audit(action, detail) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.appendFileSync(logFile(), JSON.stringify({ at: new Date().toISOString(), action, detail: detail == null ? '' : detail }) + '\n');
  } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Static security scan (defence in depth; the renderer also shadows dangerous globals)
// ---------------------------------------------------------------------------
function stripComments(src) {
  return String(src || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

const HIGH_RULES = [
  { re: /\brequire\s*\(/, msg: '调用 require() 加载外部模块' },
  { re: /\bchild_process\b/, msg: '访问 child_process 执行系统命令' },
  { re: /\bipcRenderer\b/, msg: '直接访问 Electron ipcRenderer' },
  { re: /\bprocess\s*\./, msg: '访问 Node.js process 对象' },
  { re: /\beval\s*\(/, msg: '使用 eval() 动态执行代码' },
  { re: /\bnew\s+Function\s*\(/, msg: '使用 new Function() 动态生成代码' },
  { re: /\bWebSocket\b/, msg: '创建 WebSocket 连接' },
  { re: /\bXMLHttpRequest\b/, msg: '使用 XMLHttpRequest 发起网络请求' },
  { re: /\bsendBeacon\b/, msg: '使用 navigator.sendBeacon 外发数据' },
  { re: /\b(execSync|execFileSync|spawnSync|execFile)\b/, msg: '调用系统命令执行 API' },
  { re: /powershell|cmd\.exe|reg\s+add|schtasks/i, msg: '包含系统命令 / 注册表操作关键字' },
  { re: /\b(?:fs|os|net|https?|dgram|cluster)\s*\.\s*(?:readFile|writeFile|rm|unlink|exec|connect|createServer)/, msg: '尝试直接访问文件系统或网络模块' },
];
const MEDIUM_RULES = [
  { re: /\bdocument\s*\./, msg: '直接访问 document（应使用 micropilot.ui 接口）' },
  { re: /\bwindow\s*\./, msg: '直接访问 window（应使用 micropilot.ui 接口）' },
  { re: /\bfetch\s*\(/, msg: '直接调用 fetch（应使用 micropilot.net.getText）' },
  { re: /\b(localStorage|sessionStorage)\b/, msg: '直接访问浏览器存储（应使用 micropilot.storage）' },
  { re: /\bnavigator\b/, msg: '访问 navigator 对象' },
  { re: /\bimport\s*\(/, msg: '使用动态 import()' },
  { re: /\\x[0-9a-fA-F]{2}/, msg: '包含十六进制转义序列（可能用于混淆代码）' },
  { re: /atob\s*\(/, msg: '使用 atob() 解码 Base64 数据' },
];

function scanSource(source) {
  const clean = stripComments(source);
  const findings = [];
  for (const r of HIGH_RULES) if (r.re.test(clean)) findings.push({ severity: 'high', message: r.msg });
  for (const r of MEDIUM_RULES) if (r.re.test(clean)) findings.push({ severity: 'medium', message: r.msg });
  const level = findings.some((f) => f.severity === 'high') ? 'high' : findings.some((f) => f.severity === 'medium') ? 'medium' : 'low';
  return { level, findings };
}

// ---------------------------------------------------------------------------
// Per-plugin storage (<userData>/plugin-data/<id>.json)
// ---------------------------------------------------------------------------
function readStorage(id) {
  try {
    const p = path.join(dataDir(), safeId(id) + '.json');
    if (!fs.existsSync(p)) return {};
    const raw = fs.readFileSync(p, 'utf8');
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  } catch (e) { return {}; }
}

function storageSet(id, data) {
  const sid = safeId(id);
  const obj = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const text = JSON.stringify(obj);
  if (Buffer.byteLength(text, 'utf8') > MAX_STORAGE_BYTES) throw new Error('插件存储超过 512 KB 上限');
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(path.join(dataDir(), sid + '.json'), text, 'utf8');
  return true;
}

// ---------------------------------------------------------------------------
// Manifest / plugin scanning
// ---------------------------------------------------------------------------
function normalizePermissions(manifest) {
  if (!Array.isArray(manifest.permissions)) {
    return { permissions: LEGACY_PERMISSIONS.slice(), legacy: true, unknown: [] };
  }
  const raw = manifest.permissions.map((p) => String(p).trim().toLowerCase()).filter(Boolean);
  if (raw.includes('*') || raw.includes('all')) return { permissions: ALL_PERMISSIONS.slice(), legacy: false, unknown: [] };
  const perms = [];
  const unknown = [];
  for (const p of raw) {
    if (ALL_PERMISSIONS.includes(p)) { if (!perms.includes(p)) perms.push(p); } else unknown.push(p);
  }
  // 命令 / 通知 / 输出属于基础能力，始终可用
  for (const base of ['commands', 'notifications', 'output']) if (!perms.includes(base)) perms.push(base);
  return { permissions: perms, legacy: false, unknown };
}

function readCssFiles(dir, manifest) {
  const styles = {};
  const names = new Set();
  if (Array.isArray(manifest.styles)) for (const s of manifest.styles) names.add(String(s));
  try {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isFile() && /\.css$/i.test(ent.name)) names.add(ent.name);
    }
  } catch (e) { /* ignore */ }
  for (const n of names) {
    const rel = String(n).replace(/\\/g, '/');
    if (rel.includes('..') || path.isAbsolute(rel)) continue;
    try {
      const full = path.join(dir, rel);
      const st = fs.statSync(full);
      if (st.isFile() && st.size <= 200 * 1024) styles[rel] = fs.readFileSync(full, 'utf8');
    } catch (e) { /* ignore missing */ }
  }
  return styles;
}

function readPlugin(dir) {
  const manifestPath = path.join(dir, 'plugin.json');
  if (!fs.existsSync(manifestPath)) return null;
  const fallbackId = path.basename(dir);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!manifest || typeof manifest !== 'object') throw new Error('不是 JSON 对象');
  } catch (e) {
    return {
      id: fallbackId, name: fallbackId, version: '0.0.0', description: '', author: '', main: 'index.js',
      dir, source: '', error: 'plugin.json 解析失败：' + e.message, permissions: [], legacy: true, unknownPermissions: [],
      apiVersion: '1', contributes: {}, styles: {}, security: { level: 'low', findings: [] }, storage: {}, broken: true, system: false,
    };
  }
  const id = String(manifest.id || fallbackId);
  const main = String(manifest.main || 'index.js');
  const perm = normalizePermissions(manifest);
  let source = '';
  let error = '';
  try {
    const mainPath = path.join(dir, main);
    if (!mainPath.startsWith(path.resolve(dir))) throw new Error('入口路径越界');
    source = fs.readFileSync(mainPath, 'utf8');
  } catch (e) {
    error = `入口文件 ${main} 不存在`;
  }
  let security = { level: 'low', findings: [] };
  if (source) security = scanSource(source);
  return {
    id,
    name: String(manifest.name || id),
    version: String(manifest.version || '0.0.0'),
    description: String(manifest.description || ''),
    author: String(manifest.author || ''),
    homepage: String(manifest.homepage || ''),
    main,
    apiVersion: String(manifest.apiVersion || '1'),
    permissions: perm.permissions,
    legacy: perm.legacy,
    unknownPermissions: perm.unknown,
    contributes: manifest.contributes && typeof manifest.contributes === 'object' ? manifest.contributes : {},
    styles: readCssFiles(dir, manifest),
    dir,
    source,
    security,
    storage: readStorage(id),
    error,
    broken: false,
    system: !!manifest.system,
  };
}

function list() {
  ensureSystem();
  ensureDir();
  const out = [];
  let entries = [];
  try { entries = fs.readdirSync(rootDir(), { withFileTypes: true }); } catch (e) { return out; }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const p = readPlugin(path.join(rootDir(), ent.name));
    if (p) out.push(p);
  }
  out.sort((a, b) => {
    if (!!a.system !== !!b.system) return a.system ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Built-in system plugin: Thonny file logic (installed automatically, cannot be uninstalled)
// ---------------------------------------------------------------------------
const SYSTEM_THONNY_MANIFEST = {
  id: SYSTEM_THONNY_ID,
  name: 'Thonny 文件逻辑',
  version: '2.3.0',
  description: '系统自带插件：提供 Thonny 风格的文件逻辑——上方「此电脑」文件树与下方「设备文件」窗格，可直接在本地与设备上新建、运行、重命名和删除文件，可在 设置 → 外观 中切换。',
  author: 'MicroPilot',
  main: 'index.js',
  apiVersion: '2',
  system: true,
  permissions: ['commands', 'editor', 'ui', 'settings', 'filesystem', 'notifications', 'output'],
};

const SYSTEM_THONNY_SOURCE = `// MicroPilot 系统插件：Thonny 文件逻辑（2.3）
// 由 MicroPilot 自动安装，不可卸载。左侧上方为「此电脑」文件树，下方为「设备文件」窗格，
// 可直接在本地与设备上新建、运行、重命名和删除文件，并通过设置项 fileMode（micro / thonny）切换布局。
module.exports = {
  activate(micropilot) {
    const K = micropilot.ui.kit;
    const h = K.h;
    const fsx = micropilot.fsx;
    const ws = micropilot.workspace;
    const useState = K.useState;
    const useEffect = K.useEffect;
    const useCallback = K.useCallback;

    const basename = (p) => {
      const s = String(p || '').replace(/\\\\/g, '/');
      const i = s.lastIndexOf('/');
      return i >= 0 ? s.slice(i + 1) || s : s;
    };
    const dirname = (p) => {
      const s = String(p || '').replace(/\\\\/g, '/');
      const i = s.lastIndexOf('/');
      return i > 0 ? s.slice(0, i) : s;
    };

    // ---- 下方「设备文件」窗格 ----
    function DevicePane(props) {
      const dev = props.dev || { status: 'disconnected', files: [], label: '' };
      const connected = dev.status === 'connected';
      const files = dev.files || [];
      const dapi = fsx.device || {};

      const head = h('div', { className: 'tf-section-head' },
        h('b', null, '设备文件'),
        h('span', { className: 'tf-badge ' + (connected ? 'on' : 'off') }, connected ? (dev.label || '已连接') : '未连接'),
        h('span', { className: 'grow' }),
        h(K.IconButton, { title: '刷新设备文件', icon: 'refresh', disabled: !connected, onClick: () => { if (dapi.refresh) dapi.refresh(); } }));

      if (!connected) {
        return h('div', { className: 'tf-section dev' }, head,
          h('div', { className: 'tf-dev-empty' },
            h('b', null, '设备尚未连接'),
            h('div', null, '连接设备后即可在这里查看、运行和管理设备上的文件。'),
            h('div', { className: 'tf-dev-actions', style: { justifyContent: 'center', borderBottom: 'none', background: 'transparent', paddingTop: 10 } },
              h(K.Button, { size: 'sm', icon: 'cpu', onClick: () => { if (ws.connectSim) ws.connectSim(); } }, '连接内置模拟器'),
              h(K.Button, { size: 'sm', icon: 'usb', onClick: () => { if (ws.connectSerial) ws.connectSerial(); } }, '连接串口设备…'))));
      }

      const actions = h('div', { className: 'tf-dev-actions' },
        h(K.Button, { size: 'sm', icon: 'filePlus', onClick: () => { if (ws.newDeviceFile) ws.newDeviceFile(); } }, '新建文件'),
        h(K.Button, { size: 'sm', icon: 'folderPlus', onClick: () => { if (ws.newDeviceFolder) ws.newDeviceFolder(); } }, '新建目录'),
        h(K.Button, { size: 'sm', icon: 'upload', onClick: () => { if (ws.uploadCurrent) ws.uploadCurrent(); } }, '上传当前文件'));

      const rows = files.length
        ? files.map((f) => h('div', { key: f.path, className: 'tf-row', title: f.path },
          h('span', { className: 'tf-chev' }),
          h('span', { className: 'tf-ic' + (f.isDir ? ' dir' : '') }, h(K.Glyph, { name: f.isDir ? 'folder' : 'code', size: 14 })),
          h('span', { className: 'tf-name', onClick: () => { if (!f.isDir && dapi.open) dapi.open(f); } }, f.name),
          h('span', { className: 'tf-acts' },
            f.isDir ? null : h(K.IconButton, { title: '在设备上运行', icon: 'play', onClick: () => { if (dapi.run) dapi.run(f); } }),
            f.isDir ? null : h(K.IconButton, { title: '下载并打开', icon: 'download', onClick: () => { if (dapi.open) dapi.open(f); } }),
            h(K.IconButton, { title: '重命名', icon: 'pencil', onClick: () => { if (dapi.rename) dapi.rename(f); } }),
            h(K.IconButton, { title: f.isDir ? '删除目录' : '删除', icon: 'trash', onClick: () => { if (dapi.remove) dapi.remove(f); } }))))
        : h('div', { className: 'tf-dev-empty' }, '设备上还没有文件。点击上方按钮新建文件或上传当前文件。');

      return h('div', { className: 'tf-section dev' }, head, actions, h('div', { className: 'tf-tree' }, rows));
    }

    // ---- 上方「此电脑」文件树 + 下方设备窗格 ----
    function FilesPanel() {
      const [roots, setRoots] = useState([]);
      const [expanded, setExpanded] = useState({});
      const [children, setChildren] = useState({});
      const [activeFile, setActiveFile] = useState('');
      const [dev, setDev] = useState({ status: 'disconnected', files: [], label: '' });
      const [err, setErr] = useState('');

      const loadRoots = useCallback(async () => {
        try {
          const r = await fsx.roots();
          setRoots(Array.isArray(r) ? r : []);
          setErr('');
        } catch (e) {
          setErr(String((e && e.message) || e));
        }
      }, []);

      const syncDev = useCallback(() => {
        try { setDev(fsx.device.state()); } catch (e) { /* ignore */ }
      }, []);

      useEffect(() => { loadRoots(); syncDev(); }, [loadRoots, syncDev]);

      useEffect(() => {
        let off = null;
        try {
          if (fsx.device && fsx.device.subscribe) {
            off = fsx.device.subscribe((s) => {
              try { setDev({ status: s.status, files: s.files || [], label: s.label || '' }); } catch (e) { /* ignore */ }
            });
          }
        } catch (e) { /* ignore */ }
        const timer = setInterval(() => {
          try { setActiveFile(String(fsx.activeFile() || '')); } catch (e) { /* ignore */ }
        }, 700);
        return () => {
          clearInterval(timer);
          if (typeof off === 'function') off();
        };
      }, []);

      const toggle = async (node) => {
        const p = node.path;
        const open = !expanded[p];
        setExpanded((prev) => Object.assign({}, prev, { [p]: open }));
        if (open && !children[p]) {
          try {
            const list = await fsx.listDir(p);
            setChildren((prev) => Object.assign({}, prev, { [p]: list || [] }));
          } catch (e) {
            setChildren((prev) => Object.assign({}, prev, { [p]: [] }));
          }
        }
      };
      const refresh = async () => {
        const open = Object.keys(expanded).filter((k) => expanded[k]);
        const next = {};
        for (const p of open) {
          try { next[p] = await fsx.listDir(p); } catch (e) { next[p] = []; }
        }
        setChildren(next);
        await loadRoots();
        if (fsx.device && fsx.device.refresh) { try { await fsx.device.refresh(); } catch (e) { /* ignore */ } }
      };
      const openFile = async (node) => {
        try { await fsx.openFile(node.path); } catch (e) { micropilot.notify.error(String((e && e.message) || e)); }
      };

      const renderNode = (node, depth) => {
        const open = !!expanded[node.path];
        const isDir = node.isDir !== false;
        const kids = children[node.path] || [];
        const pad = 6 + depth * 13;
        const rowCls = 'tf-row' + (node.path === activeFile ? ' active' : '');
        return h('div', { key: node.path },
          h('div', {
            className: rowCls,
            style: { paddingLeft: pad },
            onClick: () => (isDir ? toggle(node) : openFile(node)),
            title: node.path,
          },
            h('span', { className: 'tf-chev' }, isDir ? h(K.Glyph, { name: open ? 'chevronDown' : 'chevronRight', size: 12 }) : null),
            h('span', { className: 'tf-ic' + (isDir ? ' dir' : '') }, h(K.Glyph, { name: isDir ? (open ? 'folderOpen' : 'folder') : 'code', size: 14 })),
            h('span', { className: 'tf-name' }, node.name)),
          isDir && open ? h('div', null,
            kids.length
              ? kids.map((c) => renderNode(c, depth + 1))
              : h('div', { className: 'tf-note', style: { paddingLeft: pad + 20 } }, '空文件夹')) : null);
      };

      const activeDir = activeFile ? dirname(activeFile) : '';

      return h('div', { className: 'tf-panel tf-split' },
        h('div', { className: 'tf-section pc' },
          h('div', { className: 'tf-section-head' },
            h('b', null, '此电脑'),
            h('span', { className: 'tf-badge' }, '本地'),
            h('span', { className: 'grow' }),
            h(K.IconButton, { title: '打开文件…', icon: 'file', onClick: () => { if (ws.openFileDialog) ws.openFileDialog(); } }),
            h(K.IconButton, { title: '新建文件', icon: 'filePlus', onClick: () => { if (ws.newUntitled) ws.newUntitled(); } }),
            h(K.IconButton, { title: '刷新', icon: 'refresh', onClick: refresh })),
          h('div', { className: 'tf-path' },
            h(K.Glyph, { name: 'monitor', size: 12 }),
            h('span', { className: 'tf-path-text', title: activeDir }, activeDir || '未打开本地文件')),
          err ? h('div', { className: 'tf-note' }, '读取失败：' + err) : null,
          h('div', { className: 'tf-tree' }, roots.map((r) => renderNode(Object.assign({ isDir: true }, r), 0)))),
        h(DevicePane, { dev }));
    }

    // ---- Thonny 风格欢迎页 ----
    function ThonnyWelcome() {
      const [recent, setRecent] = useState([]);
      const load = () => {
        try {
          const list = micropilot.settings.get('recentFiles', []);
          setRecent(Array.isArray(list) ? list : []);
        } catch (e) { setRecent([]); }
      };
      useEffect(() => {
        load();
        const off = micropilot.settings.onChange(load);
        return () => { if (typeof off === 'function') off(); };
      }, []);
      const openRecent = async (p) => {
        try { await fsx.openFile(p); } catch (e) { micropilot.notify.error(String((e && e.message) || e)); }
      };
      return h('div', { className: 'tw-wrap' },
        h('div', { className: 'tw-inner' },
          h('div', { className: 'tw-head' },
            h('h1', null, 'MicroPilot · Thonny 文件模式'),
            h('p', null, '直接打开与编辑本地文件，不依赖项目文件夹。左侧「此电脑」浏览本地目录，下方管理设备文件；运行前会自动保存当前文件。')),
          h('div', { className: 'tw-actions' },
            h(K.Button, { size: 'sm', icon: 'file', onClick: () => { if (ws.openFileDialog) ws.openFileDialog(); } }, '打开文件…'),
            h(K.Button, { size: 'sm', icon: 'filePlus', onClick: () => { if (ws.newUntitled) ws.newUntitled(); } }, '新建文件'),
            h(K.Button, { size: 'sm', icon: 'save', onClick: () => { if (ws.saveActive) ws.saveActive(); } }, '保存当前文件'),
            h(K.Button, { size: 'sm', icon: 'cpu', onClick: () => { if (ws.connectSim) ws.connectSim(); } }, '连接内置模拟器'),
            h(K.Button, { size: 'sm', icon: 'usb', onClick: () => { if (ws.connectSerial) ws.connectSerial(); } }, '连接串口设备…')),
          h('div', { className: 'tw-recent' },
            h('div', { className: 'tw-recent-head' }, '最近文件'),
            recent.length
              ? recent.slice(0, 12).map((r) => h('button', {
                key: r.path, className: 'tw-recent-row', title: r.path, onClick: () => openRecent(r.path),
              },
                h(K.Glyph, { name: 'code', size: 14 }),
                h('span', { className: 'tf-name' }, r.name || basename(r.path)),
                h('small', null, dirname(r.path))))
              : h('div', { className: 'tf-note' }, '还没有最近打开的文件。点击「打开文件…」或从上方「此电脑」选择文件。')),
          h('div', { className: 'tw-note' }, '可在「设置 → 外观 → 文件逻辑」切回 MicroPilot 布局。Thonny 文件模式下资源管理器与全局搜索被隐藏，左侧上方为「此电脑」文件树，下方为设备文件窗格。')));
    }

    micropilot.ui.registerSidebarPanel({
      id: 'thonny-files', title: '此电脑', icon: 'monitor', mode: 'thonny', order: 1,
      render: () => h(FilesPanel),
    });
    micropilot.ui.registerWelcome({ id: 'thonny-welcome', mode: 'thonny', render: () => h(ThonnyWelcome) });

    const bodyClass = micropilot.ui.addBodyClass('mp-thonny-mode');
    const syncMode = () => {
      bodyClass.set(micropilot.settings.get('fileMode', 'micro') === 'thonny');
    };
    syncMode();
    const offSettings = micropilot.settings.onChange(syncMode);

    micropilot.commands.register('toggle-file-mode', '切换文件逻辑（MicroPilot / Thonny）', async () => {
      const cur = micropilot.settings.get('fileMode', 'micro');
      const next = cur === 'thonny' ? 'micro' : 'thonny';
      await micropilot.settings.set('fileMode', next);
      micropilot.notify.info(next === 'thonny' ? '已切换到 Thonny 文件逻辑' : '已切换到 MicroPilot 布局');
    });

    micropilot.registerCleanup(() => {
      if (typeof offSettings === 'function') offSettings();
      bodyClass.dispose();
    });
  },
};

`;

function ensureSystem() {
  try {
    const dir = path.join(rootDir(), SYSTEM_THONNY_ID);
    fs.mkdirSync(dir, { recursive: true });
    const manifestText = JSON.stringify(SYSTEM_THONNY_MANIFEST, null, 2);
    const manifestPath = path.join(dir, 'plugin.json');
    if (!fs.existsSync(manifestPath) || fs.readFileSync(manifestPath, 'utf8') !== manifestText) {
      fs.writeFileSync(manifestPath, manifestText, 'utf8');
    }
    const mainPath = path.join(dir, 'index.js');
    if (!fs.existsSync(mainPath) || fs.readFileSync(mainPath, 'utf8') !== SYSTEM_THONNY_SOURCE) {
      fs.writeFileSync(mainPath, SYSTEM_THONNY_SOURCE, 'utf8');
    }
  } catch (e) { /* ignore system plugin write errors */ }
}

// ---------------------------------------------------------------------------
// Sample plugin
// ---------------------------------------------------------------------------
const SAMPLE_MANIFEST = {
  id: 'hello-plugin',
  name: '示例插件 · 代码工具',
  version: '2.2.0',
  description: '演示 2.2 插件能力：插入文件头注释、统计代码行数、插入 LED 模板、状态栏入口，以及使用内置 UI 组件库注册「示例面板」。',
  author: 'MicroPilot',
  main: 'index.js',
  apiVersion: '2',
  permissions: ['commands', 'editor', 'ui', 'settings', 'storage', 'notifications', 'output'],
  styles: ['style.css'],
};

const SAMPLE_SOURCE = `// MicroPilot 示例插件（2.2 插件规范）
// 命令可在命令面板（Ctrl+Shift+P）的「插件」分类或「工具」菜单中使用。
// 插件自带 UI 组件库：micropilot.ui.kit（按钮、输入框、列表、表格、标签页、对话框等），
// 并可通过 micropilot.ui.registerSidebarPanel 注册侧栏面板。
module.exports = {
  activate(micropilot) {
    const today = () => new Date().toISOString().slice(0, 10);
    const K = micropilot.ui.kit;
    const h = K.h;

    // 1) 在编辑器插入文件头注释
    micropilot.commands.register('insert-header', '插入 MicroPython 文件头注释', () => {
      const name = micropilot.editor.getFileName() || 'main.py';
      const header = '# ' + name + '\\n# 由 MicroPilot 示例插件生成 · ' + today() + '\\n# 开发板：ESP32 / ESP8266 / RP2040\\n\\n';
      micropilot.editor.insertText(header);
      micropilot.notify.success('已插入文件头注释');
    });

    // 2) 统计当前文件行数
    micropilot.commands.register('count-lines', '统计当前文件行数', () => {
      const text = micropilot.editor.getText() || '';
      const lines = text ? text.split(/\\r?\\n/).length : 0;
      const code = text.split(/\\r?\\n/).filter((l) => l.trim() && !l.trim().startsWith('#')).length;
      micropilot.output.info('插件统计：共 ' + lines + ' 行，其中代码 ' + code + ' 行');
      micropilot.notify.info('当前文件共 ' + lines + ' 行（代码 ' + code + ' 行）');
    });

    // 3) 插入 LED 闪烁模板
    micropilot.commands.register('blink-template', '插入 LED 闪烁模板', () => {
      micropilot.editor.insertText(
        'from machine import Pin\\nimport time\\n\\nled = Pin(2, Pin.OUT)\\nwhile True:\\n    led.value(not led.value())\\n    time.sleep(0.5)\\n'
      );
      micropilot.notify.success('已插入 LED 闪烁模板');
    });

    // 4) 界面定制演示：通过插件样式高亮注释 + 状态栏入口（动态增删）
    let fancy = micropilot.storage.get('fancy', false);
    let style = null;
    let statusItem = null;
    const syncStatus = () => {
      if (fancy) {
        if (!style) style = micropilot.ui.addStyleFile('style.css');
        if (!statusItem) {
          statusItem = micropilot.ui.addStatusBarItem({
            id: 'hello-fancy',
            text: '示例插件已开启',
            tooltip: '点击关闭示例插件界面增强',
            command: 'toggle-fancy',
          });
        }
      } else {
        if (statusItem) { statusItem.dispose(); statusItem = null; }
        if (style) { style.dispose(); style = null; }
      }
    };
    micropilot.commands.register('toggle-fancy', '切换示例插件界面增强（状态栏 / 样式）', () => {
      fancy = !fancy;
      micropilot.storage.set('fancy', fancy);
      syncStatus();
      micropilot.notify.success(fancy ? '已开启示例插件界面增强' : '已关闭示例插件界面增强');
    });
    syncStatus();

    // 5) 使用内置 UI 组件库注册侧栏「示例面板」
    function SamplePanel() {
      const [name, setName] = K.useState('main.py');
      const [tab, setTab] = K.useState('list');
      const [checked, setChecked] = K.useState(true);
      const [count, setCount] = K.useState(0);
      const [dlg, setDlg] = K.useState(false);
      const items = [
        { id: 'a', title: '示例条目 A', subtitle: 'List 组件 · 点击计数', icon: 'code', onClick: () => setCount((c) => c + 1) },
        { id: 'b', title: '示例条目 B', subtitle: '由 micropilot.ui.kit 渲染', icon: 'folder' },
      ];
      return h('div', { className: 'pk-root' },
        h(K.Panel, { title: '示例插件面板', subtitle: 'micropilot.ui.kit' },
          h(K.Toolbar, null,
            h(K.Button, { variant: 'primary', size: 'sm', icon: 'play', onClick: () => setCount((c) => c + 1) }, '计数 ' + count),
            h(K.Button, { size: 'sm', icon: 'settings', onClick: () => setDlg(true) }, '打开对话框')),
          h(K.Section, { title: '表单' },
            h(K.Field, { label: '文件名称', hint: 'Input 组件' },
              h(K.Input, { value: name, onChange: (e) => setName(e.target.value), mono: true })),
            h(K.Field, { label: '模板' },
              h(K.Select, { options: [{ value: 'a', label: '选项 A' }, { value: 'b', label: '选项 B' }], defaultValue: 'a' })),
            h(K.Checkbox, { label: '启用示例选项', checked: checked, onChange: setChecked }),
            h(K.Text, { muted: true }, '当前输入：' + name + (checked ? '（已启用）' : ''))),
          h(K.Tabs, {
            active: tab,
            onChange: setTab,
            tabs: [
              { id: 'list', title: '列表', render: () => h(K.List, { items: items }) },
              { id: 'table', title: '表格', render: () => h(K.Table, { columns: [{ key: 'k', title: '键' }, { key: 'v', title: '值', mono: true }], rows: [{ id: 1, k: '版本', v: '2.2.0' }, { id: 2, k: 'API', v: 'micropilot 2.2' }] }) },
              { id: 'kv', title: '详情', render: () => h(K.KV, { items: [{ k: '插件', v: 'hello-plugin' }, { k: '状态', v: checked ? '已启用' : '已停用' }] }) },
            ],
          }),
          h(K.Toolbar, null,
            h(K.Badge, { color: 'accent' }, 'UI 组件库'),
            h(K.Badge, null, '示例'),
            h(K.Badge, { color: 'green' }, '2.2')),
          dlg ? h(K.Dialog, {
            title: '示例对话框',
            onClose: () => setDlg(false),
            footer: [
              h(K.Button, { key: 'c', size: 'sm', onClick: () => setDlg(false) }, '关闭'),
              h(K.Button, { key: 'o', size: 'sm', variant: 'primary', onClick: () => setDlg(false) }, '确定'),
            ],
          }, h(K.Text, null, '这是使用 micropilot.ui.kit.Dialog 渲染的对话框。')) : null));
    }
    micropilot.ui.registerSidebarPanel({ id: 'hello-panel', title: '示例面板', icon: 'puzzle', order: 50, render: () => h(SamplePanel) });

    micropilot.registerCleanup(() => {
      if (statusItem) statusItem.dispose();
      if (style) style.dispose();
    });
  },
};
`;

const SAMPLE_CSS = `/* 示例插件样式：通过 micropilot.ui.addStyleFile 注入 */
.plugin-fancy-comments .view-lines .mtk5 { font-style: italic; }
.mp-fancy-badge { outline: 1px dashed var(--accent); }
`;

function installSample() {
  const dir = path.join(ensureDir(), 'hello-plugin');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(SAMPLE_MANIFEST, null, 2), 'utf8');
  fs.writeFileSync(path.join(dir, 'index.js'), SAMPLE_SOURCE, 'utf8');
  fs.writeFileSync(path.join(dir, 'style.css'), SAMPLE_CSS, 'utf8');
  audit('install-sample', 'hello-plugin');
  return readPlugin(dir);
}

// ---------------------------------------------------------------------------
// Installation (folder / zip / URL)
// ---------------------------------------------------------------------------
function copyDirFiltered(src, dst) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (s) => !/[\\/](node_modules|\.git|__pycache__|\.vscode|\.idea)([\\/]|$)/.test(s),
  });
}

function installPath(srcDir) {
  const src = String(srcDir || '').trim();
  if (!src) throw new Error('未选择插件文件夹');
  if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) throw new Error('插件文件夹不存在');
  if (!fs.existsSync(path.join(src, 'plugin.json'))) throw new Error('所选文件夹不是有效的插件（缺少 plugin.json）');
  const probe = readPlugin(src);
  if (!probe) throw new Error('所选文件夹不是有效的插件（缺少 plugin.json）');
  if (probe.error) throw new Error('插件无效：' + probe.error);
  if (probe.system || /^system-/i.test(probe.id)) throw new Error('不能安装系统插件（ID 以 system- 开头为内置保留）');
  const id = safeId(probe.id);
  const dst = path.join(ensureDir(), id);
  if (path.resolve(dst) === path.resolve(src)) return readPlugin(dst);
  if (fs.existsSync(dst)) fs.rmSync(dst, { recursive: true, force: true });
  copyDirFiltered(src, dst);
  audit('install-path', id + ' <- ' + src);
  return readPlugin(dst);
}

async function installFromDialog() {
  const res = await dialog.showOpenDialog({
    title: '选择插件文件夹（包含 plugin.json）',
    properties: ['openDirectory'],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return installPath(res.filePaths[0]);
}

function extractZip(zipPath, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const candidates = [];
  if (process.platform === 'win32') candidates.push('C:\\Windows\\System32\\tar.exe');
  candidates.push('tar');
  let lastErr = '';
  for (const bin of candidates) {
    try {
      const r = spawnSync(bin, ['-xf', zipPath, '-C', dest], { windowsHide: true, timeout: 60000 });
      if (!r.error && r.status === 0) return true;
      lastErr = r.error ? r.error.message : `exit ${r.status} ${String(r.stderr || '').slice(0, 200)}`;
    } catch (e) { lastErr = e.message; }
  }
  // Fallback: PowerShell Expand-Archive
  try {
    const ps = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force`], { windowsHide: true, timeout: 90000 });
    if (!ps.error && ps.status === 0) return true;
    lastErr = ps.error ? ps.error.message : `powershell exit ${ps.status}`;
  } catch (e) { lastErr = e.message; }
  throw new Error('解压失败：' + lastErr);
}

function findManifestDir(dir, depth = 0) {
  if (fs.existsSync(path.join(dir, 'plugin.json'))) return dir;
  if (depth >= 2) return null;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return null; }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    if (ent.name === '__MACOSX' || ent.name.startsWith('.')) continue;
    const found = findManifestDir(path.join(dir, ent.name), depth + 1);
    if (found) return found;
  }
  return null;
}

function installZip(zipPath, label) {
  const src = String(zipPath || '').trim();
  if (!src || !fs.existsSync(src)) throw new Error('插件压缩包不存在');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-plugin-'));
  try {
    extractZip(src, tmp);
    const dir = findManifestDir(tmp);
    if (!dir) throw new Error('压缩包中没有找到 plugin.json（请把 plugin.json 放在压缩包根目录或单层文件夹内）');
    const res = installPath(dir);
    audit('install-zip', res.id + (label ? ' (' + label + ')' : ''));
    return res;
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

async function installFileDialog() {
  const res = await dialog.showOpenDialog({
    title: '选择插件压缩包（.zip）',
    properties: ['openFile'],
    filters: [{ name: '插件压缩包 (*.zip)', extensions: ['zip'] }, { name: '所有文件', extensions: ['*'] }],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return installZip(res.filePaths[0], path.basename(res.filePaths[0]));
}

async function downloadToBuffer(url, maxBytes = MAX_DOWNLOAD_BYTES) {
  let u;
  try { u = new URL(url); } catch (e) { throw new Error('链接格式不正确：' + url); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http / https 链接');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(u.toString(), { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'MicroPilot-PluginManager' } });
    if (!res.ok) throw new Error(`下载失败（HTTP ${res.status}）`);
    const len = Number(res.headers.get('content-length') || 0);
    if (len && len > maxBytes) throw new Error('文件过大（超过 ' + Math.round(maxBytes / 1048576) + ' MB）');
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) throw new Error('文件过大（超过 ' + Math.round(maxBytes / 1048576) + ' MB）');
    return buf;
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('下载超时（30 秒）');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function installUrl(inputUrl) {
  let url = String(inputUrl || '').trim();
  if (!url) throw new Error('请输入插件仓库或压缩包链接');
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  let u;
  try { u = new URL(url); } catch (e) { throw new Error('链接格式不正确：' + url); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http / https 链接');

  // 1) GitHub 仓库链接：https://github.com/owner/repo[/tree/branch/subdir]
  const gh = /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/tree\/([^/]+)(?:\/(.+?))?)?\/?$/i.exec(url);
  if (gh) {
    const owner = gh[1];
    const repo = gh[2];
    const branches = gh[3] ? [gh[3]] : ['main', 'master'];
    const subdir = gh[4] || '';
    let lastErr = '';
    for (const br of branches) {
      const zipUrl = `https://codeload.github.com/${owner}/${repo}/zip/refs/heads/${encodeURIComponent(br)}`;
      try {
        const buf = await downloadToBuffer(zipUrl);
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-plugin-'));
        try {
          const zipPath = path.join(tmp, 'plugin.zip');
          fs.writeFileSync(zipPath, buf);
          const out = path.join(tmp, 'extract');
          extractZip(zipPath, out);
          let dir = subdir ? findManifestDir(path.join(out, `${repo}-${br}`, subdir), 2) : null;
          if (!dir) dir = findManifestDir(out);
          if (!dir) throw new Error('仓库中没有找到 plugin.json');
          const res = installPath(dir);
          audit('install-url', res.id + ' <- ' + url);
          return res;
        } finally {
          try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
        }
      } catch (e) { lastErr = e.message; }
    }
    throw new Error('从 GitHub 仓库安装失败：' + lastErr);
  }

  // 2) 直接 .zip 链接
  if (/\.zip(?:$|[?#])/i.test(url)) {
    const buf = await downloadToBuffer(url);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-plugin-'));
    try {
      const zipPath = path.join(tmp, 'plugin.zip');
      fs.writeFileSync(zipPath, buf);
      const res = installZip(zipPath, url);
      audit('install-url', res.id + ' <- ' + url);
      return res;
    } finally {
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    }
  }

  // 3) 直接 plugin.json 链接：连同 main 与 styles 一起下载
  if (/plugin\.json(?:$|[?#])/i.test(url)) {
    const manifestBuf = await downloadToBuffer(url, 256 * 1024);
    let manifest;
    try { manifest = JSON.parse(manifestBuf.toString('utf8')); } catch (e) { throw new Error('plugin.json 解析失败：' + e.message); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-plugin-'));
    try {
      fs.writeFileSync(path.join(tmp, 'plugin.json'), JSON.stringify(manifest, null, 2), 'utf8');
      const base = new URL('.', url);
      const fetchRel = async (rel, limit) => {
        const target = new URL(String(rel).replace(/\\/g, '/'), base);
        if (target.origin !== base.origin) throw new Error('插件资源必须与 plugin.json 同源');
        const b = await downloadToBuffer(target.toString(), limit || 2 * 1024 * 1024);
        const dest = path.join(tmp, decodeURIComponent(target.pathname.split('/').pop() || 'file'));
        fs.writeFileSync(dest, b);
      };
      await fetchRel(manifest.main || 'index.js', 2 * 1024 * 1024);
      for (const s of Array.isArray(manifest.styles) ? manifest.styles : []) await fetchRel(s, 512 * 1024);
      const res = installPath(tmp);
      audit('install-url', res.id + ' <- ' + url);
      return res;
    } finally {
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    }
  }

  throw new Error('无法识别的链接：请填写 GitHub 仓库地址、.zip 压缩包地址或 plugin.json 地址');
}

function uninstall(id) {
  const sid = safeId(id);
  if (sid === SYSTEM_THONNY_ID || /^system-/i.test(sid)) throw new Error('系统插件不可卸载');
  const dir = path.join(rootDir(), sid);
  const rel = path.relative(rootDir(), dir);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('插件路径不合法');
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  try { fs.rmSync(path.join(dataDir(), sid + '.json'), { force: true }); } catch (e) { /* ignore */ }
  audit('uninstall', sid);
  return true;
}

async function openDir() {
  const dir = ensureDir();
  await shell.openPath(dir);
  return dir;
}

async function openDataDir() {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  await shell.openPath(dir);
  return dir;
}

// ---------------------------------------------------------------------------
// Repair tool: safe mode + disable all + clear storage + quarantine broken plugins
// ---------------------------------------------------------------------------
function repair() {
  const store = require('./store.cjs');
  ensureDir();
  const entries = list();
  const disabled = [];
  const quarantined = [];
  let clearedStorage = 0;
  for (const p of entries) {
    if (p.system) continue; // 系统插件不参与禁用与隔离
    const sid = safeId(p.id);
    disabled.push(sid);
    if (p.broken || p.error) {
      try {
        fs.mkdirSync(quarantineDir(), { recursive: true });
        const dst = path.join(quarantineDir(), `${sid}-${Date.now()}`);
        const src = path.join(rootDir(), path.basename(p.dir));
        if (fs.existsSync(src)) { fs.renameSync(src, dst); quarantined.push(sid); }
      } catch (e) { /* ignore */ }
    }
  }
  try {
    if (fs.existsSync(dataDir())) {
      for (const f of fs.readdirSync(dataDir())) {
        if (!/\.json$/i.test(f)) continue;
        try { fs.rmSync(path.join(dataDir(), f), { force: true }); clearedStorage++; } catch (e) { /* ignore */ }
      }
    }
  } catch (e) { /* ignore */ }
  store.set({ pluginsSafeMode: true, pluginsDisabled: disabled });
  audit('repair', JSON.stringify({ disabled, quarantined, clearedStorage }));
  return { safeMode: true, disabled, quarantined, clearedStorage, scanned: entries.length };
}

// ---------------------------------------------------------------------------
// Network helper for plugins (permission: network)
// ---------------------------------------------------------------------------
async function httpGet(url) {
  let u;
  try { u = new URL(String(url || '')); } catch (e) { throw new Error('链接格式不正确'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http / https 链接');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(u.toString(), { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'MicroPilot-Plugin' } });
    const text = (await res.text()).slice(0, 1024 * 1024);
    return { ok: res.ok, status: res.status, text };
  } catch (e) {
    throw new Error('请求失败：' + (e && e.message ? e.message : e));
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  ALL_PERMISSIONS, LEGACY_PERMISSIONS, SYSTEM_THONNY_ID,
  rootDir, dataDir, quarantineDir, logFile, ensureDir, ensureSystem,
  list, readPlugin, scanSource,
  installSample, installPath, installFromDialog, installZip, installFileDialog, installUrl,
  uninstall, openDir, openDataDir,
  storageSet, repair, httpGet, audit,
};
