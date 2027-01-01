'use strict';
const START_T0 = Date.now();
const { app, BrowserWindow, ipcMain, dialog, shell, session, protocol, net, Menu, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const store = require('./lib/store.cjs');
const tools = require('./lib/tools.cjs');
const fsapi = require('./lib/fsapi.cjs');
const pyapi = require('./lib/pyapi.cjs');
const flash = require('./lib/flash.cjs');
const sim = require('./lib/sim.cjs');
const projects = require('./lib/projects.cjs');
const mcp = require('./lib/mcp.cjs');
const plugins = require('./lib/plugins.cjs');
const mcpDocs = require('./lib/mcp-docs.cjs');
const ai = require('./lib/ai.cjs');

// Optional startup diagnostics: set MICROPILOT_STARTUP_LOG=<file> to append JSON lines with
// millisecond timestamps relative to the moment this main module started executing.
const STARTUP_LOG = process.env.MICROPILOT_STARTUP_LOG || '';
function startupMark(phase, extra) {
  if (!STARTUP_LOG) return;
  try {
    fs.appendFileSync(STARTUP_LOG, JSON.stringify({ at: Date.now(), t: Date.now() - START_T0, phase, ...(extra || {}) }) + '\n');
  } catch (e) { /* ignore */ }
}
startupMark('main:loaded');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const DEV_URL = process.env.VITE_DEV_SERVER_URL || '';
const IS_TEST = process.env.MICROPILOT_TEST === '1';

let mainWindow = null;
let splashWindow = null;
let splashLoaded = false;
let splashQueue = [];
let forceClose = false;
let rendererReady = false;
let rendererReadyResolve = null;
let pendingSerialCallback = null;
let isQuitting = false;
const MIN_SPLASH_MS = IS_TEST ? 350 : 800;
// 启动性能统计（设置 → 性能 中展示）
const perfInfo = { startupMs: 0, phases: [], startedAt: Date.now() };
// MCP 主进程 ↔ 渲染进程请求表
let mcpSeq = 0;
const mcpPending = new Map();

// Allow tests / portable verification to isolate runtime data (settings, simulator files).
if (process.env.MICROPILOT_USER_DATA) {
  try { app.setPath('userData', path.resolve(process.env.MICROPILOT_USER_DATA)); } catch (e) { /* ignore */ }
}

// Software rendering keeps the IDE stable on remote desktops / VMs / machines without a usable GPU.
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-dev-shm-usage');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

function sendToMain(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

// 供 MCP 服务向渲染进程发起请求（读写编辑器、运行代码、操作设备等）
function callRenderer(method, params) {
  return new Promise((resolve, reject) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      reject(new Error('MicroPilot 窗口尚未就绪'));
      return;
    }
    const id = ++mcpSeq;
    const timer = setTimeout(() => {
      mcpPending.delete(id);
      reject(new Error('界面响应超时：' + method));
    }, 60000);
    mcpPending.set(id, { resolve, reject, timer });
    mainWindow.webContents.send('mcp:invoke', { id, method, params: params || {} });
  });
}

function mcpBridgePath() {
  if (process.resourcesPath) {
    const packed = path.join(process.resourcesPath, 'mcp-bridge.mjs');
    try { if (fs.existsSync(packed)) return packed; } catch (e) { /* ignore */ }
  }
  return path.join(__dirname, '..', 'scripts', 'mcp-bridge.mjs');
}

function mcpConfigs() {
  const st = mcp.getStatus();
  const port = st.port || store.get().mcpPort || 3927;
  const url = st.url || `http://127.0.0.1:${port}/mcp`;
  return mcpDocs.buildConfigs({ url, bridgePath: mcpBridgePath(), execPath: process.execPath, version: app.getVersion() });
}

async function applyMcpFromSettings(settings) {
  try {
    await mcp.apply({ enabled: settings.mcpEnabled !== false, port: settings.mcpPort, version: app.getVersion() });
  } catch (e) {
    /* MCP 启动失败不影响主流程，状态可在设置中查看 */
  }
}

