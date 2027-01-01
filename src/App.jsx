import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FilePlus2, FolderOpen, FolderPlus, Save, SaveAll, X, RotateCcw, Play, Square, Cpu, Usb, Unplug, RefreshCw,
  Upload, HardDriveDownload, Package, Flame, Settings, Search, ListTree, LayoutGrid, Terminal, Keyboard, Info,
  Command, FileText, FolderSync, FileUp, Sun, Moon, Eye, WrapText, ZoomIn, ZoomOut, Bug, Wrench, AlertCircle,
  PanelLeft, PanelBottom, Pencil, Trash2, Copy, ExternalLink, FileCode2, Code2, Eraser, History, Monitor, Box,
  ArrowDown, Sparkles, Files, Replace, Hash, Power, FolderTree, FileSearch, ChevronRight, Puzzle, BookOpen,
} from './lib/icons';
import { DeviceService, INITIAL_STATE } from './device/DeviceService';
import { bytesToBase64 } from './device/transport';
import { parseSymbols } from './lib/pythonSymbols';
import { basename, dirname, joinLocal, formatBytes, nowTime } from './lib/format';
import { toModelUri } from './lib/monacoUtil';
import { setAccent } from './lib/accent';
import { loadPlugins } from './lib/plugins';
import { pluginKit, PluginErrorBoundary } from './lib/pluginKit';
import { FEATURE_COUNT } from './data/features';
import TitleBar from './components/TitleBar';
import ActivityBar from './components/ActivityBar';
import Sidebar from './components/Sidebar';
import ExplorerPanel from './components/ExplorerPanel';
import SearchPanel from './components/SearchPanel';
import DevicePanel from './components/DevicePanel';
import SnippetsPanel from './components/SnippetsPanel';
import OutlinePanel from './components/OutlinePanel';
import EditorArea from './components/EditorArea';
import BottomPanel from './components/BottomPanel';
import StatusBar from './components/StatusBar';
import Welcome from './components/Welcome';
import Palette from './components/Palette';
import Toasts from './components/Toasts';
import ContextMenu from './components/ContextMenu';
import SettingsModal from './components/SettingsModal';
import { ConfirmModal, PromptModal, UnsavedModal, NewProjectModal, ExitConfirmModal } from './components/ProjectModals';
import { FlashModal, MipModal, HelpModal, SerialPickerModal } from './components/ToolModals';
import LanguagePicker from './components/LanguagePicker';
import AiPanel from './components/AiPanel';
import { configureAiInline, getAiInlineDebug } from './monaco';
import { t, setLocale, onLocaleChange, normalizeLocale } from './i18n';

const SIDE_TITLES = { explorer: '资源管理器', search: '搜索', device: '设备与模拟器', snippets: '代码片段', outline: '大纲', ai: 'AI 助手' };
const PANEL_ICONS = {
  monitor: Monitor, folder: FolderOpen, files: Files, puzzle: Puzzle, cpu: Cpu, terminal: Terminal,
  search: Search, settings: Settings, file: FileText, code: Code2, list: ListTree, grid: LayoutGrid,
  drive: HardDriveDownload, info: Info, package: Package, wrench: Wrench, book: BookOpen,
};

function readLayout() {
  try { return JSON.parse(localStorage.getItem('micropilot.layout.v1') || '{}') || {}; } catch (e) { return {}; }
}
function normPath(p) { return String(p || '').replace(/\\/g, '/').toLowerCase(); }
function isInside(root, full) {
  const r = normPath(root).replace(/\/+$/, '');
  const f = normPath(full);
  return f === r || f.startsWith(r + '/');
}

