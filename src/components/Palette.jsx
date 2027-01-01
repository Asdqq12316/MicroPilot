import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft, ArrowUp, ArrowDown, Command, FileText, Code2, Box } from '../lib/icons';
import { filterByFuzzy } from '../lib/fuzzy';
import { Highlight } from './ui';
import { t } from '../i18n';

const MODE_LABEL = { commands: '命令', files: '文件', symbols: '符号' };
const MODE_PLACEHOLDER = {
  commands: '输入命令名称，例如：运行、保存、主题、同步…',
  files: '输入文件名或路径进行搜索…',
  symbols: '输入函数或类名跳转…',
};

export default function Palette({ mode = 'commands', items, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const filtered = useMemo(
    () => filterByFuzzy(items, query, (it) => `${it.title} ${it.subtitle || ''}`),
    [items, query],
  );

  useEffect(() => { setIdx(0); }, [query]);
  useEffect(() => {
    const el = listRef.current && listRef.current.querySelector('.palette-item.active');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [idx]);
  useEffect(() => { if (inputRef.current) inputRef.current.focus(); }, []);

  const choose = (entry) => {
    if (!entry) return;
    onPick(entry.item);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(filtered[idx]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  };

  return (
    <div className="palette-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={15} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t(MODE_PLACEHOLDER[mode] || '输入关键词…')}
            spellCheck={false}
          />
          <span className="palette-mode">{t(MODE_LABEL[mode] || '搜索')}</span>
        </div>
        <div className="palette-list" ref={listRef}>
          {!filtered.length && <div className="palette-empty">{t('没有找到匹配项')}</div>}
          {filtered.map((entry, i) => {
            const it = entry.item;
            const Icon = it.icon || (mode === 'files' ? FileText : mode === 'symbols' ? Code2 : Command);
            const titleIndices = (entry.indices || []).filter((n) => n < it.title.length);
            return (
              <div
                key={it.id}
                className={`palette-item ${i === idx ? 'active' : ''}`}
                onMouseEnter={() => setIdx(i)}
                onClick={() => choose(entry)}
              >
                <span className="pi-icon"><Icon size={15} /></span>
                <span className="pi-title"><Highlight text={it.title} indices={titleIndices} /></span>
                {it.subtitle && <span className="pi-sub">{it.subtitle}</span>}
                {it.category && <span className="pi-cat">{it.category}</span>}
                {it.shortcut && <span className="pi-shortcut">{it.shortcut}</span>}
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span><ArrowUp size={11} /><ArrowDown size={11} /> {t('选择')}</span>
          <span><CornerDownLeft size={11} /> {t('确认')}</span>
          <span>Esc {t('关闭')}</span>
          <span style={{ marginLeft: 'auto' }}>{t('{n} 项', { n: filtered.length })}</span>
        </div>
      </div>
    </div>
  );
}
