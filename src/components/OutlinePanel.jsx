import React from 'react';
import { Code2, Box, ListTree, Variable } from '../lib/icons';
import { EmptyState } from './ui';
import { t } from '../i18n';

function Tree({ nodes, depth, onReveal }) {
  return nodes.map((n) => (
    <React.Fragment key={`${n.line}-${n.name}`}>
      <button
        className="outline-row"
        style={{ paddingLeft: 10 + depth * 14 }}
        onClick={() => onReveal(n.line, 1)}
        title={t('第 {line} 行', { line: n.line }) + ` · ${t(n.kind === 'class' ? '类' : n.kind === 'var' ? '变量' : '函数')} ${n.name}${n.detail || ''}`}
      >
        {n.kind === 'class' ? <Box size={13} className="ol-icon class" /> : n.kind === 'var' ? <Variable size={13} className="ol-icon var" /> : <Code2 size={13} className="ol-icon fn" />}
        <span className="ol-name">{n.name}</span>
        {n.kind === 'function' && n.params != null && <span className="ol-params">({n.params})</span>}
        <span className="ol-line">{n.line}</span>
      </button>
      {n.children && n.children.length > 0 && <Tree nodes={n.children} depth={depth + 1} onReveal={onReveal} />}
    </React.Fragment>
  ));
}

export default function OutlinePanel({ outline, hasActive, onReveal }) {
  if (!hasActive) {
    return (
      <div className="side-pad">
        <EmptyState icon={ListTree} title={t('没有活动编辑器')}>
          打开一个 Python 文件后，这里会列出其中的函数与类。
        </EmptyState>
      </div>
    );
  }
  if (!outline || !outline.roots.length) {
    return (
      <div className="side-pad">
        <EmptyState icon={ListTree} title={t('当前文件没有符号')}>
          在文件中定义函数（def）或类（class）后，大纲会实时更新。
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="outline-panel">
      <div className="side-hint">共 {outline.list.length} 个符号 · 点击跳转</div>
      <Tree nodes={outline.roots} depth={0} onReveal={onReveal} />
    </div>
  );
}
