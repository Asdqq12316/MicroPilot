import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame, Package, Keyboard, LayoutGrid, FolderOpen, Code2, Cpu, Wrench, Info, Usb, RefreshCw, FolderOpen as FolderIcon,
  CheckCircle2, AlertTriangle, Play, Square, Loader2, Sparkles, X,
} from '../lib/icons';
import { Modal, ProgressBar, Logo } from './ui';
import { FEATURE_GROUPS, FEATURE_COUNT } from '../data/features';
import { SHORTCUT_GROUPS } from '../lib/shortcuts';
import { t } from '../i18n';

// ---------------------------------------------------------------------------
// Serial port picker (driven by the main process when Web Serial requests a port)
// ---------------------------------------------------------------------------
export function SerialPickerModal({ ports, onPick, onCancel }) {
  const [selected, setSelected] = useState(null);
  return (
    <Modal
      title={t('选择串口设备')}
      icon={Usb}
      size="sm"
      onClose={onCancel}
      footer={(
        <>
          <button className="btn" onClick={onCancel}>{t('取消')}</button>
          <button className="btn primary" disabled={!selected} onClick={() => selected && onPick(selected.portId)}>
            <Usb size={14} /> {t('连接所选设备')}
          </button>
        </>
      )}
    >
      {!ports.length ? (
        <div className="callout warn">
          <AlertTriangle size={15} />
          <div>{t('没有检测到可用串口。请确认开发板已通过 USB 连接，并安装了对应的串口驱动（ESP32 常见为 CP210x / CH340）。')}</div>
        </div>
      ) : (
        <div className="port-list">
          {ports.map((p) => (
            <button key={p.portId} className={`port-row ${selected && selected.portId === p.portId ? 'active' : ''}`} onClick={() => setSelected(p)} onDoubleClick={() => onPick(p.portId)}>
              <span className="port-icon"><Usb size={16} /></span>
              <span className="port-text">
                <b>{p.displayName || p.portName || t('串口设备')}</b>
                <small>
                  {[p.manufacturer, p.vendorId ? `VID:${p.vendorId}` : '', p.productId ? `PID:${p.productId}` : ''].filter(Boolean).join(' · ') || t('串口设备')}
                </small>
              </span>
              {selected && selected.portId === p.portId && <CheckCircle2 size={15} className="port-check" />}
            </button>
          ))}
        </div>
      )}
      <div className="field-hint" style={{ marginTop: 10 }}>
        提示：若串口被其他软件占用（如串口监视器），请先关闭后再连接。
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Firmware flashing wizard
// ---------------------------------------------------------------------------
export function FlashModal({ onClose, onToast }) {
  const [ports, setPorts] = useState([]);
  const [loadingPorts, setLoadingPorts] = useState(true);
  const [port, setPort] = useState('');
  const [firmwarePath, setFirmwarePath] = useState('');
  const [chip, setChip] = useState('auto');
  const [baud, setBaud] = useState(460800);
  const [erase, setErase] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [progress, setProgress] = useState({ percent: 0, message: '' });
  const [log, setLog] = useState('');
  const [done, setDone] = useState(null);
  const logRef = useRef(null);
  const flashingRef = useRef(false);
  flashingRef.current = flashing;

  const loadPorts = async () => {
    setLoadingPorts(true);
    try {
      const list = await window.api.flash.listPorts();
      setPorts(list || []);
      if (list && list.length && !port) setPort(list[0]);
    } catch (e) { setPorts([]); }
    setLoadingPorts(false);
  };

  useEffect(() => {
    loadPorts();
    const un1 = window.api.flash.onProgress((p) => setProgress({ percent: p.percent || 0, message: p.message || '' }));
    const un2 = window.api.flash.onLog((p) => setLog((l) => (l + (p.text || '')).slice(-24000)));
    const un3 = window.api.flash.onDone((res) => {
      setFlashing(false);
      setDone(res);
      if (res.ok) onToast('success', '固件烧录完成，设备已复位');
      else if (!res.cancelled) onToast('error', '烧录失败：' + (res.error || '未知错误').split('\n')[0]);
      else onToast('info', '已取消固件烧录');
    });
    return () => { un1(); un2(); un3(); if (flashingRef.current) { try { window.api.flash.cancel(); } catch (e) { /* ignore */ } } };
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  const chooseFirmware = async () => {
    const p = await window.api.flash.selectFirmware();
    if (p) setFirmwarePath(p);
  };

  const start = async () => {
    if (!firmwarePath) { onToast('warn', '请先选择固件文件（.bin）'); return; }
    if (!port) { onToast('warn', '请选择串口'); return; }
    setLog('');
    setDone(null);
    setProgress({ percent: 0, message: '准备烧录…' });
    setFlashing(true);
    try {
      await window.api.flash.start({ port, firmwarePath, chip, baud: Number(baud), erase });
    } catch (e) {
      setFlashing(false);
      setDone({ ok: false, error: e.message });
      onToast('error', '烧录失败：' + e.message);
    }
  };

  const cancel = async () => { try { await window.api.flash.cancel(); } catch (e) { /* ignore */ } };

  const close = () => {
    if (flashing) cancel();
    onClose();
  };

  return (
    <Modal
      title={t('固件烧录向导')}
      icon={Flame}
      size="lg"
      onClose={close}
      closeDisabled={false}
      footer={(
        <>
          <span className="foot-left">基于 esptool，适用于 ESP32 / ESP32-S3 / ESP32-C3 / ESP8266 等</span>
          <button className="btn" onClick={close}>{t('关闭')}</button>
          {flashing ? (
            <button className="btn danger" onClick={cancel}><Square size={13} /> {t('取消烧录')}</button>
          ) : (
            <button className="btn primary" onClick={start} disabled={!firmwarePath || !port}><Flame size={14} /> {t('开始烧录')}</button>
          )}
        </>
      )}
    >
      <div className="callout warn" style={{ marginBottom: 14 }}>
        <AlertTriangle size={15} />
        <div>烧录会覆盖设备上的固件与文件。请先备份重要脚本；烧录过程中不要断开 USB 连接。</div>
      </div>
      <div className="field">
        <div className="field-label">{t('固件文件 (.bin)')}</div>
        <div className="row-gap">
          <input className="input mono" value={firmwarePath} placeholder="选择 MicroPython 固件，例如 ESP32_GENERIC-20240602-v1.23.0.bin" readOnly />
          <button className="btn" onClick={chooseFirmware} disabled={flashing}><FolderIcon size={13} /> {t('选择固件')}</button>
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <div className="field-label">
            串口
            <button className="link-btn" onClick={loadPorts} disabled={flashing || loadingPorts}>
              <RefreshCw size={11} className={loadingPorts ? 'spin' : ''} /> {t('刷新')}
            </button>
          </div>
          <select className="select" value={port} onChange={(e) => setPort(e.target.value)} disabled={flashing}>
            {!ports.length && <option value="">{loadingPorts ? t('正在检测串口…') : t('未检测到串口')}</option>}
            {ports.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="field">
          <div className="field-label">{t('芯片型号')}</div>
          <select className="select" value={chip} onChange={(e) => setChip(e.target.value)} disabled={flashing}>
            <option value="auto">{t('自动检测')}</option>
            <option value="esp32">ESP32</option>
            <option value="esp32s2">ESP32-S2</option>
            <option value="esp32s3">ESP32-S3</option>
            <option value="esp32c3">ESP32-C3</option>
            <option value="esp32c2">ESP32-C2</option>
            <option value="esp32c6">ESP32-C6</option>
            <option value="esp8266">ESP8266</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <div className="field-label">{t('波特率')}</div>
          <select className="select" value={baud} onChange={(e) => setBaud(Number(e.target.value))} disabled={flashing}>
            {[115200, 230400, 460800, 921600].map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="field">
          <div className="field-label">{t('烧录选项')}</div>
          <label className="check-row" style={{ height: 32 }}>
            <input type="checkbox" checked={erase} onChange={(e) => setErase(e.target.checked)} disabled={flashing} />
            {t('烧录前整片擦除 Flash（清除全部数据）')}
          </label>
        </div>
      </div>

      {(flashing || done || log) && (
        <div className="flash-progress">
          <div className="fp-head">
            <span className="fp-msg">
              {flashing ? (progress.message || '正在烧录…') : done ? (done.ok ? '烧录完成' : done.cancelled ? '已取消烧录' : '烧录失败') : '就绪'}
            </span>
            <span className="fp-pct">{Math.round(progress.percent || 0)}%</span>
          </div>
          <ProgressBar percent={flashing ? progress.percent : (done && done.ok ? 100 : progress.percent)} indeterminate={flashing && !progress.percent} />
          <pre className="flash-log" ref={logRef}>{log || (flashing ? '等待 esptool 输出…' : '')}</pre>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// mip package manager
// ---------------------------------------------------------------------------
const MIP_PACKAGES = [
  { name: 'ssd1306', desc: 'OLED 显示屏驱动（I2C / SPI）' },
  { name: 'bmp280', desc: 'BMP280 气压 / 温度传感器' },
  { name: 'mpu6050', desc: 'MPU6050 六轴姿态传感器' },
  { name: 'neopixel', desc: 'WS2812 / NeoPixel RGB 灯带' },
  { name: 'dht', desc: 'DHT11 / DHT22 温湿度传感器' },
  { name: 'ahtx0', desc: 'AHT10 / AHT20 温湿度传感器' },
  { name: 'vl53l0x', desc: 'VL53L0X 激光测距传感器' },
  { name: 'max7219', desc: 'MAX7219 LED 点阵驱动' },
  { name: 'requests', desc: 'HTTP / HTTPS 客户端' },
  { name: 'urequests', desc: '轻量 HTTP 请求库' },
  { name: 'umqtt.simple', desc: '轻量 MQTT 客户端' },
  { name: 'umqtt.robust', desc: '带自动重连的 MQTT 客户端' },
];

export function MipModal({ device, connected, onClose, onToast }) {
  const [pkg, setPkg] = useState('ssd1306');
  const [custom, setCustom] = useState('');
  const [installing, setInstalling] = useState(false);
  const [log, setLog] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const logRef = useRef(null);
  const installingRef = useRef(false);
  installingRef.current = installing;

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  const target = pkg === '__custom' ? custom.trim() : pkg;

  const install = async () => {
    if (!target) { onToast('warn', '请输入要安装的包名或 URL'); return; }
    if (!connected) { onToast('warn', '请先连接设备'); return; }
    setInstalling(true);
    setLog('');
    setError('');
    setDone(false);
    try {
      await device.installPackage(target, {
        onOutput: (text) => setLog((l) => (l + text).slice(-16000)),
      });
      setDone(true);
      onToast('success', `包 ${target} 已安装到设备`);
    } catch (e) {
      setError(e.message || String(e));
      setLog((l) => `${l}\n${e.message || e}`.slice(-16000));
      onToast('error', '安装失败：' + (e.message || e).split('\n')[0]);
    } finally {
      setInstalling(false);
    }
  };

  const close = () => { if (!installingRef.current) onClose(); };

  return (
    <Modal
      title={t('mip 包管理器')}
      icon={Package}
      size="lg"
      onClose={close}
      closeDisabled={installing}
      footer={(
        <>
          <span className="foot-left">通过设备固件内置的 mip 从 micropython-lib 安装</span>
          <button className="btn" onClick={close} disabled={installing}>{t('关闭')}</button>
          <button className="btn primary" onClick={install} disabled={installing || !connected || !target}>
            {installing ? <span className="btn-spin" /> : <Package size={14} />} {installing ? t('正在安装…') : t('安装到设备')}
          </button>
        </>
      )}
    >
      {!connected && (
        <div className="callout warn" style={{ marginBottom: 14 }}>
          <AlertTriangle size={15} />
          <div>安装 mip 包需要设备保持连接（内置模拟器也支持安装，但模拟器无网络时会提示失败）。请先在「设备」面板连接设备。</div>
        </div>
      )}
      <div className="field-label">{t('常用 MicroPython 包')}</div>
      <div className="mip-grid">
        {MIP_PACKAGES.map((p) => (
          <button key={p.name} className={`mip-card ${pkg === p.name ? 'active' : ''}`} onClick={() => setPkg(p.name)} disabled={installing}>
            <b className="mono">{p.name}</b>
            <small>{p.desc}</small>
          </button>
        ))}
      </div>
      <div className="field" style={{ marginTop: 14 }}>
        <div className="field-label">{t('自定义包名 / 包 URL')}</div>
        <input
          className="input mono"
          placeholder="例如 micropython-ssd1306 或 github:org/repo"
          value={custom}
          onFocus={() => setPkg('__custom')}
          onChange={(e) => { setCustom(e.target.value); setPkg('__custom'); }}
          disabled={installing}
          spellCheck={false}
        />
        <div className="field-hint">选中自定义输入时，将安装此处填写的包；当前目标：<b className="accent">{target || '（空）'}</b></div>
      </div>
      {(installing || log || error || done) && (
        <div className="flash-progress">
          <div className="fp-head">
            <span className="fp-msg">
              {installing ? `正在安装 ${target}…` : done ? `安装完成：${target}` : error ? '安装失败' : ''}
            </span>
            {installing && <Loader2 size={14} className="spin" />}
          </div>
          {installing && <ProgressBar indeterminate />}
          <pre className="flash-log" ref={logRef}>{log || (installing ? '等待设备返回 mip 输出…' : '')}</pre>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Help: feature list, shortcut reference, about
// ---------------------------------------------------------------------------
const GROUP_ICONS = { layout: LayoutGrid, folder: FolderOpen, code: Code2, cpu: Cpu, wrench: Wrench };

export function HelpModal({ initialTab = 'features', info, onClose }) {
  const [tab, setTab] = useState(initialTab);
  const total = useMemo(() => FEATURE_COUNT, []);
  const offsets = useMemo(() => {
    let n = 0;
    return FEATURE_GROUPS.map((g) => { const start = n; n += g.items.length; return start; });
  }, []);
  return (
    <Modal
      title={t('帮助中心')}
      icon={Info}
      size="xl"
      onClose={onClose}
      headExtra={(
        <div className="help-tabs">
          <button className={tab === 'features' ? 'active' : ''} onClick={() => setTab('features')}><Sparkles size={13} /> {t('功能清单')}</button>
          <button className={tab === 'shortcuts' ? 'active' : ''} onClick={() => setTab('shortcuts')}><Keyboard size={13} /> {t('快捷键')}</button>
          <button className={tab === 'about' ? 'active' : ''} onClick={() => setTab('about')}><Info size={13} /> {t('关于')}</button>
        </div>
      )}
      footer={(
        <>
          <span className="foot-left">MicroPilot v{info && info.version} · 共 {total} 项实用功能</span>
          <button className="btn primary" onClick={onClose}>{t('关闭')}</button>
        </>
      )}
    >
      {tab === 'features' && (
        <div className="features">
          <div className="features-intro">
            <Sparkles size={15} /> 以下 <b>{total}</b> 项功能均已实现并可直接使用，每一项都围绕 MicroPython 开发的实际工作流设计。
          </div>
          {FEATURE_GROUPS.map((g, gi) => {
            const Icon = GROUP_ICONS[g.icon] || Sparkles;
            return (
              <div className="feat-group" key={g.title}>
                <div className="feat-group-title"><Icon size={15} /> {g.title} <span className="muted">· {g.items.length} 项</span></div>
                <div className="feat-grid">
                  {g.items.map(([title, desc], i) => (
                    <div className="feat-item" key={title}>
                      <div className="feat-item-top">
                        <span className="feat-num">{offsets[gi] + i + 1}</span>
                        <b>{title}</b>
                      </div>
                      <div className="feat-desc">{desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'shortcuts' && (
        <div className="shortcuts">
          {SHORTCUT_GROUPS.map((g) => (
            <div className="sc-group" key={g.title}>
              <div className="sc-title">{g.title}</div>
              <div className="sc-grid">
                {g.items.map(([keys, label]) => (
                  <div className="sc-row" key={keys}>
                    <span className="sc-keys">{keys.split(' + ').map((k) => <kbd key={k}>{k}</kbd>)}</span>
                    <span className="sc-label">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="field-hint" style={{ marginTop: 10 }}>
            提示：编辑器内还支持 VS Code 同款快捷键（多光标 Ctrl+Alt+↑/↓、列选择 Shift+Alt+拖动、Ctrl+D 选择下一个相同词等）。
          </div>
        </div>
      )}
      {tab === 'about' && (
        <div className="about">
          <div className="about-head">
            <Logo size={52} />
            <div>
              <h2>MicroPilot</h2>
              <p>{t('现代化 MicroPython 集成开发环境')} · v{info && info.version}</p>
            </div>
          </div>
          <div className="about-grid">
            <div className="about-card">
              <b>{t('核心能力')}</b>
              <ul>
                <li>Monaco 编辑器内核，内置 MicroPython 模块 / 类 / 函数补全、签名提示与悬停文档</li>
                <li>Raw REPL 与 Raw-Paste 高速传输，内置真实协议级设备模拟器</li>
                <li>项目全文搜索、快速打开、命令面板、大纲、问题面板与代码片段库</li>
                <li>固件烧录向导、mip 包管理、项目同步与设备文件备份</li>
              </ul>
            </div>
            <div className="about-card">
              <b>{t('运行环境')}</b>
              <ul>
                <li>Electron {info && info.electron}</li>
                <li>Node.js {info && info.node}</li>
                <li>React 18 · Monaco Editor · xterm.js · Vite</li>
                <li>数据目录：<span className="mono">{info && info.userData}</span></li>
              </ul>
            </div>
          </div>
          <div className="callout" style={{ marginTop: 14 }}>
            <Info size={15} />
            <div>所有数据都保存在本机。设置与最近项目位于数据目录，模拟器文件系统位于数据目录下的 simulator_fs 文件夹。</div>
          </div>
        </div>
      )}
    </Modal>
  );
}
