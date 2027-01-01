import React, { useEffect, useMemo, useRef } from 'react';
import {
  Terminal, AlertCircle, AlertTriangle, X, Trash2, Copy, ArrowDown, Square, RotateCcw, Eraser, Cpu, Info,
} from '../lib/icons';
import ReplTerminal from './ReplTerminal';
import { ProgressBar } from './ui';
import { t } from '../i18n';

export default function BottomPanel(props) {
  const {
    visible, active, onTabChange, onToggle, logs, problems, onOpenProblem, running, onStop, theme,
    deviceState, onConnectSim, onOpenDevice, onClearLogs, onCopyLogs, autoScroll, onToggleAutoScroll,
    onClearRepl, onInterrupt, onSoftReset, connected, onReplInput, sinkRef, bufferRef, replApiRef,
    height, onResizeStart, progress,
  } = props;

  const outRef = useRef(null);
  const connectedNow = deviceState.status === 'connected';

  const problemList = useMemo(() => {
    const out = [];
    for (const [tabId, info] of Object.entries(problems)) {
      for (const e of info.errors || []) {
        out.push({ ...e, tabId, fileName: info.name });
      }
    }
    out.sort((a, b) => (a.fileName === b.fileName ? a.line - b.line : a.fileName.localeCompare(b.fileName)));
    return out;
  }, [problems]);

  const errCount = problemList.filter((p) => p.severity !== 'warning').length;
  const warnCount = problemList.length - errCount;

  useEffect(() => {
    if (active === 'output' && autoScroll && outRef.current) {
      outRef.current.scrollTop = outRef.current.scrollHeight;
    }
  }, [logs, active, autoScroll]);

  return (
    <section className={`bottom-panel ${visible ? '' : 'hidden'}`} style={{ height }}>
      <div className="panel-resizer" onMouseDown={onResizeStart} title={t('拖动调整面板高度')} />
      <div className="panel-header">
        <button className={`panel-tab ${active === 'output' ? 'active' : ''}`} onClick={() => onTabChange('output')}>
          <Terminal size={13} /> {t('输出')}
        </button>
        <button className={`panel-tab ${active === 'problems' ? 'active' : ''}`} onClick={() => onTabChange('problems')}>
          <AlertCircle size={13} /> {t('问题')}
          <span className={`pt-count ${problemList.length ? '' : 'zero'}`}>{problemList.length}</span>
        </button>
        <button className={`panel-tab ${active === 'repl' ? 'active' : ''}`} onClick={() => onTabChange('repl')}>
          <Cpu size={13} /> {t('REPL 终端')}
          {connectedNow && <span className="pt-live" />}
        </button>
        {running && progress && (
          <span className="panel-running">
            <span className="spinner" />
            <span className="pr-label">{progress.label}</span>
            <span className="pr-pct">{progress.percent != null ? `${progress.percent}%` : ''}</span>
            <button className="pr-stop" onClick={onStop} title={t('停止运行 (Ctrl+F2)')}><Square size={10} /> {t('停止')}</button>
          </span>
        )}
        <div className="panel-actions">
          {active === 'output' && (
            <>
              <button className={`icon-btn sm ${autoScroll ? 'active' : ''}`} title={t('自动滚动到最新输出')} onClick={onToggleAutoScroll}><ArrowDown size={14} /></button>
              <button className="icon-btn sm" title={t('复制全部输出')} onClick={onCopyLogs}><Copy size={13} /></button>
              <button className="icon-btn sm" title={t('清空输出')} onClick={onClearLogs}><Trash2 size={14} /></button>
            </>
          )}
          {active === 'repl' && (
            <>
              <button className="icon-btn sm" title={t('发送中断 Ctrl-C')} onClick={onInterrupt} disabled={!connectedNow}><Square size={12} /></button>
              <button className="icon-btn sm" title={t('软复位设备')} onClick={onSoftReset} disabled={!connectedNow}><RotateCcw size={13} /></button>
              <button className="icon-btn sm" title={t('清屏')} onClick={onClearRepl}><Eraser size={13} /></button>
            </>
          )}
          <button className="icon-btn sm" title={t('隐藏面板 (Ctrl+`)')} onClick={onToggle}><X size={14} /></button>
        </div>
      </div>
      <div className="panel-body">
        <div className="output-wrap" style={{ display: active === 'output' ? 'block' : 'none' }}>
          <div className="output-list" ref={outRef}>
            {!logs.length && (
              <div className="output-empty">
                <Info size={14} /> {t('这里会显示运行输出、设备日志与操作记录。')}
              </div>
            )}
            {logs.map((e) => (
              <div className={`log-line lvl-${e.level}`} key={e.id}>
                <span className="log-time">{e.time}</span>
                <span className="log-text">{e.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="problems-wrap" style={{ display: active === 'problems' ? 'block' : 'none' }}>
          {!problemList.length ? (
            <div className="output-empty"><Info size={14} /> {t('当前没有发现问题。编辑代码时会实时进行语法检查。')}</div>
          ) : (
            <>
              <div className="problems-sum">
                <span className="ps-err"><AlertCircle size={12} /> {t('{n} 个错误', { n: errCount })}</span>
                <span className="ps-warn"><AlertTriangle size={12} /> {t('{n} 个警告', { n: warnCount })}</span>
                <span className="muted">{t('点击任意条目跳转到对应位置')}</span>
              </div>
              {problemList.map((p, i) => (
                <button className="problem-row" key={`${p.tabId}-${p.line}-${i}`} onClick={() => onOpenProblem(p.tabId, p.line, p.column)}>
                  {p.severity === 'warning' ? <AlertTriangle size={13} className="pr-warn" /> : <AlertCircle size={13} className="pr-err" />}
                  <span className="pr-msg">{p.message}</span>
                  <span className="pr-loc">{p.fileName}:{p.line}:{p.column}</span>
                  <span className="pr-src">{p.text || ''}</span>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="repl-wrap" style={{ display: active === 'repl' ? 'block' : 'none' }}>
          <ReplTerminal
            theme={theme}
            active={visible && active === 'repl'}
            connected={connectedNow}
            onInput={onReplInput}
            sinkRef={sinkRef}
            bufferRef={bufferRef}
            apiRef={replApiRef}
          />
          {!connectedNow && (
            <div className="repl-placeholder">
              <div className="rp-title">{t('REPL 终端尚未连接设备')}</div>
              <div>{t('连接内置模拟器或串口设备后，即可在此直接输入 MicroPython 命令并实时交互。')}</div>
              <div className="rp-actions">
                <button className="btn sm" onClick={onConnectSim}><Cpu size={13} /> {t('连接内置模拟器')}</button>
                <button className="btn sm" onClick={onOpenDevice}>{t('打开设备面板')}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
