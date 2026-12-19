import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';

export function Logo({ size = 24 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`lg-${id}`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22d3ee" /><stop offset=".5" stopColor="#3b82f6" /><stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id={`lg2-${id}`} x1="18" y1="16" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0a0e17" /><stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <rect x="10" y="10" width="44" height="44" rx="12" fill={`url(#lg-${id})`} />
      <rect x="16" y="16" width="32" height="32" rx="8" fill={`url(#lg2-${id})`} />
      <path d="M24 23l-8 9 8 9M40 23l8 9-8 9" stroke="#e0f2fe" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M35 21l-6 22" stroke="#67e8f9" strokeWidth="3.2" strokeLinecap="round" />
      <g stroke={`url(#lg-${id})`} strokeWidth="3" strokeLinecap="round">
        <path d="M22 5v5M32 5v5M42 5v5M22 54v5M32 54v5M42 54v5M5 22h5M5 32h5M5 42h5M54 22h5M54 32h5M54 42h5" />
      </g>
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
