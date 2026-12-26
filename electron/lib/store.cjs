'use strict';
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = {
  theme: 'dark',
  style: 'professional',
  accent: 'blue',
  fontSize: 14,
  uiScale: 1,
  tabSize: 4,
  wordWrap: false,
  minimap: true,
  autoSave: false,
  autoSaveDelay: 1200,
  lint: true,
  autoComplete: true,
  parameterHints: true,
  stickyScroll: true,
  baudRate: 115200,
  softResetBeforeRun: true,
  autoReadDeviceFiles: true,
  pythonPath: '',
  recentProjects: [],
  confirmDelete: true,
  uploadChunkSize: 4096,
  outputMaxLines: 2000,
  restoreSession: true,
  simFsPersist: true,
  // 性能优化设置
  perfMode: false,
  animations: true,
  lintDebounce: 520,
  watcherInterval: 2600,
  perfShowStats: false,
  // MCP 连接接口
  mcpEnabled: true,
  mcpPort: 3927,
  // 插件系统
  pluginsDisabled: [],
  pluginsSafeMode: false,
  // 文件逻辑（由系统插件 system-thonny 提供：micro = 当前布局，thonny = Thonny 风格文件逻辑）
  fileMode: 'micro',
  recentFiles: [],
};

let cache = null;
let filePath = null;

function init() {
  filePath = path.join(app.getPath('userData'), 'settings.json');
  let saved = {};
  try {
    if (fs.existsSync(filePath)) saved = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
  } catch (e) {
    saved = {};
  }
  cache = { ...DEFAULTS, ...saved };
  if (!Array.isArray(cache.recentProjects)) cache.recentProjects = [];
  if (!Array.isArray(cache.recentFiles)) cache.recentFiles = [];
  if (cache.fileMode !== 'thonny') cache.fileMode = 'micro';
  if (cache.style !== 'vivid') cache.style = 'professional';
  return cache;
}

function get() {
  if (!cache) init();
  return cache;
}

function set(partial) {
  if (!cache) init();
  cache = { ...cache, ...(partial || {}) };
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(cache, null, 2), 'utf8');
  } catch (e) {
    /* ignore write errors, keep in-memory */
  }
  return cache;
}

function addRecent(projectPath) {
  if (!projectPath) return get().recentProjects;
  const list = get().recentProjects.filter((p) => p.path !== projectPath);
  list.unshift({ path: projectPath, name: path.basename(projectPath), at: Date.now() });
  return set({ recentProjects: list.slice(0, 10) }).recentProjects;
}

function removeRecent(projectPath) {
  return set({ recentProjects: get().recentProjects.filter((p) => p.path !== projectPath) }).recentProjects;
}

function addRecentFile(filePath) {
  if (!filePath) return get().recentFiles;
  const list = (get().recentFiles || []).filter((p) => p.path !== filePath);
  list.unshift({ path: filePath, name: path.basename(filePath), at: Date.now() });
  return set({ recentFiles: list.slice(0, 20) }).recentFiles;
}

function removeRecentFile(filePath) {
  return set({ recentFiles: (get().recentFiles || []).filter((p) => p.path !== filePath) }).recentFiles;
}

module.exports = { DEFAULTS, init, get, set, addRecent, removeRecent, addRecentFile, removeRecentFile };
