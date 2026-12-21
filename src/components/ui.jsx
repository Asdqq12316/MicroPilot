import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="7" y="7" width="50" height="50" rx="7" fill="currentColor" fillOpacity="0.14" />
      <rect x="7" y="7" width="50" height="50" rx="7" stroke="currentColor" strokeWidth="3" />
      <path d="M25 22l-9 10 9 10M39 22l9 10-9 10" stroke="currentColor" strokeWidth="4" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M34 19l-4 26" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
    </svg>
  );
}

export function Modal({ title, icon: Icon, danger, size = 'md', onClose, children, footer, closeDisabled, headExtra, bodyClass }) {
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape' && !closeDisabled && onClose) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, closeDisabled]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !closeDisabled && onClose) onClose(); }}
    >
      <div className={`modal ${size}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          {Icon && <div className={`mh-icon ${danger ? 'danger' : ''}`}><Icon size={16} /></div>}
          <div className="modal-title">{title}</div>
          {headExtra}
          {onClose && (
            <button className="modal-close" onClick={onClose} disabled={closeDisabled} title="关闭 (Esc)">
              <X size={16} />
            </button>
          )}
        </div>
        <div className={`modal-body ${bodyClass || ''}`}>{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ percent, indeterminate, className = '' }) {
  const ind = indeterminate || percent == null;
  return (
    <div className={`progress-track ${className}`}>
      <div
        className={`progress-fill ${ind ? 'indeterminate' : ''}`}
        style={ind ? undefined : { width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
}

export function Highlight({ text, indices }) {
  if (!indices || !indices.length) return <>{text}</>;
  const set = new Set(indices);
  const out = [];
  let buf = '';
  let bufHit = false;
  const flush = (key) => {
    if (!buf) return;
    out.push(bufHit ? <mark key={key}>{buf}</mark> : <React.Fragment key={key}>{buf}</React.Fragment>);
    buf = '';
  };
  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i);
    if (hit !== bufHit) { flush(i); bufHit = hit; }
    buf += text[i];
  }
  flush('end');
  return <>{out}</>;
}

export function EmptyState({ icon: Icon, title, children, actions }) {
  return (
    <div className="empty-state">
      {Icon && <div className="es-icon"><Icon size={19} /></div>}
      {title && <div className="es-title">{title}</div>}
      {children && <div>{children}</div>}
      {actions && <div className="es-actions">{actions}</div>}
    </div>
  );
}

export function Kbd({ children }) {
  return <kbd>{children}</kbd>;
}
