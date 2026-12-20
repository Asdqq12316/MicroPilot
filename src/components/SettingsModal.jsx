import React, { useEffect, useState } from 'react';
import {
  Settings, Palette, Code2, Wrench, Cpu, CheckCircle2, AlertTriangle, RefreshCw, Moon, Sun, Monitor,
} from 'lucide-react';
import { Modal } from './ui';

const NAV = [
  { id: 'appearance', label: '外观', icon: Palette },
  { id: 'editor', label: '编辑器', icon: Code2 },
  { id: 'runtime', label: '运行环境', icon: Wrench },
  { id: 'device', label: '设备与运行', icon: Cpu },
];

const ACCENTS = [
  { id: 'blue', name: '海洋蓝', color: '#4d8dff' },
  { id: 'violet', name: '星云紫', color: '#a78bfa' },
  { id: 'emerald', name: '翡翠绿', color: '#34d399' },
  { id: 'amber', name: '琥珀橙', color: '#fbbf24' },
];

function Row({ label, hint, children }) {
  return (
    <div className="set-row">
      <div className="set-row-label">
        <div className="srl-title">{label}</div>
        {hint && <div className="srl-hint">{hint}</div>}
      </div>
      <div className="set-row-ctrl">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <label className="switch-row">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" />
      {label && <span>{label}</span>}
    </label>
  );
}

export default function SettingsModal({ settings: s, toolchain, info, onChange, onDetect, onClose }) {
  const [tab, setTab] = useState('appearance');
  const [detecting, setDetecting] = useState(false);
  const [pyPath, setPyPath] = useState(s.pythonPath || '');

  useEffect(() => { setPyPath(s.pythonPath || ''); }, [s.pythonPath]);

  const detect = async () => {
    setDetecting(true);
    try { await onDetect(pyPath.trim()); } catch (e) { /* ignore */ }
    setDetecting(false);
  };

  const py = toolchain && toolchain.python;
  const esptool = toolchain && toolchain.esptool;

  return (
    <Modal
      title="设置"
      icon={Settings}
      size="xl"
      onClose={onClose}
      bodyClass="settings-body"
      footer={(
        <>
          <span className="foot-left">MicroPilot v{info && info.version} · 所有修改即时生效并自动保存</span>
          <button className="btn primary" onClick={onClose}>完成</button>
        </>
      )}
    >
      <div className="settings-layout">
        <nav className="settings-nav">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <button key={n.id} className={`set-nav-item ${tab === n.id ? 'active' : ''}`} onClick={() => setTab(n.id)}>
                <Icon size={15} /> {n.label}
              </button>
            );
          })}
        </nav>
        <div className="settings-content">
          {tab === 'appearance' && (
            <>
              <div className="set-section-title">主题与配色</div>
              <Row label="界面主题" hint="选择暗色、亮色，或跟随系统外观自动切换">
                <div className="seg">
                  <button className={s.theme === 'dark' ? 'active' : ''} onClick={() => onChange({ theme: 'dark' })}><Moon size={12} /> 暗色</button>
                  <button className={s.theme === 'light' ? 'active' : ''} onClick={() => onChange({ theme: 'light' })}><Sun size={12} /> 亮色</button>
                  <button className={s.theme === 'system' ? 'active' : ''} onClick={() => onChange({ theme: 'system' })}><Monitor size={12} /> 跟随系统</button>
                </div>
              </Row>
              <Row label="强调色" hint="用于按钮、选中状态、进度条与编辑器光标">
                <div className="accent-row">
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      className={`accent-swatch ${s.accent === a.id ? 'active' : ''}`}
                      onClick={() => onChange({ accent: a.id })}
                      title={a.name}
                    >
                      <span className="sw-dot" style={{ background: a.color }} />
                      <span>{a.name}</span>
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
              <div className="set-section-title">编辑器外观</div>
              <Row label="字体大小" hint={`当前 ${s.fontSize} px`}>
                <div className="range-row">
                  <input type="range" min="11" max="22" step="1" value={s.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })} />
                  <span className="range-val">{s.fontSize}px</span>
                </div>
              </Row>
              <Row label="缩略图" hint="在编辑器右侧显示代码缩略图">
                <Toggle checked={s.minimap} onChange={(v) => onChange({ minimap: v })} />
              </Row>
              <Row label="自动换行" hint="长行在编辑器宽度内自动折行">
                <Toggle checked={s.wordWrap} onChange={(v) => onChange({ wordWrap: v })} />
              </Row>
              <Row label="粘性滚动" hint="滚动时把当前函数或类定义固定在编辑器顶部">
                <Toggle checked={s.stickyScroll} onChange={(v) => onChange({ stickyScroll: v })} />
              </Row>
            </>
          )}

          {tab === 'editor' && (
            <>
              <div className="set-section-title">缩进与保存</div>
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
              <div className="set-section-title">智能提示与检查</div>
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
              <div className="set-section-title">Python 解释器</div>
              <div className="callout" style={{ marginBottom: 14 }}>
                <Wrench size={15} />
                <div>MicroPilot 已内置便携 Python 运行时与 esptool，电脑端运行、语法检查、模拟器与固件烧录开箱即用，无需安装或配置任何环境。下方仅用于指定自定义 Python 路径（可选）。</div>
              </div>
              <div className="field">
                <div className="field-label">自定义 Python 路径（可选）</div>
                <div className="row-gap">
                  <input className="input mono" placeholder="留空即使用内置运行时" value={pyPath} onChange={(e) => setPyPath(e.target.value)} spellCheck={false} />
                  <button className="btn" onClick={detect} disabled={detecting}>
                    {detecting ? <span className="btn-spin" /> : <RefreshCw size={13} />} 重新检测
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
              <div className="set-section-title">输出面板</div>
              <Row label="最多保留日志条数" hint="超出后自动丢弃最早的记录">
                <input className="input num" type="number" min="200" max="10000" step="100" value={s.outputMaxLines} onChange={(e) => onChange({ outputMaxLines: Math.max(200, Math.min(10000, Number(e.target.value) || 2000)) })} />
              </Row>
            </>
          )}

          {tab === 'device' && (
            <>
              <div className="set-section-title">串口与连接</div>
              <Row label="默认波特率" hint="连接串口设备时使用；ESP32 常用 115200">
                <select className="select" value={s.baudRate} onChange={(e) => onChange({ baudRate: Number(e.target.value) })}>
                  {[9600, 57600, 115200, 230400, 460800, 921600].map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Row>
              <Row label="连接后自动读取设备文件" hint="连接完成时列出设备上的全部文件">
                <Toggle checked={s.autoReadDeviceFiles} onChange={(v) => onChange({ autoReadDeviceFiles: v })} />
              </Row>
              <div className="set-section-title">运行与传输</div>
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
        </div>
      </div>
    </Modal>
  );
}
