import React, { useEffect } from 'react';
import { X } from '../lib/icons';
import { useAccent } from '../lib/accent';
import logoBlue from '../assets/logo-blue.png';
import logoViolet from '../assets/logo-violet.png';
import logoEmerald from '../assets/logo-emerald.png';
import logoAmber from '../assets/logo-amber.png';
import { t } from '../i18n';

const LOGOS = { blue: logoBlue, violet: logoViolet, emerald: logoEmerald, amber: logoAmber };

export function Logo({ size = 24, className = '' }) {
  const accent = useAccent();
  return (
    <img
      className={className ? `app-logo ${className}` : 'app-logo'}
      src={LOGOS[accent] || logoBlue}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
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
            <button className="modal-close" onClick={onClose} disabled={closeDisabled} title={t('关闭 (Esc)')}>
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
