// MicroPilot 插件 UI 组件库（2.2）
// 插件通过 micropilot.ui.kit 直接使用一套与宿主风格一致的组件，无需自带 CSS 或打包 React。
// 所有组件都是普通的 React 函数组件，样式类统一为 .pk-*，会跟随主题、强调色与界面缩放。
import React, { useEffect, useState } from 'react';
import {
  Files, Folder, FolderOpen, FileText, FileCode2, Cpu, Settings, Search, Play, Square, Save, Plus, X,
  RefreshCw, Trash2, Puzzle, Monitor, HardDrive, Download, Upload, Info, Check, AlertTriangle,
  ChevronRight, ChevronDown, Terminal, Clock, List as ListIcon, BookOpen, Package, Wrench, Link2, Eye, Copy,
  Pencil, FilePlus2, FolderPlus, Usb,
} from './icons';

const h = React.createElement;

const ICONS = {
  files: Files, folder: Folder, folderOpen: FolderOpen, file: FileText, code: FileCode2, cpu: Cpu,
  settings: Settings, search: Search, play: Play, stop: Square, save: Save, plus: Plus, close: X,
  refresh: RefreshCw, trash: Trash2, puzzle: Puzzle, monitor: Monitor, drive: HardDrive, download: Download,
  upload: Upload, info: Info, check: Check, warning: AlertTriangle, chevronRight: ChevronRight,
  chevronDown: ChevronDown, terminal: Terminal, clock: Clock, list: ListIcon, book: BookOpen, package: Package,
  wrench: Wrench, link: Link2, eye: Eye, copy: Copy, pencil: Pencil, filePlus: FilePlus2, folderPlus: FolderPlus, usb: Usb,
};

export function Glyph({ name, size = 14, ...rest }) {
  const C = (typeof name === 'function' ? name : ICONS[String(name || '')]) || Puzzle;
  return h(C, { size, strokeWidth: 1.8, ...rest });
}

function cx(...parts) { return parts.filter(Boolean).join(' '); }
function renderIcon(icon, size = 14) {
  if (!icon) return null;
  if (typeof icon === 'string') return h(Glyph, { name: icon, size });
  if (typeof icon === 'function' || (icon && icon.$$typeof)) return h(icon, { size });
  return icon;
}

export function Button({ variant = 'default', size = 'sm', icon, children, className, type, ...rest }) {
  const v = variant && variant !== 'default' ? variant : '';
  return h('button', { type: type || 'button', className: cx('btn', v, size, className), ...rest },
    renderIcon(icon, 13), children == null ? null : h('span', null, children));
}

export function IconButton({ title, icon, children, className, size = 'sm', ...rest }) {
  return h('button', { type: 'button', title, className: cx('icon-btn', size, className), ...rest },
    renderIcon(icon, 13) || children);
}

export function Input({ mono, className, ...rest }) {
  return h('input', { className: cx('input', mono ? 'mono' : '', className), spellCheck: false, ...rest });
}

export function Textarea({ mono, className, style, rows, ...rest }) {
  return h('textarea', {
    className: cx('input', mono ? 'mono' : '', className), rows: rows || 4, spellCheck: false,
    style: { height: 'auto', minHeight: 72, padding: '6px 8px', resize: 'vertical', lineHeight: 1.55, ...(style || {}) },
    ...rest,
  });
}

export function Select({ options = [], className, ...rest }) {
  return h('select', { className: cx('select', className), ...rest },
    options.map((o) => {
      const val = typeof o === 'object' && o !== null ? o.value : o;
      const label = typeof o === 'object' && o !== null ? (o.label == null ? o.value : o.label) : o;
      return h('option', { key: String(val), value: val }, label);
    }));
}

export function Checkbox({ label, checked, onChange, disabled, className, ...rest }) {
  return h('label', { className: cx('pk-check', className) },
    h('input', {
      type: 'checkbox', checked: !!checked, disabled,
      onChange: (e) => { if (onChange) onChange(e.target.checked, e); },
      ...rest,
    }),
    label != null ? h('span', null, label) : null);
}

export function Field({ label, hint, children, className }) {
  return h('div', { className: cx('pk-field', className) },
    label != null ? h('label', null, label) : null,
    children,
    hint ? h('div', { className: 'pk-muted' }, hint) : null);
}

export function Form({ children, onSubmit, className, ...rest }) {
  return h('form', {
    className: cx('pk-form', className),
    onSubmit: (e) => { if (onSubmit) { e.preventDefault(); onSubmit(e); } },
    ...rest,
  }, children);
}

export function Panel({ title, subtitle, actions, children, className, ...rest }) {
  return h('div', { className: cx('pk-panel', className), ...rest },
    (title || subtitle || actions) ? h('div', { className: 'pk-panel-head' },
      title != null ? h('b', null, title) : null,
      subtitle ? h('small', null, subtitle) : null,
      h('span', { className: 'grow' }),
      actions || null) : null,
    h('div', { className: 'pk-panel-body' }, children));
}

export function Section({ title, children, className }) {
  return h('div', { className: cx('pk-section', className) },
    title != null ? h('div', { className: 'pk-section-title' }, title) : null,
    children);
}

export function Text({ muted, children, className }) {
  return h('div', { className: cx(muted ? 'pk-muted' : 'pk-text', className) }, children);
}

export function Title({ children, className }) {
  return h('div', { className: cx('pk-title', className) }, children);
}

