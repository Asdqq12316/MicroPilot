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

const ALL_PERMISSIONS = ['commands', 'editor', 'ui', 'settings', 'storage', 'files', 'network', 'notifications', 'output'];
const LEGACY_PERMISSIONS = ['commands', 'editor', 'notifications', 'output'];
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
      apiVersion: '1', contributes: {}, styles: {}, security: { level: 'low', findings: [] }, storage: {}, broken: true,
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
  };
}

function list() {
  ensureDir();
  const out = [];
  let entries = [];
  try { entries = fs.readdirSync(rootDir(), { withFileTypes: true }); } catch (e) { return out; }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const p = readPlugin(path.join(rootDir(), ent.name));
    if (p) out.push(p);
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

// ---------------------------------------------------------------------------
// Sample plugin
// ---------------------------------------------------------------------------
const SAMPLE_MANIFEST = {
  id: 'hello-plugin',
  name: '示例插件 · 代码工具',
  version: '2.0.0',
  description: '演示 2.1 插件能力：插入文件头注释、统计代码行数、插入 LED 模板、状态栏快捷入口与界面样式定制。',
  author: 'MicroPilot',
  main: 'index.js',
  apiVersion: '2',
  permissions: ['commands', 'editor', 'ui', 'settings', 'storage', 'notifications', 'output'],
  styles: ['style.css'],
};

const SAMPLE_SOURCE = `// MicroPilot 示例插件（2.1 插件规范）
// 命令可在命令面板（Ctrl+Shift+P）的「插件」分类或「工具」菜单中使用。
module.exports = {
  activate(micropilot) {
    const today = () => new Date().toISOString().slice(0, 10);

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
            text: '✨ 示例插件已开启',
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
  ALL_PERMISSIONS, LEGACY_PERMISSIONS,
  rootDir, dataDir, quarantineDir, logFile, ensureDir,
  list, readPlugin, scanSource,
  installSample, installPath, installFromDialog, installZip, installFileDialog, installUrl,
  uninstall, openDir, openDataDir,
  storageSet, repair, httpGet, audit,
};
