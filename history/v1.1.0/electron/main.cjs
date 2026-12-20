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
const MIN_SPLASH_MS = IS_TEST ? 600 : 1500;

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

function splashSend(payload) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  if (!splashLoaded) { splashQueue.push(payload); return; }
  splashWindow.webContents.send('splash:progress', payload);
}

function createSplash() {
  startupMark('splash:create');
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
    backgroundColor: '#0a0e17',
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
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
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
    backgroundColor: '#0a0e17',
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
  splashSend({ percent: 6, label: '加载应用配置', detail: '读取偏好设置与最近项目', step: 0 });
  await new Promise((r) => setTimeout(r, 20));
  const settings = store.init();
  startupMark('settings:loaded');

  // Toolchain probing spawns Python/esptool and can take a while on cold disks, so run it in the
  // background while the workspace is prepared and the UI starts loading.
  splashSend({ percent: 16, label: '准备运行环境', detail: '初始化模拟器并检测 Python 与 esptool…', step: 1 });
  try { fs.mkdirSync(sim.fsDir(), { recursive: true }); } catch (e) { /* ignore */ }
  const detectPromise = tools.detectAll(settings.pythonPath).catch(() => null);
  startupMark('tools:detect-started');

  splashSend({ percent: 28, label: '构建用户界面', detail: '加载编辑器内核与 MicroPython 语言服务…', step: 2 });
  rendererReady = false;
  const readyPromise = new Promise((resolve) => { rendererReadyResolve = resolve; });
  createMainWindow();
  startupMark('mainWindow:created');
  await new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; resolve(); };
    mainWindow.once('ready-to-show', finish);
    mainWindow.webContents.once('did-finish-load', () => setTimeout(finish, 250));
    setTimeout(finish, 12000);
  });
  startupMark('mainWindow:loaded');

  // Give toolchain detection a short grace period so the splash can show its result, but never
  // let a slow probe block the editor from becoming ready.
  const toolchain = await Promise.race([detectPromise, new Promise((r) => setTimeout(() => r(null), 2500))]);
  if (toolchain) startupMark('tools:detected');
  const tcSummary = toolchain && toolchain.python && toolchain.python.available
    ? `Python ${toolchain.python.version}${toolchain.python.bundled ? '（内置）' : ''}${toolchain.esptool && toolchain.esptool.available ? ' · esptool ' + toolchain.esptool.version : ''}`
    : '';
  splashSend({
    percent: 72,
    label: '初始化编辑器',
    detail: tcSummary ? `启动 Monaco 编辑器与终端… · ${tcSummary}` : '启动 Monaco 编辑器与终端…',
    step: 3,
  });
  await Promise.race([readyPromise, new Promise((r) => setTimeout(r, 9000))]);
  startupMark('renderer:ready');
  splashSend({ percent: 94, label: '即将就绪', detail: '整理工作台…', step: 4 });
  const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - t0));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  splashSend({ percent: 100, label: '启动完成', detail: '欢迎使用 MicroPilot', step: 5 });
  await new Promise((r) => setTimeout(r, 200));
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
  }));
  handle('app:get-settings', () => store.get());
  handle('app:set-settings', async (partial) => {
    const before = store.get().pythonPath;
    const next = store.set(partial || {});
    if (partial && 'pythonPath' in partial && partial.pythonPath !== before) {
      await tools.detectAll(next.pythonPath);
    }
    return next;
  });
  handle('app:add-recent', (p) => store.addRecent(p));
  handle('app:remove-recent', (p) => store.removeRecent(p));
  handle('app:open-external', (url) => {
    if (/^https?:\/\//i.test(String(url))) return shell.openExternal(url);
    return false;
  });
  handle('app:renderer-ready', () => {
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