function splashSend(payload) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  if (!splashLoaded) { splashQueue.push(payload); return; }
  splashWindow.webContents.send('splash:progress', payload);
}

// UI style (“professional” 专业 / “vivid” 绚丽) from the saved settings, used before the renderer
// loads so the splash and window background already match the chosen style.
function uiStyle() {
  try {
    const s = store.get();
    return s && s.style === 'vivid' ? 'vivid' : 'professional';
  } catch (e) {
    return 'professional';
  }
}

function styleBg(style) {
  return style === 'vivid' ? '#070b12' : '#1b1b1b';
}

// Supported UI languages (keep in sync with src/i18n.js). Empty setting → follow the OS locale.
const UI_LANGS = ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'es-ES', 'pt-BR', 'ru-RU'];
function normalizeLang(raw) {
  const s = String(raw || '').replace('_', '-');
  if (!s) return '';
  if (UI_LANGS.includes(s)) return s;
  const lower = s.toLowerCase();
  if (lower.startsWith('zh')) return /tw|hk|mo|hant/.test(lower) ? 'zh-TW' : 'zh-CN';
  const hit = UI_LANGS.find((l) => l.toLowerCase().split('-')[0] === lower.split('-')[0]);
  return hit || '';
}
function uiLang() {
  try {
    const s = store.get();
    return normalizeLang(s && s.language) || normalizeLang(app.getLocale()) || 'zh-CN';
  } catch (e) {
    return 'zh-CN';
  }
}

function createSplash() {
  startupMark('splash:create');
  const style = uiStyle();
  const lang = uiLang();
  splashWindow = new BrowserWindow({
    width: 660,
    height: 440,
    frame: false,
    resizable: false,
    movable: true,
    // Show immediately so the window is on screen as early as possible; the splash page is a
    // tiny local file and paints within a few frames on top of the matching background color.
    show: true,
    center: true,
    skipTaskbar: true,
    backgroundColor: styleBg(style),
    title: 'MicroPilot Splash',
    webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false, backgroundThrottling: false },
  });
  splashWindow.setMenu(null);
  splashWindow.webContents.once('did-finish-load', () => {
    startupMark('splash:loaded');
    splashLoaded = true;
    for (const p of splashQueue) splashWindow.webContents.send('splash:progress', p);
    splashQueue = [];
    if (splashWindow && !splashWindow.isDestroyed()) splashWindow.show();
    startupMark('splash:shown');
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion(), style, lang } });
  startupMark('splash:load-called');
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    try {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname || '/');
      if (rel === '/' || rel === '') rel = '/index.html';
      const filePath = path.normalize(path.join(DIST_DIR, rel));
      if (!filePath.startsWith(DIST_DIR)) return new Response('Forbidden', { status: 403 });
      if (!fs.existsSync(filePath)) return new Response('Not Found', { status: 404 });
      return await net.fetch(pathToFileURL(filePath).toString());
    } catch (e) {
      return new Response('Not Found', { status: 404 });
    }
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    frame: false,
    backgroundColor: styleBg(uiStyle()),
    title: 'MicroPilot',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  mainWindow.setMenu(null);

  mainWindow.on('maximize', () => sendToMain('window:maximized', true));
  mainWindow.on('unmaximize', () => sendToMain('window:maximized', false));
  mainWindow.on('close', (e) => {
    if (forceClose) return;
    e.preventDefault();
    sendToMain('app:request-close');
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (DEV_URL) mainWindow.loadURL(DEV_URL);
  else mainWindow.loadURL('app://bundle/index.html');
}

function setupSerialPicker() {
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    if (permission === 'serial' || permission === 'clipboard-sanitized-write') return true;
    return true;
  });
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'serial' || permission === 'clipboard-sanitized-write');
  });
  session.defaultSession.on('select-serial-port', (event, portList, webContents, callback) => {
    event.preventDefault();
    if (pendingSerialCallback) {
      try { pendingSerialCallback(''); } catch (e) { /* ignore */ }
    }
    pendingSerialCallback = callback;
    const ports = (portList || []).map((p) => ({
      portId: p.portId,
      portName: p.portName || '',
      displayName: p.displayName || p.portName || '串口设备',
      vendorId: p.vendorId || '',
      productId: p.productId || '',
      manufacturer: p.manufacturer || '',
      serialNumber: p.serialNumber || '',
      deviceInstanceId: p.deviceInstanceId || '',
    }));
    sendToMain('serial:ports-request', ports);
  });
  session.defaultSession.on('serial-port-added', (event) => { if (event.preventDefault) event.preventDefault(); });
  session.defaultSession.on('serial-port-removed', (event) => { if (event.preventDefault) event.preventDefault(); });
}

