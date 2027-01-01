'use strict';
const { contextBridge, ipcRenderer, webUtils, webFrame } = require('electron');

function clean(msg) {
  return String(msg || '').replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
}
async function invoke(channel, ...args) {
  try {
    return await ipcRenderer.invoke(channel, ...args);
  } catch (e) {
    throw new Error(clean(e && e.message));
  }
}
function on(channel, cb) {
  const listener = (_e, payload) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome },
  getPathForFile: (file) => {
    try { return webUtils.getPathForFile(file); } catch (e) { return file && file.path ? file.path : ''; }
  },
  app: {
    info: () => invoke('app:info'),
    getSettings: () => invoke('app:get-settings'),
    setSettings: (partial) => invoke('app:set-settings', partial),
    addRecent: (p) => invoke('app:add-recent', p),
    removeRecent: (p) => invoke('app:remove-recent', p),
    addRecentFile: (p) => invoke('app:add-recent-file', p),
    removeRecentFile: (p) => invoke('app:remove-recent-file', p),
    openExternal: (url) => invoke('app:open-external', url),
    rendererReady: () => invoke('app:renderer-ready'),
    confirmClose: () => invoke('app:confirm-close'),
    perfInfo: () => invoke('app:perf-info'),
    reload: () => invoke('app:reload'),
    onRequestClose: (cb) => on('app:request-close', cb),
  },
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    close: () => ipcRenderer.send('window:close'),
    toggleDevTools: () => ipcRenderer.send('window:devtools'),
    isMaximized: () => invoke('window:is-maximized'),
    onMaximized: (cb) => on('window:maximized', cb),
    setZoom: (factor) => {
      try { webFrame.setZoomFactor(Math.max(0.6, Math.min(1.8, Number(factor) || 1))); } catch (e) { /* ignore */ }
      return true;
    },
  },
  clipboard: {
    writeText: (text) => invoke('clipboard:write', text == null ? '' : String(text)),
  },
  fs: {
    openFile: () => invoke('fs:open-file'),
    openFolder: () => invoke('fs:open-folder'),
    pickDirectory: (title) => invoke('fs:pick-directory', title),
    saveDialog: (defaultPath) => invoke('fs:save-dialog', defaultPath),
    readFile: (p) => invoke('fs:read-file', p),
    writeFile: (p, content, eol) => invoke('fs:write-file', p, content, eol),
    writeBinary: (p, b64) => invoke('fs:write-binary', p, b64),
    stat: (p) => invoke('fs:stat', p),
    listDir: (p) => invoke('fs:list-dir', p),
    roots: () => invoke('fs:roots'),
    createFile: (p, content) => invoke('fs:create-file', p, content || ''),
    createDir: (p) => invoke('fs:create-dir', p),
    rename: (a, b) => invoke('fs:rename', a, b),
    trash: (p) => invoke('fs:trash', p),
    reveal: (p) => invoke('fs:reveal', p),
    search: (opts) => invoke('fs:search', opts),
    listFiles: (root, limit) => invoke('fs:list-files', root, limit),
    collectProjectFiles: (root, exts) => invoke('fs:collect-project-files', root, exts),
  },
  tools: {
    detect: (pythonPath) => invoke('tools:detect', pythonPath),
    get: () => invoke('tools:get'),
  },
  project: {
    templates: () => invoke('project:templates'),
    create: (opts) => invoke('project:create', opts),
  },
  py: {
    checkSyntax: (code, filename) => invoke('py:check-syntax', code, filename),
    run: (opts) => invoke('py:run', opts),
    stop: (runId) => invoke('py:stop', runId),
    onData: (cb) => on('run:data', cb),
    onExit: (cb) => on('run:exit', cb),
  },
  flash: {
    listPorts: () => invoke('flash:list-ports'),
    selectFirmware: () => invoke('flash:select-firmware'),
    start: (opts) => invoke('flash:start', opts),
    cancel: () => invoke('flash:cancel'),
    onProgress: (cb) => on('flash:progress', cb),
    onLog: (cb) => on('flash:log', cb),
    onDone: (cb) => on('flash:done', cb),
  },
  sim: {
    start: () => invoke('sim:start'),
    write: (b64) => invoke('sim:write', b64),
    stop: () => invoke('sim:stop'),
    resetFs: () => invoke('sim:reset-fs'),
    onData: (cb) => on('sim:data', cb),
    onStderr: (cb) => on('sim:stderr', cb),
    onExit: (cb) => on('sim:exit', cb),
  },
  serial: {
    onPortsRequest: (cb) => on('serial:ports-request', cb),
    selectPort: (portId) => invoke('serial:select-port', portId),
  },
  mcp: {
    status: () => invoke('mcp:status'),
    update: (opts) => invoke('mcp:update', opts),
    config: () => invoke('mcp:config'),
    exportConfig: (kind, targetPath) => invoke('mcp:export-config', kind, targetPath),
    onInvoke: (cb) => on('mcp:invoke', cb),
    reply: (id, payload) => ipcRenderer.send('mcp:reply', { id, ...(payload || {}) }),
  },
  ai: {
    status: () => invoke('ai:status'),
    models: () => invoke('ai:models'),
    chat: (payload) => invoke('ai:chat', payload),
    complete: (payload) => invoke('ai:complete', payload),
  },
  plugins: {
    list: () => invoke('plugins:list'),
    installSample: () => invoke('plugins:install-sample'),
    installFolder: () => invoke('plugins:install-folder'),
    installPath: (srcDir) => invoke('plugins:install-path', srcDir),
    installFile: () => invoke('plugins:install-file'),
    installUrl: (url) => invoke('plugins:install-url', url),
    uninstall: (id) => invoke('plugins:uninstall', id),
    openDir: () => invoke('plugins:open-dir'),
    openDataDir: () => invoke('plugins:open-data-dir'),
    storageSet: (id, data) => invoke('plugins:storage-set', id, data),
    repair: () => invoke('plugins:repair'),
    httpGet: (url) => invoke('plugins:http-get', url),
    audit: (action, detail) => invoke('plugins:audit', action, detail),
  },
});