export function Toolbar({ children, className }) {
  return h('div', { className: cx('pk-toolbar', className) }, children);
}

export function Badge({ color, children }) {
  return h('span', { className: cx('pk-badge', color || '') }, children);
}

export function Empty({ children }) {
  return h('div', { className: 'pk-empty' }, children == null ? '暂无内容' : children);
}

export function Spinner({ size = 14 }) {
  return h('span', { className: 'spinner', style: { width: size, height: size } });
}

export function KV({ items = [] }) {
  return h('div', { className: 'pk-kv' },
    items.map((it, i) => h('div', { className: 'pk-kv-row', key: it.key || it.k || i },
      h('span', { className: 'pk-kv-k' }, it.k != null ? it.k : it.label),
      h('span', { className: 'pk-kv-v' }, it.v != null ? it.v : it.value))));
}

export function List({ items = [], empty, className }) {
  if (!items.length) return h(Empty, null, empty == null ? '暂无内容' : empty);
  return h('div', { className: cx('pk-list', className) },
    items.map((it, i) => {
      const key = it.id != null ? it.id : (it.key != null ? it.key : i);
      const clickable = !!it.onClick;
      return h('div', {
        key,
        className: cx('pk-list-item', clickable ? 'clickable' : '', it.selected ? 'selected' : ''),
        onClick: it.onClick || undefined,
        title: it.title || undefined,
      },
        it.icon ? h('span', { className: 'pk-list-icon' }, renderIcon(it.icon, 14)) : null,
        h('span', { className: 'pk-list-main' },
          h('span', { className: 'pk-list-title' }, it.title),
          it.subtitle ? h('span', { className: 'pk-list-sub' }, it.subtitle) : null),
        it.actions ? h('span', { className: 'pk-list-actions', onClick: (e) => e.stopPropagation() }, it.actions) : null);
    }));
}

export function Table({ columns = [], rows = [], empty, className }) {
  if (!rows.length) return h(Empty, null, empty == null ? '暂无数据' : empty);
  return h('div', { className: cx('pk-table-wrap', className) },
    h('table', { className: 'pk-table' },
      h('thead', null, h('tr', null, columns.map((c) => h('th', { key: c.key, style: c.width ? { width: c.width } : undefined }, c.title)))),
      h('tbody', null, rows.map((row, ri) => h('tr', { key: row.id != null ? row.id : ri },
        columns.map((c) => h('td', { key: c.key, className: c.mono ? 'mono' : '' },
          c.render ? c.render(row) : row[c.key])))))));
}

export function Tabs({ tabs = [], active, onChange, className }) {
  const [inner, setInner] = useState(tabs[0] ? tabs[0].id : '');
  const current = active != null ? active : inner;
  const pick = (id) => {
    if (active == null) setInner(id);
    if (onChange) onChange(id);
  };
  const tab = tabs.find((t) => t.id === current) || tabs[0];
  return h('div', { className: cx('pk-tabs', className) },
    h('div', { className: 'pk-tabbar' },
      tabs.map((t) => h('button', {
        key: t.id, type: 'button', className: cx('pk-tab', t.id === current ? 'active' : ''),
        onClick: () => pick(t.id),
      }, t.title))),
    h('div', { className: 'pk-tab-body' }, tab ? (tab.render ? tab.render() : tab.content) : null));
}

export function Dialog({ open = true, title, onClose, children, footer, width }) {
  if (!open) return null;
  return h('div', {
    className: 'pk-dialog-backdrop',
    onMouseDown: (e) => { if (e.target === e.currentTarget && onClose) onClose(); },
  },
    h('div', { className: 'pk-dialog', style: width ? { width } : undefined },
      h('div', { className: 'pk-dialog-head' },
        h('b', null, title || ''),
        onClose ? h(IconButton, { title: '关闭', icon: 'close', onClick: onClose }) : null),
      h('div', { className: 'pk-dialog-body' }, children),
      footer ? h('div', { className: 'pk-dialog-foot' }, footer) : null));
}

export function Menu({ x = 0, y = 0, items = [], onClose }) {
  useEffect(() => {
    const down = () => { if (onClose) onClose(); };
    const key = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [onClose]);
  return h('div', { className: 'pk-menu', style: { left: x, top: y }, onMouseDown: (e) => e.stopPropagation() },
    items.map((it, i) => {
      if (it.sep) return h('div', { className: 'pk-menu-sep', key: `s${i}` });
      return h('button', {
        key: it.id || it.label || i, type: 'button', disabled: it.disabled,
        className: cx('pk-menu-item', it.danger ? 'danger' : ''),
        onClick: () => { if (onClose) onClose(); if (it.onClick) it.onClick(); },
      }, renderIcon(it.icon, 13), h('span', null, it.label));
    }));
}

export class PluginErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    try { console.error('[plugin-ui]', error); } catch (e) { /* ignore */ }
  }
  render() {
    if (this.state.error) {
      return h('div', { className: 'pk-empty' }, '插件界面渲染出错：' + String((this.state.error && this.state.error.message) || this.state.error));
    }
    return this.props.children;
  }
}

export const pluginKit = {
  h, React,
  useState, useEffect, useMemo: React.useMemo, useCallback: React.useCallback, useRef: React.useRef,
  Glyph, Button, IconButton, Input, Textarea, Select, Checkbox, Field, Form, Panel, Section,
  Text, Title, Toolbar, Badge, Empty, Spinner, KV, List, Table, Tabs, Dialog, Menu,
};

export default pluginKit;
