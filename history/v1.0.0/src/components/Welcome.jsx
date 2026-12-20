import React from 'react';
import {
  Cpu, FolderOpen, FolderPlus, FilePlus2, Sparkles, Clock, X, Rocket, ChevronRight, BookOpen, Keyboard, Zap,
} from 'lucide-react';
import { Logo } from './ui';
import { formatTimeAgo, basename } from '../lib/format';

export default function Welcome({
  recentProjects, toolchain, templates, featureCount,
  onOpenRecent, onRemoveRecent, onOpenFolder, onNewProject, onOpenFile, onConnectSim, onPickTemplate, onShowFeatures, onShowShortcuts,
}) {
  const py = toolchain && toolchain.python && toolchain.python.available ? toolchain.python : null;
  return (
    <div className="welcome">
      <div className="wc-inner">
        <div className="wc-hero">
          <div className="wc-logo"><Logo size={56} /></div>
          <div className="wc-hero-text">
            <h1>MicroPilot</h1>
            <p>现代化 MicroPython 集成开发环境 · 为 ESP32 / ESP8266 / RP2040 打造</p>
            <div className="wc-chips">
              <span className="chip accent"><Zap size={11} /> 智能补全</span>
              <span className="chip green"><Cpu size={11} /> 内置设备模拟器</span>
              <span className="chip"><Sparkles size={11} /> {featureCount} 项实用功能</span>
              {py ? <span className="chip">Python {py.version}{py.bundled ? ' 内置运行时' : ''} 就绪</span> : <span className="chip yellow">未检测到 Python</span>}
            </div>
          </div>
        </div>

        <div className="wc-grid">
          <div className="wc-card">
            <div className="wc-card-title"><Rocket size={14} /> 开始</div>
            <div className="wc-actions">
              <button className="wc-action" onClick={onConnectSim}>
                <span className="wca-icon accent"><Cpu size={17} /></span>
                <span className="wca-text"><b>连接内置模拟器</b><small>无需开发板，立即体验运行脚本、REPL 与设备文件管理</small></span>
                <ChevronRight size={15} />
              </button>
              <button className="wc-action" onClick={onNewProject}>
                <span className="wca-icon green"><FolderPlus size={17} /></span>
                <span className="wca-text"><b>新建项目</b><small>从 LED 闪烁、传感器采集、Wi-Fi 联网、I2C 扫描仪模板开始</small></span>
                <ChevronRight size={15} />
              </button>
              <button className="wc-action" onClick={onOpenFolder}>
                <span className="wca-icon yellow"><FolderOpen size={17} /></span>
                <span className="wca-text"><b>打开项目文件夹</b><small>把任意文件夹作为工作区，资源管理器、搜索与同步即刻可用</small></span>
                <ChevronRight size={15} />
              </button>
              <button className="wc-action" onClick={onOpenFile}>
                <span className="wca-icon purple"><FilePlus2 size={17} /></span>
                <span className="wca-text"><b>打开文件</b><small>也可以直接把本地文件拖进窗口打开编辑</small></span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="wc-card">
            <div className="wc-card-title"><Clock size={14} /> 最近项目 <span className="muted">({recentProjects.length})</span></div>
            {!recentProjects.length ? (
              <div className="wc-empty">还没有最近打开的项目。打开或新建一个项目后，会显示在这里方便下次快速进入。</div>
            ) : (
              <div className="wc-recent">
                {recentProjects.slice(0, 8).map((p) => (
                  <div className="wc-recent-row" key={p.path}>
                    <button className="wcr-main" onClick={() => onOpenRecent(p.path)} title={p.path}>
                      <FolderOpen size={15} />
                      <span className="wcr-text">
                        <b>{p.name || basename(p.path)}</b>
                        <small>{p.path}</small>
                      </span>
                      <span className="wcr-time">{formatTimeAgo(p.at)}</span>
                    </button>
                    <button className="icon-btn sm" title="从最近项目移除" onClick={() => onRemoveRecent(p.path)}><X size={13} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="wc-card">
          <div className="wc-card-title"><BookOpen size={14} /> 从模板新建项目</div>
          <div className="wc-templates">
            {templates.map((t) => (
              <button className="wc-tpl" key={t.id} style={{ '--tpl-color': t.color }} onClick={() => onPickTemplate(t.id)} title={t.description}>
                <div className="tpl-bar" />
                <div className="tpl-name">{t.name}</div>
                <div className="tpl-tag">{t.tagline}</div>
                <div className="tpl-desc">{t.description}</div>
                <div className="tpl-files">{t.files.map((f) => <span key={f}>{f}</span>)}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="wc-feature-bar">
          <div className="wcf-text">
            <Sparkles size={15} />
            <span>已内置 <b>{featureCount}</b> 项实用功能：MicroPython 智能补全与签名提示、Raw-Paste 高速传输、设备模拟器、固件烧录向导、mip 包管理、项目全文搜索…</span>
          </div>
          <div className="wcf-btns">
            <button className="btn sm" onClick={onShowFeatures}>查看功能清单</button>
            <button className="btn sm ghost" onClick={onShowShortcuts}><Keyboard size={13} /> 快捷键速查</button>
          </div>
        </div>
      </div>
    </div>
  );
}
