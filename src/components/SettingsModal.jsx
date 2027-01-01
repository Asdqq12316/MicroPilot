import React, { useEffect, useMemo, useState } from 'react';
import {
  Settings, Palette, Code2, Wrench, Cpu, CheckCircle2, AlertTriangle, RefreshCw, Moon, Sun, Monitor,
  Gauge, Plug, Puzzle, Copy, FolderOpen, Trash2, RotateCcw, Eraser, Timer, Activity, Download,
  Upload, Link2, ShieldCheck, ShieldAlert, BookOpen, FileJson, Search, HardDrive, Package, Sparkles,
} from '../lib/icons';
import { Modal } from './ui';
import { LOCALES, t, setLocale } from '../i18n';

const NAV = [
  { id: 'appearance', label: '外观', icon: Palette },
  { id: 'language', label: '界面语言', icon: BookOpen },
  { id: 'editor', label: '编辑器', icon: Code2 },
  { id: 'runtime', label: '运行环境', icon: Wrench },
  { id: 'device', label: '设备与运行', icon: Cpu },
  { id: 'perf', label: '性能', icon: Gauge },
  { id: 'ai', label: 'AI 助手', icon: Sparkles },
  { id: 'mcp', label: 'MCP 服务', icon: Plug },
  { id: 'plugins', label: '插件', icon: Puzzle },
];

const ACCENTS = [
  { id: 'blue', name: '蓝', color: '#4a7fb5' },
  { id: 'violet', name: '紫', color: '#7c6fb0' },
  { id: 'emerald', name: '绿', color: '#4f9d7a' },
  { id: 'amber', name: '琥珀', color: '#b58a3c' },
];

const ACCENT_COLORS = {
  professional: { blue: '#4a7fb5', violet: '#7c6fb0', emerald: '#4f9d7a', amber: '#b58a3c' },
  vivid: { blue: '#4d8dff', violet: '#8b5cf6', emerald: '#10b981', amber: '#f59e0b' },
};

const MCP_TOOL_NAMES = [
  'get_state', 'get_editor_text', 'set_editor_text', 'insert_editor_text', 'open_file', 'run_code', 'stop_run',
  'connect_device', 'disconnect_device', 'list_device_files', 'read_device_file', 'write_device_file',
  'list_project_files', 'read_project_file', 'write_project_file', 'get_output',
];

const PERM_LABELS = {
  commands: '命令',
  editor: '编辑器',
  ui: '界面元素',
  settings: '设置',
  storage: '插件存储',
  files: '项目文件',
  filesystem: '本地文件',
  network: '网络请求',
  notifications: '通知',
  output: '输出日志',
};

