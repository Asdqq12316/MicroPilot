import React from 'react';
import {
  Cpu, Usb, Unplug, RefreshCw, Upload, Download, HardDriveDownload, Trash2, Pencil, Play, Folder, FolderPlus,
  FileCode2, FileText, File, Package, Flame, RotateCcw, Power, Loader2, X, CheckCircle2, FolderSync, FileUp,
} from '../lib/icons';
import { formatBytes } from '../lib/format';
import { ProgressBar, EmptyState } from './ui';

function TaskBanner({ task, label, onCancel }) {
  if (!task) return null;
  return (
    <div className="task-banner">
      <div className="tb-row">
        <Loader2 size={13} className="spin" />
        <span className="tb-label">{label}</span>
        <span className="tb-pct">{task.percent != null ? `${task.percent}%` : ''}</span>
        {task.cancellable !== false && onCancel && (
          <button className="tb-cancel" onClick={onCancel} title="取消任务"><X size={13} /></button>
        )}
      </div>
      <ProgressBar percent={task.percent} />
      {task.detail && <div className="tb-detail">{task.detail}</div>}
    </div>
  );
}

function InfoRow({ label, value, mono }) {
  if (value == null || value === '') return null;
  return (
    <div className="di-row">
      <span className="di-k">{label}</span>
      <span className={`di-v ${mono ? 'mono' : ''}`} title={String(value)}>{value}</span>
    </div>
  );
}

