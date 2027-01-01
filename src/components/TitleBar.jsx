import React, { useEffect, useRef, useState } from 'react';
import { Minus, Square, Copy, X, Search } from '../lib/icons';
import { Logo } from './ui';
import { t } from '../i18n';

export default function TitleBar({ menus, title, onPalette }) {
  const [open, setOpen] = useState(null);
  const [maximized, setMaximized] = useState(false);
  const barRef = useRef(null);

  useEffect(() => {
    let un = null;
    try {
      window.api.window.isMaximized().then((v) => setMaximized(!!v));
      un = window.api.window.onMaximized((v) => setMaximized(!!v));
    } catch (e) { /* ignore */ }
    return () => { if (un) un(); };
  }, []);

  useEffect(() => {
    if (open == null) return;
    const onDown = (e) => { if (barRef.current && !barRef.current.contains(e.target)) setOpen(null); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <header className="titlebar" ref={barRef}>
      <div className="tb-logo">
        <Logo size={20} />
        <span className="name">MicroPilot</span>
      </div>
      <nav className="menubar">
        {menus.map((menu, i) => (
          <div className="menu-wrap" key={menu.label}>
            <button
              className={`menu-trigger ${open === i ? 'open' : ''}`}
              onClick={() => setOpen(open === i ? null : i)}
              onMouseEnter={() => { if (open != null && open !== i) setOpen(i); }}
            >
              {menu.label}
            </button>
            {open === i && (
              <div className="menu-pop">
                {menu.items.map((it, j) => {
                  if (it.sep) return <div className="menu-sep" key={`s${j}`} />;
                  if (it.heading) return <div className="menu-heading" key={`h${j}`}>{it.heading}</div>;
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.label}
                      className={`menu-item ${it.danger ? 'danger' : ''}`}
                      disabled={it.disabled}
                      onClick={() => { setOpen(null); it.onClick && it.onClick(); }}
                    >
                      <span className="mi-icon">{Icon ? <Icon size={14} /> : null}</span>
                      <span className="mi-label">{it.label}</span>
                      {it.shortcut && <span className="mi-shortcut">{it.shortcut}</span>}
                      {it.checked != null && <span className={`mi-check ${it.checked ? 'on' : ''}`} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </nav>
      <div className="tb-center">
        <button className="cmd-trigger" onClick={onPalette} title={t('命令面板 (Ctrl+Shift+P)')}>
          <Search size={13} />
          <span className="ct-text">{title ? t('{name} — 搜索命令、文件与符号', { name: title }) : t('搜索命令、文件与符号')}</span>
          <kbd>Ctrl+Shift+P</kbd>
        </button>
      </div>
      <div className="tb-right">
        <button className="title-btn" onClick={() => window.api.window.minimize()} title={t('最小化')}><Minus size={15} /></button>
        <button className="title-btn" onClick={() => window.api.window.toggleMaximize()} title={maximized ? t('向下还原') : t('最大化')}>
          {maximized ? <Copy size={13} /> : <Square size={13} />}
        </button>
        <button className="title-btn close" onClick={() => window.api.window.close()} title={t('关闭')}><X size={16} /></button>
      </div>
    </header>
  );
}
