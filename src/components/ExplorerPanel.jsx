import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight, ChevronDown, Folder, FolderOpen, FileCode2, FileJson, FileText, File, FolderPlus, FilePlus2,
} from '../lib/icons';
import { fileKind } from '../lib/monacoUtil';
import { EmptyState } from './ui';
import { t } from '../i18n';

// Directories between the project root and a file path (used to reveal the active file in the tree).
function ancestorDirs(root, filePath) {
  if (!root || !filePath) return [];
  const rootN = String(root).replace(/\\/g, '/').replace(/\/+$/, '');
  const fileN = String(filePath).replace(/\\/g, '/');
  if (!fileN.toLowerCase().startsWith(rootN.toLowerCase() + '/')) return [];
  const rel = fileN.slice(rootN.length + 1);
  const segs = rel.split('/').slice(0, -1).filter(Boolean);
  const sep = String(root).includes('\\') ? '\\' : '/';
  const out = [];
  let cur = String(root).replace(/[\\/]+$/, '');
  for (const s of segs) { cur = cur + sep + s; out.push(cur); }
  return out;
}

function NodeIcon({ entry, expanded }) {
  if (entry.isDir) {
    return <span className="tree-icon dir">{expanded ? <FolderOpen size={15} /> : <Folder size={15} />}</span>;
  }
  const k = fileKind(entry.name);
  if (k === 'py') return <span className="tree-icon k-py"><FileCode2 size={15} /></span>;
  if (k === 'json') return <span className="tree-icon k-json"><FileJson size={15} /></span>;
  if (k === 'md' || k === 'txt') return <span className="tree-icon k-md"><FileText size={15} /></span>;
  return <span className="tree-icon"><File size={15} /></span>;
}

export default function ExplorerPanel({ project, refreshToken, activePath, onOpenFile, onNodeContext, onEmptyAction }) {
  const [childrenMap, setChildrenMap] = useState({});
  const [expanded, setExpanded] = useState(() => new Set());
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const [loading, setLoading] = useState(() => new Set());
  const root = project ? project.path : null;
  const ancestors = useMemo(() => ancestorDirs(root, activePath), [root, activePath]);
  const ancestorsRef = useRef(ancestors);
  ancestorsRef.current = ancestors;
  const ancestorsKey = ancestors.join('|');

  useEffect(() => {
    setExpanded(new Set());
    expandedRef.current = new Set();
    setChildrenMap({});
    setLoading(new Set());
  }, [root]);

  // Expand the folders leading to the active file so newly created/opened files are always visible.
  useEffect(() => {
    if (!ancestors.length) return;
    setExpanded((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const d of ancestors) { if (!next.has(d)) { next.add(d); changed = true; } }
      return changed ? next : prev;
    });
  }, [ancestorsKey]);

  useEffect(() => {
    if (!root) return undefined;
    let alive = true;
    (async () => {
      const map = {};
      const dirs = new Set([root, ...expandedRef.current, ...ancestorsRef.current]);
      for (const dir of dirs) {
        try { map[dir] = await window.api.fs.listDir(dir); } catch (e) { map[dir] = []; }
      }
      if (alive) setChildrenMap(map);
    })();
    return () => { alive = false; };
  }, [root, refreshToken, ancestorsKey]);

  const loadDir = async (dir) => {
    setLoading((prev) => new Set(prev).add(dir));
    try {
      const entries = await window.api.fs.listDir(dir);
      setChildrenMap((m) => ({ ...m, [dir]: entries }));
    } catch (e) {
      setChildrenMap((m) => ({ ...m, [dir]: [] }));
    } finally {
      setLoading((prev) => { const n = new Set(prev); n.delete(dir); return n; });
    }
  };

  const toggle = (dir) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(dir)) next.delete(dir);
      else {
        next.add(dir);
        if (!childrenMap[dir]) loadDir(dir);
      }
      return next;
    });
  };

  if (!project) {
    return (
      <div className="side-pad">
        <EmptyState
          icon={FolderOpen}
          title={t('尚未打开项目')}
          actions={(
            <div className="es-btn-col">
              <button className="btn primary sm" onClick={() => onEmptyAction('open')}><FolderOpen size={13} /> {t('打开项目文件夹')}</button>
              <button className="btn sm" onClick={() => onEmptyAction('new')}><FolderPlus size={13} /> {t('新建项目')}</button>
            </div>
          )}
        >
          打开任意文件夹即可作为项目开始开发，或使用模板快速创建一个 MicroPython 项目。
        </EmptyState>
      </div>
    );
  }

  const renderDir = (dir, depth) => {
    const entries = childrenMap[dir];
    if (!entries) {
      return loading.has(dir) ? <div className="tree-hint" style={{ paddingLeft: 22 + depth * 13 }}>{t('加载中…')}</div> : null;
    }
    if (!entries.length) {
      return <div className="tree-hint" style={{ paddingLeft: 22 + depth * 13 }}>{t('（空文件夹）')}</div>;
    }
    return entries.map((ent) => {
      const isExp = ent.isDir && expanded.has(ent.path);
      return (
        <React.Fragment key={ent.path}>
          <div
            className={`tree-row ${activePath === ent.path ? 'active' : ''} ${ent.hidden ? 'dim' : ''}`}
            style={{ paddingLeft: 8 + depth * 13 }}
            title={ent.path}
            onClick={() => (ent.isDir ? toggle(ent.path) : onOpenFile(ent.path))}
            onContextMenu={(e) => onNodeContext(e, ent)}
          >
            <span className="tree-chev">{ent.isDir ? (isExp ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : null}</span>
            <NodeIcon entry={ent} expanded={isExp} />
            <span className="tree-name">{ent.name}</span>
            {!ent.isDir && ent.size > 0 && <span className="tree-size">{ent.size > 1024 ? `${(ent.size / 1024).toFixed(1)}K` : `${ent.size}B`}</span>}
          </div>
          {isExp && renderDir(ent.path, depth + 1)}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="explorer">
      <div className="project-head" title={project.path}>
        <FolderOpen size={14} />
        <span className="ph-name">{project.name}</span>
        <span className="ph-path">{project.path}</span>
      </div>
      <div className="tree" onContextMenu={(e) => { e.preventDefault(); onNodeContext(e, { path: project.path, name: project.name, isDir: true, isRoot: true }); }}>
        {renderDir(root, 0)}
      </div>
    </div>
  );
}
