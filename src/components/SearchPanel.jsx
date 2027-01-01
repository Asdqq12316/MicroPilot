import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, CaseSensitive, WholeWord, Regex, ChevronDown, ChevronRight, Loader2, FolderSearch, FileText,
} from '../lib/icons';
import { EmptyState } from './ui';
import { t } from '../i18n';

export default function SearchPanel({ project, onOpenResult }) {
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [regex, setRegex] = useState(false);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const seqRef = useRef(0);
  const inputRef = useRef(null);

  const runSearch = async (q, opts) => {
    if (!project) return;
    if (!q.trim()) { setRes(null); setBusy(false); return; }
    const seq = ++seqRef.current;
    setBusy(true);
    try {
      const r = await window.api.fs.search({ root: project.path, query: q, ...opts });
      if (seq === seqRef.current) setRes(r);
    } catch (e) {
      if (seq === seqRef.current) setRes({ error: e.message, results: [], filesScanned: 0, elapsed: 0 });
    } finally {
      if (seq === seqRef.current) setBusy(false);
    }
  };

  useEffect(() => {
    if (!project) { setRes(null); return undefined; }
    if (!query.trim()) { setRes(null); return undefined; }
    const t = setTimeout(() => runSearch(query, { caseSensitive, wholeWord, regex }), 380);
    return () => clearTimeout(t);
  }, [query, caseSensitive, wholeWord, regex, project && project.path]);

  const groups = useMemo(() => {
    if (!res || !res.results) return [];
    const map = new Map();
    for (const r of res.results) {
      if (!map.has(r.file)) map.set(r.file, { file: r.file, relPath: r.relPath, items: [] });
      map.get(r.file).items.push(r);
    }
    return [...map.values()];
  }, [res]);

  if (!project) {
    return (
      <div className="side-pad">
        <EmptyState icon={FolderSearch} title={t('打开项目后即可搜索')}>
          支持大小写敏感、全词匹配与正则表达式，结果按文件分组展示，点击即可跳转到对应位置。
        </EmptyState>
      </div>
    );
  }

  const total = res && res.results ? res.results.length : 0;

  return (
    <div className="search-panel">
      <div className="search-box">
        <div className="search-input-wrap">
          <Search size={13} />
          <input
            ref={inputRef}
            className="search-input"
            placeholder={t('在项目中搜索…')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') runSearch(query, { caseSensitive, wholeWord, regex }); }}
            spellCheck={false}
          />
          {busy && <Loader2 size={13} className="spin" />}
        </div>
        <div className="search-opts">
          <button className={`icon-btn sm ${caseSensitive ? 'active' : ''}`} title={t('区分大小写')} onClick={() => setCaseSensitive((v) => !v)}><CaseSensitive size={14} /></button>
          <button className={`icon-btn sm ${wholeWord ? 'active' : ''}`} title={t('全词匹配')} onClick={() => setWholeWord((v) => !v)}><WholeWord size={14} /></button>
          <button className={`icon-btn sm ${regex ? 'active' : ''}`} title={t('使用正则表达式')} onClick={() => setRegex((v) => !v)}><Regex size={14} /></button>
          <span className="grow" />
          <span className="search-sum">
            {res && !res.error ? `${total} 个结果 · 扫描 ${res.filesScanned} 个文件 · ${res.elapsed} ms` : ''}
          </span>
        </div>
      </div>

      {res && res.error && <div className="search-error">{res.error}</div>}

      <div className="search-results">
        {!res && !busy && (
          <div className="side-hint">{t('输入关键词后自动搜索项目内的文本文件。')}</div>
        )}
        {res && !res.error && total === 0 && !busy && (
          <EmptyState icon={Search} title={t('没有找到匹配项')}>{t('换个关键词，或调整大小写 / 全词 / 正则选项。')}</EmptyState>
        )}
        {groups.map((g) => {
          const isCollapsed = collapsed.has(g.file);
          return (
            <div className="sr-group" key={g.file}>
              <button
                className="sr-file"
                title={g.file}
                onClick={() => setCollapsed((prev) => { const n = new Set(prev); if (n.has(g.file)) n.delete(g.file); else n.add(g.file); return n; })}
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                <FileText size={13} className="sr-file-icon" />
                <span className="sr-file-name">{g.relPath}</span>
                <span className="sr-count">{g.items.length}</span>
              </button>
              {!isCollapsed && g.items.map((r, idx) => {
                const before = r.text.slice(0, r.matchStart);
                const mid = r.text.slice(r.matchStart, r.matchStart + r.matchLen);
                const after = r.text.slice(r.matchStart + r.matchLen);
                return (
                  <button key={idx} className="sr-row" onClick={() => onOpenResult(r.file, r.line, r.column)} title={`${r.relPath}:${r.line}:${r.column}`}>
                    <span className="sr-line">{r.line}</span>
                    <span className="sr-text">{before}<mark>{mid}</mark>{after}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
        {res && res.truncated && <div className="side-hint">结果过多，仅显示前 {total} 条，请缩小搜索范围。</div>}
      </div>
    </div>
  );
}
