import React from 'react';
import {
  Files, Search, Cpu, LayoutGrid, ListTree, Settings, HelpCircle, Terminal,
} from 'lucide-react';

const TOP = [
  { id: 'explorer', label: '资源管理器', icon: Files },
  { id: 'search', label: '全局搜索', icon: Search },
  { id: 'device', label: '设备与模拟器', icon: Cpu },
  { id: 'snippets', label: '代码片段库', icon: LayoutGrid },
  { id: 'outline', label: '大纲', icon: ListTree },
];

export default function ActivityBar({
  activity, sidebarVisible, onSelect, deviceStatus, problemCount, onSettings, onHelp, onTogglePanel, panelVisible,
}) {
  return (
    <aside className="activitybar">
      {TOP.map((it) => {
        const Icon = it.icon;
        const active = activity === it.id && sidebarVisible;
        return (
          <button
            key={it.id}
            className={`activity-btn ${active ? 'active' : ''}`}
            title={it.label}
            onClick={() => onSelect(it.id)}
          >
            <Icon size={20} strokeWidth={1.8} />
            {it.id === 'device' && deviceStatus === 'connected' && <span className="ab-dot" />}
            {it.id === 'device' && deviceStatus === 'connecting' && <span className="ab-dot connecting" />}
            {it.id === 'explorer' && problemCount > 0 && <span className="ab-count">{problemCount > 99 ? '99+' : problemCount}</span>}
          </button>
        );
      })}
      <div className="activity-spacer" />
      <button className={`activity-btn ${panelVisible ? 'active-soft' : ''}`} title="切换底部面板 (Ctrl+`)" onClick={onTogglePanel}>
        <Terminal size={19} strokeWidth={1.8} />
      </button>
      <button className="activity-btn" title="设置 (Ctrl+,)" onClick={onSettings}>
        <Settings size={19} strokeWidth={1.8} />
      </button>
      <button className="activity-btn" title="帮助与功能清单" onClick={onHelp}>
        <HelpCircle size={19} strokeWidth={1.8} />
      </button>
    </aside>
  );
}
