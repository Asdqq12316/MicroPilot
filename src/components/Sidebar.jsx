import React from 'react';
import { t } from '../i18n';

export default function Sidebar({ title, width, visible, actions, onResizeStart, children }) {
  if (!visible) return null;
  return (
    <aside className="sidebar" style={{ width }}>
      <div className="side-header">
        <span className="side-title">{title}</span>
        <div className="side-actions">{actions}</div>
      </div>
      <div className="side-body">{children}</div>
      <div className="resizer-v" onMouseDown={onResizeStart} title={t('拖动调整侧栏宽度')} />
    </aside>
  );
}
