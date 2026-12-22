import React, { useEffect, useState } from 'react';
import {
  Cpu, Folder, AlertCircle, CheckCircle2, AlertTriangle, Square, Play, Wifi, Activity, Puzzle,
} from '../lib/icons';

function fmtUptime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function StatusBar({
  deviceState, project, activeTab, cursor, problemCount, warningCount, progress, running,
  onDeviceClick, onProblemsClick, onToggleEol, settings, onZoomReset, onStop, onOpenPanel, toolchain,
  pluginItems = [], onPluginItemClick,
}) {
  const [perf, setPerf] = useState(null);
  const showPerf = !!(settings && settings.perfShowStats);
  useEffect(() => {
    if (!showPerf) { setPerf(null); return undefined; }
    const tick = () => {
      let mb = null;
      try { if (performance && performance.memory) mb = Math.round(performance.memory.usedJSHeapSize / 1048576); } catch (e) { mb = null; }
      setPerf({ mb, up: performance.now() / 1000 });
    };
    tick();
    const t = setInterval(tick, 2000);
    return () => clearInterval(t);
  }, [showPerf]);

  const st = deviceState.status;
  const devLabel = st === 'connected' ? (deviceState.label || '已连接') : (st === 'connecting' ? '正在连接…' : '未连接设备');
  const lang = activeTab ? (/\.py$|\.mpy$/i.test(activeTab.name) ? 'MicroPython' : '纯文本') : 'MicroPython';

  return (
    <footer className="statusbar">
      <button className={`status-item ${st === 'connected' ? 'connected' : st === 'connecting' ? 'connecting' : ''}`} onClick={onDeviceClick} title="设备状态（点击打开设备面板）">
        <span className={`status-dot ${st === 'connected' ? 'on' : st === 'connecting' ? 'connecting' : ''}`} />
        <Cpu size={12} />
        <span>{devLabel}</span>
      </button>
      {project && (
        <span className="status-item project-status" title={project.path}>
          <Folder size={12} /> <span>{project.name}</span>
        </span>
      )}
      <button className={`status-item ${problemCount ? 'has-err' : ''}`} onClick={onProblemsClick} title="查看问题面板">
        {problemCount ? <AlertCircle size={12} /> : <CheckCircle2 size={12} />}
        <span>{problemCount ? `${problemCount} 个错误` : '无问题'}</span>
        {warningCount > 0 && <span className="sb-warn"><AlertTriangle size={11} /> {warningCount}</span>}
      </button>
      {progress && (
        <span className="status-progress" title={progress.detail || progress.label}>
          <span className="spinner" style={{ width: 11, height: 11 }} />
          <span className="sp-label">{progress.label}</span>
          <span className="sp-bar"><span className="sp-fill" style={{ width: `${progress.percent == null ? 40 : Math.max(2, Math.min(100, progress.percent))}%` }} /></span>
          <span className="sp-pct">{progress.percent != null ? `${progress.percent}%` : ''}</span>
        </span>
      )}
      {running && (
        <button className="status-stop" onClick={onStop} title="停止运行 (Ctrl+F2)"><Square size={10} /> 停止运行</button>
      )}

      {pluginItems.map((it) => (
        <button
          key={it.key}
          className="status-item plugin-status-item"
          title={it.tooltip || it.text}
          onClick={() => { if (onPluginItemClick) onPluginItemClick(it); }}
        >
          <Puzzle size={11} /> <span>{it.text}</span>
        </button>
      ))}

      <span className="status-spacer" />

      {perf && (
        <span className="status-item perf-stats" title="性能指标：渲染进程 JS 堆内存 · 界面运行时长（每 2 秒刷新）">
          <Activity size={11} /> <span>{perf.mb != null ? `${perf.mb} MB` : '—'} · {fmtUptime(perf.up)}</span>
        </span>
      )}
      {running && (
        <span className="status-item accent"><Play size={11} /> <span>{running.kind === 'device' ? '设备运行中' : '电脑运行中'}</span></span>
      )}
      {activeTab && (
        <>
          <span className="status-item" title="光标位置">行 {cursor.line}，列 {cursor.col}</span>
          <span className="status-item" title="缩进">空格: {settings.tabSize}</span>
        </>
      )}
      <span className="status-item" title="编码">UTF-8</span>
      {activeTab && (
        <button className="status-item" onClick={onToggleEol} title="点击切换行尾序列 (LF / CRLF)">
          {activeTab.eol || 'LF'}
        </button>
      )}
      <span className="status-item" title="语言模式">{lang}</span>
      <button className="status-item" onClick={onZoomReset} title="点击重置界面缩放 (Ctrl+0)">
        {Math.round((settings.uiScale || 1) * 100)}%
      </button>
      {toolchain && toolchain.python && toolchain.python.available && (
        <span className="status-item" title={`Python ${toolchain.python.version} · ${toolchain.python.path || toolchain.python.launcher}`}>
          <Wifi size={11} style={{ display: 'none' }} />Py {toolchain.python.version}
        </span>
      )}
    </footer>
  );
}