export default function DevicePanel(props) {
  const {
    deviceState: st, files, connectDetail, tasks, onCancelTask,
    onConnectSim, onConnectSerial, onDisconnect, onRefresh, onSoftReset,
    onRunFile, onOpenFile, onRenameFile, onDeleteFile, onNewFolder,
    onUploadCurrent, onSyncProject, onBackup, onOpenMip, onOpenFlash, onResetSim,
    hasProject, hasActiveTab,
  } = props;

  if (st.status === 'disconnected') {
    return (
      <div className="device-panel">
        <div className="dev-hero">
          <div className="dev-hero-icon"><Cpu size={26} /></div>
          <div className="dev-hero-title">未连接设备</div>
          <div className="dev-hero-desc">
            没有开发板？直接使用内置模拟器即可完整体验连接、运行脚本、REPL 交互与设备文件管理。
          </div>
          <div className="dev-connect-btns">
            <button className="btn primary block" onClick={onConnectSim}><Cpu size={14} /> 连接内置模拟器</button>
            <button className="btn block" onClick={onConnectSerial}><Usb size={14} /> 连接串口设备…</button>
          </div>
          {st.lastError && <div className="dev-last-err">上次连接失败：{st.lastError}</div>}
        </div>
        <div className="dev-tips">
          <div className="dev-tip"><span className="dot" /> 模拟器基于真实 MicroPython 协议实现，支持 Raw REPL 与 Raw-Paste</div>
          <div className="dev-tip"><span className="dot" /> 串口连接使用 Web Serial，支持 ESP32 / ESP8266 / RP2040 等</div>
          <div className="dev-tip"><span className="dot" /> 固件烧录与 mip 包安装位于下方工具区</div>
        </div>
        <div className="dev-footer-tools">
          <button className="btn sm ghost" onClick={onOpenMip}><Package size={13} /> 安装 mip 包</button>
          <button className="btn sm ghost" onClick={onOpenFlash}><Flame size={13} /> 固件烧录</button>
          <button className="btn sm ghost" onClick={onResetSim}><RotateCcw size={13} /> 重置模拟器</button>
        </div>
      </div>
    );
  }

  if (st.status === 'connecting') {
    return (
      <div className="device-panel">
        <div className="dev-connecting">
          <div className="dev-hero-icon connecting"><Loader2 size={24} className="spin" /></div>
          <div className="dev-hero-title">正在连接{st.transportKind === 'sim' ? '内置模拟器' : '串口设备'}</div>
          <div className="dev-conn-step">{st.connectStep || '准备连接'} <span className="accent">{st.connectPercent || 0}%</span></div>
          <ProgressBar percent={st.connectPercent} className="dev-conn-bar" />
          <div className="dev-conn-detail">{connectDetail || '…'}</div>
          <div className="dev-conn-steps">
            {['打开连接通道', '进入原始 REPL', '读取设备信息', '读取设备文件', '进入交互模式'].map((s, i) => (
              <div className={`dcs ${st.connectPercent >= [20, 40, 60, 80, 92][i] ? 'done' : ''} ${st.connectStep === s ? 'active' : ''}`} key={s}>
                <span className="dcs-dot" />{s}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const info = st.info || {};
  const fsUsed = info.fsSize && info.fsFree != null ? Math.max(0, info.fsSize - info.fsFree) : null;
  const fsPct = fsUsed != null && info.fsSize ? Math.round((fsUsed / info.fsSize) * 100) : null;
  const fileCount = files.filter((f) => !f.isDir).length;

  return (
    <div className="device-panel">
      <div className="dev-card">
        <div className="dev-card-head">
          <span className="dev-dot" />
          <span className="dev-name">{st.label || (st.transportKind === 'sim' ? '内置模拟器' : '串口设备')}</span>
          <span className="chip green">已连接</span>
          {st.rawPaste && <span className="chip accent" title="设备支持 Raw-Paste 高速传输">Raw-Paste</span>}
          <span className="grow" />
          <button className="icon-btn sm" title="刷新设备信息与文件" onClick={onRefresh} disabled={st.busy}><RefreshCw size={14} className={st.busy ? 'spin' : ''} /></button>
        </div>
        <div className="dev-info">
          <InfoRow label="固件" value={info.version ? `MicroPython ${info.version}` : (info.impl || '未知')} />
          <InfoRow label="平台" value={[info.platform, info.machine].filter(Boolean).join(' · ')} mono />
          <InfoRow label="主频" value={info.freq ? `${(info.freq / 1e6).toFixed(0)} MHz` : null} />
          <InfoRow label="可用内存" value={info.memFree != null ? formatBytes(info.memFree) : null} />
          <InfoRow label="Flash" value={info.fsSize ? `${formatBytes(fsUsed)} / ${formatBytes(info.fsSize)}` : null} />
          {fsPct != null && (
            <div className="dev-fs-bar" title={`Flash 使用率 ${fsPct}%`}>
              <ProgressBar percent={fsPct} />
            </div>
          )}
          <InfoRow label="设备 ID" value={info.uid || null} mono />
        </div>
        <div className="dev-actions">
          <button className="btn xs" onClick={onUploadCurrent} disabled={!hasActiveTab || st.busy} title="上传当前编辑的文件到设备根目录"><FileUp size={12} /> 上传当前文件</button>
          <button className="btn xs" onClick={onSyncProject} disabled={!hasProject || st.busy} title="把整个项目同步到设备"><FolderSync size={12} /> 同步项目</button>
          <button className="btn xs" onClick={onBackup} disabled={st.busy} title="备份设备上的全部文件到本地"><HardDriveDownload size={12} /> 备份文件</button>
          <button className="btn xs" onClick={onSoftReset} disabled={st.busy} title="软复位设备（相当于按复位键）"><RotateCcw size={12} /> 软复位</button>
        </div>
      </div>

      <TaskBanner task={tasks.upload} label="上传到设备" onCancel={() => onCancelTask('upload')} />
      <TaskBanner task={tasks.sync} label="同步项目到设备" onCancel={() => onCancelTask('sync')} />
      <TaskBanner task={tasks.backup} label="备份设备文件" onCancel={() => onCancelTask('backup')} />

      <div className="dev-files-head">
        <span className="dfh-title">设备文件 <span className="muted">({fileCount})</span></span>
        <div className="dfh-actions">
          <button className="icon-btn sm" title="刷新文件列表" onClick={onRefresh} disabled={st.busy}><RefreshCw size={13} /></button>
          <button className="icon-btn sm" title="新建设备目录" onClick={onNewFolder} disabled={st.busy}><FolderPlus size={14} /></button>
          <button className="icon-btn sm" title="上传当前文件" onClick={onUploadCurrent} disabled={!hasActiveTab || st.busy}><Upload size={14} /></button>
          <button className="icon-btn sm" title="同步整个项目" onClick={onSyncProject} disabled={!hasProject || st.busy}><FolderSync size={14} /></button>
          <button className="icon-btn sm" title="备份全部文件" onClick={onBackup} disabled={st.busy}><HardDriveDownload size={14} /></button>
        </div>
      </div>

      <div className="dev-files">
        {!files.length && (
          <EmptyState icon={Cpu} title="设备上还没有文件">
            点击右上角的上传按钮，或在编辑器中按 F5 运行脚本。
          </EmptyState>
        )}
        {files.map((f) => (
          <div className={`dev-file-row ${f.isDir ? 'dir' : ''}`} key={f.path} style={{ paddingLeft: 8 + Math.min(f.depth, 6) * 12 }} title={f.path}>
            <span className="df-icon">{f.isDir ? <Folder size={14} /> : (f.name.endsWith('.py') ? <FileCode2 size={14} /> : <File size={14} />)}</span>
            <button className="df-name" onClick={() => (f.isDir ? null : onOpenFile(f))} disabled={f.isDir}>{f.name}</button>
            {!f.isDir && <span className="df-size">{formatBytes(f.size)}</span>}
            {!f.isDir && (
              <span className="df-actions">
                <button className="icon-btn sm" title="在设备上运行" onClick={() => onRunFile(f)}><Play size={12} /></button>
                <button className="icon-btn sm" title="下载并打开" onClick={() => onOpenFile(f)}><Download size={12} /></button>
                <button className="icon-btn sm" title="重命名" onClick={() => onRenameFile(f)}><Pencil size={12} /></button>
                <button className="icon-btn sm danger" title="删除" onClick={() => onDeleteFile(f)}><Trash2 size={12} /></button>
              </span>
            )}
            {f.isDir && (
              <span className="df-actions">
                <button className="icon-btn sm danger" title="删除目录" onClick={() => onDeleteFile(f)}><Trash2 size={12} /></button>
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="dev-footer-tools">
        <button className="btn sm ghost" onClick={onOpenMip} disabled={st.busy}><Package size={13} /> 安装 mip 包</button>
        <button className="btn sm ghost" onClick={onOpenFlash}><Flame size={13} /> 固件烧录</button>
        <button className="btn sm ghost" onClick={onResetSim}><RotateCcw size={13} /> 重置模拟器</button>
        <button className="btn sm ghost danger" onClick={onDisconnect}><Unplug size={13} /> 断开连接</button>
      </div>
    </div>
  );
}