async function runStartup() {
  const t0 = Date.now();
  perfInfo.startedAt = t0;
  perfInfo.phases = [];
  const mark = (label) => { perfInfo.phases.push({ label, ms: Date.now() - t0 }); };
  splashSend({ percent: 12, key: 'config', label: '加载应用配置', detail: '读取偏好设置与最近项目', step: 0 });
  const settings = store.init();
  startupMark('settings:loaded');
  mark('加载配置');

  // Toolchain probing spawns Python/esptool and can take a while on cold disks, so it runs in the
  // background; the renderer paints the workspace first and fills in toolchain info when ready.
  splashSend({ percent: 26, key: 'env', label: '准备运行环境', detail: '初始化模拟器并检测 Python 与 esptool…', step: 1 });
  try { fs.mkdirSync(sim.fsDir(), { recursive: true }); } catch (e) { /* ignore */ }
  try { plugins.ensureDir(); plugins.ensureSystem(); } catch (e) { /* ignore */ }
  tools.detectAll(settings.pythonPath).catch(() => null);
  startupMark('tools:detect-started');
  mark('准备环境');

  splashSend({ percent: 40, key: 'ui', label: '构建用户界面', detail: '加载编辑器内核与 MicroPython 语言服务…', step: 2 });
  rendererReady = false;
  const readyPromise = new Promise((resolve) => { rendererReadyResolve = resolve; });
  createMainWindow();
  mcp.configure({ callRenderer, version: app.getVersion() });
  startupMark('mainWindow:created');
  splashSend({ percent: 68, key: 'editor', label: '初始化编辑器', detail: '启动 Monaco 编辑器与终端…', step: 3 });
  await Promise.race([readyPromise, new Promise((r) => setTimeout(r, 9000))]);
  startupMark('renderer:ready');
  mark('初始化编辑器');
  // MCP 服务在后台启动，不阻塞主窗口显示
  applyMcpFromSettings(settings).catch(() => {});
  splashSend({ percent: 94, key: 'ready', label: '即将就绪', detail: '整理工作台…', step: 4 });
  const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - t0));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  splashSend({ percent: 100, key: 'done', label: '启动完成', detail: '欢迎使用 MicroPilot', step: 5 });
  await new Promise((r) => setTimeout(r, 60));
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
  }
  startupMark('mainWindow:shown');
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
    splashWindow = null;
  }
  startupMark('startup:done');
  mark('就绪');
  perfInfo.startupMs = Date.now() - t0;
}

function cleanError(e) {
  return String((e && e.message) || e || '未知错误').replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
}

function handle(channel, fn) {
  ipcMain.handle(channel, async (_event, ...args) => {
    try {
      return await fn(...args);
    } catch (e) {
      throw new Error(cleanError(e));
    }
  });
}

