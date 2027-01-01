import React, { useMemo, useState } from 'react';
import { Search, Copy, CornerDownRight, ChevronDown, ChevronRight, LayoutGrid } from '../lib/icons';
import { SNIPPETS, SNIPPET_CATEGORIES } from '../data/snippets';
import { EmptyState } from './ui';
import { t } from '../i18n';

export default function SnippetsPanel({ onInsert, onCopy }) {
  const [cat, setCat] = useState('全部');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SNIPPETS.filter((s) => {
      if (cat !== '全部' && s.category !== cat) return false;
      if (!q) return true;
      return `${s.title} ${s.desc} ${(s.tags || []).join(' ')} ${s.code}`.toLowerCase().includes(q);
    });
  }, [cat, query]);

  return (
    <div className="snippets-panel">
      <div className="snip-top">
        <div className="search-input-wrap">
          <Search size={13} />
          <input
            className="search-input"
            placeholder={t('搜索片段（如 pwm、i2c、wifi）')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            spellCheck={false}
          />
        </div>
        <div className="snip-cats">
          {SNIPPET_CATEGORIES.map((c) => (
            <button key={c} className={`snip-cat ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c === '全部' ? t('全部') : c}</button>
          ))}
        </div>
      </div>
      <div className="snip-list">
        {!list.length && <EmptyState icon={LayoutGrid} title={t('没有匹配的代码片段')}>{t('试试其他关键词或分类。')}</EmptyState>}
        {list.map((s) => {
          const open = openId === s.id;
          return (
            <div className={`snip-card ${open ? 'open' : ''}`} key={s.id}>
              <div className="snip-head" onClick={() => setOpenId(open ? null : s.id)}>
                {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <div className="snip-titles">
                  <div className="snip-title">{s.title}</div>
                  <div className="snip-desc">{s.desc}</div>
                </div>
                <span className="chip accent">{s.category}</span>
              </div>
              {open && (
                <div className="snip-body">
                  <pre className="snip-code">{s.code}</pre>
                  <div className="snip-tags">{s.tags.map((t) => <span className="tag" key={t}>#{t}</span>)}</div>
                </div>
              )}
              <div className="snip-actions">
                <button className="btn xs primary" onClick={() => onInsert(s.code, s.title)} title={t('插入到当前编辑器光标处')}><CornerDownRight size={12} /> {t('插入')}</button>
                <button className="btn xs" onClick={() => onCopy(s.code)} title={t('复制代码到剪贴板')}><Copy size={12} /> {t('复制')}</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