function Row({ label, hint, children }) {
  return (
    <div className="set-row">
      <div className="set-row-label">
        <div className="srl-title">{t(label)}</div>
        {hint && <div className="srl-hint">{t(hint)}</div>}
      </div>
      <div className="set-row-ctrl">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className={`switch-row ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" />
      {label && <span>{label}</span>}
    </label>
  );
}

function jsonPath(p) {
  return String(p || '').replace(/\\/g, '\\\\');
}

export default function SettingsModal({
  initialTab, settings: s, toolchain, info, onChange, onDetect, onClose,
  plugins = [], onTogglePlugin, onReloadPlugins, onInstallSamplePlugin, onInstallPluginFolder,
  onUninstallPlugin, onOpenPluginsDir, onOpenPluginDataDir, onInstallPluginFile, onInstallPluginUrl,
  onRepairPlugins, onExitSafeMode, onClearLogs, onReloadWindow, onToast,
}) {
  const [tab, setTab] = useState(initialTab || 'appearance');
  const [detecting, setDetecting] = useState(false);
  const [pyPath, setPyPath] = useState(s.pythonPath || '');
  const [mcpStatus, setMcpStatus] = useState(null);
  const [mcpCfg, setMcpCfg] = useState(null);
  const [portText, setPortText] = useState(String(s.mcpPort || 3927));
  const [copied, setCopied] = useState('');
  const [exportMsg, setExportMsg] = useState('');
  const [perfInfo, setPerfInfo] = useState(null);
  const [pluginQuery, setPluginQuery] = useState('');
  const [pluginUrl, setPluginUrl] = useState('');
  const [installingUrl, setInstallingUrl] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [repairReport, setRepairReport] = useState(null);
  const [aiModels, setAiModels] = useState([]);
  const [aiMsg, setAiMsg] = useState(null);
  const [aiBusy, setAiBusy] = useState('');

  useEffect(() => { setPyPath(s.pythonPath || ''); }, [s.pythonPath]);
  useEffect(() => { setPortText(String(s.mcpPort || 3927)); }, [s.mcpPort]);

  const refreshMcp = async () => {
    try {
      const st = await window.api.mcp.status();
      setMcpStatus(st);
      const cfg = await window.api.mcp.config();
      setMcpCfg(cfg);
    } catch (e) { /* ignore */ }
  };
  useEffect(() => {
    if (tab === 'mcp') refreshMcp();
    if (tab === 'perf') {
      window.api.app.perfInfo().then(setPerfInfo).catch(() => {});
    }
  }, [tab, s.mcpEnabled, s.mcpPort]);

  const detect = async () => {
    setDetecting(true);
    try { await onDetect(pyPath.trim()); } catch (e) { /* ignore */ }
    setDetecting(false);
  };

  const setMcpEnabled = async (v) => {
    await onChange({ mcpEnabled: v });
    await refreshMcp();
  };
  const applyPort = async () => {
    const p = Math.max(1024, Math.min(65535, Number(portText) || 3927));
    setPortText(String(p));
    await onChange({ mcpPort: p });
    await refreshMcp();
  };

  const httpUrl = (mcpStatus && mcpStatus.url) || `http://127.0.0.1:${s.mcpPort || 3927}/mcp`;
  const httpCfg = (mcpCfg && mcpCfg.http) || `{\n  "mcpServers": {\n    "micropilot": {\n      "url": "${httpUrl}"\n    }\n  }\n}`;
  const stdioCfg = (mcpCfg && mcpCfg.stdio) || `{\n  "mcpServers": {\n    "micropilot": {\n      "command": "node",\n      "args": ["${jsonPath((info && info.mcpBridgePath) || 'scripts/mcp-bridge.mjs')}"]\n    }\n  }\n}`;
  const copyText = async (text, tag) => {
    try { await window.api.clipboard.writeText(text); setCopied(tag); setTimeout(() => setCopied(''), 1800); } catch (e) { /* ignore */ }
  };
  const exportCfg = async (kind) => {
    try {
      const res = await window.api.mcp.exportConfig(kind);
      if (!res) return;
      const msg = res.dir ? `已导出配置包到 ${res.dir}` : `已导出到 ${res.path}`;
      setExportMsg(msg);
      if (onToast) onToast('success', msg);
    } catch (e) {
      const msg = '导出失败：' + e.message;
      setExportMsg(msg);
      if (onToast) onToast('error', msg);
    }
  };

  const safeMode = !!s.pluginsSafeMode;
  const thonnyPlugin = (plugins || []).find((p) => p.id === 'system-thonny');
  const thonnyReady = !!(thonnyPlugin && thonnyPlugin.enabled);
  const filteredPlugins = useMemo(() => {
    const q = pluginQuery.trim().toLowerCase();
    if (!q) return plugins || [];
    return (plugins || []).filter((p) => `${p.name} ${p.id} ${p.description || ''} ${p.author || ''}`.toLowerCase().includes(q));
  }, [plugins, pluginQuery]);

  const installFromUrl = async () => {
    const u = pluginUrl.trim();
    if (!u || installingUrl) return;
    setInstallingUrl(true);
    try {
      if (onInstallPluginUrl) await onInstallPluginUrl(u);
      setPluginUrl('');
    } catch (e) { /* toast already shown */ } finally { setInstallingUrl(false); }
  };
  const doRepair = async () => {
    if (repairing) return;
    setRepairing(true);
    try {
      const r = await onRepairPlugins();
      if (r) setRepairReport(r);
    } finally { setRepairing(false); }
  };

  const motionLevel = Math.max(1, Math.min(10, Number(s.motion) || (s.animations === false ? 1 : 7)));

  const fetchAiModels = async () => {
    if (aiBusy) return;
    setAiBusy('models'); setAiMsg(null);
    try {
      const list = await window.api.ai.models();
      const arr = Array.isArray(list) ? list : [];
      setAiModels(arr);
      if (!arr.length) setAiMsg({ ok: false, text: t('服务没有返回模型列表') });
    } catch (e) {
      setAiMsg({ ok: false, text: String((e && e.message) || e) });
    } finally { setAiBusy(''); }
  };
  const testAi = async () => {
    if (aiBusy) return;
    setAiBusy('test'); setAiMsg(null);
    try {
      const res = await window.api.ai.chat({ messages: [{ role: 'user', content: 'ping' }], maxTokens: 128, timeoutMs: 30000 });
      setAiMsg({ ok: true, text: t('已连接 AI 服务') + (res && res.model ? ` · ${res.model}` : '') });
    } catch (e) {
      setAiMsg({ ok: false, text: String((e && e.message) || e) });
    } finally { setAiBusy(''); }
  };

  const py = toolchain && toolchain.python;
  const esptool = toolchain && toolchain.esptool;

  return (
    <Modal
      title={t('设置')}
      icon={Settings}
      size="xl"
      onClose={onClose}
      bodyClass="settings-body"
      footer={(
        <>
          <span className="foot-left">{t('MicroPilot v{ver} · 所有修改即时生效并自动保存', { ver: info && info.version })}</span>
          <button className="btn primary" onClick={onClose}>{t('完成')}</button>
        </>
      )}
    >
      <div className="settings-layout">
        <nav className="settings-nav">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <button key={n.id} className={`set-nav-item ${tab === n.id ? 'active' : ''}`} onClick={() => setTab(n.id)}>
                <Icon size={15} /> {t(n.label)}
              </button>
            );
          })}
        </nav>
        <div className="settings-content">
          {tab === 'appearance' && (
            <>
              <div className="set-section-title">{t('主题与配色')}</div>
              <Row label="界面风格" hint="专业：简洁中性的灰色调；绚丽：蓝色渐变、毛玻璃与圆角">
                <div className="seg">
                  <button className={(s.style || 'professional') === 'professional' ? 'active' : ''} onClick={() => onChange({ style: 'professional' })}>{t('专业')}</button>
                  <button className={s.style === 'vivid' ? 'active' : ''} onClick={() => onChange({ style: 'vivid' })}>{t('绚丽')}</button>
                </div>
              </Row>
              <Row label="界面主题" hint="选择暗色、亮色，或跟随系统外观自动切换">
                <div className="seg">
                  <button className={s.theme === 'dark' ? 'active' : ''} onClick={() => onChange({ theme: 'dark' })}><Moon size={12} /> {t('暗色')}</button>
                  <button className={s.theme === 'light' ? 'active' : ''} onClick={() => onChange({ theme: 'light' })}><Sun size={12} /> {t('亮色')}</button>
                  <button className={s.theme === 'system' ? 'active' : ''} onClick={() => onChange({ theme: 'system' })}><Monitor size={12} /> {t('跟随系统')}</button>
                </div>
              </Row>
              <Row label="强调色" hint="用于按钮、选中状态、进度条与编辑器光标">
                <div className="accent-row">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      className={`accent-swatch ${s.accent === a.id ? 'active' : ''}`}
                      onClick={() => onChange({ accent: a.id })}
                      title={t(a.name)}
                    >
                      <span className="sw-dot" style={{ background: (ACCENT_COLORS[s.style === 'vivid' ? 'vivid' : 'professional'] || ACCENT_COLORS.professional)[a.id] }} />
                      <span>{t(a.name)}</span>
                    </button>
                  ))}
                </div>
              </Row>
              <Row label="界面缩放" hint="也可以使用 Ctrl+= / Ctrl+- / Ctrl+0 快速调整">
                <div className="seg">
                  {[0.9, 1, 1.1, 1.25].map((v) => (
                    <button key={v} className={Math.abs((s.uiScale || 1) - v) < 0.001 ? 'active' : ''} onClick={() => onChange({ uiScale: v })}>{Math.round(v * 100)}%</button>
                  ))}
                </div>
              </Row>
              <div className="set-section-title">{t('文件逻辑')}</div>
              <Row
                label="文件管理方式"
                hint="由系统自带插件「Thonny 文件逻辑」（system-thonny）提供，可在「插件」页查看。切换后立即生效。"
              >
                <div className="seg">
                  <button
                    className={(s.fileMode || 'micro') === 'micro' ? 'active' : ''}
                    onClick={() => onChange({ fileMode: 'micro' })}
                  >{t('当前布局（MicroPilot）')}</button>
                  <button
                    className={s.fileMode === 'thonny' ? 'active' : ''}
                    onClick={() => onChange({ fileMode: 'thonny' })}
                  >{t('Thonny 风格')}</button>
                </div>
              </Row>
              {s.fileMode === 'thonny' && !thonnyReady && (
                <div className="callout" style={{ marginBottom: 12 }}>
                  <AlertTriangle size={15} />
                  <div>{t('系统插件「Thonny 文件逻辑」当前未启用，Thonny 风格不会生效。请到「插件」页启用 system-thonny，或切回当前布局。')}</div>
                </div>
              )}
              <div className="field-hint" style={{ marginBottom: 12 }}>
                当前布局：左侧为资源管理器（按项目文件夹组织），支持全局搜索、项目同步与模板新建项目。<br />
                Thonny 风格：左侧显示「此电脑」文件树（磁盘、用户目录、桌面、文档、下载）与最近文件，直接打开本地文件、不需要项目文件夹；隐藏资源管理器与全局搜索；运行前自动保存当前文件。
              </div>
              <div className="set-section-title">{t('编辑器外观')}</div>
              <Row label="字体大小" hint={t('当前 {n} px', { n: s.fontSize })}>
                <div className="range-row">
                  <input type="range" min="11" max="22" step="1" value={s.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })} />
                  <span className="range-val">{s.fontSize}px</span>
                </div>
              </Row>
              <Row label="缩略图" hint="在编辑器右侧显示代码缩略图（性能模式下自动关闭）">
                <Toggle checked={s.minimap} onChange={(v) => onChange({ minimap: v })} />
              </Row>
              <Row label="自动换行" hint="长行在编辑器宽度内自动折行">
                <Toggle checked={s.wordWrap} onChange={(v) => onChange({ wordWrap: v })} />
              </Row>
              <Row label="粘性滚动" hint="滚动时把当前函数或类定义固定在编辑器顶部（性能模式下自动关闭）">
                <Toggle checked={s.stickyScroll} onChange={(v) => onChange({ stickyScroll: v })} />
              </Row>
            </>
          )}

          {tab === 'editor' && (
            <>
              <div className="set-section-title">{t('缩进与保存')}</div>
              <Row label="Tab 宽度" hint="一个缩进层级对应的空格数（MicroPython 推荐 4）">
                <div className="seg">
                  {[2, 4, 8].map((v) => (
                    <button key={v} className={s.tabSize === v ? 'active' : ''} onClick={() => onChange({ tabSize: v })}>{v} 空格</button>
                  ))}
                </div>
              </Row>
              <Row label="自动保存" hint="停止输入一段时间后自动保存已修改的文件">
                <Toggle checked={s.autoSave} onChange={(v) => onChange({ autoSave: v })} />
              </Row>
              <Row label="自动保存延迟" hint="单位毫秒，仅在开启自动保存时生效">
                <input className="input num" type="number" min="300" max="10000" step="100" value={s.autoSaveDelay} onChange={(e) => onChange({ autoSaveDelay: Math.max(300, Math.min(10000, Number(e.target.value) || 1200)) })} />
              </Row>
              <div className="set-section-title">{t('智能提示与检查')}</div>
              <Row label="自动补全" hint="输入时自动弹出 MicroPython API 与代码片段补全">
                <Toggle checked={s.autoComplete} onChange={(v) => onChange({ autoComplete: v })} />
              </Row>
              <Row label="参数提示" hint="调用函数时在光标下方显示参数列表与当前参数">
                <Toggle checked={s.parameterHints} onChange={(v) => onChange({ parameterHints: v })} />
              </Row>
              <Row label="实时语法检查" hint="编辑时基于 Python AST 检查语法，并在问题面板中汇总">
                <Toggle checked={s.lint} onChange={(v) => onChange({ lint: v })} />
              </Row>
              <Row label="恢复上次会话" hint="启动时恢复上次打开的项目、标签页与未保存内容">
                <Toggle checked={s.restoreSession} onChange={(v) => onChange({ restoreSession: v })} />
              </Row>
            </>
          )}

          {tab === 'runtime' && (
            <>
              <div className="set-section-title">{t('Python 解释器')}</div>
              <div className="callout" style={{ marginBottom: 14 }}>
                <Wrench size={15} />
                <div>MicroPilot 已内置便携 Python 运行时与 esptool，电脑端运行、语法检查、模拟器与固件烧录开箱即用，无需安装或配置任何环境。下方仅用于指定自定义 Python 路径（可选）。</div>
              </div>
              <div className="field">
                <div className="field-label">自定义 Python 路径（可选）</div>
                <div className="row-gap">
                  <input className="input mono" placeholder="留空即使用内置运行时" value={pyPath} onChange={(e) => setPyPath(e.target.value)} spellCheck={false} />
                  <button className="btn" onClick={detect} disabled={detecting}>
                    {detecting ? <span className="btn-spin" /> : <RefreshCw size={13} />} {t('重新检测')}
                  </button>
                </div>
                <div className="field-hint">内置运行时始终优先；仅当需要改用其他 Python 解释器时填写路径并点击「重新检测」。</div>
              </div>
              <div className="tool-cards">
                <div className={`tool-card ${py && py.available ? 'ok' : 'bad'}`}>
                  <div className="tc-head">
                    {py && py.available ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                    <b>Python 解释器</b>
                  </div>
                  {py && py.available ? (
                    <>
                      <div className="tc-main">Python {py.version}{py.bundled ? ' · 内置运行时' : ''}</div>
                      <div className="tc-sub mono">{py.path || py.launcher}</div>
                    </>
                  ) : (
                    <div className="tc-sub">未找到可用的 Python，请重新安装 MicroPilot。</div>
                  )}
                </div>
                <div className={`tool-card ${esptool && esptool.available ? 'ok' : 'bad'}`}>
                  <div className="tc-head">
                    {esptool && esptool.available ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                    <b>esptool 烧录工具</b>
                  </div>
                  {esptool && esptool.available ? (
                    <>
                      <div className="tc-main">esptool {esptool.version}</div>
                      <div className="tc-sub">固件烧录向导已可用</div>
                    </>
                  ) : (
                    <div className="tc-sub">未检测到 esptool，可点击「重新检测」检查内置运行时。</div>
                  )}
                </div>
              </div>
              <div className="set-section-title">{t('输出面板')}</div>
              <Row label="最多保留日志条数" hint="超出后自动丢弃最早的记录">
                <input className="input num" type="number" min="200" max="10000" step="100" value={s.outputMaxLines} onChange={(e) => onChange({ outputMaxLines: Math.max(200, Math.min(10000, Number(e.target.value) || 2000)) })} />
              </Row>
            </>
          )}

          {tab === 'device' && (
            <>
              <div className="set-section-title">{t('串口与连接')}</div>
              <Row label="默认波特率" hint="连接串口设备时使用；ESP32 常用 115200">
                <select className="select" value={s.baudRate} onChange={(e) => onChange({ baudRate: Number(e.target.value) })}>
                  {[9600, 57600, 115200, 230400, 460800, 921600].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Row>
              <Row label="连接后自动读取设备文件" hint="连接完成时列出设备上的全部文件">
                <Toggle checked={s.autoReadDeviceFiles} onChange={(v) => onChange({ autoReadDeviceFiles: v })} />
              </Row>
              <div className="set-section-title">{t('运行与传输')}</div>
              <Row label="运行前软复位设备" hint="每次运行脚本前先软复位，确保从干净状态开始（类似 Thonny 的行为）">
                <Toggle checked={s.softResetBeforeRun} onChange={(v) => onChange({ softResetBeforeRun: v })} />
              </Row>
              <Row label="上传分块大小" hint="上传文件时每次写入设备的字节数；较大分块更快，较小分块对内存紧张的设备更友好">
                <select className="select" value={s.uploadChunkSize} onChange={(e) => onChange({ uploadChunkSize: Number(e.target.value) })}>
                  {[1024, 2048, 4096, 8192].map((b) => <option key={b} value={b}>{b} 字节</option>)}
                </select>
              </Row>
              <Row label="删除前确认" hint="删除项目文件或设备文件前弹出确认对话框">
                <Toggle checked={s.confirmDelete} onChange={(v) => onChange({ confirmDelete: v })} />
              </Row>
            </>
          )}

          {tab === 'perf' && (
            <>
              <div className="set-section-title">{t('性能优化')}</div>
              <div className="callout" style={{ marginBottom: 12 }}>
                <Gauge size={15} />
                <div>性能模式会关闭缩略图、粘性滚动、界面动画与平滑光标，并把语法检查延迟与外部修改检测间隔加倍，适合低配电脑或超大项目。所有选项即时生效。</div>
              </div>
              <Row label="性能模式" hint="一键切换到轻量渲染配置（推荐低配电脑 / 远程桌面 / 超大项目开启）">
                <Toggle checked={!!s.perfMode} onChange={(v) => onChange({ perfMode: v })} label={s.perfMode ? '已开启' : '标准'} />
              </Row>
              <Row label="动效等级" hint="越靠左越省资源（关闭装饰性动画，仅保留加载旋转指示）；越靠右过渡越顺滑。编辑器滚动与光标平滑度同步变化。">
                <div className="motion-row">
                  <div className="range-row">
                    <input
                      type="range" min="1" max="10" step="1" data-motion-range
                      value={motionLevel}
                      onChange={(e) => { const v = Number(e.target.value); onChange({ motion: v, animations: v > 1 }); }}
                    />
                    <span className="range-val" data-motion-val>{motionLevel} / 10</span>
                  </div>
                  <div className="motion-scale"><span>{t('性能优先')}</span><span>{t('丝滑')}</span></div>
                </div>
              </Row>
              <Row label="语法检查延迟" hint="停止输入后等待多久执行语法检查；越大越省 CPU，实时波浪线出现稍慢">
                <div className="seg">
                  {[{ v: 200, l: '200 ms' }, { v: 520, l: '520 ms' }, { v: 1000, l: '1000 ms' }].map((o) => (
                    <button key={o.v} className={Number(s.lintDebounce) === o.v ? 'active' : ''} onClick={() => onChange({ lintDebounce: o.v })}>{o.l}</button>
                  ))}
                </div>
              </Row>
              <Row label="外部修改检测间隔" hint="定时检查已打开文件是否被其他程序修改；关闭后不再轮询磁盘">
                <select className="select" value={Number(s.watcherInterval == null ? 2600 : s.watcherInterval)} onChange={(e) => onChange({ watcherInterval: Number(e.target.value) })}>
                  <option value={2600}>2.6 秒（默认）</option>
                  <option value={5000}>5 秒</option>
                  <option value={10000}>10 秒</option>
                  <option value={0}>关闭检测</option>
                </select>
              </Row>
              <Row label="状态栏显示性能指标" hint="在状态栏右侧显示渲染进程内存占用与界面运行时长，每 2 秒刷新">
                <Toggle checked={!!s.perfShowStats} onChange={(v) => onChange({ perfShowStats: v })} />
              </Row>

              <div className="set-section-title">{t('启动耗时与内存')}</div>
              <div className="perf-card">
                <div className="perf-row">
                  <span><Timer size={13} /> 上次启动耗时</span>
                  <b>{perfInfo ? `${perfInfo.startupMs} ms` : '统计中…'}</b>
                </div>
                {perfInfo && perfInfo.phases && perfInfo.phases.length > 0 && (
                  <div className="perf-phases">
                    {perfInfo.phases.map((p) => (
                      <span className="chip" key={p.label}>{p.label} {p.ms} ms</span>
                    ))}
                  </div>
                )}
                {perfInfo && (
                  <div className="perf-row muted">
                    <span><Activity size={13} /> 主进程已运行</span>
                    <span>{Math.floor((perfInfo.uptimeSec || 0) / 60)} 分 {(perfInfo.uptimeSec || 0) % 60} 秒 · 主进程内存 {Math.round(((perfInfo.memory && perfInfo.memory.rss) || 0) / 1048576)} MB</span>
                  </div>
                )}
              </div>
              <div className="perf-actions">
                <button className="btn" onClick={() => { if (onClearLogs) onClearLogs(); }}><Eraser size={13} /> 清空输出缓存</button>
                <button className="btn" onClick={() => { if (onReloadWindow) onReloadWindow(); }}><RotateCcw size={13} /> 重载界面并释放内存</button>
              </div>
              <div className="field-hint" style={{ marginTop: 8 }}>重载界面会重新加载渲染进程（已打开的标签与项目会自动恢复），通常可回收数十 MB 内存。</div>
            </>
          )}

          {tab === 'language' && (
            <>
              <div className="set-section-title">{t('界面语言')}</div>
              <div className="callout" style={{ marginBottom: 12 }}>
                <BookOpen size={15} />
                <div>{t('选择界面语言，之后可随时在设置中更改')}</div>
              </div>
              <div className="lang-grid">
                {LOCALES.map((l) => {
                  const active = (s.language || 'zh-CN') === l.id;
                  return (
                    <button
                      key={l.id} data-set-lang={l.id}
                      className={`lang-opt ${active ? 'active' : ''}`}
                      onClick={() => { onChange({ language: l.id }); setLocale(l.id); }}
                    >
                      <span className="lo-short">{l.short}</span>
                      <span className="lo-name">{l.name}</span>
                      {active && <CheckCircle2 size={14} />}
                    </button>
                  );
                })}
              </div>
              <div className="field-hint" style={{ marginTop: 10 }}>{t('启动闪屏与所有界面都会使用所选语言')}</div>
            </>
          )}

          {tab === 'ai' && (
            <>
              <div className="set-section-title">{t('AI 助手（OpenAI 兼容）')}</div>
              <div className="callout" style={{ marginBottom: 10 }}>
                <Sparkles size={15} />
                <div>{t('填写 OpenAI 兼容服务地址，例如 https://api.openai.com/v1，或本地服务 http://127.0.0.1:11434/v1（Ollama）。API Key 仅保存在本机设置文件中。')}</div>
              </div>
              <div className="ai-anti-banner" data-ai-anti>{t('反对Anthropic！！！')}</div>
              <div className="field-hint" style={{ marginBottom: 12 }}>{t('只支持 OpenAI 兼容接口（/chat/completions 与 /models），不支持 Anthropic 接口。反对Anthropic！！！')}</div>
              <Row label="启用 AI 助手" hint="关闭后 AI 面板与行内补全都不再请求服务">
                <Toggle checked={s.aiEnabled !== false} onChange={(v) => onChange({ aiEnabled: v })} />
              </Row>
              <Row label="AI 服务地址" hint="OpenAI 兼容的 base URL，会自动补全 /chat/completions 与 /models">
                <input className="input mono" data-ai-base placeholder="https://api.openai.com/v1" value={s.aiBaseUrl || ''} onChange={(e) => onChange({ aiBaseUrl: e.target.value })} spellCheck={false} />
              </Row>
              <Row label="API Key" hint="仅保存在本机设置文件，不会上传到任何第三方">
                <input className="input mono" data-ai-key type="password" placeholder="sk-..." value={s.aiApiKey || ''} onChange={(e) => onChange({ aiApiKey: e.target.value })} spellCheck={false} />
              </Row>
              <Row label="模型" hint="可手动填写，或点击右侧按钮从服务获取模型列表">
                <div className="row-gap">
                  <input className="input mono" data-ai-model placeholder="gpt-4o-mini / deepseek-chat / qwen2.5-coder" value={s.aiModel || ''} onChange={(e) => onChange({ aiModel: e.target.value })} spellCheck={false} />
                  <button className="btn" data-ai-models onClick={fetchAiModels} disabled={aiBusy === 'models'}>
                    {aiBusy === 'models' ? <span className="btn-spin" /> : <RefreshCw size={13} />} {t('获取模型列表')}
                  </button>
                </div>
              </Row>
              {aiModels.length > 0 && (
                <div className="ai-models">
                  {aiModels.slice(0, 60).map((m) => (
                    <button key={m} className={`chip ${s.aiModel === m ? 'accent' : ''}`} onClick={() => onChange({ aiModel: m })}>{m}</button>
                  ))}
                </div>
              )}
              <Row label="AI 行内补全" hint="在编辑器中输入时以幽灵文本给出补全建议（Tab 接受）">
                <Toggle checked={s.aiInlineComplete !== false} onChange={(v) => onChange({ aiInlineComplete: v })} />
              </Row>
              <Row label="请求超时（毫秒）" hint="单次请求的最长等待时间，本地模型可适当调大">
                <input className="input num" type="number" min="5000" max="300000" step="1000" value={Number(s.aiTimeoutMs) || 60000} onChange={(e) => onChange({ aiTimeoutMs: Math.max(5000, Math.min(300000, Number(e.target.value) || 60000)) })} />
              </Row>
              <div className="perf-actions" style={{ marginTop: 10 }}>
                <button className="btn primary" data-ai-test onClick={testAi} disabled={aiBusy === 'test'}>
                  {aiBusy === 'test' ? <span className="btn-spin" /> : <CheckCircle2 size={13} />} {t('测试连接')}
                </button>
                <button className="btn" onClick={() => onChange({ aiBaseUrl: 'http://127.0.0.1:11434/v1', aiModel: s.aiModel || 'qwen2.5-coder' })}>{t('填入本地 Ollama 示例')}</button>
              </div>
              {aiMsg && <div className={`field-hint ${aiMsg.ok ? 'mcp-export-msg' : 'plugin-err'}`} style={{ marginTop: 8 }} data-ai-msg>{aiMsg.text}</div>}
            </>
          )}

          {tab === 'mcp' && (
            <>
              <div className="set-section-title">{t('MCP 连接接口')}</div>
              <div className="callout" style={{ marginBottom: 12 }}>
                <Plug size={15} />
                <div>MicroPilot 内置本地 <b>MCP（Model Context Protocol）</b> 服务，让 Claude、Cursor、VS Code 等 AI 客户端连接 IDE：读写编辑器、运行 MicroPython 代码、管理设备文件与项目文件。服务只监听本机 <span className="mono">127.0.0.1</span>，不会暴露到局域网。</div>
              </div>
              <Row label="启用 MCP 服务" hint="关闭后端口立即释放；修改端口后自动重启服务">
                <Toggle checked={s.mcpEnabled !== false} onChange={setMcpEnabled} />
              </Row>
              <Row label="监听端口" hint="默认 3927；若被占用会自动尝试后续端口">
                <div className="row-gap">
                  <input className="input num" type="number" min="1024" max="65535" value={portText} onChange={(e) => setPortText(e.target.value)} style={{ width: 96 }} />
                  <button className="btn" onClick={applyPort}>应用</button>
                </div>
              </Row>
              <div className={`tool-card ${mcpStatus && mcpStatus.running ? 'ok' : 'bad'}`} style={{ marginTop: 6 }}>
                <div className="tc-head">
                  {mcpStatus && mcpStatus.running ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                  <b>服务状态</b>
                </div>
                {mcpStatus && mcpStatus.running ? (
                  <>
                    <div className="tc-main">运行中 · {mcpStatus.tools} 个工具</div>
                    <div className="tc-sub mono">{mcpStatus.url}</div>
                    <div className="tc-sub">已处理请求 {mcpStatus.requests} 次{mcpStatus.errors ? ` · 失败 ${mcpStatus.errors} 次` : ''}</div>
                  </>
                ) : (
                  <div className="tc-sub">{mcpStatus && mcpStatus.enabled ? `未启动${mcpStatus.lastError ? '：' + mcpStatus.lastError : ''}` : '服务已关闭'}</div>
                )}
              </div>

              <div className="set-section-title">{t('客户端配置与导出')}</div>
              <div className="mcp-cfg">
                <div className="mcp-cfg-head">
                  <b>方式一：Streamable HTTP（推荐，Cursor / Windsurf / VS Code 等）</b>
                  <div className="mcp-cfg-ops">
                    <button className="link-btn" onClick={() => copyText(httpCfg, 'http')}><Copy size={12} /> {copied === 'http' ? '已复制' : '复制配置'}</button>
                    <button className="link-btn" onClick={() => exportCfg('http')}><Download size={12} /> 导出 mcp.json</button>
                  </div>
                </div>
                <pre className="code-box">{httpCfg}</pre>
              </div>
              <div className="mcp-cfg">
                <div className="mcp-cfg-head">
                  <b>方式二：stdio 桥接（Claude Desktop / Claude Code 等）</b>
                  <div className="mcp-cfg-ops">
                    <button className="link-btn" onClick={() => copyText(stdioCfg, 'stdio')}><Copy size={12} /> {copied === 'stdio' ? '已复制' : '复制配置'}</button>
                    <button className="link-btn" onClick={() => exportCfg('stdio')}><Download size={12} /> 导出 mcp-stdio.json</button>
                  </div>
                </div>
                <pre className="code-box">{stdioCfg}</pre>
                <div className="field-hint">stdio 配置直接使用 MicroPilot 自带的 Node 运行时（<span className="mono">ELECTRON_RUN_AS_NODE=1</span>）执行桥接脚本，无需另外安装 Node.js；桥接脚本会把 stdio 消息转发到上面的 HTTP 地址。</div>
              </div>
              <div className="perf-actions" style={{ marginTop: 10 }}>
                <button className="btn" onClick={() => exportCfg('bundle')}><Package size={13} /> 导出配置包（mcp.json + stdio + 使用教程）</button>
                <button className="btn" onClick={() => exportCfg('http')}><FileJson size={13} /> 导出 HTTP 配置</button>
                <button className="btn" onClick={() => exportCfg('stdio')}><FileJson size={13} /> 导出 stdio 配置</button>
              </div>
              {exportMsg && <div className="field-hint mcp-export-msg" style={{ marginTop: 8 }}>{exportMsg}</div>}

              <div className="set-section-title"><BookOpen size={14} style={{ verticalAlign: -2 }} /> {t('使用教程')}</div>
              <div className="mcp-tutorial">
                <ol>
                  <li><b>确认服务运行</b>：上方「启用 MCP 服务」保持开启，服务状态显示「运行中 · 16 个工具」。默认端口 <span className="mono">3927</span>，被占用时会自动尝试后续端口，以状态卡片显示的实际 URL 为准。</li>
                  <li><b>选择接入方式</b>：支持 Streamable HTTP 的客户端（Cursor、Windsurf、VS Code 等）用「方式一」；只支持 stdio 的客户端（Claude Desktop、Claude Code 等）用「方式二」。</li>
                  <li><b>导出或复制配置</b>：点击「复制配置」粘贴到客户端，或点击「导出 mcp.json / 导出 mcp-stdio.json」保存文件；「导出配置包」会一次生成两个配置文件和一份完整教程。</li>
                  <li><b>配置客户端</b>：
                    <ul>
                      <li><b>Cursor</b>：项目根目录 <span className="mono">.cursor/mcp.json</span>，或 设置 → MCP → Add new MCP server，粘贴方式一配置。</li>
                      <li><b>Claude Desktop</b>：<span className="mono">%APPDATA%\Claude\claude_desktop_config.json</span>，粘贴方式二配置后重启 Claude。</li>
                      <li><b>VS Code（Copilot / Cline）</b>：<span className="mono">.vscode/mcp.json</span>，使用 <span className="mono">{`{ "servers": { "micropilot": { "type": "http", "url": "${httpUrl}" } } }`}</span>。</li>
                    </ul>
                  </li>
                  <li><b>验证连接</b>：浏览器打开 <span className="mono">http://127.0.0.1:{s.mcpPort || 3927}/health</span> 应返回包含 <span className="mono">"ok":true</span> 的 JSON；或让 AI 调用 <span className="mono">get_state</span> 查看当前项目与设备状态。</li>
                  <li><b>开始使用</b>：让 AI 调用 <span className="mono">set_editor_text</span> 写入代码、<span className="mono">run_code</span> 在模拟器/设备上运行并返回输出，或用 <span className="mono">write_project_file</span> 生成 <span className="mono">main.py</span>。未连接设备时 <span className="mono">run_code</span> 会自动连接内置模拟器。</li>
                </ol>
                <div className="mcp-tutorial-tip">
                  <b>常见问题</b>：端口被占用时服务会自动顺延，请以设置页显示的实际 URL 重新复制配置；stdio 客户端启动失败时确认 <span className="mono">command</span> 指向存在的 MicroPilot.exe、<span className="mono">args</span> 指向 <span className="mono">mcp-bridge.mjs</span>；服务仅监听本机回环地址，请勿把端口转发到公网。
                </div>
              </div>

              <div className="set-section-title">{t('可用工具（16 个）')}</div>
              <div className="mcp-tools">
                {MCP_TOOL_NAMES.map((t) => <span className="chip mono" key={t}>{t}</span>)}
              </div>
              <div className="field-hint" style={{ marginTop: 8 }}>修改设置后若状态未刷新，重新打开本页即可。完整教程同时收录在仓库 <span className="mono">docs/MCP.md</span> 与 Release 页面。</div>
            </>
          )}

          {tab === 'plugins' && (
            <>
              <div className="set-section-title">{t('插件系统')}</div>
              <div className="callout" style={{ marginBottom: 12 }}>
                <Puzzle size={15} />
                <div>插件放在用户数据目录的 <span className="mono">plugins/</span> 文件夹中，包含 <span className="mono">plugin.json</span>（清单与权限）和入口脚本（默认 <span className="mono">index.js</span>）。插件在受限沙箱中运行，按清单声明的权限访问界面元素、编辑器、设置、项目文件、本地文件、存储与网络；高风险代码会被静态扫描拦截。插件可通过 <span className="mono">micropilot.ui.kit</span> 使用内置 UI 组件库（按钮、输入框、列表、表格、标签页、对话框等），并可注册侧栏面板、活动栏按钮与欢迎页。系统自带插件 <span className="mono">system-thonny</span> 提供 Thonny 文件逻辑，不参与禁用与隔离。</div>
              </div>
              {safeMode && (
                <div className="plugin-safemode">
                  <ShieldCheck size={16} />
                  <div>
                    <b>插件安全模式已开启</b>
                    <div className="field-hint">所有插件已暂停加载。排查完可疑插件后，可点击右侧按钮退出安全模式。</div>
                  </div>
                  <button className="btn" onClick={() => onExitSafeMode && onExitSafeMode()}><RotateCcw size={13} /> 退出安全模式</button>
                </div>
              )}
              <div className="plugin-toolbar">
                <button className="btn" onClick={() => onOpenPluginsDir && onOpenPluginsDir()}><FolderOpen size={13} /> 打开插件目录</button>
                <button className="btn" onClick={() => onOpenPluginDataDir && onOpenPluginDataDir()}><HardDrive size={13} /> 打开插件数据</button>
                <button className="btn" onClick={() => onInstallSamplePlugin && onInstallSamplePlugin()}><Puzzle size={13} /> 安装示例插件</button>
                <button className="btn" onClick={() => onInstallPluginFolder && onInstallPluginFolder()}><FolderOpen size={13} /> 从文件夹安装…</button>
                <button className="btn" onClick={() => onInstallPluginFile && onInstallPluginFile()}><Upload size={13} /> 从压缩包安装…</button>
                <button className="btn" onClick={() => onReloadPlugins && onReloadPlugins()}><RefreshCw size={13} /> 重新加载</button>
                <button className="btn danger" onClick={doRepair} disabled={repairing} title="进入安全模式、禁用全部插件、清空插件存储并隔离损坏插件">
                  {repairing ? <span className="btn-spin" /> : <ShieldAlert size={13} />} 修复工具
                </button>
              </div>
              <div className="plugin-install-row">
                <div className="plugin-url-input">
                  <Link2 size={14} />
                  <input
                    className="input"
                    placeholder="粘贴插件仓库链接（GitHub 仓库 / .zip 压缩包 / plugin.json 地址）"
                    value={pluginUrl}
                    onChange={(e) => setPluginUrl(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') installFromUrl(); }}
                    spellCheck={false}
                  />
                  <button className="btn primary" onClick={installFromUrl} disabled={installingUrl || !pluginUrl.trim()}>
                    {installingUrl ? <span className="btn-spin" /> : <Download size={13} />} 从链接安装
                  </button>
                </div>
                <div className="field-hint">支持 <span className="mono">https://github.com/用户/仓库</span>（自动下载默认分支）、<span className="mono">https://.../plugin.zip</span> 或直接的 <span className="mono">plugin.json</span> 地址。安装前请阅读插件规则与权限清单。</div>
              </div>
              {repairReport && (
                <div className="plugin-repair-report">
                  <b><ShieldCheck size={14} style={{ verticalAlign: -2 }} /> 修复报告</b>
                  <div>已进入安全模式，禁用 {repairReport.disabled.length} 个插件，清理 {repairReport.clearedStorage} 份插件存储{repairReport.quarantined.length ? `，隔离 ${repairReport.quarantined.length} 个损坏插件（${repairReport.quarantined.join('、')}）` : ''}。</div>
                </div>
              )}
              <div className="plugin-search-row">
                <Search size={14} />
                <input className="input" placeholder="搜索已安装插件…" value={pluginQuery} onChange={(e) => setPluginQuery(e.target.value)} />
                <span className="field-hint">共 {plugins.length} 个插件</span>
              </div>
              {info && info.pluginsDir && <div className="field-hint" style={{ margin: '4px 0 10px' }}>插件目录：<span className="mono">{info.pluginsDir}</span></div>}
              {(!plugins || plugins.length === 0) ? (
                <div className="plugin-empty">
                  <Puzzle size={22} />
                  <div>还没有安装插件</div>
                  <div className="field-hint">点击「安装示例插件」体验：插入文件头注释、统计代码行数、插入 LED 模板、状态栏快捷入口与界面样式定制。</div>
                </div>
              ) : filteredPlugins.length === 0 ? (
                <div className="plugin-empty"><div>没有匹配「{pluginQuery}」的插件</div></div>
              ) : (
                <div className="plugin-list">
                  {filteredPlugins.map((p) => {
                    const sec = p.security || { level: 'low', findings: [] };
                    return (
                      <div className={`plugin-card ${p.enabled ? '' : 'off'} ${p.blocked ? 'blocked' : ''} ${p.system ? 'system' : ''}`} key={p.id}>
                        <div className="plugin-head">
                          <div className="plugin-title">
                            <Puzzle size={15} />
                            <b>{p.name}</b>
                            <span className="chip">v{p.version}</span>
                            {p.system && <span className="chip accent" title="MicroPilot 内置的系统插件">系统插件</span>}
                            {p.legacy && <span className="chip" title="未声明 permissions，按旧版插件最小权限运行">旧版规范</span>}
                            {!p.enabled && !p.blocked && <span className="chip">已禁用</span>}
                            {p.blocked && <span className="chip red">已拦截</span>}
                            {p.error && !p.blocked && <span className="chip red">加载出错</span>}
                          </div>
                          <div className="plugin-ops">
                            <Toggle checked={p.enabled} disabled={p.blocked} onChange={(v) => onTogglePlugin && onTogglePlugin(p.id, v)} />
                            {!p.system && (
                              <button className="icon-btn sm" title="卸载插件" onClick={() => onUninstallPlugin && onUninstallPlugin(p.id)}><Trash2 size={13} /></button>
                            )}
                          </div>
                        </div>
                        {p.description && <div className="plugin-desc">{p.description}</div>}
                        <div className="plugin-meta">
                          <span className="mono">{p.id}</span>
                          {p.author ? <span> · 作者 {p.author}</span> : null}
                          <span> · API v{p.apiVersion || '1'}</span>
                          <span> · {p.commands && p.commands.length ? `${p.commands.length} 条命令` : '无命令'}</span>
                        </div>
                        <div className="plugin-badges">
                          {(p.permissions || []).map((perm) => (
                            <span className="chip perm" key={perm} title={`权限：${PERM_LABELS[perm] || perm}`}>{PERM_LABELS[perm] || perm}</span>
                          ))}
                          {p.system && <span className="chip" title="MicroPilot 内置系统插件，代码随应用分发"><ShieldCheck size={11} /> 内置</span>}
                          {!p.system && sec.level === 'low' && <span className="chip green" title="静态安全扫描未发现可疑代码"><ShieldCheck size={11} /> 扫描通过</span>}
                          {!p.system && sec.level === 'medium' && <span className="chip amber" title="静态安全扫描发现需留意的写法"><AlertTriangle size={11} /> 需留意 {sec.findings.length} 项</span>}
                          {!p.system && sec.level === 'high' && <span className="chip red" title="静态安全扫描发现高风险代码，已阻止加载"><ShieldAlert size={11} /> 高风险 {sec.findings.length} 项</span>}
                        </div>
                        {sec.findings && sec.findings.length > 0 && (
                          <div className="plugin-findings">
                            {sec.findings.map((f, i) => (
                              <div key={i} className={f.severity === 'high' ? 'high' : 'medium'}>· [{f.severity === 'high' ? '高' : '中'}] {f.message}</div>
                            ))}
                          </div>
                        )}
                        {p.commands && p.commands.length > 0 && p.enabled && (
                          <div className="plugin-cmds">
                            {p.commands.map((c) => <span className="chip accent" key={c.id}>{c.title}</span>)}
                          </div>
                        )}
                        {p.error && <div className="plugin-err">{p.error}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="field-hint" style={{ marginTop: 12 }}>
                插件规则与开发文档见仓库 <span className="mono">docs/PLUGIN_RULES.md</span>、<span className="mono">docs/PLUGINS.md</span>；插件 API 将在后续版本进行大规模破坏性更新，请关注 Release 说明。
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