function registerIpc() {
  // ---- App / settings ----
  handle('app:info', () => ({
    name: 'MicroPilot',
    version: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    platform: process.platform,
    userData: app.getPath('userData'),
    isDev: !!DEV_URL,
    mcpBridgePath: mcpBridgePath(),
    pluginsDir: plugins.rootDir(),
  }));
  handle('app:get-settings', () => store.get());
  handle('app:set-settings', async (partial) => {
    const before = store.get().pythonPath;
    const next = store.set(partial || {});
    if (partial && 'pythonPath' in partial && partial.pythonPath !== before) {
      await tools.detectAll(next.pythonPath);
    }
    if (partial && ('mcpEnabled' in partial || 'mcpPort' in partial)) {
      await applyMcpFromSettings(next);
    }
    return next;
  });
  handle('app:perf-info', () => ({
    startupMs: perfInfo.startupMs,
    phases: perfInfo.phases,
    uptimeSec: Math.round(process.uptime()),
    versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome },
    memory: process.memoryUsage(),
  }));
  handle('app:reload', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => { try { mainWindow.webContents.reload(); } catch (e) { /* ignore */ } }, 80);
    }
    return true;
  });
  handle('app:add-recent', (p) => store.addRecent(p));
  handle('app:remove-recent', (p) => store.removeRecent(p));
  handle('app:add-recent-file', (p) => store.addRecentFile(p));
  handle('app:remove-recent-file', (p) => store.removeRecentFile(p));
  handle('app:open-external', (url) => {
    if (/^https?:\/\//i.test(String(url))) return shell.openExternal(url);
    return false;
  });
  handle('app:renderer-ready', () => {
    startupMark('renderer:ready-ipc');
    rendererReady = true;
    if (rendererReadyResolve) { rendererReadyResolve(); rendererReadyResolve = null; }
    return true;
  });
  handle('app:confirm-close', () => {
    forceClose = true;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
    return true;
  });
  handle('clipboard:write', (text) => { clipboard.writeText(String(text == null ? '' : text)); return true; });

  // ---- Window ----
  ipcMain.on('window:minimize', () => { if (mainWindow) mainWindow.minimize(); });
  ipcMain.on('window:toggle-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize(); else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => { if (mainWindow) mainWindow.close(); });
  ipcMain.on('window:devtools', () => {
    if (!mainWindow) return;
    if (mainWindow.webContents.isDevToolsOpened()) mainWindow.webContents.closeDevTools();
    else mainWindow.webContents.openDevTools({ mode: 'detach' });
  });
  ipcMain.handle('window:is-maximized', () => !!(mainWindow && mainWindow.isMaximized()));

  // ---- Tools ----
  handle('tools:detect', async (pythonPath) => tools.detectAll(pythonPath != null ? pythonPath : store.get().pythonPath));
  handle('tools:get', async () => tools.getDetected() || tools.detectAll(store.get().pythonPath));

  // ---- Filesystem ----
  handle('fs:open-file', () => fsapi.openFileDialog());
  handle('fs:open-folder', () => fsapi.openFolderDialog());
  handle('fs:pick-directory', (title) => fsapi.pickDirectory(title));
  handle('fs:save-dialog', (defaultPath) => fsapi.saveDialog(defaultPath));
  handle('fs:read-file', (p) => fsapi.readFile(p));
  handle('fs:write-file', (p, content, eol) => fsapi.writeFile(p, content, eol));
  handle('fs:write-binary', (p, b64) => fsapi.writeBinary(p, b64));
  handle('fs:stat', (p) => fsapi.stat(p));
  handle('fs:list-dir', (p) => fsapi.listDir(p));
  handle('fs:roots', () => {
    const fsm = require('fs');
    const out = [];
    const add = (name, p, icon) => { try { if (p && fsm.existsSync(p)) out.push({ name, path: p, icon, isDir: true }); } catch (e) { /* ignore */ } };
    add('用户目录', app.getPath('home'), 'home');
    add('桌面', app.getPath('desktop'), 'desktop');
    add('文档', app.getPath('documents'), 'documents');
    add('下载', app.getPath('downloads'), 'downloads');
    if (process.platform === 'win32') {
      for (let i = 67; i <= 90; i++) {
        const drive = String.fromCharCode(i) + ':\\';
        try { if (fsm.existsSync(drive)) out.push({ name: drive.slice(0, 2) + ' 盘', path: drive, icon: 'drive', isDir: true }); } catch (e) { /* ignore */ }
      }
    } else {
      add('根目录', '/', 'drive');
    }
    return out;
  });
  handle('fs:create-file', (p, content) => fsapi.createFile(p, content));
  handle('fs:create-dir', (p) => fsapi.createDir(p));
  handle('fs:rename', (a, b) => fsapi.renamePath(a, b));
  handle('fs:trash', (p) => fsapi.trashPath(p));
  handle('fs:reveal', (p) => fsapi.reveal(p));
  handle('fs:search', (opts) => fsapi.search(opts || {}));
  handle('fs:list-files', (root, limit) => fsapi.listFiles(root, limit));
  handle('fs:collect-project-files', (root, exts) => fsapi.collectProjectFiles(root, exts));

  // ---- Projects ----
  handle('project:templates', () => projects.listTemplates());
  handle('project:create', (opts) => projects.createProject(opts || {}));

  // ---- Python ----
  handle('py:check-syntax', (code, filename) => pyapi.checkSyntax(code, filename));
  handle('py:run', (opts) => {
    const sender = mainWindow.webContents;
    pyapi.runFile(sender, opts);
    return true;
  });
  handle('py:stop', (runId) => pyapi.stopRun(runId));

  // ---- Flash ----
  handle('flash:list-ports', () => flash.listPorts());
  handle('flash:select-firmware', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择 MicroPython 固件',
      properties: ['openFile'],
      filters: [{ name: '固件文件 (*.bin)', extensions: ['bin'] }, { name: '所有文件', extensions: ['*'] }],
    });
    return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
  });
  handle('flash:start', (opts) => flash.start(mainWindow.webContents, opts));
  handle('flash:cancel', () => flash.cancel());

  // ---- Simulator ----
  handle('sim:start', () => sim.start(mainWindow.webContents));
  handle('sim:write', (b64) => sim.write(b64));
  handle('sim:stop', () => sim.stop());
  handle('sim:reset-fs', () => {
    sim.stop();
    sim.resetFs();
    return true;
  });

  // ---- Serial picker ----
  handle('serial:select-port', (portId) => {
    const cb = pendingSerialCallback;
    pendingSerialCallback = null;
    if (cb) {
      try { cb(portId || ''); } catch (e) { /* ignore */ }
    }
    return true;
  });

  // ---- MCP server ----
  handle('mcp:status', () => mcp.getStatus());
  handle('mcp:update', async (opts) => {
    const next = store.set({
      ...(opts && 'enabled' in opts ? { mcpEnabled: !!opts.enabled } : {}),
      ...(opts && 'port' in opts ? { mcpPort: Math.max(1024, Math.min(65535, Number(opts.port) || 3927)) } : {}),
    });
    await applyMcpFromSettings(next);
    return mcp.getStatus();
  });
  handle('mcp:config', () => mcpConfigs());
  handle('mcp:export-config', async (kind, targetPath) => {
    const k = String(kind || 'http');
    const cfg = mcpConfigs();
    const explicit = typeof targetPath === 'string' && targetPath.trim() ? path.resolve(targetPath) : '';
    if (k === 'bundle') {
      let dir = explicit;
      if (!dir) {
        const res = await dialog.showOpenDialog(mainWindow, { title: '选择配置包导出文件夹', properties: ['openDirectory', 'createDirectory'] });
        if (res.canceled || !res.filePaths.length) return null;
        dir = res.filePaths[0];
      }
      fs.mkdirSync(dir, { recursive: true });
      const files = [path.join(dir, 'mcp.json'), path.join(dir, 'mcp-stdio.json'), path.join(dir, 'MCP-使用教程.md')];
      fs.writeFileSync(files[0], cfg.http, 'utf8');
      fs.writeFileSync(files[1], cfg.stdio, 'utf8');
      fs.writeFileSync(files[2], mcpDocs.tutorialMarkdown({
        url: cfg.url, bridgePath: cfg.bridgePath, execPath: process.execPath, version: app.getVersion(),
        port: mcp.getStatus().port || store.get().mcpPort,
      }), 'utf8');
      return { kind: k, dir, paths: files };
    }
    const isStdio = k === 'stdio';
    let filePath = explicit;
    if (!filePath) {
      const res = await dialog.showSaveDialog(mainWindow, {
        title: isStdio ? '导出 stdio 桥接配置' : '导出 Streamable HTTP 配置',
        defaultPath: isStdio ? 'mcp-stdio.json' : 'mcp.json',
        filters: [{ name: 'MCP 配置 (*.json)', extensions: ['json'] }],
      });
      if (res.canceled || !res.filePath) return null;
      filePath = res.filePath;
    }
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, isStdio ? cfg.stdio : cfg.http, 'utf8');
    return { kind: k, path: filePath };
  });
  ipcMain.on('mcp:reply', (_event, msg) => {
    const p = msg && mcpPending.get(msg.id);
    if (!p) return;
    clearTimeout(p.timer);
    mcpPending.delete(msg.id);
    if (msg.ok) p.resolve(msg.result);
    else p.reject(new Error(msg.error || '未知错误'));
  });

  // ---- AI assistant (OpenAI-compatible only; Anthropic is intentionally unsupported) ----
  handle('ai:status', () => ai.status());
  handle('ai:models', () => ai.listModels());
  handle('ai:chat', (payload) => ai.chat(payload || {}));
  handle('ai:complete', (payload) => ai.complete(payload || {}));

  // ---- Plugins ----
  handle('plugins:list', () => plugins.list());
  handle('plugins:install-sample', () => plugins.installSample());
  handle('plugins:install-folder', () => plugins.installFromDialog());
  handle('plugins:install-path', (srcDir) => plugins.installPath(srcDir));
  handle('plugins:install-file', () => plugins.installFileDialog());
  handle('plugins:install-url', (url) => plugins.installUrl(url));
  handle('plugins:uninstall', (id) => plugins.uninstall(id));
  handle('plugins:open-dir', () => plugins.openDir());
  handle('plugins:open-data-dir', () => plugins.openDataDir());
  handle('plugins:storage-set', (id, data) => plugins.storageSet(id, data));
  handle('plugins:repair', () => plugins.repair());
  handle('plugins:http-get', (url) => plugins.httpGet(url));
  handle('plugins:audit', (action, detail) => { plugins.audit(String(action || 'event'), detail); return true; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
  app.whenReady().then(async () => {
    startupMark('app:ready');
    // Create (and immediately show) the splash before anything else so the window appears as soon
    // as Electron is ready, instead of waiting for IPC/protocol setup or disk work.
    createSplash();
    Menu.setApplicationMenu(null);
    registerAppProtocol();
    registerIpc();
    setupSerialPicker();
    startupMark('ipc:ready');
    try {
      await runStartup();
    } catch (e) {
      if (splashWindow && !splashWindow.isDestroyed()) splashWindow.webContents.send('splash:error', String(e && e.message || e));
    }
  });

  app.on('before-quit', () => {
    if (isQuitting) return;
    isQuitting = true;
    try { pyapi.stopAll(); } catch (e) { /* ignore */ }
    try { sim.stopSync(); } catch (e) { /* ignore */ }
    try { flash.cancel(); } catch (e) { /* ignore */ }
    try { mcp.stop(); } catch (e) { /* ignore */ }
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
      mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());
    }
  });
}