export default function App() {
  const [layoutInit] = useState(readLayout);
  const [settings, setSettings] = useState(null);
  const [info, setInfo] = useState(null);
  const [toolchain, setToolchain] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [systemDark, setSystemDark] = useState(() => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
  const [project, setProject] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [activeTabId, setActiveTabId] = useState(null);
  const [activity, setActivity] = useState(layoutInit.activity || 'explorer');
  const [sidebarVisible, setSidebarVisible] = useState(layoutInit.sidebarVisible !== false);
  const [sidebarWidth, setSidebarWidth] = useState(layoutInit.sidebarWidth || 288);
  const [panelVisible, setPanelVisible] = useState(layoutInit.panelVisible !== false);
  const [panelHeight, setPanelHeight] = useState(layoutInit.panelHeight || 224);
  const [panelTab, setPanelTab] = useState('output');
  const [logs, setLogs] = useState([]);
  const [problems, setProblems] = useState({});
  const [treeToken, setTreeToken] = useState(0);
  const [deviceState, setDeviceState] = useState(INITIAL_STATE);
  const [progresses, setProgresses] = useState({});
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null);
  const [palette, setPalette] = useState(null);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [revealReq, setRevealReq] = useState(null);
  const [running, setRunning] = useState(null);
  const [tasks, setTasks] = useState({ upload: null, sync: null, backup: null });
  const [serialPicker, setSerialPicker] = useState(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [plugins, setPlugins] = useState([]);
  const [pluginStatusItems, setPluginStatusItems] = useState([]);
  const [pluginMenuItems, setPluginMenuItems] = useState([]);
  const [pluginPanels, setPluginPanels] = useState([]);
  const [pluginWelcome, setPluginWelcome] = useState(null);
  const [, setLocaleTick] = useState(0);

  // ---- refs (latest values for async callbacks / global listeners)
  const tabsRef = useRef(tabs); tabsRef.current = tabs;
  const activeIdRef = useRef(activeTabId); activeIdRef.current = activeTabId;
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const infoRef = useRef(info); infoRef.current = info;
  const pluginsRef = useRef(plugins); pluginsRef.current = plugins;
  const pluginCmdsRef = useRef([]);
  const pluginCleanupRef = useRef(null);
  const pluginSettingsListenersRef = useRef(new Map());
  const pluginStorageRef = useRef(new Map());
  const pluginUiSeqRef = useRef(0);
  const mcpHandlersRef = useRef({});
  const projectRef = useRef(project); projectRef.current = project;
  const logsRef = useRef(logs); logsRef.current = logs;
  const runningRef = useRef(null);
  const modalRef = useRef(modal); modalRef.current = modal;
  const paletteRef = useRef(palette); paletteRef.current = palette;
  const serialPickerRef = useRef(serialPicker); serialPickerRef.current = serialPicker;
  const ctxMenuRef = useRef(ctxMenu); ctxMenuRef.current = ctxMenu;
  const deviceStateRef = useRef(deviceState); deviceStateRef.current = deviceState;
  const deviceRef = useRef(null);
  if (!deviceRef.current) deviceRef.current = new DeviceService();
  const deviceListenersRef = useRef(new Set());
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const actionsRef = useRef({});
  const closedTabsRef = useRef([]);
  const untitledSeqRef = useRef(0);
  const seqRef = useRef(0);
  const checkSeqRef = useRef({});
  const cancelFlagsRef = useRef({ upload: false, sync: false, backup: false });
  const tasksRef = useRef({ upload: null, sync: null, backup: null });
  const autoSaveTimersRef = useRef({});
  const extNotifiedRef = useRef(new Set());
  const sessionReadyRef = useRef(false);
  const mountedRef = useRef(true);
  const replSinkRef = useRef(null);
  const replBufferRef = useRef([]);
  const replApiRef = useRef(null);

  // ---- derived
  const resolvedTheme = settings ? (settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme) : 'dark';
  const activeTab = useMemo(() => tabs.find((t) => t.id === activeTabId) || null, [tabs, activeTabId]);
  const outline = useMemo(() => parseSymbols(activeTab ? activeTab.content : ''), [activeTab ? activeTab.content : '']);
  const { problemCount, warningCount } = useMemo(() => {
    let e = 0; let w = 0;
    for (const p of Object.values(problems)) {
      for (const x of p.errors || []) { if (x.severity === 'warning') w++; else e++; }
    }
    return { problemCount: e, warningCount: w };
  }, [problems]);
  const activeProgressList = Object.values(progresses).filter((p) => p && p.active !== false);
  const currentProgress = progresses.run || progresses.connect || progresses.saveMain || progresses.saveDev || progresses.pcrun || activeProgressList[0] || null;
  const topProgress = activeProgressList.length
    ? activeProgressList.reduce((a, b) => ((b.percent == null ? 45 : b.percent) > (a.percent == null ? 45 : a.percent) ? b : a))
    : null;

  // =========================================================================
  // Toasts / logs
  // =========================================================================
  function addToast(type, msg) {
    const id = ++seqRef.current;
    setToasts((prev) => [...prev.slice(-4), { id, type, msg }]);
    setTimeout(() => { if (mountedRef.current) setToasts((prev) => prev.filter((t) => t.id !== id)); }, type === 'error' ? 6500 : 4200);
  }
  function dismissToast(id) { setToasts((prev) => prev.filter((t) => t.id !== id)); }

  function addLog(level, text) {
    const raw = String(text == null ? '' : text).replace(/\r/g, '');
    const lines = raw.split('\n');
    while (lines.length && lines[lines.length - 1] === '' && lines.length > 1) lines.pop();
    setLogs((prev) => {
      const next = [...prev];
      for (const line of lines) next.push({ id: ++seqRef.current, time: nowTime(), level, text: line });
      const max = (settingsRef.current && settingsRef.current.outputMaxLines) || 2000;
      return next.length > max ? next.slice(next.length - max) : next;
    });
  }
  function appendStream(key, level, text) {
    if (!text) return;
    setLogs((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.streamKey === key && last.level === level) {
        const copy = prev.slice(0, -1);
        copy.push({ ...last, text: (last.text + text).slice(-80000) });
        return copy;
      }
      const max = (settingsRef.current && settingsRef.current.outputMaxLines) || 2000;
      const next = [...prev, { id: ++seqRef.current, time: nowTime(), level, text: text.slice(-80000), streamKey: key }];
      return next.length > max ? next.slice(next.length - max) : next;
    });
  }
  function clearLogs() { setLogs([]); }

  // =========================================================================
  // Settings / theme
  // =========================================================================
  async function updateSettings(partial) {
    setSettings((s) => (s ? { ...s, ...partial } : s));
    try {
      const full = await window.api.app.setSettings(partial);
      if (full) settingsRef.current = full;
      if (mountedRef.current) setSettings(full);
      if ('pythonPath' in partial) {
        try { const tc = await window.api.tools.get(); if (mountedRef.current) setToolchain(tc); } catch (e) { /* ignore */ }
      }
      return full;
    } catch (e) {
      addToast('error', '保存设置失败：' + e.message);
      return null;
    }
  }

  async function detectTools(pythonPath) {
    try {
      let tc;
      const cur = (settingsRef.current && settingsRef.current.pythonPath) || '';
      if (pythonPath !== undefined && (pythonPath || '') !== cur) {
        await updateSettings({ pythonPath: pythonPath || '' });
        tc = await window.api.tools.get();
      } else {
        tc = await window.api.tools.detect(pythonPath !== undefined ? pythonPath : cur);
      }
      if (!mountedRef.current) return;
      setToolchain(tc);
      const py = tc && tc.python;
      if (py && py.available) {
        addToast('success', `已检测到 Python ${py.version}${py.bundled ? '（内置运行时）' : ''}${tc.esptool && tc.esptool.available ? ' · esptool ' + tc.esptool.version : ''}`);
      } else {
        addToast('warn', '未检测到可用的 Python 解释器');
      }
    } catch (e) {
      addToast('error', '检测工具链失败：' + e.message);
    }
  }

  // =========================================================================
  // Plugins (2.1 plugin host: permissions, UI hooks, storage, settings)
  // =========================================================================
  function pluginInsertText(text, replace) {
    const t = String(text == null ? '' : text);
    const e = editorRef.current;
    const tab = currentTab();
    if (e && tab) {
      try {
        const model = e.getModel();
        if (model) {
          if (replace) e.executeEdits('plugin', [{ range: model.getFullModelRange(), text: t, forceMoveMarkers: true }]);
          else { const sel = e.getSelection(); e.executeEdits('plugin', [{ range: sel, text: t, forceMoveMarkers: true }]); e.focus(); }
          return true;
        }
      } catch (err) { /* fall through to new untitled file */ }
    }
    const n = ++untitledSeqRef.current;
    const fname = `plugin-${n}.py`;
    const id = `untitled:${n}`;
    setTabs((prev) => [...prev, { id, kind: 'untitled', name: fname, content: t, savedContent: '', dirty: !!t, eol: 'LF', modelPath: `untitled:///${encodeURIComponent(fname)}-${n}` }]);
    setActiveTabId(id);
    return true;
  }

  function makePluginApi(plugin, ctx) {
    const id = plugin.id;
    const perms = new Set(plugin.permissions || []);
    const has = (p) => perms.has(p);
    const disposers = [];
    const addDisp = (fn) => { if (typeof fn === 'function') { disposers.push(fn); ctx.addDisposer(fn); } return fn; };
    const log = (level, t) => addLog(level, '[插件] ' + (t == null ? '' : t));

    // storage snapshot (persisted to <userData>/plugin-data/<id>.json)
    const store = { ...(plugin.storage || {}) };
    pluginStorageRef.current.set(id, store);
    let persistTimer = null;
    const persist = () => {
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => { try { window.api.plugins.storageSet(id, { ...store }); } catch (e) { /* ignore */ } }, 120);
    };

    const api = {
      version: '2.2',
      pluginId: id,
      plugin: { id, name: plugin.name, version: plugin.version, dir: plugin.dir, apiVersion: plugin.apiVersion, system: !!plugin.system },
      commands: {
        register: (cmdId, title, run) => {
          const h = ctx.register(cmdId, title, run);
          addDisp(() => { try { h && h.dispose && h.dispose(); } catch (e) { /* ignore */ } });
          return h;
        },
        execute: (cmd) => {
          const c = pluginCmdsRef.current.find((x) => x.pluginId === id && (x.cmdId === cmd || x.title === cmd));
          if (!c) return false;
          try { c.run(); return true; } catch (e) { log('error', '命令执行失败：' + String((e && e.message) || e)); return false; }
        },
        list: () => pluginCmdsRef.current.filter((x) => x.pluginId === id).map((x) => ({ id: x.cmdId, title: x.title })),
      },
      output: {
        log: (t) => log('info', t),
        info: (t) => log('info', t),
        warn: (t) => log('warn', t),
        error: (t) => log('error', t),
      },
      notify: {
        info: (m) => addToast('info', String(m)),
        success: (m) => addToast('success', String(m)),
        warn: (m) => addToast('warn', String(m)),
        error: (m) => addToast('error', String(m)),
      },
      registerCleanup: (fn) => addDisp(fn),
    };

    if (has('editor')) {
      api.editor = {
        getText: () => { const tab = currentTab(); return tab ? tab.content : ''; },
        setText: (text) => pluginInsertText(text, true),
        insertText: (text) => pluginInsertText(text, false),
        replaceSelection: (text) => pluginInsertText(text, true),
        getSelection: () => {
          const e = editorRef.current;
          try {
            if (e) {
              const model = e.getModel();
              const sel = e.getSelection();
              if (model && sel) return { text: model.getValueInRange(sel), startLine: sel.startLineNumber, startColumn: sel.startColumn, endLine: sel.endLineNumber, endColumn: sel.endColumn };
            }
          } catch (err) { /* ignore */ }
          return { text: '', startLine: 1, startColumn: 1, endLine: 1, endColumn: 1 };
        },
        getFileName: () => { const tab = currentTab(); return tab ? tab.name : ''; },
        getFilePath: () => { const tab = currentTab(); return tab && tab.path ? tab.path : ''; },
        getLineCount: () => { const tab = currentTab(); return tab && tab.content ? String(tab.content).split(/\r?\n/).length : 0; },
        openFile: async (p) => { try { await mcpOpenFile({ path: String(p || '') }); return true; } catch (e) { throw new Error(String((e && e.message) || e)); } },
      };
    }

    if (has('ui')) {
      const addStyle = (css) => {
        const el = document.createElement('style');
        el.dataset.plugin = id;
        el.textContent = String(css == null ? '' : css);
        document.head.appendChild(el);
        const dispose = () => { try { el.remove(); } catch (e) { /* ignore */ } };
        addDisp(dispose);
        return { dispose };
      };
      api.ui = {
        kit: pluginKit,
        addStyle,
        registerSidebarPanel: (opts = {}) => {
          const o = opts || {};
          const pid = String(o.id || ('panel-' + (++pluginUiSeqRef.current)));
          const key = `plugin:${pid}`;
          const makeRender = () => {
            if (typeof o.render === 'function') return o.render;
            if (typeof o.component === 'function') return () => React.createElement(o.component);
            return () => null;
          };
          const panel = {
            key, id: key, panelId: pid, pluginId: id,
            title: String(o.title || pid),
            icon: String(o.icon || 'puzzle'),
            order: Number(o.order) || 100,
            mode: o.mode === 'thonny' || o.mode === 'micro' ? o.mode : '',
            render: makeRender(),
          };
          setPluginPanels((prev) => [...prev.filter((x) => x.key !== key), panel].sort((a, b) => (a.order || 100) - (b.order || 100)));
          const dispose = () => setPluginPanels((prev) => prev.filter((x) => x.key !== key));
          addDisp(dispose);
          return {
            dispose,
            update: (patch) => setPluginPanels((prev) => prev.map((x) => (x.key === key ? { ...x, ...(patch || {}) } : x))),
          };
        },
        registerWelcome: (opts = {}) => {
          const o = opts || {};
          const key = `welcome:${id}:${o.id || (++pluginUiSeqRef.current)}`;
          const render = typeof o.render === 'function' ? o.render : (typeof o.component === 'function' ? () => React.createElement(o.component) : () => null);
          const item = { key, pluginId: id, mode: o.mode === 'thonny' || o.mode === 'micro' ? o.mode : '', render };
          setPluginWelcome(item);
          const dispose = () => setPluginWelcome((prev) => (prev && prev.key === key ? null : prev));
          addDisp(dispose);
          return { dispose };
        },
        addBodyClass: (name) => {
          const cls = String(name || '').replace(/[^a-zA-Z0-9_-]/g, '');
          let on = false;
          const apply = () => { try { if (cls && document.body) document.body.classList.toggle(cls, on); } catch (e) { /* ignore */ } };
          const dispose = () => { on = false; apply(); };
          addDisp(dispose);
          return { set: (v) => { on = !!v; apply(); }, dispose };
        },
        addStyleFile: (name) => {
          const css = plugin.styles && plugin.styles[name];
          if (css == null) { addToast('warn', `插件 ${plugin.name} 缺少样式文件 ${name}`); return { dispose: () => {} }; }
          return addStyle(css);
        },
        addStatusBarItem: (opts = {}) => {
          const o = opts || {};
          const itemId = String(o.id || ('item-' + (++pluginUiSeqRef.current)));
          const key = `plugin:${id}:${itemId}`;
          const item = {
            key, pluginId: id, id: itemId,
            text: String(o.text == null ? (o.label || '插件') : o.text),
            tooltip: String(o.tooltip || ''),
            command: o.command ? String(o.command) : '',
            onClick: typeof o.onClick === 'function' ? o.onClick : null,
          };
          setPluginStatusItems((prev) => [...prev.filter((x) => x.key !== key), item]);
          const dispose = () => setPluginStatusItems((prev) => prev.filter((x) => x.key !== key));
          addDisp(dispose);
          return {
            dispose,
            update: (patch) => setPluginStatusItems((prev) => prev.map((x) => (x.key === key ? { ...x, ...(patch || {}) } : x))),
          };
        },
        updateStatusBarItem: (itemId, patch) => setPluginStatusItems((prev) => prev.map((x) => (x.pluginId === id && x.id === String(itemId) ? { ...x, ...(patch || {}) } : x))),
        addMenuItem: (opts = {}) => {
          const o = opts || {};
          const menu = String(o.menu || '工具');
          const key = `plugin:${id}:${o.id || o.label || ('menu-' + (++pluginUiSeqRef.current))}`;
          const item = {
            key, pluginId: id, menu,
            label: String(o.label || o.title || '插件命令'),
            order: Number(o.order) || 100,
            run: typeof o.run === 'function' ? o.run : () => {
              const c = pluginCmdsRef.current.find((x) => x.pluginId === id && (x.cmdId === o.command || x.title === o.command));
              if (c) c.run();
            },
          };
          setPluginMenuItems((prev) => [...prev.filter((x) => x.key !== key), item]);
          const dispose = () => setPluginMenuItems((prev) => prev.filter((x) => x.key !== key));
          addDisp(dispose);
          return { dispose };
        },
        setAccent: (color) => {
          const root = document.documentElement;
          const old = root.style.getPropertyValue('--accent');
          root.style.setProperty('--accent', String(color));
          addDisp(() => root.style.setProperty('--accent', old || ''));
        },
        setThemeVar: (name, value) => {
          const n = String(name || '');
          if (!/^--[a-z0-9-]+$/i.test(n)) return;
          const root = document.documentElement;
          const old = root.style.getPropertyValue(n);
          root.style.setProperty(n, String(value));
          addDisp(() => root.style.setProperty(n, old || ''));
        },
        dom: {
          query: (sel) => document.querySelector(sel),
          queryAll: (sel) => Array.from(document.querySelectorAll(sel)),
          document,
          window,
        },
      };
    }

    if (has('settings')) {
      const listeners = pluginSettingsListenersRef.current;
      if (!listeners.has(id)) listeners.set(id, new Set());
      api.settings = {
        get: (key, fallback) => { const cur = settingsRef.current || {}; return key in cur ? cur[key] : fallback; },
        getAll: () => ({ ...(settingsRef.current || {}) }),
        set: async (keyOrObj, value) => {
          const partial = typeof keyOrObj === 'string' ? { [keyOrObj]: value } : (keyOrObj || {});
          const full = await updateSettings(partial);
          if (!full) throw new Error('保存设置失败');
          return full;
        },
        onChange: (cb) => {
          if (typeof cb !== 'function') return () => {};
          const set = listeners.get(id);
          set.add(cb);
          const off = () => set.delete(cb);
          addDisp(off);
          return off;
        },
      };
    }

    if (has('storage')) {
      api.storage = {
        get: (key, fallback) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : fallback),
        set: (key, value) => { store[key] = value; persist(); return value; },
        delete: (key) => { delete store[key]; persist(); },
        keys: () => Object.keys(store),
        clear: () => { for (const k of Object.keys(store)) delete store[k]; persist(); },
        all: () => ({ ...store }),
      };
    }

    if (has('files')) {
      const resolveRel = (rel) => {
        const proj = projectRef.current;
        if (!proj) throw new Error('当前没有打开项目');
        const p = String(rel || '').replace(/\\/g, '/');
        if (!p || p.startsWith('/') || /^[a-zA-Z]:/.test(p) || p.split('/').includes('..')) throw new Error('只允许项目内相对路径');
        return joinLocal(proj.path, p);
      };
      api.files = {
        getProjectPath: () => (projectRef.current ? projectRef.current.path : ''),
        listFiles: async (limit) => {
          const proj = projectRef.current;
          if (!proj) return [];
          return await window.api.fs.listFiles(proj.path, limit || 200);
        },
        readFile: async (rel) => { const res = await window.api.fs.readFile(resolveRel(rel)); return res.content; },
        writeFile: async (rel, content) => {
          const abs = resolveRel(rel);
          await window.api.fs.writeFile(abs, String(content == null ? '' : content));
          setTreeToken((x) => x + 1);
          return abs;
        },
        openFile: async (rel) => { const abs = resolveRel(rel); const tid = await openPath(abs); return !!tid; },
      };
    }

    if (has('filesystem')) {
      api.fsx = {
        roots: async () => window.api.fs.roots(),
        listDir: async (p) => window.api.fs.listDir(String(p || '')),
        stat: async (p) => window.api.fs.stat(String(p || '')),
        readFile: async (p) => (await window.api.fs.readFile(String(p || ''))).content,
        writeFile: async (p, content) => window.api.fs.writeFile(String(p || ''), String(content == null ? '' : content)),
        createFile: async (p, content) => window.api.fs.createFile(String(p || ''), content == null ? '' : String(content)),
        createDir: async (p) => window.api.fs.createDir(String(p || '')),
        rename: async (a, b) => window.api.fs.rename(String(a || ''), String(b || '')),
        trash: async (p) => window.api.fs.trash(String(p || '')),
        reveal: async (p) => window.api.fs.reveal(String(p || '')),
        openFile: async (p) => { const tid = await openPath(String(p || '')); return !!tid; },
        activeFile: () => { const tab = currentTab(); return tab && tab.kind === 'file' && tab.path ? tab.path : ''; },
        recentFiles: () => ((settingsRef.current && settingsRef.current.recentFiles) || []).slice(),
        device: {
          connected: () => deviceRef.current.state.status === 'connected',
          state: () => ({ status: deviceRef.current.state.status, files: (deviceRef.current.state.files || []).slice(), label: deviceRef.current.state.label || '' }),
          subscribe: (cb) => {
            if (typeof cb !== 'function') return () => {};
            deviceListenersRef.current.add(cb);
            const off = () => deviceListenersRef.current.delete(cb);
            addDisp(off);
            return off;
          },
          refresh: () => refreshDeviceFiles(),
          open: (file) => openDeviceFile(file),
          run: (file) => runDeviceFile(file),
          rename: (file) => renameDeviceFile(file),
          remove: (file) => deleteDeviceFile(file),
        },
      };
      api.workspace = {
        openFileDialog: () => openFileDialog(),
        openFolderDialog: () => openFolderDialog(),
        openProject: (p) => openProject(String(p || '')),
        openPath: (p) => openPath(String(p || '')),
        newUntitled: () => newUntitled(),
        saveActive: () => saveActive(),
        newProject: () => setModal({ type: 'newProject' }),
        connectSim: () => connectSim(),
        connectSerial: () => connectSerial(),
        newDeviceFile: (dirPath) => newDeviceFile(dirPath),
        newDeviceFolder: () => newDeviceFolder(),
        uploadCurrent: () => uploadCurrent(),
        openDeviceFile: (file) => openDeviceFile(file),
        runDeviceFile: (file) => runDeviceFile(file),
        getFileMode: () => ((settingsRef.current && settingsRef.current.fileMode) === 'thonny' ? 'thonny' : 'micro'),
        setFileMode: async (mode) => updateSettings({ fileMode: mode === 'thonny' ? 'thonny' : 'micro' }),
        showPanel: (panelId) => {
          const key = String(panelId || '').startsWith('plugin:') ? String(panelId) : `plugin:${panelId}`;
          setActivity(key); setSidebarVisible(true);
        },
      };
    }

    if (has('network')) {
      api.net = {
        getText: async (url) => { const r = await window.api.plugins.httpGet(String(url)); return r.text; },
        request: async (url) => window.api.plugins.httpGet(String(url)),
      };
    }

    return api;
  }

  async function reloadPlugins(disabledList) {
    const cur = settingsRef.current || {};
    const disabled = disabledList !== undefined ? disabledList : (cur.pluginsDisabled || []);
    const safeMode = !!cur.pluginsSafeMode;
    try { if (pluginCleanupRef.current) pluginCleanupRef.current(); } catch (e) { /* ignore */ }
    pluginCleanupRef.current = null;
    setPluginStatusItems([]);
    setPluginMenuItems([]);
    setPluginPanels([]);
    setPluginWelcome(null);
    pluginSettingsListenersRef.current.clear();
    try {
      const res = await loadPlugins({ disabled, safeMode, makeApi: (f, ctx) => makePluginApi(f, ctx) });
      pluginCmdsRef.current = res.commands || [];
      pluginCleanupRef.current = res.cleanup || null;
      if (mountedRef.current) setPlugins(res.plugins || []);
      return res;
    } catch (e) {
      addToast('error', '加载插件失败：' + e.message);
      return { plugins: [], commands: [] };
    }
  }

  async function togglePlugin(id, enabled) {
    const cur = (settingsRef.current && settingsRef.current.pluginsDisabled) || [];
    const next = enabled ? cur.filter((x) => x !== id) : [...new Set([...cur, id])];
    const patch = { pluginsDisabled: next };
    if (enabled && settingsRef.current && settingsRef.current.pluginsSafeMode) patch.pluginsSafeMode = false;
    if (id === 'system-thonny' && !enabled && settingsRef.current && settingsRef.current.fileMode === 'thonny') patch.fileMode = 'micro';
    await updateSettings(patch);
    await reloadPlugins(next);
    addToast('success', enabled ? '已启用插件，命令已加入命令面板' : '已禁用插件');
  }
  async function installSamplePlugin() {
    try {
      const p = await window.api.plugins.installSample();
      await reloadPlugins();
      addToast('success', `已安装示例插件「${p.name}」，按 Ctrl+Shift+P 搜索插件命令试用`);
    } catch (e) { addToast('error', '安装示例插件失败：' + e.message); }
  }
  async function installPluginFromFolder() {
    try {
      const p = await window.api.plugins.installFolder();
      if (!p) return;
      await reloadPlugins();
      addToast('success', `已安装插件「${p.name}」`);
    } catch (e) { addToast('error', '安装插件失败：' + e.message); }
  }
  async function installPluginFromFile() {
    try {
      const p = await window.api.plugins.installFile();
      if (!p) return;
      await reloadPlugins();
      addToast('success', `已从压缩包安装插件「${p.name}」`);
    } catch (e) { addToast('error', '安装插件压缩包失败：' + e.message); }
  }
  async function installPluginFromUrl(url) {
    try {
      const p = await window.api.plugins.installUrl(url);
      await reloadPlugins();
      addToast('success', `已从链接安装插件「${p.name}」`);
      return p;
    } catch (e) {
      addToast('error', '从链接安装插件失败：' + e.message);
      throw e;
    }
  }
  async function uninstallPlugin(id) {
    try {
      await window.api.plugins.uninstall(id);
      const cur = ((settingsRef.current && settingsRef.current.pluginsDisabled) || []).filter((x) => x !== id);
      await updateSettings({ pluginsDisabled: cur });
      await reloadPlugins(cur);
      addToast('success', '插件已卸载');
    } catch (e) { addToast('error', '卸载插件失败：' + e.message); }
  }
  async function reloadPluginsManual() {
    const res = await reloadPlugins();
    addToast('success', `已重新加载 ${res.plugins.length} 个插件，共 ${res.commands.length} 条命令`);
  }
  async function repairPlugins() {
    try {
      const report = await window.api.plugins.repair();
      const full = await window.api.app.getSettings();
      settingsRef.current = full;
      if (mountedRef.current) setSettings(full);
      await reloadPlugins(full.pluginsDisabled || []);
      addToast('success', `修复完成：已进入安全模式并禁用 ${report.disabled.length} 个插件，清理 ${report.clearedStorage} 份插件存储${report.quarantined.length ? `，隔离 ${report.quarantined.length} 个损坏插件` : ''}`);
      return report;
    } catch (e) { addToast('error', '修复插件失败：' + e.message); return null; }
  }
  async function exitSafeMode() {
    await updateSettings({ pluginsSafeMode: false });
    await reloadPlugins();
    addToast('success', '已退出插件安全模式');
  }
  function onPluginStatusClick(item) {
    if (!item) return;
    if (item.onClick) { try { item.onClick(); } catch (e) { addToast('error', '插件命令执行失败：' + e.message); } return; }
    if (item.command) {
      const c = pluginCmdsRef.current.find((x) => x.pluginId === item.pluginId && (x.cmdId === item.command || x.title === item.command));
      if (c) { try { c.run(); } catch (e) { addToast('error', '插件命令执行失败：' + e.message); } }
    }
  }

  // =========================================================================
  // MCP bridge handlers (invoked from main process via window.api.mcp.onInvoke)
  // =========================================================================
  function mcpStateSnapshot() {
    const tab = currentTab();
    const st = deviceRef.current.state;
    return {
      app: 'MicroPilot',
      version: (infoRef.current && infoRef.current.version) || '',
      project: projectRef.current ? { name: projectRef.current.name, path: projectRef.current.path } : null,
      activeFile: tab ? { name: tab.name, path: tab.path || null, kind: tab.kind, dirty: !!tab.dirty, language: /\.py$|\.mpy$/i.test(tab.name) ? 'micropython' : 'text' } : null,
      tabs: tabsRef.current.map((t) => ({ name: t.name, path: t.path || null, kind: t.kind, dirty: !!t.dirty })),
      device: { connected: st.status === 'connected', status: st.status, label: st.label || '', transport: st.transportKind || null, files: (st.files || []).length },
      running: runningRef.current ? { kind: runningRef.current.kind, name: runningRef.current.name } : null,
      theme: resolvedTheme,
      plugins: pluginsRef.current.map((p) => ({ id: p.id, name: p.name, enabled: !!p.enabled, error: p.error || '' })),
      mcp: { enabled: !!(settingsRef.current && settingsRef.current.mcpEnabled), port: (settingsRef.current && settingsRef.current.mcpPort) || 3927 },
    };
  }

  async function mcpRunCode(params = {}) {
    const p = params || {};
    let code = typeof p.code === 'string' ? p.code : null;
    let name = p.filename || '';
    if (code == null) {
      const tab = currentTab();
      if (!tab) throw new Error('当前没有打开的文件，请传入 code 参数');
      code = tab.content;
      if (!name) name = tab.name;
    }
    if (!name) name = 'mcp_script.py';
    if (runningRef.current) throw new Error('已有任务正在运行，请先停止');
    let autoConnected = false;
    if (!isConnected()) {
      if (p.auto_connect === false) throw new Error('设备未连接，请先调用 connect_device');
      await deviceRef.current.connect({ kind: 'sim', autoReadFiles: false });
      autoConnected = true;
    }
    setPanelVisible(true); setPanelTab('output');
    const streamKey = 'mcp-' + Date.now();
    addLog('cmd', `> [MCP] 在设备上运行 ${name}`);
    const runObj = { kind: 'device', startedAt: Date.now(), name };
    runningRef.current = runObj; setRunning(runObj);
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timeoutMs = Math.max(1000, Math.min(120000, Number(p.timeout_ms) || 20000));
    let timer = null;
    try {
      const runPromise = deviceRef.current.runScript(code, {
        filename: name,
        softReset: p.soft_reset != null ? !!p.soft_reset : !!(settingsRef.current && settingsRef.current.softResetBeforeRun),
        onStdout: (text) => { stdout += text; appendStream(streamKey, 'stdout', text); },
      });
      const timeoutPromise = new Promise((resolve) => {
        timer = setTimeout(async () => {
          timedOut = true;
          try { await deviceRef.current.interrupt(); } catch (e) { /* ignore */ }
          try { await runPromise; } catch (e) { /* ignore */ }
          resolve({ stderr: '' });
        }, timeoutMs);
      });
      const res = await Promise.race([runPromise, timeoutPromise]);
      if (timer) clearTimeout(timer);
      stderr = (res && res.stderr) || '';
      if (timedOut) stderr = (stderr ? stderr + '\n' : '') + '[运行超时，已发送中断]';
      if (stderr) appendStream(streamKey, 'stderr', stderr);
      const interrupted = /KeyboardInterrupt|UserInterrupt/.test(stderr);
      addLog(timedOut || interrupted ? 'warn' : 'success', timedOut ? `[停止] ${name} 运行超时，已中断` : interrupted ? `[停止] ${name} 已被中断` : `[完成] ${name} 执行结束（MCP）`);
      return { ok: !timedOut && !interrupted && !stderr.trim(), stdout, stderr, timed_out: timedOut, interrupted, auto_connected: autoConnected };
    } catch (e) {
      if (timer) clearTimeout(timer);
      addLog('error', `[错误] [MCP] 运行失败：${e.message}`);
      throw e;
    } finally {
      runningRef.current = null;
      setRunning(null);
    }
  }

  async function mcpConnectDevice(params = {}) {
    const st0 = deviceRef.current.state;
    if (isConnected()) return { connected: true, already: true, label: st0.label || '', transport: st0.transportKind || null };
    const kind = params.kind === 'serial' ? 'serial' : 'sim';
    await deviceRef.current.connect({
      kind,
      baudRate: Number(params.baudRate) || (settingsRef.current && settingsRef.current.baudRate) || 115200,
      autoReadFiles: !!(settingsRef.current && settingsRef.current.autoReadDeviceFiles),
    });
    const st = deviceRef.current.state;
    return { connected: true, already: false, label: st.label || '', transport: st.transportKind || null, files: (st.files || []).length };
  }

  async function mcpListDeviceFiles() {
    if (!isConnected()) throw new Error('设备未连接，请先调用 connect_device');
    if (!((deviceRef.current.state.files || []).length)) { try { await deviceRef.current.refreshFiles(); } catch (e) { /* ignore */ } }
    const files = deviceRef.current.state.files || [];
    return { count: files.length, files: files.map((f) => ({ path: f.path, name: f.name, size: f.size == null ? null : f.size, is_dir: !!f.isDir })) };
  }

  async function mcpWriteDeviceFile(params = {}) {
    if (!isConnected()) throw new Error('设备未连接，请先调用 connect_device');
    const p = String(params.path || '').replace(/\\/g, '/');
    if (!p) throw new Error('缺少 path 参数');
    const content = String(params.content == null ? '' : params.content);
    await deviceRef.current.uploadFile(p, content, { chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096 });
    return { ok: true, path: p.startsWith('/') ? p : '/' + p, chars: content.length };
  }

  async function mcpOpenFile(params = {}) {
    const p = String(params.path || '').trim();
    if (!p) throw new Error('缺少 path 参数');
    const proj = projectRef.current;
    const isAbs = /^[a-zA-Z]:[\\/]/.test(p) || p.startsWith('/') || p.startsWith('\\\\');
    let abs = p;
    if (!isAbs) {
      if (!proj) throw new Error('当前没有打开的项目，请使用绝对路径');
      abs = joinLocal(proj.path, p);
    }
    const st = await window.api.fs.stat(abs);
    if (!st.exists || st.isDir) throw new Error('文件不存在：' + abs);
    const id = await openPath(abs);
    if (!id) throw new Error('无法打开文件：' + abs);
    const tab = tabsRef.current.find((t) => t.id === id);
    return { ok: true, path: abs, name: tab ? tab.name : basename(abs) };
  }

  // =========================================================================
  // Tabs & files
  // =========================================================================
  function currentTab() { return tabsRef.current.find((t) => t.id === activeIdRef.current) || null; }

  function patchTab(id, patch) {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t)));
  }

  function newUntitled(name) {
    const n = ++untitledSeqRef.current;
    const fname = name || `Untitled-${n}.py`;
    const id = `untitled:${n}`;
    const tab = { id, kind: 'untitled', name: fname, content: '', savedContent: '', dirty: false, eol: 'LF', modelPath: `untitled:///${encodeURIComponent(fname)}-${n}` };
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(id);
    setCursor({ line: 1, col: 1 });
  }

  async function recordRecentFile(path) {
    if (!path) return;
    try {
      const list = await window.api.app.addRecentFile(path);
      if (Array.isArray(list)) {
        setSettings((s) => (s ? { ...s, recentFiles: list } : s));
        if (settingsRef.current) settingsRef.current = { ...settingsRef.current, recentFiles: list };
      }
    } catch (e) { /* ignore */ }
  }

  async function openPath(path, opts = {}) {
    if (!path) return null;
    const existing = tabsRef.current.find((t) => t.path === path);
    if (existing) {
      setActiveTabId(existing.id);
      if (opts.line) requestReveal(existing.id, opts.line, opts.column || 1);
      return existing.id;
    }
    let res;
    try { res = await window.api.fs.readFile(path); } catch (e) { addToast('error', '无法打开文件：' + e.message); return null; }
    const id = path;
    const tab = { id, kind: 'file', path, name: basename(path), content: res.content, savedContent: res.content, eol: res.eol, mtime: res.mtime, dirty: false, modelPath: toModelUri(path) };
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(id);
    setCursor({ line: 1, col: 1 });
    if (opts.line) requestReveal(id, opts.line, opts.column || 1);
    recordRecentFile(path);
    return id;
  }

  async function openProject(path, { silent = false } = {}) {
    if (!path) return;
    let st;
    try { st = await window.api.fs.stat(path); } catch (e) { addToast('error', '无法访问：' + e.message); return; }
    if (!st.exists || !st.isDir) { addToast('error', '文件夹不存在：' + path); return; }
    setProject({ path, name: basename(path) });
    try { const list = await window.api.app.addRecent(path); setSettings((s) => (s ? { ...s, recentProjects: list } : s)); } catch (e) { /* ignore */ }
    const keep = tabsRef.current.filter((t) => t.dirty || (t.kind === 'file' && t.path && isInside(path, t.path)));
    if (keep.length !== tabsRef.current.length) {
      setTabs(keep);
      if (!keep.some((t) => t.id === activeIdRef.current)) setActiveTabId(keep.length ? keep[0].id : null);
    }
    setTreeToken((x) => x + 1);
    if (!silent) addToast('success', `已打开项目 ${basename(path)}`);
  }

  function closeProject() {
    setProject(null);
    const removable = tabsRef.current.filter((t) => !t.dirty && t.kind === 'file');
    if (removable.length) closeTabs(removable.map((t) => t.id));
    addToast('info', '已关闭项目');
  }

  function closeTabs(ids) {
    const idSet = new Set(ids);
    if (!idSet.size) return;
    const closing = tabsRef.current.filter((t) => idSet.has(t.id));
    if (!closing.length) return;
    for (const t of closing) closedTabsRef.current.push({ ...t });
    if (closedTabsRef.current.length > 30) closedTabsRef.current.splice(0, closedTabsRef.current.length - 30);
    const remaining = tabsRef.current.filter((t) => !idSet.has(t.id));
    const curActive = activeIdRef.current;
    setTabs(remaining);
    if (idSet.has(curActive)) {
      const oldIdx = tabsRef.current.findIndex((t) => t.id === curActive);
      let pick = null;
      for (let i = oldIdx - 1; i >= 0; i--) { if (!idSet.has(tabsRef.current[i].id)) { pick = tabsRef.current[i]; break; } }
      if (!pick) for (let i = oldIdx + 1; i < tabsRef.current.length; i++) { if (!idSet.has(tabsRef.current[i].id)) { pick = tabsRef.current[i]; break; } }
      setActiveTabId(pick ? pick.id : null);
    }
    setProblems((prev) => {
      let changed = false;
      const n = { ...prev };
      for (const id of idSet) if (id in n) { delete n[id]; changed = true; }
      return changed ? n : prev;
    });
    const m = monacoRef.current;
    if (m) {
      for (const t of closing) {
        try {
          const model = m.editor.getModel(m.Uri.parse(t.modelPath));
          if (model) m.editor.setModelMarkers(model, 'micropilot', []);
        } catch (e) { /* ignore */ }
      }
    }
  }
  function doCloseTab(id) { closeTabs([id]); }

  function requestCloseTab(id) {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab) return;
    if (tab.dirty) {
      setModal({
        type: 'unsaved',
        name: tab.name,
        onSave: async () => {
          const ok = await saveTab(id, { silent: true });
          if (ok) doCloseTab(id);
          return ok;
        },
        onDiscard: () => doCloseTab(id),
      });
    } else {
      doCloseTab(id);
    }
  }

  function reopenClosedTab() {
    const snap = closedTabsRef.current.pop();
    if (!snap) { addToast('info', '没有可重新打开的标签'); return; }
    if (tabsRef.current.some((t) => t.id === snap.id)) { setActiveTabId(snap.id); return; }
    setTabs((prev) => [...prev, snap]);
    setActiveTabId(snap.id);
    addToast('info', `已重新打开 ${snap.name}`);
  }

  function onEditorChange(id, content) {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab || tab.content === content) return;
    patchTab(id, { content, dirty: content !== tab.savedContent });
  }

  async function saveTab(id, { silent = false } = {}) {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab) return false;
    try {
      if (tab.kind === 'device') {
        setProgresses((prev) => ({ ...prev, saveDev: { id: 'saveDev', label: '保存到设备', percent: 5, detail: tab.devicePath } }));
        try {
          await deviceRef.current.uploadFile(tab.devicePath, tab.content, {
            chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096,
            onProgress: (p) => setProgresses((prev) => ({ ...prev, saveDev: { id: 'saveDev', label: '保存到设备', percent: p.overallPercent, detail: `${tab.devicePath} · ${p.filePercent}%` } })),
          });
        } finally {
          setProgresses((prev) => { const n = { ...prev }; delete n.saveDev; return n; });
        }
        patchTab(id, { savedContent: tab.content, dirty: false });
        addToast('success', `已保存到设备 ${tab.devicePath}`);
        return true;
      }
      if (tab.kind === 'untitled') {
        const dest = await window.api.fs.saveDialog(tab.path || tab.name);
        if (!dest) return false;
        const res = await window.api.fs.writeFile(dest, tab.content, tab.eol);
        patchTab(id, { kind: 'file', path: dest, name: basename(dest), savedContent: tab.content, dirty: false, mtime: res.mtime });
        if (projectRef.current) setTreeToken((x) => x + 1);
        recordRecentFile(dest);
        addToast('success', `已保存 ${basename(dest)}`);
        runCheck({ ...tab, kind: 'file', path: dest, name: basename(dest), savedContent: tab.content, dirty: false });
        return true;
      }
      const res = await window.api.fs.writeFile(tab.path, tab.content, tab.eol);
      patchTab(id, { savedContent: tab.content, dirty: false, mtime: res.mtime });
      recordRecentFile(tab.path);
      if (!silent) addToast('success', `已保存 ${tab.name}`);
      runCheck({ ...tab, savedContent: tab.content, dirty: false });
      return true;
    } catch (e) {
      addToast('error', '保存失败：' + e.message);
      return false;
    }
  }

  async function saveActive() {
    const tab = currentTab();
    if (tab) await saveTab(tab.id);
  }

  async function saveActiveAs() {
    const tab = currentTab();
    if (!tab) return;
    const dest = await window.api.fs.saveDialog(tab.path || tab.name);
    if (!dest) return;
    try {
      const res = await window.api.fs.writeFile(dest, tab.content, tab.eol);
      patchTab(tab.id, { kind: 'file', path: dest, name: basename(dest), savedContent: tab.content, dirty: false, mtime: res.mtime });
      if (projectRef.current) setTreeToken((x) => x + 1);
      recordRecentFile(dest);
      addToast('success', `已另存为 ${basename(dest)}`);
    } catch (e) {
      addToast('error', '另存为失败：' + e.message);
    }
  }

  async function saveAll() {
    const dirty = tabsRef.current.filter((t) => t.dirty);
    if (!dirty.length) { addToast('info', '没有需要保存的文件'); return true; }
    let ok = true;
    for (const t of dirty) {
      const r = await saveTab(t.id, { silent: true });
      if (!r) ok = false;
    }
    if (ok) addToast('success', `已保存 ${dirty.length} 个文件`);
    return ok;
  }

  async function openFileDialog() {
    try { const p = await window.api.fs.openFile(); if (p) await openPath(p); } catch (e) { addToast('error', e.message); }
  }
  async function openFolderDialog() {
    try { const p = await window.api.fs.openFolder(); if (p) await openProject(p); } catch (e) { addToast('error', e.message); }
  }

  function newFileIn(dirPath) {
    const base = dirPath || (projectRef.current && projectRef.current.path);
    if (!base) { newUntitled(); return; }
    setModal({
      type: 'prompt', title: '新建文件', icon: FilePlus2, label: `位置：${base}`, defaultValue: 'main.py',
      placeholder: '文件名，例如 main.py 或 lib/sensor.py', confirmText: '创建',
      validate: (v) => {
        if (/[*?"<>|\\]/.test(v)) return '文件名包含非法字符（* ? " < > | \\）';
        if (v.split('/').some((seg) => !seg || seg === '.' || seg === '..')) return '路径不合法（不能包含空段、. 或 ..）';
        return '';
      },
      onSubmit: async (v) => {
        const full = joinLocal(base, v);
        await window.api.fs.createFile(full, '');
        setTreeToken((x) => x + 1);
        await openPath(full);
        addToast('success', `已创建 ${v}`);
      },
    });
  }

  function newFolderIn(dirPath) {
    const base = dirPath || (projectRef.current && projectRef.current.path);
    if (!base) { addToast('warn', '请先打开项目文件夹'); return; }
    setModal({
      type: 'prompt', title: '新建文件夹', icon: FolderPlus, label: `位置：${base}`, defaultValue: 'lib',
      placeholder: '文件夹名称', confirmText: '创建',
      validate: (v) => (/[\\/:*?"<>|]/.test(v) ? '名称包含非法字符' : ''),
      onSubmit: async (v) => {
        await window.api.fs.createDir(joinLocal(base, v));
        setTreeToken((x) => x + 1);
        addToast('success', `已创建文件夹 ${v}`);
      },
    });
  }

  function renameNode(node) {
    setModal({
      type: 'prompt', title: node.isDir ? '重命名文件夹' : '重命名文件', icon: Pencil, label: `当前名称：${node.name}`, defaultValue: node.name, confirmText: '重命名',
      validate: (v) => (/[\\/:*?"<>|]/.test(v) ? '名称包含非法字符' : ''),
      onSubmit: async (v) => {
        const dir = dirname(node.path);
        const next = joinLocal(dir, v);
        await window.api.fs.rename(node.path, next);
        const oldPrefix = node.path;
        const mapId = (id) => {
          if (id === oldPrefix) return next;
          if (node.isDir && isInside(oldPrefix, id)) return next + id.slice(oldPrefix.length);
          return id;
        };
        setTabs((prev) => prev.map((t) => {
          if (!t.path) return t;
          if (t.path === oldPrefix) return { ...t, id: next, path: next, name: v };
          if (node.isDir && isInside(oldPrefix, t.path)) {
            const np = next + t.path.slice(oldPrefix.length);
            return { ...t, id: np, path: np, name: basename(np) };
          }
          return t;
        }));
        setActiveTabId((prev) => (prev ? mapId(prev) : prev));
        setProblems((prev) => {
          let changed = false;
          const n = { ...prev };
          for (const k of Object.keys(n)) {
            if (k === oldPrefix || (node.isDir && isInside(oldPrefix, k))) { delete n[k]; changed = true; }
          }
          return changed ? n : prev;
        });
        setTreeToken((x) => x + 1);
        addToast('success', `已重命名为 ${v}`);
      },
    });
  }

  function deleteNode(node) {
    const doIt = async () => {
      try {
        await window.api.fs.trash(node.path);
        const victims = tabsRef.current.filter((t) => t.path && (t.path === node.path || (node.isDir && isInside(node.path, t.path))));
        if (victims.length) closeTabs(victims.map((t) => t.id));
        setTreeToken((x) => x + 1);
        addToast('success', `已删除 ${node.name}（已移入回收站）`);
      } catch (e) {
        addToast('error', '删除失败：' + e.message);
      }
    };
    const s = settingsRef.current;
    if (s && s.confirmDelete === false) { doIt(); return; }
    setModal({
      type: 'confirm', title: node.isDir ? '删除文件夹' : '删除文件',
      message: `确定要删除 ${node.name} 吗？它会被移入系统回收站。`, confirmText: '删除', danger: true, icon: Trash2, onConfirm: doIt,
    });
  }

  function showNodeContext(e, node) {
    e.preventDefault();
    e.stopPropagation();
    const items = [];
    if (node.isDir) {
      items.push({ label: '新建文件', icon: FilePlus2, onClick: () => newFileIn(node.path) });
      items.push({ label: '新建文件夹', icon: FolderPlus, onClick: () => newFolderIn(node.path) });
      items.push({ sep: true });
    } else {
      items.push({ label: '打开', icon: FileCode2, onClick: () => openPath(node.path) });
      items.push({
        label: '在设备上运行', icon: Play,
        onClick: async () => {
          try {
            const res = await window.api.fs.readFile(node.path);
            await openPath(node.path);
            runCodeOnDevice(res.content, basename(node.path), { key: 'run-' + node.path });
          } catch (err) { addToast('error', err.message); }
        },
      });
      items.push({ sep: true });
    }
    if (!node.isRoot) {
      items.push({ label: '重命名', icon: Pencil, onClick: () => renameNode(node) });
      items.push({ label: '删除', icon: Trash2, danger: true, onClick: () => deleteNode(node) });
      items.push({ sep: true });
    }
    items.push({ label: '复制路径', icon: Copy, onClick: () => { window.api.clipboard.writeText(node.path); addToast('success', '路径已复制到剪贴板'); } });
    items.push({ label: '在资源管理器中显示', icon: ExternalLink, onClick: () => window.api.fs.reveal(node.path) });
    if (node.isRoot) {
      items.push({ sep: true });
      items.push({ label: '刷新', icon: RefreshCw, onClick: () => setTreeToken((x) => x + 1) });
      items.push({ label: '关闭项目', icon: X, onClick: () => closeProject() });
    }
    setCtxMenu({ x: e.clientX, y: e.clientY, items });
  }

  function showTabContext(e, tab) {
    e.preventDefault();
    const closeOthers = () => {
      const others = tabsRef.current.filter((t) => t.id !== tab.id);
      const closable = others.filter((t) => !t.dirty);
      const kept = others.length - closable.length;
      if (closable.length) closeTabs(closable.map((t) => t.id));
      addToast('info', kept ? `已关闭 ${closable.length} 个标签，${kept} 个未保存的标签已保留` : `已关闭 ${closable.length} 个标签`);
    };
    const closeSaved = () => {
      const saved = tabsRef.current.filter((t) => !t.dirty);
      if (saved.length) closeTabs(saved.map((t) => t.id));
      addToast('info', `已关闭 ${saved.length} 个已保存的标签`);
    };
    const items = [
      { label: '关闭', icon: X, onClick: () => requestCloseTab(tab.id), shortcut: 'Ctrl+W' },
      { label: '关闭其他标签', icon: X, onClick: closeOthers },
      { label: '关闭已保存的标签', icon: X, onClick: closeSaved },
      { sep: true },
    ];
    if (tab.path) {
      items.push({ label: '复制路径', icon: Copy, onClick: () => { window.api.clipboard.writeText(tab.path); addToast('success', '路径已复制'); } });
      items.push({ label: '在资源管理器中显示', icon: ExternalLink, onClick: () => window.api.fs.reveal(tab.path) });
    }
    if (tab.kind === 'device') {
      items.push({ label: '复制设备路径', icon: Copy, onClick: () => { window.api.clipboard.writeText(tab.devicePath); addToast('success', '设备路径已复制'); } });
    }
    setCtxMenu({ x: e.clientX, y: e.clientY, items });
  }

  // =========================================================================
  // Syntax check
  // =========================================================================
  function applyMarkers(tab, errors) {
    const m = monacoRef.current;
    if (!m) return;
    let model = null;
    try { model = m.editor.getModel(m.Uri.parse(tab.modelPath)); } catch (e) { /* ignore */ }
    if (!model) return;
    try {
      m.editor.setModelMarkers(model, 'micropilot', errors.map((e) => {
        const sl = e.line || 1;
        const sc = Math.max(1, e.column || 1);
        let el = e.endLine || sl;
        let ec = e.endColumn || sc + 1;
        if (el < sl) el = sl;
        if (el === sl && ec <= sc) ec = sc + 1;
        return {
          severity: e.severity === 'warning' ? m.MarkerSeverity.Warning : m.MarkerSeverity.Error,
          message: e.message || '语法错误',
          startLineNumber: sl, startColumn: sc, endLineNumber: el, endColumn: ec,
          source: 'micropilot',
        };
      }));
    } catch (e) { /* ignore */ }
  }

  async function runCheck(tab) {
    if (!tab || tab.kind === 'device') return;
    const s = settingsRef.current;
    if (!s || !s.lint) return;
    if (!/\.py$|\.mpy$/i.test(tab.name)) return;
    const seq = ++seqRef.current;
    checkSeqRef.current[tab.id] = seq;
    let res;
    try { res = await window.api.py.checkSyntax(tab.content, tab.name); } catch (e) { return; }
    if (checkSeqRef.current[tab.id] !== seq) return;
    if (!res || res.unavailable) return;
    const errors = (res.errors || []).map((e) => ({ ...e, severity: e.severity || 'error' }));
    setProblems((prev) => {
      if (!errors.length) {
        if (!(tab.id in prev)) return prev;
        const n = { ...prev }; delete n[tab.id]; return n;
      }
      return { ...prev, [tab.id]: { name: tab.name, errors } };
    });
    applyMarkers(tab, errors);
  }

  // =========================================================================
  // Device
  // =========================================================================
  function isConnected() { return deviceRef.current.state.status === 'connected'; }

  async function connectSim() {
    setActivity('device'); setSidebarVisible(true);
    try { if (replApiRef.current) replApiRef.current.clear(); } catch (e) { /* ignore */ }
    try {
      await deviceRef.current.connect({ kind: 'sim', autoReadFiles: !!(settingsRef.current && settingsRef.current.autoReadDeviceFiles) });
      addToast('success', '已连接内置模拟器');
    } catch (e) {
      addToast('error', '连接失败：' + e.message);
    }
  }

  async function connectSerial() {
    setActivity('device'); setSidebarVisible(true);
    try { if (replApiRef.current) replApiRef.current.clear(); } catch (e) { /* ignore */ }
    try {
      await deviceRef.current.connect({ kind: 'serial', baudRate: (settingsRef.current && settingsRef.current.baudRate) || 115200, autoReadFiles: !!(settingsRef.current && settingsRef.current.autoReadDeviceFiles) });
      addToast('success', '已连接串口设备');
    } catch (e) {
      addToast('error', '连接失败：' + e.message);
    }
  }

  async function disconnectDevice() {
    try { await deviceRef.current.disconnect(); addToast('info', '设备已断开连接'); } catch (e) { /* ignore */ }
  }

  async function softReset() {
    if (!isConnected()) { addToast('warn', '设备未连接'); return; }
    try { await deviceRef.current.softReboot(); addToast('success', '设备已软复位'); } catch (e) { addToast('error', '软复位失败：' + e.message); }
  }

  async function refreshDeviceFiles() {
    if (!isConnected()) return;
    try { await deviceRef.current.refreshFiles(); } catch (e) { addToast('error', '刷新设备文件失败：' + e.message); }
  }

  function handlePyData({ runId, stream, text }) {
    const r = runningRef.current;
    if (!r || r.kind !== 'pc' || r.runId !== runId) return;
    appendStream(runId, stream === 'stderr' ? 'stderr' : 'stdout', text);
  }

  function handlePyExit({ runId, code }) {
    const r = runningRef.current;
    if (!r || r.kind !== 'pc' || r.runId !== runId) return;
    addLog(code === 0 ? 'success' : 'error', code === 0 ? '[完成] 程序正常结束（退出码 0）' : `[错误] 程序结束，退出码 ${code}`);
    setProgresses((prev) => { const n = { ...prev }; delete n.pcrun; return n; });
    runningRef.current = null;
    setRunning(null);
  }

  async function runCodeOnDevice(code, name, { saveAsMain = false, key } = {}) {
    if (runningRef.current) { addToast('warn', '已有任务正在运行，请先停止'); return; }
    if (!isConnected()) {
      addToast('warn', '设备未连接，请先在「设备」面板连接内置模拟器或串口设备');
      setActivity('device'); setSidebarVisible(true);
      return;
    }
    setPanelVisible(true); setPanelTab('output');
    const streamKey = key || ('dev-' + Date.now());
    addLog('cmd', `> 在设备上运行 ${name}${saveAsMain ? '（并保存为 /main.py）' : ''}`);
    const runObj = { kind: 'device', startedAt: Date.now(), name };
    runningRef.current = runObj;
    setRunning(runObj);
    try {
      if (saveAsMain) {
        setProgresses((prev) => ({ ...prev, saveMain: { id: 'saveMain', label: '保存为 main.py', percent: 2, detail: '上传到 /main.py' } }));
        try {
          await deviceRef.current.uploadFile('/main.py', code, {
            chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096,
            onProgress: (p) => setProgresses((prev) => ({ ...prev, saveMain: { id: 'saveMain', label: '保存为 main.py', percent: p.overallPercent, detail: `/main.py · ${p.filePercent}%` } })),
          });
        } finally {
          setProgresses((prev) => { const n = { ...prev }; delete n.saveMain; return n; });
        }
      }
      const res = await deviceRef.current.runScript(code, {
        filename: name,
        softReset: !!(settingsRef.current && settingsRef.current.softResetBeforeRun),
        onStdout: (text) => appendStream(streamKey, 'stdout', text),
      });
      if (res && res.stderr) appendStream(streamKey, 'stderr', res.stderr);
      const interrupted = res && res.stderr && /KeyboardInterrupt|UserInterrupt/.test(res.stderr);
      if (interrupted) addLog('warn', `[停止] ${name} 已被中断`);
      else addLog('success', `[完成] ${name} 执行结束`);
    } catch (e) {
      const msg = (e && e.message) || String(e);
      addLog('error', `[错误] 运行失败：${msg}`);
      addToast('error', '运行失败：' + msg);
    } finally {
      runningRef.current = null;
      setRunning(null);
    }
  }

  async function saveBeforeRunIfNeeded(tab) {
    const s = settingsRef.current;
    if (!s || s.fileMode !== 'thonny' || !tab || !tab.dirty) return true;
    const ok = await saveTab(tab.id, { silent: true });
    return !!ok;
  }

  async function runOnDevice(opts = {}) {
    const tab = currentTab();
    if (!tab) { addToast('warn', '没有打开的文件'); return; }
    if (!(await saveBeforeRunIfNeeded(tab))) { addToast('warn', '文件未保存，已取消运行'); return; }
    const latest = tabsRef.current.find((t) => t.id === tab.id) || tab;
    runCodeOnDevice(latest.content, latest.name, { saveAsMain: !!(opts && opts.saveAsMain), key: 'run-' + latest.id });
  }

  async function runOnPc() {
    const tab = currentTab();
    if (!tab) { addToast('warn', '没有打开的文件'); return; }
    if (!(await saveBeforeRunIfNeeded(tab))) { addToast('warn', '文件未保存，已取消运行'); return; }
    const cur = tabsRef.current.find((t) => t.id === tab.id) || tab;
    if (runningRef.current) { addToast('warn', '已有任务正在运行，请先停止'); return; }
    setPanelVisible(true); setPanelTab('output');
    const runId = 'pc-' + Date.now();
    const runObj = { kind: 'pc', runId, startedAt: Date.now(), name: cur.name };
    runningRef.current = runObj;
    setRunning(runObj);
    addLog('cmd', `> 在电脑上运行 ${cur.name}`);
    setProgresses((prev) => ({ ...prev, pcrun: { id: 'pcrun', label: '在电脑上运行', percent: null, detail: cur.name } }));
    try {
      const cwd = cur.kind === 'file' && cur.path ? dirname(cur.path) : (projectRef.current ? projectRef.current.path : undefined);
      await window.api.py.run({ runId, code: cur.content, filePath: cur.kind === 'file' ? cur.path : undefined, cwd });
    } catch (e) {
      addLog('error', '启动失败：' + e.message);
      setProgresses((prev) => { const n = { ...prev }; delete n.pcrun; return n; });
      runningRef.current = null;
      setRunning(null);
    }
  }

  async function stopRun() {
    const r = runningRef.current;
    if (!r) return;
    if (r.kind === 'pc') {
      try { await window.api.py.stop(r.runId); } catch (e) { /* ignore */ }
      addLog('warn', '已请求停止电脑端程序');
    } else {
      try {
        await deviceRef.current.interrupt();
        addLog('warn', '已发送中断信号 (Ctrl-C)');
      } catch (e) { /* ignore */ }
    }
  }

  async function runDeviceFile(file) {
    if (!isConnected()) return;
    if (runningRef.current) { addToast('warn', '已有任务正在运行'); return; }
    try {
      const text = await deviceRef.current.readTextFile(file.path);
      await runCodeOnDevice(text, file.path.replace(/^\//, ''), { key: 'run-dev-' + file.path });
    } catch (e) {
      addToast('error', '读取设备文件失败：' + e.message);
    }
  }

  async function openDeviceFile(file) {
    if (!isConnected()) return;
    const id = 'device:' + file.path;
    const existing = tabsRef.current.find((t) => t.id === id);
    if (existing) { setActiveTabId(id); return; }
    try {
      const text = await deviceRef.current.readTextFile(file.path);
      const tab = {
        id, kind: 'device', devicePath: file.path, name: file.name, content: text, savedContent: text, dirty: false, eol: 'LF',
        modelPath: `device:///${file.path.replace(/^\/+/, '')}`,
      };
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(id);
      addToast('success', `已从设备打开 ${file.path}`);
    } catch (e) {
      addToast('error', '下载失败：' + e.message + '（可能不是文本文件）');
    }
  }

  function renameDeviceFile(file) {
    if (!isConnected()) return;
    const dir = file.path.slice(0, file.path.lastIndexOf('/')) || '';
    setModal({
      type: 'prompt', title: '重命名设备文件', icon: Pencil, label: `位于 ${dir || '/'}`, defaultValue: file.name, confirmText: '重命名',
      validate: (v) => (/[\\/]/.test(v) ? '名称不能包含斜杠' : ''),
      onSubmit: async (v) => {
        const next = `${dir}/${v}`;
        await deviceRef.current.renameDevicePath(file.path, next);
        const oldId = 'device:' + file.path;
        const newId = 'device:' + next;
        setTabs((prev) => prev.map((t) => (t.id === oldId ? { ...t, id: newId, devicePath: next, name: v } : t)));
        setActiveTabId((prev) => (prev === oldId ? newId : prev));
        addToast('success', `已重命名为 ${v}`);
      },
    });
  }

  function deleteDeviceFile(file) {
    const doIt = async () => {
      try {
        await deviceRef.current.deleteDevicePath(file.path, file.isDir);
        const id = 'device:' + file.path;
        if (tabsRef.current.some((t) => t.id === id)) closeTabs([id]);
        addToast('success', `已删除 ${file.name}`);
      } catch (e) { addToast('error', '删除失败：' + e.message); }
    };
    const s = settingsRef.current;
    if (s && s.confirmDelete === false) { doIt(); return; }
    setModal({
      type: 'confirm', title: '删除设备文件', message: `确定要删除设备上的 ${file.path} 吗？`, confirmText: '删除', danger: true, icon: Trash2, onConfirm: doIt,
    });
  }

  function newDeviceFolder() {
    if (!isConnected()) return;
    setModal({
      type: 'prompt', title: '新建设备目录', icon: FolderPlus, label: '目录路径', defaultValue: '/lib', placeholder: '/lib 或 /data', confirmText: '创建',
      validate: (v) => (/\\/.test(v) ? '请使用正斜杠 /' : ''),
      onSubmit: async (v) => {
        const p = v.startsWith('/') ? v : '/' + v;
        await deviceRef.current.makeDeviceDir(p);
        addToast('success', `已创建设备目录 ${p}`);
      },
    });
  }

  function newDeviceFile(dirPath) {
    if (!isConnected()) { addToast('warn', t('设备未连接')); return; }
    const base = dirPath ? (String(dirPath).endsWith('/') ? dirPath : dirPath + '/') : '/';
    setModal({
      type: 'prompt', title: t('新建设备文件'), icon: FilePlus2, label: t('设备路径'), defaultValue: base + 'new_file.py', placeholder: '/main.py 或 /lib/a.py', confirmText: t('创建'),
      validate: (v) => (/\\/.test(v) ? t('请使用正斜杠 /') : (!String(v || '').trim() ? t('请输入文件名') : '')),
      onSubmit: async (v) => {
        const p = v.startsWith('/') ? v : '/' + v;
        const name = p.slice(p.lastIndexOf('/') + 1);
        try {
          await deviceRef.current.uploadFile(p, '', { chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096 });
          addToast('success', t('已在设备上创建 {path}', { path: p }));
          await refreshDeviceFiles();
          await openDeviceFile({ path: p, name });
        } catch (e) {
          addToast('error', t('创建失败：') + ((e && e.message) || String(e)));
        }
      },
    });
  }

  function cancelTask(name) {
    cancelFlagsRef.current[name] = true;
  }

  async function uploadCurrent() {
    const tab = currentTab();
    if (!tab) { addToast('warn', '没有打开的文件'); return; }
    if (!isConnected()) { addToast('warn', '请先连接设备'); setActivity('device'); setSidebarVisible(true); return; }
    if (tasksRef.current.upload) { addToast('warn', '上传正在进行中'); return; }
    const remote = tab.kind === 'device' ? tab.devicePath : '/' + tab.name;
    cancelFlagsRef.current.upload = false;
    const task = { percent: 0, detail: `准备上传 ${remote}` };
    tasksRef.current.upload = task; setTasks((prev) => ({ ...prev, upload: task }));
    try {
      const res = await deviceRef.current.uploadFile(remote, tab.content, {
        chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096,
        isCancelled: () => cancelFlagsRef.current.upload,
        onProgress: (p) => {
          const t = { percent: p.overallPercent, detail: `${remote} · ${p.filePercent}%` };
          tasksRef.current.upload = t; setTasks((prev) => ({ ...prev, upload: t }));
        },
      });
      if (res.cancelled) addToast('warn', '已取消上传');
      else {
        addToast('success', `已上传 ${tab.name} → ${remote}`);
        addLog('success', `上传完成：${remote}（${tab.content.length} 字符）`);
      }
    } catch (e) {
      addToast('error', '上传失败：' + e.message);
      addLog('error', '上传失败：' + e.message);
    }
    tasksRef.current.upload = null;
    setTasks((prev) => ({ ...prev, upload: null }));
  }

  async function syncProject() {
    const proj = projectRef.current;
    if (!proj) { addToast('warn', '请先打开项目文件夹'); return; }
    if (!isConnected()) { addToast('warn', '请先连接设备'); setActivity('device'); setSidebarVisible(true); return; }
    if (tasksRef.current.sync) { addToast('warn', '同步正在进行中'); return; }
    let files = [];
    try { files = await window.api.fs.collectProjectFiles(proj.path); } catch (e) { addToast('error', '读取项目文件失败：' + e.message); return; }
    if (!files.length) { addToast('warn', '项目中没有可上传的代码或配置文件'); return; }
    cancelFlagsRef.current.sync = false;
    const setTask = (t) => { tasksRef.current.sync = t; setTasks((prev) => ({ ...prev, sync: t })); };
    setTask({ percent: 0, detail: `准备上传 ${files.length} 个文件…` });
    addLog('info', `开始同步项目到设备：${files.length} 个文件`);
    try {
      const entries = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        try {
          const res = await window.api.fs.readFile(f.path);
          entries.push({ remotePath: '/' + f.relPath, content: res.content });
        } catch (e) {
          addLog('warn', `跳过无法读取的文件：${f.relPath}（${e.message}）`);
        }
        setTask({ percent: Math.max(1, Math.round(((i + 1) / files.length) * 8)), detail: `读取本地文件 ${f.relPath}` });
      }
      if (!entries.length) throw new Error('没有可上传的文件');
      const res = await deviceRef.current.uploadBatch(entries, {
        chunkSize: (settingsRef.current && settingsRef.current.uploadChunkSize) || 4096,
        isCancelled: () => cancelFlagsRef.current.sync,
        onProgress: (p) => setTask({
          percent: 8 + Math.round((p.overallPercent / 100) * 91),
          detail: `${p.file.replace(/^\//, '')} · 文件 ${p.fileIndex + 1}/${p.fileCount} · ${p.filePercent}%`,
        }),
      });
      if (res.cancelled) {
        addToast('warn', `已取消同步（已上传 ${res.uploaded}/${entries.length} 个文件）`);
        addLog('warn', '同步已取消');
      } else {
        addToast('success', `项目已同步到设备（${entries.length} 个文件）`);
        addLog('success', `项目同步完成，共 ${entries.length} 个文件`);
      }
    } catch (e) {
      addToast('error', '同步失败：' + e.message);
      addLog('error', '同步失败：' + e.message);
    }
    tasksRef.current.sync = null;
    setTasks((prev) => ({ ...prev, sync: null }));
  }

  async function backupDevice() {
    if (!isConnected()) { addToast('warn', '请先连接设备'); setActivity('device'); setSidebarVisible(true); return; }
    if (tasksRef.current.backup) { addToast('warn', '备份正在进行中'); return; }
    let dir;
    try { dir = await window.api.fs.pickDirectory('选择备份保存位置'); } catch (e) { return; }
    if (!dir) return;
    cancelFlagsRef.current.backup = false;
    const setTask = (t) => { tasksRef.current.backup = t; setTasks((prev) => ({ ...prev, backup: t })); };
    setTask({ percent: 0, detail: '读取设备文件列表…' });
    try {
      const res = await deviceRef.current.backupFiles({
        isCancelled: () => cancelFlagsRef.current.backup,
        onProgress: (p) => setTask({
          percent: p.percent,
          detail: `${p.phase === 'save' ? '保存' : '下载'} ${p.file} · ${p.index + 1}/${p.count}`,
        }),
        onFile: async (remotePath, data) => {
          const rel = remotePath.replace(/^\/+/, '');
          await window.api.fs.writeBinary(joinLocal(dir, rel), bytesToBase64(data));
        },
      });
      if (res.cancelled) {
        addToast('warn', `已取消备份（已备份 ${res.count} 个文件）`);
      } else {
        addToast('success', `已备份 ${res.count} 个文件（${formatBytes(res.bytes)}）到 ${dir}`);
        addLog('success', `设备备份完成：${res.count} 个文件 → ${dir}`);
      }
    } catch (e) {
      addToast('error', '备份失败：' + e.message);
    }
    tasksRef.current.backup = null;
    setTasks((prev) => ({ ...prev, backup: null }));
  }

  function resetSim() {
    const doIt = async () => {
      try {
        if (isConnected() && deviceRef.current.state.transportKind === 'sim') await deviceRef.current.disconnect();
        await window.api.sim.resetFs();
        addToast('success', '模拟器文件系统已重置');
        addLog('info', '已重置模拟器文件系统');
      } catch (e) { addToast('error', '重置失败：' + e.message); }
    };
    setModal({
      type: 'confirm', title: '重置模拟器', message: '将清空模拟器文件系统中的全部文件（并断开当前模拟器连接），确定继续吗？',
      confirmText: '重置', danger: true, icon: RotateCcw, onConfirm: doIt,
    });
  }

  // =========================================================================
  // Project creation
  // =========================================================================
  async function createProject(opts) {
    const res = await window.api.project.create(opts);
    addLog('info', `已创建项目 ${res.name}：${res.path}`);
    await openProject(res.path, { silent: true });
    if (res.entryFile) await openPath(res.entryFile);
    addToast('success', `项目「${res.name}」创建完成`);
    return res;
  }

  // =========================================================================
  // View helpers / palette / snippets
  // =========================================================================
  function selectActivity(id) {
    if (activity === id && sidebarVisible) { setSidebarVisible(false); return; }
    setActivity(id);
    setSidebarVisible(true);
  }
  function showActivity(id) { setActivity(id); setSidebarVisible(true); }
  function toggleSidebar() { setSidebarVisible((v) => !v); }
  function togglePanel() { setPanelVisible((v) => !v); }
  function toggleTheme() { updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' }); }
  function openSettings() { setModal({ type: 'settings' }); }

  function editorCmd(id) {
    const e = editorRef.current;
    if (!e) return;
    try { e.focus(); e.trigger('micropilot', id, null); } catch (err) { /* ignore */ }
  }

  function requestReveal(tabId, line, column = 1) {
    setActiveTabId(tabId);
    setRevealReq({ tabId, line, column, nonce: ++seqRef.current });
  }

  function revealInEditor(line, column = 1) {
    const ed = editorRef.current;
    if (!ed) return;
    const l = Math.max(1, line || 1);
    const c = Math.max(1, column || 1);
    try { ed.revealLineInCenter(l); ed.setPosition({ lineNumber: l, column: c }); ed.focus(); } catch (e) { /* ignore */ }
  }

  function zoomStep(delta) {
    const s = settingsRef.current;
    if (!s) return;
    const next = Math.max(0.6, Math.min(1.8, Math.round(((s.uiScale || 1) + delta) * 100) / 100));
    if (Math.abs(next - (s.uiScale || 1)) < 0.001) return;
    updateSettings({ uiScale: next });
  }
  function zoomReset() { updateSettings({ uiScale: 1 }); }

  function toggleEol() {
    const tab = currentTab();
    if (!tab) return;
    const eol = tab.eol === 'CRLF' ? 'LF' : 'CRLF';
    patchTab(tab.id, { eol });
    addToast('info', `行尾序列已切换为 ${eol}`);
  }

  function insertSnippet(code) {
    const ed = editorRef.current;
    const tab = currentTab();
    if (!ed || !tab) {
      const n = ++untitledSeqRef.current;
      const fname = `snippet-${n}.py`;
      const id = `untitled:${n}`;
      setTabs((prev) => [...prev, { id, kind: 'untitled', name: fname, content: code, savedContent: '', dirty: true, eol: 'LF', modelPath: `untitled:///${encodeURIComponent(fname)}-${n}` }]);
      setActiveTabId(id);
      addToast('success', '已在新文件中插入代码片段');
      return;
    }
    try {
      const sel = ed.getSelection();
      ed.executeEdits('snippet', [{ range: sel, text: code, forceMoveMarkers: true }]);
      ed.focus();
      addToast('success', '代码片段已插入到光标处');
    } catch (e) { addToast('error', '插入失败：' + e.message); }
  }
  function copySnippet(code) {
    window.api.clipboard.writeText(code);
    addToast('success', '代码已复制到剪贴板');
  }

  async function openQuickOpen() {
    const proj = projectRef.current;
    if (!proj) { addToast('warn', '请先打开项目文件夹'); return; }
    let files = [];
    try { files = await window.api.fs.listFiles(proj.path, 4000); } catch (e) { addToast('error', e.message); return; }
    if (!files.length) { addToast('info', '项目中没有文件'); return; }
    const items = files.map((f) => ({
      id: f.path, title: f.relPath, icon: /\.py$/i.test(f.relPath) ? FileCode2 : FileText,
      run: () => openPath(f.path),
    }));
    setPalette({ mode: 'files', items });
  }

  function openGoToSymbol() {
    const tab = currentTab();
    if (!tab) { addToast('warn', '没有打开的文件'); return; }
    const syms = parseSymbols(tab.content).list;
    if (!syms.length) { addToast('info', '当前文件没有函数或类'); return; }
    const items = syms.map((s) => ({
      id: `${s.line}-${s.name}`, title: s.name, subtitle: `${s.kind === 'class' ? '类' : s.kind === 'var' ? '变量' : '函数'} · 第 ${s.line} 行`,
      icon: s.kind === 'class' ? Box : Code2,
      run: () => revealInEditor(s.line, 1),
    }));
    setPalette({ mode: 'symbols', items });
  }

  function buildCommands() {
    const s = settingsRef.current || {};
    const cmds = [];
    const add = (category, title, run, opts = {}) => cmds.push({ id: `${category}:${title}`, title: t(title), category: t(category), run, icon: opts.icon, shortcut: opts.shortcut });
    // 文件
    add('文件', '新建文件', () => newUntitled(), { icon: FilePlus2, shortcut: 'Ctrl+N' });
    add('文件', '新建空白工程…', () => setModal({ type: 'newProject', templateId: 'blank' }), { icon: FilePlus2 });
    add('文件', '新建项目…', () => setModal({ type: 'newProject' }), { icon: FolderPlus });
    add('文件', '打开文件…', openFileDialog, { icon: FileText, shortcut: 'Ctrl+O' });
    add('文件', '打开项目文件夹…', openFolderDialog, { icon: FolderOpen, shortcut: 'Ctrl+Alt+O' });
    add('文件', '保存', saveActive, { icon: Save, shortcut: 'Ctrl+S' });
    add('文件', '另存为…', saveActiveAs, { icon: Save, shortcut: 'Ctrl+Shift+S' });
    add('文件', '保存全部', saveAll, { icon: SaveAll, shortcut: 'Ctrl+Alt+S' });
    add('文件', '关闭当前标签', () => { if (activeIdRef.current) requestCloseTab(activeIdRef.current); }, { icon: X, shortcut: 'Ctrl+W' });
    add('文件', '重新打开已关闭的标签', reopenClosedTab, { icon: History, shortcut: 'Ctrl+Shift+T' });
    add('文件', '打开设置', openSettings, { icon: Settings, shortcut: 'Ctrl+,' });
    // 编辑
    add('编辑', '撤销', () => editorCmd('undo'), { icon: RotateCcw, shortcut: 'Ctrl+Z' });
    add('编辑', '重做', () => editorCmd('redo'), { icon: RotateCcw, shortcut: 'Ctrl+Y' });
    add('编辑', '查找', () => editorCmd('actions.find'), { icon: Search, shortcut: 'Ctrl+F' });
    add('编辑', '替换', () => editorCmd('editor.action.startFindReplaceAction'), { icon: Replace, shortcut: 'Ctrl+H' });
    add('编辑', '切换行注释', () => editorCmd('editor.action.commentLine'), { icon: Hash, shortcut: 'Ctrl+/' });
    add('编辑', '转到行…', () => editorCmd('editor.action.gotoLine'), { icon: ArrowDown, shortcut: 'Ctrl+G' });
    add('编辑', '转到符号…', openGoToSymbol, { icon: ListTree, shortcut: 'Ctrl+Shift+O' });
    add('编辑', '快速打开文件…', openQuickOpen, { icon: FileSearch, shortcut: 'Ctrl+P' });
    // 视图
    add('视图', '显示 / 隐藏侧栏', toggleSidebar, { icon: PanelLeft, shortcut: 'Ctrl+B' });
    add('视图', '显示 / 隐藏底部面板', togglePanel, { icon: PanelBottom, shortcut: 'Ctrl+`' });
    add('视图', '显示资源管理器', () => showActivity('explorer'), { icon: Files });
    add('视图', '显示全局搜索', () => showActivity('search'), { icon: Search });
    add('视图', '显示设备面板', () => showActivity('device'), { icon: Cpu });
    add('视图', '显示代码片段库', () => showActivity('snippets'), { icon: LayoutGrid });
    add('视图', '显示大纲', () => showActivity('outline'), { icon: ListTree });
    add('视图', '显示 AI 助手', () => showActivity('ai'), { icon: Sparkles });
    add('视图', `切换到${resolvedTheme === 'dark' ? '亮色' : '暗色'}主题`, toggleTheme, { icon: resolvedTheme === 'dark' ? Sun : Moon });
    add('视图', `${s.wordWrap ? '关闭' : '开启'}自动换行`, () => updateSettings({ wordWrap: !s.wordWrap }), { icon: WrapText });
    add('视图', `${s.minimap ? '隐藏' : '显示'}缩略图`, () => updateSettings({ minimap: !s.minimap }), { icon: Eye });
    add('视图', `${s.autoSave ? '关闭' : '开启'}自动保存`, () => updateSettings({ autoSave: !s.autoSave }), { icon: Save });
    add('视图', `${s.stickyScroll ? '关闭' : '开启'}粘性滚动`, () => updateSettings({ stickyScroll: !s.stickyScroll }), { icon: Box });
    add('视图', '放大界面', () => zoomStep(0.1), { icon: ZoomIn, shortcut: 'Ctrl+=' });
    add('视图', '缩小界面', () => zoomStep(-0.1), { icon: ZoomOut, shortcut: 'Ctrl+-' });
    add('视图', '重置界面缩放', zoomReset, { icon: ZoomIn, shortcut: 'Ctrl+0' });
    // 运行
    add('运行', '在设备上运行', () => runOnDevice(), { icon: Play, shortcut: 'F5' });
    add('运行', '在设备上运行并保存为 main.py', () => runOnDevice({ saveAsMain: true }), { icon: FileUp, shortcut: 'Ctrl+F5' });
    add('运行', '在电脑上运行', runOnPc, { icon: Monitor, shortcut: 'Shift+F5' });
    add('运行', '停止运行', stopRun, { icon: Square, shortcut: 'Ctrl+F2' });
    add('运行', '打开 REPL 终端', () => { setPanelVisible(true); setPanelTab('repl'); }, { icon: Terminal });
    add('运行', '显示输出面板', () => { setPanelVisible(true); setPanelTab('output'); }, { icon: Terminal });
    add('运行', '显示问题面板', () => { setPanelVisible(true); setPanelTab('problems'); }, { icon: AlertCircle });
    add('运行', '清空输出', clearLogs, { icon: Eraser });
    // 设备
    add('设备', '连接内置模拟器', connectSim, { icon: Cpu });
    add('设备', '连接串口设备…', connectSerial, { icon: Usb });
    add('设备', '断开设备连接', disconnectDevice, { icon: Unplug });
    add('设备', '刷新设备文件', refreshDeviceFiles, { icon: RefreshCw });
    add('设备', '新建设备文件', () => newDeviceFile(), { icon: FilePlus2 });
    add('设备', '设备软复位', softReset, { icon: RotateCcw, shortcut: 'Ctrl+Shift+R' });
    add('设备', '上传当前文件到设备', uploadCurrent, { icon: Upload });
    add('设备', '同步项目到设备', syncProject, { icon: FolderSync });
    add('设备', '备份设备文件…', backupDevice, { icon: HardDriveDownload });
    add('设备', '安装 mip 包…', () => setModal({ type: 'mip' }), { icon: Package });
    add('设备', '固件烧录向导…', () => setModal({ type: 'flash' }), { icon: Flame });
    add('设备', '重置模拟器文件系统', resetSim, { icon: RotateCcw });
    // 工具
    add('工具', '重新检测工具链', () => detectTools(), { icon: Wrench });
    add('工具', '功能清单', () => setModal({ type: 'help', tab: 'features' }), { icon: Sparkles });
    add('工具', '快捷键速查', () => setModal({ type: 'help', tab: 'shortcuts' }), { icon: Keyboard });
    add('工具', '开发者工具', () => window.api.window.toggleDevTools(), { icon: Bug });
    // 插件命令（来自用户数据目录 plugins/ 下已启用的插件）
    for (const pc of pluginCmdsRef.current) add('插件', pc.title, pc.run, { icon: Puzzle });
    return cmds;
  }
  function openCommandPalette() { setPalette({ mode: 'commands', items: buildCommands() }); }

  // =========================================================================
  // Exit handling
  // =========================================================================
  function handleCloseRequest() {
    const dirty = tabsRef.current.filter((t) => t.dirty);
    if (!dirty.length) { window.api.app.confirmClose(); return; }
    setModal({ type: 'exitConfirm', count: dirty.length });
  }
  async function exitSaveAll() {
    const dirty = tabsRef.current.filter((t) => t.dirty);
    for (const t of dirty) {
      const ok = await saveTab(t.id, { silent: true });
      if (!ok) return false;
    }
    window.api.app.confirmClose();
    return true;
  }

  // =========================================================================
  // Global keyboard shortcuts
  // =========================================================================
  function handleKeyDown(e) {
    if (modalRef.current || paletteRef.current || serialPickerRef.current) return;
    const key = e.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    const mod = e.ctrlKey || e.metaKey;
    const alt = e.altKey;
    const shift = e.shiftKey;
    const A = actionsRef.current;
    const take = () => { e.preventDefault(); e.stopPropagation(); };

    if (key === 'F5') {
      take();
      if (mod) A.runOnDevice({ saveAsMain: true });
      else if (shift) A.runOnPc();
      else A.runOnDevice();
      return;
    }
    if (key === 'F1') { take(); A.openCommandPalette(); return; }
    if (key === 'F2' && mod) { take(); A.stopRun(); return; }
    if (key === 'Escape') {
      if (ctxMenuRef.current) { take(); setCtxMenu(null); }
      return;
    }
    if (!mod) return;

    if (alt && lower === 's') { take(); A.saveAll(); return; }
    if (alt && lower === 'o') { take(); A.openFolderDialog(); return; }
    if (shift && lower === 's') { take(); A.saveActiveAs(); return; }
    if (shift && lower === 'p') { take(); A.openCommandPalette(); return; }
    if (shift && lower === 'o') { take(); A.openGoToSymbol(); return; }
    if (shift && lower === 't') { take(); A.reopenClosedTab(); return; }
    if (shift && lower === 'r') { take(); A.softReset(); return; }
    if (!alt && !shift && lower === 's') { take(); A.saveActive(); return; }
    if (!alt && !shift && lower === 'o') { take(); A.openFileDialog(); return; }
    if (!alt && !shift && lower === 'n') { take(); A.newUntitled(); return; }
    if (!alt && lower === 'w') { take(); if (activeIdRef.current) A.requestCloseTab(activeIdRef.current); return; }
    if (!alt && !shift && lower === 'p') { take(); A.openQuickOpen(); return; }
    if (!alt && lower === 'b') { take(); A.toggleSidebar(); return; }
    if (!alt && key === '`') { take(); A.togglePanel(); return; }
    if (!alt && key === ',') { take(); A.openSettings(); return; }
    if (!alt && (key === '=' || key === '+' || e.code === 'NumpadAdd')) { take(); A.zoomStep(0.1); return; }
    if (!alt && (key === '-' || key === '_' || e.code === 'NumpadSubtract')) { take(); A.zoomStep(-0.1); return; }
    if (!alt && (key === '0' || e.code === 'Numpad0')) { take(); A.zoomReset(); return; }
  }

  // =========================================================================
  // Effects
  // =========================================================================
  // keep the actions object fresh for global listeners
  actionsRef.current = {
    handleKeyDown, handlePyData, handlePyExit, handleCloseRequest, openProject, openPath, addToast, appendStream,
    runOnDevice, runOnPc, stopRun, saveActive, saveActiveAs, saveAll, openFileDialog, openFolderDialog, newFileIn, newUntitled,
    requestCloseTab, reopenClosedTab, openCommandPalette, openGoToSymbol, openQuickOpen, toggleSidebar, togglePanel,
    openSettings, zoomStep, zoomReset, softReset, connectSim, connectSerial, disconnectDevice, uploadCurrent,
    syncProject, backupDevice, resetSim, clearLogs, refreshDeviceFiles,
  };

  // MCP tool handlers (kept fresh every render so they can read the latest state)
  mcpHandlersRef.current = {
    get_state: async () => mcpStateSnapshot(),
    get_editor_text: async () => {
      const tab = currentTab();
      if (!tab) throw new Error('当前没有打开的文件');
      return { name: tab.name, path: tab.path || null, kind: tab.kind, text: tab.content };
    },
    set_editor_text: async (params = {}) => {
      const text = String(params.text == null ? '' : params.text);
      const e = editorRef.current;
      const tab = currentTab();
      if (e && tab) {
        const model = e.getModel();
        if (model) {
          e.executeEdits('mcp', [{ range: model.getFullModelRange(), text, forceMoveMarkers: true }]);
          const cur = currentTab();
          return { ok: true, name: cur ? cur.name : tab.name, chars: text.length };
        }
      }
      const n = ++untitledSeqRef.current;
      const fname = params.filename || `mcp-${n}.py`;
      const id = `untitled:${n}`;
      setTabs((prev) => [...prev, { id, kind: 'untitled', name: fname, content: text, savedContent: '', dirty: !!text, eol: 'LF', modelPath: `untitled:///${encodeURIComponent(fname)}-${n}` }]);
      setActiveTabId(id);
      return { ok: true, name: fname, chars: text.length, created: true };
    },
    insert_editor_text: async (params = {}) => {
      const text = String(params.text == null ? '' : params.text);
      const e = editorRef.current;
      const tab = currentTab();
      if (e && tab) {
        const sel = e.getSelection();
        e.executeEdits('mcp', [{ range: sel, text, forceMoveMarkers: true }]);
        return { ok: true, name: tab.name, chars: text.length };
      }
      const n = ++untitledSeqRef.current;
      const fname = `mcp-${n}.py`;
      const id = `untitled:${n}`;
      setTabs((prev) => [...prev, { id, kind: 'untitled', name: fname, content: text, savedContent: '', dirty: !!text, eol: 'LF', modelPath: `untitled:///${encodeURIComponent(fname)}-${n}` }]);
      setActiveTabId(id);
      return { ok: true, name: fname, chars: text.length, created: true };
    },
    open_file: mcpOpenFile,
    run_code: mcpRunCode,
    stop_run: async () => {
      const r = runningRef.current;
      if (!r) return { stopped: false, message: '当前没有正在运行的程序' };
      if (r.kind === 'pc') { try { await window.api.py.stop(r.runId); } catch (e) { /* ignore */ } }
      else { try { await deviceRef.current.interrupt(); } catch (e) { /* ignore */ } }
      return { stopped: true, kind: r.kind, name: r.name };
    },
    connect_device: mcpConnectDevice,
    disconnect_device: async () => {
      if (!isConnected()) return { connected: false, already: true };
      await deviceRef.current.disconnect();
      return { connected: false };
    },
    list_device_files: mcpListDeviceFiles,
    read_device_file: async (params = {}) => {
      if (!isConnected()) throw new Error('设备未连接，请先调用 connect_device');
      const p = String(params.path || '').replace(/\\/g, '/');
      if (!p) throw new Error('缺少 path 参数');
      const content = await deviceRef.current.readTextFile(p.startsWith('/') ? p : '/' + p);
      return { path: p.startsWith('/') ? p : '/' + p, content };
    },
    write_device_file: mcpWriteDeviceFile,
    get_output: async (params = {}) => {
      const n = Math.max(1, Math.min(500, Number(params.lines) || 80));
      const items = logsRef.current.slice(-n).map((e) => `[${e.time}] [${e.level}] ${e.text}`);
      return { count: items.length, text: items.join('\n') };
    },
    file_written: async (params = {}) => {
      const target = normPath(params.path);
      const tab = tabsRef.current.find((t) => t.path && normPath(t.path) === target);
      if (tab) {
        try {
          const res = await window.api.fs.readFile(tab.path);
          const latest = tabsRef.current.find((t) => t.id === tab.id);
          if (latest && !latest.dirty) patchTab(latest.id, { content: res.content, savedContent: res.content, dirty: false, mtime: res.mtime, eol: res.eol });
        } catch (e) { /* ignore */ }
      }
      if (projectRef.current) setTreeToken((x) => x + 1);
      return { ok: true };
    },
  };

  // startup: paint the workbench as early as possible, then load plugins / session / toolchain
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, inf] = await Promise.all([
          window.api.app.getSettings(),
          window.api.app.info().catch(() => null),
        ]);
        if (cancelled) return;
        setSettings(s);
        settingsRef.current = s;
        setInfo(inf);
        try {
          const loc = normalizeLocale(s.language) || normalizeLocale(navigator.language) || 'zh-CN';
          setLocale(loc);
        } catch (e) { /* ignore */ }
        requestAnimationFrame(() => requestAnimationFrame(() => {
          try { window.api.app.rendererReady(); } catch (e) { /* ignore */ }
        }));
        // Non-critical data loads after the first frame.
        window.api.project.templates().then((tpls) => { if (!cancelled && mountedRef.current) setTemplates(tpls || []); }).catch(() => {});
        window.api.tools.get().then((tc) => { if (!cancelled && mountedRef.current) setToolchain(tc); }).catch(() => {});
        setTimeout(async () => {
          if (cancelled) return;
          try { await reloadPlugins(s.pluginsDisabled || []); } catch (e) { /* ignore plugin errors */ }
          if (cancelled) return;
          if (s.restoreSession) {
            try { await restoreSession(s); } catch (e) { /* ignore restore errors */ }
          }
          sessionReadyRef.current = true;
        }, 24);
      } catch (e) {
        if (!cancelled) {
          requestAnimationFrame(() => { try { window.api.app.rendererReady(); } catch (err) { /* ignore */ } });
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // language: re-render on locale change, keep settings.language in sync
  useEffect(() => {
    const off = onLocaleChange(() => setLocaleTick((x) => x + 1));
    return () => { try { off(); } catch (e) { /* ignore */ } };
  }, []);
  useEffect(() => {
    if (settings && settings.language) {
      const loc = normalizeLocale(settings.language);
      if (loc) setLocale(loc);
    }
  }, [settings && settings.language]);

  async function restoreSession() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem('micropilot.session.v1') || 'null'); } catch (e) { raw = null; }
    if (!raw) return;
    if (raw.projectPath) {
      try {
        const st = await window.api.fs.stat(raw.projectPath);
        if (st.exists && st.isDir) {
          setProject({ path: raw.projectPath, name: basename(raw.projectPath) });
          const list = await window.api.app.addRecent(raw.projectPath);
          setSettings((prev) => (prev ? { ...prev, recentProjects: list } : prev));
        }
      } catch (e) { /* ignore */ }
    }
    const restoredTabs = [];
    for (const t of raw.tabs || []) {
      if (!t || t.kind === 'device') continue;
      if (t.kind === 'file' && t.path) {
        try {
          const st = await window.api.fs.stat(t.path);
          if (!st.exists || st.isDir) continue;
          const res = await window.api.fs.readFile(t.path);
          const keepDirty = !!t.dirty && typeof t.content === 'string';
          const content = keepDirty ? t.content : res.content;
          restoredTabs.push({
            id: t.path, kind: 'file', path: t.path, name: basename(t.path), content,
            savedContent: res.content, eol: res.eol, mtime: res.mtime,
            dirty: keepDirty && content !== res.content, modelPath: toModelUri(t.path),
          });
        } catch (e) { /* skip unreadable */ }
      } else if (t.kind === 'untitled') {
        const id = t.id || `untitled:${++untitledSeqRef.current}`;
        const m = /(\d+)/.exec(id);
        if (m) untitledSeqRef.current = Math.max(untitledSeqRef.current, parseInt(m[1], 10));
        const name = t.name || 'Untitled.py';
        restoredTabs.push({
          id, kind: 'untitled', name, content: t.content || '', savedContent: '', dirty: !!t.content, eol: t.eol || 'LF',
          modelPath: t.modelPath || `untitled:///${encodeURIComponent(name)}-${m ? m[1] : '0'}`,
        });
      }
    }
    if (restoredTabs.length) {
      setTabs(restoredTabs);
      const want = raw.activeTabId && restoredTabs.some((t) => t.id === raw.activeTabId) ? raw.activeTabId : restoredTabs[0].id;
      setActiveTabId(want);
    }
  }

  // device service callbacks
  useEffect(() => {
    const d = deviceRef.current;
    d.configure({
      onState: (s) => {
        if (mountedRef.current) setDeviceState(s);
        for (const cb of [...deviceListenersRef.current]) { try { cb(s); } catch (e) { /* ignore */ } }
      },
      onReplData: (bytes) => {
        if (replSinkRef.current) replSinkRef.current(bytes);
        else {
          replBufferRef.current.push(bytes);
          if (replBufferRef.current.length > 300) replBufferRef.current.splice(0, 100);
        }
      },
      onLog: (level, text) => { addLog(level, text); },
      onProgress: (p) => {
        if (!mountedRef.current) return;
        setProgresses((prev) => {
          const next = { ...prev };
          if (p.active === false) delete next[p.id];
          else next[p.id] = { ...(prev[p.id] || {}), ...p };
          return next;
        });
      },
      onFiles: () => {},
    });
    mountedRef.current = true;
    try { window.__mp = { device: deviceRef.current, getTabs: () => tabsRef.current, getEditor: () => editorRef.current, aiInline: () => getAiInlineDebug() }; } catch (e) { /* ignore */ }
    return () => { mountedRef.current = false; };
  }, []);

  // IPC subscriptions
  useEffect(() => {
    const unsubs = [
      window.api.py.onData((d) => actionsRef.current.handlePyData(d)),
      window.api.py.onExit((d) => actionsRef.current.handlePyExit(d)),
      window.api.serial.onPortsRequest((ports) => { if (mountedRef.current) setSerialPicker({ ports: ports || [] }); }),
      window.api.app.onRequestClose(() => actionsRef.current.handleCloseRequest()),
      window.api.mcp.onInvoke(({ id, method, params }) => {
        const handler = mcpHandlersRef.current && mcpHandlersRef.current[method];
        Promise.resolve()
          .then(() => (handler ? handler(params || {}) : Promise.reject(new Error('未知的 MCP 方法：' + method))))
          .then((result) => window.api.mcp.reply(id, { ok: true, result: result === undefined ? null : result }))
          .catch((e) => window.api.mcp.reply(id, { ok: false, error: String((e && e.message) || e) }));
      }),
    ];
    return () => unsubs.forEach((u) => { try { u && u(); } catch (e) { /* ignore */ } });
  }, []);

  // global keydown
  useEffect(() => {
    const h = (e) => actionsRef.current.handleKeyDown(e);
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, []);

  // system theme listener
  useEffect(() => {
    let mq;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
      const h = (e) => setSystemDark(!!e.matches);
      mq.addEventListener('change', h);
      return () => mq.removeEventListener('change', h);
    } catch (e) { return undefined; }
  }, []);

  // apply theme / style / accent / zoom
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    const style = settings && settings.style === 'vivid' ? 'vivid' : 'professional';
    root.dataset.style = style;
    const accents = style === 'vivid' ? {
      blue: ['#4d8dff', '77,141,255', '#38bdf8'],
      violet: ['#8b5cf6', '139,92,246', '#a78bfa'],
      emerald: ['#10b981', '16,185,129', '#34d399'],
      amber: ['#f59e0b', '245,158,11', '#fbbf24'],
    } : {
      blue: ['#4a7fb5', '74,127,181', '#4a7fb5'],
      violet: ['#7c6fb0', '124,111,176', '#7c6fb0'],
      emerald: ['#4f9d7a', '79,157,122', '#4f9d7a'],
      amber: ['#b58a3c', '181,138,60', '#b58a3c'],
    };
    const a = accents[(settings && settings.accent) || 'blue'] || accents.blue;
    setAccent((settings && settings.accent) || 'blue');
    root.style.setProperty('--accent', a[0]);
    root.style.setProperty('--accent-rgb', a[1]);
    root.style.setProperty('--accent-2', a[2]);
    if (settings) { try { window.api.window.setZoom(settings.uiScale || 1); } catch (e) { /* ignore */ } }
  }, [resolvedTheme, settings && settings.style, settings && settings.accent, settings && settings.uiScale]);

  // motion level (1 = performance first … 10 = silkiest) + performance mode
  useEffect(() => {
    if (!settings) return;
    const level = Math.max(1, Math.min(10, Number(settings.motion) || (settings.animations === false ? 1 : 7)));
    const root = document.documentElement;
    root.dataset.motion = String(settings.perfMode ? 1 : level);
    root.dataset.motionPref = String(level);
    root.dataset.reducedMotion = (settings.perfMode || level <= 1) ? '1' : '0';
  }, [settings && settings.motion, settings && settings.animations, settings && settings.perfMode]);

  // AI inline completion provider
  useEffect(() => {
    if (!settings) return;
    configureAiInline({
      enabled: !!(settings.aiInlineComplete && settings.aiEnabled !== false && settings.aiBaseUrl && settings.aiApiKey && settings.aiModel),
      model: settings.aiModel || '',
    });
  }, [settings && settings.aiInlineComplete, settings && settings.aiEnabled, settings && settings.aiBaseUrl, settings && settings.aiApiKey, settings && settings.aiModel]);

  // file logic mode (provided by system plugin system-thonny): keep active view in sync
  useEffect(() => {
    if (!settings) return;
    const mode = settings.fileMode === 'thonny' ? 'thonny' : 'micro';
    if (mode === 'thonny') {
      if (activity === 'explorer' || activity === 'search') {
        const tp = pluginPanels.find((p) => p.mode === 'thonny');
        if (tp) setActivity(tp.key);
      }
    } else if (String(activity).startsWith('plugin:')) {
      const cur = pluginPanels.find((p) => p.key === activity);
      if (cur && cur.mode === 'thonny') setActivity('explorer');
    }
  }, [settings && settings.fileMode, pluginPanels, activity]);

  // notify plugins about settings changes (micropilot.settings.onChange)
  useEffect(() => {
    if (!settings) return;
    for (const set of pluginSettingsListenersRef.current.values()) {
      for (const cb of [...set]) {
        try { cb({ ...settings }); } catch (e) { /* ignore plugin listener errors */ }
      }
    }
  }, [settings]);

  // persist layout
  useEffect(() => {
    try {
      localStorage.setItem('micropilot.layout.v1', JSON.stringify({ activity, sidebarVisible, sidebarWidth, panelVisible, panelHeight }));
    } catch (e) { /* ignore */ }
  }, [activity, sidebarVisible, sidebarWidth, panelVisible, panelHeight]);

  // persist session
  useEffect(() => {
    if (!settings || !sessionReadyRef.current) return undefined;
    const t = setTimeout(() => {
      try {
        const data = {
          projectPath: project ? project.path : null,
          activeTabId,
          tabs: tabs.filter((t2) => t2.kind !== 'device').map((t2) => ({
            id: t2.id, kind: t2.kind, path: t2.path || null, name: t2.name, eol: t2.eol, modelPath: t2.modelPath,
            content: (t2.dirty || t2.kind === 'untitled') ? t2.content : undefined, dirty: !!t2.dirty,
          })),
        };
        localStorage.setItem('micropilot.session.v1', JSON.stringify(data));
      } catch (e) { /* ignore quota */ }
    }, 450);
    return () => clearTimeout(t);
  }, [tabs, activeTabId, project, settings]);

  // drag & drop files/folders
  useEffect(() => {
    const onOver = (e) => { e.preventDefault(); };
    const onDrop = async (e) => {
      e.preventDefault();
      const files = e.dataTransfer && e.dataTransfer.files ? [...e.dataTransfer.files] : [];
      for (const f of files) {
        let p = '';
        try { p = window.api.getPathForFile(f); } catch (err) { p = ''; }
        if (!p) continue;
        try {
          const st = await window.api.fs.stat(p);
          if (st.exists && st.isDir) await actionsRef.current.openProject(p);
          else if (st.exists) await actionsRef.current.openPath(p);
        } catch (err) { actionsRef.current.addToast('error', '无法打开：' + err.message); }
      }
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => { window.removeEventListener('dragover', onOver); window.removeEventListener('drop', onDrop); };
  }, []);

  // debounced syntax check for active tab
  useEffect(() => {
    if (!activeTab || !settings || !settings.lint) return undefined;
    if (!/\.py$|\.mpy$/i.test(activeTab.name)) return undefined;
    const snapshot = activeTab;
    const base = Math.max(150, Number(settings.lintDebounce) || 520);
    const delay = settings.perfMode ? Math.max(base, 1000) : base;
    const t = setTimeout(() => { runCheck(snapshot); }, delay);
    return () => clearTimeout(t);
  }, [activeTab && activeTab.id, activeTab && activeTab.content, settings && settings.lint, settings && settings.lintDebounce, settings && settings.perfMode]);

  // auto save
  useEffect(() => {
    if (!settings || !settings.autoSave) return undefined;
    const timers = autoSaveTimersRef.current;
    const dirty = tabs.filter((t) => t.dirty);
    for (const t of dirty) {
      if (!timers[t.id]) {
        timers[t.id] = setTimeout(() => {
          delete timers[t.id];
          const cur = tabsRef.current.find((x) => x.id === t.id);
          if (cur && cur.dirty && cur.kind !== 'untitled') saveTab(t.id, { silent: true });
        }, Math.max(300, settings.autoSaveDelay || 1200));
      }
    }
    for (const id of Object.keys(timers)) {
      if (!dirty.some((t) => t.id === id)) { clearTimeout(timers[id]); delete timers[id]; }
    }
    return undefined;
  }, [tabs, settings && settings.autoSave, settings && settings.autoSaveDelay]);

  // external modification watcher
  useEffect(() => {
    const base = settings ? Number(settings.watcherInterval) : 2600;
    const iv = (Number.isFinite(base) ? base : 2600) * (settings && settings.perfMode ? 2 : 1);
    if (!settings || iv < 500) return undefined;
    const timer = setInterval(async () => {
      if (document.hidden || !settingsRef.current) return;
      const list = tabsRef.current.filter((t) => t.kind === 'file' && t.path && t.mtime);
      for (const tab of list) {
        let st;
        try { st = await window.api.fs.stat(tab.path); } catch (e) { continue; }
        const cur = tabsRef.current.find((t) => t.id === tab.id);
        if (!cur) continue;
        if (!st.exists) {
          if (!extNotifiedRef.current.has(tab.id + ':gone')) {
            extNotifiedRef.current.add(tab.id + ':gone');
            actionsRef.current.addToast('warn', `${tab.name} 已在磁盘上被删除或移动`);
          }
          continue;
        }
        if (st.mtime > (cur.mtime || 0) + 300) {
          if (!cur.dirty) {
            try {
              const res = await window.api.fs.readFile(cur.path);
              const latest = tabsRef.current.find((t) => t.id === cur.id);
              if (!latest || latest.dirty) continue;
              if (res.content !== latest.content) {
                patchTab(cur.id, { content: res.content, savedContent: res.content, dirty: false, mtime: res.mtime, eol: res.eol });
                actionsRef.current.addToast('info', `${cur.name} 已在外部修改，已自动重新加载`);
                runCheck({ ...latest, content: res.content, savedContent: res.content, dirty: false });
              } else {
                patchTab(cur.id, { mtime: res.mtime });
              }
            } catch (e) { /* ignore */ }
          } else if (!extNotifiedRef.current.has(tab.id + ':changed')) {
            extNotifiedRef.current.add(tab.id + ':changed');
            actionsRef.current.addToast('warn', `${cur.name} 在磁盘上已有新版本，但当前存在未保存更改`);
          }
        }
      }
    }, iv);
    return () => clearInterval(timer);
  }, [settings && settings.watcherInterval, settings && settings.perfMode]);

  // =========================================================================
  // Resizers
  // =========================================================================
  function startSidebarResize(e) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev) => setSidebarWidth(Math.max(200, Math.min(520, startW + ev.clientX - startX)));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }
  function startPanelResize(e) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = panelHeight;
    const onMove = (ev) => setPanelHeight(Math.max(110, Math.min(window.innerHeight - 260, startH - (ev.clientY - startY))));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'row-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  // =========================================================================
  // Menus
  // =========================================================================
  function buildMenus() {
    const s = settingsRef.current || {};
    const hasTab = !!activeTab;
    const mi = (label, icon, shortcut, onClick, extra = {}) => ({ label: t(label), icon, shortcut, onClick, ...extra });
    const menus = [
      { label: t('文件'), items: [
        mi('新建文件', FilePlus2, 'Ctrl+N', () => newUntitled()),
        mi('新建空白工程…', FilePlus2, '', () => setModal({ type: 'newProject', templateId: 'blank' })),
        mi('新建项目…', FolderPlus, '', () => setModal({ type: 'newProject' })),
        mi('打开文件…', FileText, 'Ctrl+O', openFileDialog),
        mi('打开项目文件夹…', FolderOpen, 'Ctrl+Alt+O', openFolderDialog),
        { sep: true },
        mi('保存', Save, 'Ctrl+S', saveActive, { disabled: !hasTab }),
        mi('另存为…', Save, 'Ctrl+Shift+S', saveActiveAs, { disabled: !hasTab }),
        mi('保存全部', SaveAll, 'Ctrl+Alt+S', saveAll),
        { sep: true },
        mi('关闭标签页', X, 'Ctrl+W', () => { if (activeIdRef.current) requestCloseTab(activeIdRef.current); }, { disabled: !hasTab }),
        mi('重新打开已关闭的标签', History, 'Ctrl+Shift+T', reopenClosedTab),
        { sep: true },
        mi('设置', Settings, 'Ctrl+,', openSettings),
        mi('退出', Power, 'Alt+F4', () => window.api.window.close(), { danger: true }),
      ] },
      { label: t('编辑'), items: [
        mi('撤销', RotateCcw, 'Ctrl+Z', () => editorCmd('undo'), { disabled: !hasTab }),
        mi('重做', RotateCcw, 'Ctrl+Y', () => editorCmd('redo'), { disabled: !hasTab }),
        { sep: true },
        mi('查找', Search, 'Ctrl+F', () => editorCmd('actions.find'), { disabled: !hasTab }),
        mi('替换', Replace, 'Ctrl+H', () => editorCmd('editor.action.startFindReplaceAction'), { disabled: !hasTab }),
        mi('切换行注释', Hash, 'Ctrl+/', () => editorCmd('editor.action.commentLine'), { disabled: !hasTab }),
        mi('转到行…', ArrowDown, 'Ctrl+G', () => editorCmd('editor.action.gotoLine'), { disabled: !hasTab }),
        { sep: true },
        mi('转到符号…', ListTree, 'Ctrl+Shift+O', openGoToSymbol, { disabled: !hasTab }),
        mi('快速打开文件…', FileSearch, 'Ctrl+P', openQuickOpen),
      ] },
      { label: t('视图'), items: [
        mi('命令面板…', Command, 'Ctrl+Shift+P', openCommandPalette),
        { sep: true },
        mi('资源管理器', Files, '', () => showActivity('explorer'), { checked: sidebarVisible && activity === 'explorer' }),
        mi('全局搜索', Search, '', () => showActivity('search'), { checked: sidebarVisible && activity === 'search' }),
        mi('设备与模拟器', Cpu, '', () => showActivity('device'), { checked: sidebarVisible && activity === 'device' }),
        mi('代码片段库', LayoutGrid, '', () => showActivity('snippets'), { checked: sidebarVisible && activity === 'snippets' }),
        mi('大纲', ListTree, '', () => showActivity('outline'), { checked: sidebarVisible && activity === 'outline' }),
        mi('AI 助手', Sparkles, '', () => showActivity('ai'), { checked: sidebarVisible && activity === 'ai' }),
        { sep: true },
        mi('显示侧栏', PanelLeft, 'Ctrl+B', toggleSidebar, { checked: sidebarVisible }),
        mi('显示底部面板', PanelBottom, 'Ctrl+`', togglePanel, { checked: panelVisible }),
        { sep: true },
        mi(`切换到${resolvedTheme === 'dark' ? '亮色' : '暗色'}主题`, resolvedTheme === 'dark' ? Sun : Moon, '', toggleTheme),
        mi('自动换行', WrapText, '', () => updateSettings({ wordWrap: !s.wordWrap }), { checked: !!s.wordWrap }),
        mi('缩略图', Eye, '', () => updateSettings({ minimap: !s.minimap }), { checked: !!s.minimap }),
        mi('自动保存', Save, '', () => updateSettings({ autoSave: !s.autoSave }), { checked: !!s.autoSave }),
        { sep: true },
        mi('放大界面', ZoomIn, 'Ctrl+=', () => zoomStep(0.1)),
        mi('缩小界面', ZoomOut, 'Ctrl+-', () => zoomStep(-0.1)),
        mi('重置缩放', ZoomIn, 'Ctrl+0', zoomReset),
      ] },
      { label: t('运行'), items: [
        mi('在设备上运行', Play, 'F5', () => runOnDevice(), { disabled: !hasTab }),
        mi('运行并保存为 main.py', FileUp, 'Ctrl+F5', () => runOnDevice({ saveAsMain: true }), { disabled: !hasTab }),
        mi('在电脑上运行', Monitor, 'Shift+F5', runOnPc, { disabled: !hasTab }),
        mi('停止运行', Square, 'Ctrl+F2', stopRun, { disabled: !running }),
        { sep: true },
        mi('打开 REPL 终端', Terminal, '', () => { setPanelVisible(true); setPanelTab('repl'); }),
        mi('清空输出', Eraser, '', clearLogs),
      ] },
      { label: t('设备'), items: [
        mi('连接内置模拟器', Cpu, '', connectSim, { disabled: deviceState.status === 'connecting' }),
        mi('连接串口设备…', Usb, '', connectSerial, { disabled: deviceState.status === 'connecting' }),
        mi('断开连接', Unplug, '', disconnectDevice, { disabled: deviceState.status !== 'connected' }),
        { sep: true },
        mi('刷新设备文件', RefreshCw, '', refreshDeviceFiles, { disabled: deviceState.status !== 'connected' }),
        mi('新建设备文件', FilePlus2, '', () => newDeviceFile(), { disabled: deviceState.status !== 'connected' }),
        mi('软复位', RotateCcw, 'Ctrl+Shift+R', softReset, { disabled: deviceState.status !== 'connected' }),
        { sep: true },
        mi('上传当前文件', Upload, '', uploadCurrent, { disabled: deviceState.status !== 'connected' || !hasTab }),
        mi('同步项目到设备', FolderSync, '', syncProject, { disabled: deviceState.status !== 'connected' || !project }),
        mi('备份设备文件…', HardDriveDownload, '', backupDevice, { disabled: deviceState.status !== 'connected' }),
        { sep: true },
        mi('安装 mip 包…', Package, '', () => setModal({ type: 'mip' })),
        mi('固件烧录向导…', Flame, '', () => setModal({ type: 'flash' })),
        mi('重置模拟器文件系统', RotateCcw, '', resetSim),
      ] },
      { label: t('工具'), items: [
        mi('设置…', Settings, 'Ctrl+,', openSettings),
        mi('重新检测工具链', Wrench, '', () => detectTools()),
        ...(pluginCmdsRef.current.length ? [
          { sep: true },
          ...pluginCmdsRef.current.map((pc) => mi(pc.title, Puzzle, '', pc.run)),
        ] : []),
        { sep: true },
        mi('功能清单', Sparkles, '', () => setModal({ type: 'help', tab: 'features' })),
        mi('快捷键速查', Keyboard, '', () => setModal({ type: 'help', tab: 'shortcuts' })),
        { sep: true },
        mi('开发者工具', Bug, '', () => window.api.window.toggleDevTools()),
      ] },
      { label: t('帮助'), items: [
        mi('功能清单', Sparkles, '', () => setModal({ type: 'help', tab: 'features' })),
        mi('快捷键速查', Keyboard, '', () => setModal({ type: 'help', tab: 'shortcuts' })),
        { sep: true },
        mi('关于 MicroPilot', Info, '', () => setModal({ type: 'help', tab: 'about' })),
      ] },
    ];
    // 插件菜单项（micropilot.ui.addMenuItem）
    const pluginMenus = [...pluginMenuItems].sort((a, b) => (a.order || 100) - (b.order || 100));
    for (const pm of pluginMenus) {
      const target = menus.find((m) => m.label === t(pm.menu)) || menus.find((m) => m.label === t('工具'));
      if (target) target.items.push(mi(pm.label, Puzzle, '', pm.run));
    }
    return menus;
  }

  // =========================================================================
  // Render helpers
  // =========================================================================
  if (!settings) {
    return (
      <div className="boot-screen">
        <span className="spinner" /> {t('正在加载工作台…')}
      </div>
    );
  }

  if (!settings.language) {
    return (
      <>
        <LanguagePicker onPick={(id) => updateSettings({ language: id })} />
        <Toasts toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const fileMode = settings.fileMode === 'thonny' ? 'thonny' : 'micro';
  const visiblePanels = pluginPanels
    .filter((p) => !p.mode || p.mode === fileMode)
    .map((p) => ({ id: p.key, title: p.title, icon: PANEL_ICONS[p.icon] || Puzzle }));
  const activePluginPanel = String(activity).startsWith('plugin:') ? pluginPanels.find((p) => p.key === activity) : null;

  const sidebarActions = activity === 'explorer' ? (
    <>
      <button className="icon-btn sm" title="新建文件" onClick={() => newFileIn(null)}><FilePlus2 size={14} /></button>
      <button className="icon-btn sm" title="新建文件夹" onClick={() => newFolderIn(null)}><FolderPlus size={14} /></button>
      <button className="icon-btn sm" title="刷新资源管理器" onClick={() => setTreeToken((x) => x + 1)}><RefreshCw size={14} /></button>
      {project && <button className="icon-btn sm" title="关闭项目" onClick={closeProject}><X size={14} /></button>}
    </>
  ) : activity === 'device' ? (
    <button className="icon-btn sm" title="刷新设备文件" onClick={refreshDeviceFiles} disabled={deviceState.status !== 'connected'}><RefreshCw size={14} /></button>
  ) : null;

  let sidebarBody = null;
  if (activity === 'explorer') {
    sidebarBody = (
      <ExplorerPanel
        project={project}
        refreshToken={treeToken}
        activePath={activeTab && activeTab.kind === 'file' ? activeTab.path : null}
        onOpenFile={(p) => openPath(p)}
        onNodeContext={showNodeContext}
        onEmptyAction={(a) => (a === 'open' ? openFolderDialog() : setModal({ type: 'newProject' }))}
      />
    );
  } else if (activity === 'search') {
    sidebarBody = <SearchPanel project={project} onOpenResult={(file, line, column) => openPath(file, { line, column })} />;
  } else if (activity === 'device') {
    sidebarBody = (
      <DevicePanel
        deviceState={deviceState}
        files={deviceState.files || []}
        connectDetail={progresses.connect ? progresses.connect.detail : ''}
        tasks={tasks}
        onCancelTask={cancelTask}
        onConnectSim={connectSim}
        onConnectSerial={connectSerial}
        onDisconnect={disconnectDevice}
        onRefresh={refreshDeviceFiles}
        onSoftReset={softReset}
        onRunFile={runDeviceFile}
        onOpenFile={openDeviceFile}
        onRenameFile={renameDeviceFile}
        onDeleteFile={deleteDeviceFile}
        onNewFolder={newDeviceFolder}
        onNewFile={newDeviceFile}
        onUploadCurrent={uploadCurrent}
        onSyncProject={syncProject}
        onBackup={backupDevice}
        onOpenMip={() => setModal({ type: 'mip' })}
        onOpenFlash={() => setModal({ type: 'flash' })}
        onResetSim={resetSim}
        hasProject={!!project}
        hasActiveTab={!!activeTab}
      />
    );
  } else if (activity === 'ai') {
    sidebarBody = (
      <AiPanel
        settings={settings}
        activeTab={activeTab}
        getSelection={() => {
          const e = editorRef.current;
          const cur = currentTab();
          try { const m = e && e.getModel(); const s = e && e.getSelection(); if (m && s) return { text: m.getValueInRange(s), name: cur ? cur.name : '' }; } catch (err) { /* ignore */ }
          return { text: '', name: cur ? cur.name : '' };
        }}
        insertText={(text) => pluginInsertText(text, false)}
        replaceSelection={(text) => {
          const e = editorRef.current;
          const tab = currentTab();
          if (e && tab) {
            try {
              const m = e.getModel();
              const s = e.getSelection();
              if (m && s) { e.executeEdits('ai', [{ range: s, text, forceMoveMarkers: true }]); return true; }
            } catch (err) { /* ignore */ }
          }
          return pluginInsertText(text, false);
        }}
        onOpenSettings={() => setModal({ type: 'settings', tab: 'ai' })}
        onToast={addToast}
      />
    );
  } else if (activity === 'snippets') {
    sidebarBody = <SnippetsPanel onInsert={insertSnippet} onCopy={copySnippet} />;
  } else if (activity === 'outline') {
    sidebarBody = <OutlinePanel outline={outline} hasActive={!!activeTab} onReveal={(line, col) => revealInEditor(line, col)} />;
  } else if (activePluginPanel) {
    sidebarBody = (
      <PluginErrorBoundary key={activePluginPanel.key}>
        <div className="plugin-panel-host">{activePluginPanel.render()}</div>
      </PluginErrorBoundary>
    );
  }

  const usePluginWelcome = !!(pluginWelcome && (!pluginWelcome.mode || pluginWelcome.mode === fileMode));
  const welcome = usePluginWelcome ? (
    <div className="plugin-welcome">
      <div className="plugin-welcome-inner">
        <PluginErrorBoundary key={pluginWelcome.key}>{pluginWelcome.render()}</PluginErrorBoundary>
      </div>
    </div>
  ) : (
    <Welcome
      recentProjects={settings.recentProjects || []}
      toolchain={toolchain}
      templates={templates}
      featureCount={FEATURE_COUNT}
      onOpenRecent={(p) => openProject(p)}
      onRemoveRecent={async (p) => {
        try { const list = await window.api.app.removeRecent(p); setSettings((s) => (s ? { ...s, recentProjects: list } : s)); } catch (e) { /* ignore */ }
      }}
      onOpenFolder={openFolderDialog}
      onNewProject={() => setModal({ type: 'newProject' })}
      onOpenFile={openFileDialog}
      onConnectSim={connectSim}
      onConnectSerial={connectSerial}
      onNewBlank={() => setModal({ type: 'newProject', templateId: 'blank' })}
      onPickTemplate={(id) => setModal({ type: 'newProject', templateId: id })}
      onShowFeatures={() => setModal({ type: 'help', tab: 'features' })}
      onShowShortcuts={() => setModal({ type: 'help', tab: 'shortcuts' })}
    />
  );

  let modalNode = null;
  if (modal) {
    const closeModal = () => setModal(null);
    if (modal.type === 'settings') {
      modalNode = (
        <SettingsModal
          initialTab={modal.tab || 'appearance'}
          settings={settings}
          toolchain={toolchain}
          info={info}
          onChange={updateSettings}
          onDetect={detectTools}
          onClose={closeModal}
          plugins={plugins}
          onTogglePlugin={togglePlugin}
          onReloadPlugins={reloadPluginsManual}
          onInstallSamplePlugin={installSamplePlugin}
          onInstallPluginFolder={installPluginFromFolder}
          onUninstallPlugin={uninstallPlugin}
          onOpenPluginsDir={() => window.api.plugins.openDir()}
          onOpenPluginDataDir={() => window.api.plugins.openDataDir()}
          onInstallPluginFile={installPluginFromFile}
          onInstallPluginUrl={installPluginFromUrl}
          onRepairPlugins={repairPlugins}
          onExitSafeMode={exitSafeMode}
          onClearLogs={clearLogs}
          onReloadWindow={() => window.api.app.reload()}
          onToast={addToast}
        />
      );
    } else if (modal.type === 'newProject') {
      modalNode = (
        <NewProjectModal
          templates={templates}
          defaultParent={modal.parentDir || ''}
          initialTemplate={modal.templateId}
          onPickParent={() => window.api.fs.pickDirectory('选择项目保存位置')}
          onCreate={createProject}
          onClose={closeModal}
        />
      );
    } else if (modal.type === 'flash') {
      modalNode = <FlashModal onClose={closeModal} onToast={addToast} />;
    } else if (modal.type === 'mip') {
      modalNode = <MipModal device={deviceRef.current} connected={deviceState.status === 'connected'} onClose={closeModal} onToast={addToast} />;
    } else if (modal.type === 'help') {
      modalNode = <HelpModal initialTab={modal.tab || 'features'} info={info} onClose={closeModal} />;
    } else if (modal.type === 'confirm') {
      modalNode = <ConfirmModal modal={modal} onClose={closeModal} />;
    } else if (modal.type === 'prompt') {
      modalNode = <PromptModal modal={modal} onClose={closeModal} />;
    } else if (modal.type === 'unsaved') {
      modalNode = <UnsavedModal modal={modal} onClose={closeModal} />;
    } else if (modal.type === 'exitConfirm') {
      modalNode = (
        <ExitConfirmModal
          count={modal.count}
          onCancel={closeModal}
          onExitNoSave={() => { closeModal(); window.api.app.confirmClose(); }}
          onSaveExit={exitSaveAll}
        />
      );
    }
  }

  return (
    <div className="app-shell">
      <div
        className="global-progress"
        style={{
          width: topProgress ? `${Math.max(3, Math.min(100, topProgress.percent == null ? 40 : topProgress.percent))}%` : '0%',
          opacity: topProgress ? 1 : 0,
        }}
      />
      <TitleBar menus={buildMenus()} title={project ? project.name : ''} onPalette={openCommandPalette} />
      <div className="workbench">
        <ActivityBar
          activity={activity}
          sidebarVisible={sidebarVisible}
          onSelect={selectActivity}
          deviceStatus={deviceState.status}
          problemCount={problemCount + warningCount}
          onSettings={openSettings}
          onHelp={() => setModal({ type: 'help', tab: 'features' })}
          onTogglePanel={togglePanel}
          panelVisible={panelVisible}
          panels={visiblePanels}
        />
        <Sidebar title={activePluginPanel ? activePluginPanel.title : (SIDE_TITLES[activity] ? t(SIDE_TITLES[activity]) : '')} width={sidebarWidth} visible={sidebarVisible} actions={sidebarActions} onResizeStart={startSidebarResize}>
          {sidebarBody}
        </Sidebar>
        <div className="main-col">
          <EditorArea
            tabs={tabs}
            activeTab={activeTab}
            settings={settings}
            theme={resolvedTheme}
            editorRef={editorRef}
            monacoRef={monacoRef}
            onTabClick={(id) => { setActiveTabId(id); setTimeout(() => { try { editorRef.current && editorRef.current.focus(); } catch (e) { /* ignore */ } }, 0); }}
            onTabClose={requestCloseTab}
            onTabContextMenu={showTabContext}
            onChange={onEditorChange}
            onCursor={setCursor}
            onRun={() => runOnDevice()}
            onSave={saveActive}
            onReveal={(line, col) => revealInEditor(line, col)}
            project={project}
            outline={outline}
            cursor={cursor}
            revealReq={revealReq}
            emptyState={welcome}
            problems={problems}
          />
          <BottomPanel
            visible={panelVisible}
            active={panelTab}
            onTabChange={setPanelTab}
            onToggle={togglePanel}
            logs={logs}
            problems={problems}
            onOpenProblem={(tabId, line, column) => requestReveal(tabId, line, column)}
            running={running}
            onStop={stopRun}
            theme={resolvedTheme}
            deviceState={deviceState}
            onConnectSim={connectSim}
            onOpenDevice={() => showActivity('device')}
            onClearLogs={clearLogs}
            onCopyLogs={() => {
              const text = logsRef.current.map((e) => `[${e.time}] ${e.text}`).join('\n');
              window.api.clipboard.writeText(text);
              addToast('success', '输出已复制到剪贴板');
            }}
            autoScroll={autoScroll}
            onToggleAutoScroll={() => setAutoScroll((v) => !v)}
            onClearRepl={() => { if (replApiRef.current) replApiRef.current.clear(); }}
            onInterrupt={() => { deviceRef.current.interrupt(); }}
            onSoftReset={softReset}
            connected={deviceState.status === 'connected'}
            onReplInput={(data) => { deviceRef.current.writeFriendly(data); }}
            sinkRef={replSinkRef}
            bufferRef={replBufferRef}
            replApiRef={replApiRef}
            height={panelHeight}
            onResizeStart={startPanelResize}
            progress={currentProgress}
          />
        </div>
      </div>
      <StatusBar
        deviceState={deviceState}
        project={project}
        activeTab={activeTab}
        cursor={cursor}
        problemCount={problemCount}
        warningCount={warningCount}
        progress={currentProgress}
        running={running}
        onDeviceClick={() => showActivity('device')}
        onProblemsClick={() => { setPanelVisible(true); setPanelTab('problems'); }}
        onToggleEol={toggleEol}
        settings={settings}
        onZoomReset={zoomReset}
        onStop={stopRun}
        toolchain={toolchain}
        pluginItems={pluginStatusItems}
        onPluginItemClick={onPluginStatusClick}
      />

      {palette && (
        <Palette
          mode={palette.mode}
          items={palette.items}
          onPick={(it) => { setPalette(null); if (it && it.run) { try { it.run(); } catch (e) { /* ignore */ } } }}
          onClose={() => setPalette(null)}
        />
      )}
      {ctxMenu && <ContextMenu menu={ctxMenu} onClose={() => setCtxMenu(null)} />}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
      {modalNode}
      {serialPicker && (
        <SerialPickerModal
          ports={serialPicker.ports}
          onPick={(portId) => { setSerialPicker(null); window.api.serial.selectPort(portId); }}
          onCancel={() => { setSerialPicker(null); window.api.serial.selectPort(''); }}
        />
      )}
    </div>
  );
}
