import React, { useEffect, useMemo, useRef } from 'react';
import { Editor } from '@monaco-editor/react';
import {
  X, FileCode2, FileJson, FileText, File, Cpu, FilePlus2, ChevronRight, Play, Save,
} from '../lib/icons';
import { EDITOR_THEME } from '../monaco';
import { languageOf, fileKind } from '../lib/monacoUtil';
import { relativeTo } from '../lib/format';
import { t } from '../i18n';

function TabIcon({ tab }) {
  if (tab.kind === 'device') return <Cpu size={14} />;
  if (tab.kind === 'untitled') return <FilePlus2 size={14} />;
  const k = fileKind(tab.name);
  if (k === 'py') return <FileCode2 size={14} />;
  if (k === 'json') return <FileJson size={14} />;
  if (k === 'md' || k === 'txt') return <FileText size={14} />;
  return <File size={14} />;
}

export default function EditorArea({
  tabs, activeTab, settings, theme, editorRef, monacoRef, onTabClick, onTabClose, onTabContextMenu,
  onChange, onCursor, onRun, onSave, onReveal, project, outline, cursor, revealReq, emptyState, problems,
}) {
  const tabsRef = useRef(null);
  const onCursorRef = useRef(onCursor);
  onCursorRef.current = onCursor;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    // Monaco 0.52 restores view state asynchronously and rejects with "Canceled" when another
    // model switch supersedes it (the editor wrapper doesn't catch that promise). Swallow it here.
    try {
      const origRestore = editor.restoreViewState.bind(editor);
      editor.restoreViewState = (state) => {
        try {
          const ret = origRestore(state);
          if (ret && typeof ret.catch === 'function') ret.catch(() => {});
          return ret;
        } catch (e) { return undefined; }
      };
    } catch (e) { /* ignore */ }
    editor.onDidChangeCursorPosition((e) => {
      onCursorRef.current({ line: e.position.lineNumber, col: e.position.column });
    });
  };

  useEffect(() => {
    if (!revealReq || !activeTab || revealReq.tabId !== activeTab.id) return undefined;
    const ed = editorRef.current;
    if (!ed) return undefined;
    const line = Math.max(1, revealReq.line || 1);
    const col = Math.max(1, revealReq.column || 1);
    const t = setTimeout(() => {
      try {
        ed.revealLineInCenter(line);
        ed.setPosition({ lineNumber: line, column: col });
        ed.focus();
      } catch (e) { /* ignore */ }
    }, 40);
    return () => clearTimeout(t);
  }, [revealReq, activeTab && activeTab.id]);

  useEffect(() => {
    if (tabsRef.current && activeTab) {
      const el = tabsRef.current.querySelector('.tab.active');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab && activeTab.id, tabs.length]);

  const options = useMemo(() => {
    const perf = !!settings.perfMode;
    const level = Math.max(1, Math.min(10, Number(settings.motion) || (settings.animations === false ? 1 : 7)));
    const motion = !perf && level > 1;
    const silky = level >= 6;
    return {
      inlineSuggest: { enabled: !!settings.aiInlineComplete && settings.aiEnabled !== false },
      smoothScrolling: motion,
      scrollPredominantAxis: false,
      mouseWheelScrollSensitivity: silky ? 1.15 : 1,
      fastScrollSensitivity: 5,
      cursorBlinking: level <= 1 ? 'solid' : (silky ? 'smooth' : 'blink'),
      cursorSmoothCaretAnimation: level <= 1 ? 'off' : (silky ? 'on' : 'explicit'),
      scrollbar: { verticalScrollbarSize: 11, horizontalScrollbarSize: 11, useShadows: false, alwaysConsumeMouseWheel: false },
      stickyScroll: { enabled: !!settings.stickyScroll && !perf, maxLineCount: 5 },
      fontSize: settings.fontSize,
      lineHeight: Math.round(settings.fontSize * 1.68),
      fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
      fontLigatures: !perf,
      tabSize: settings.tabSize,
      insertSpaces: true,
      detectIndentation: false,
      wordWrap: settings.wordWrap ? 'on' : 'off',
      minimap: { enabled: !!settings.minimap && !perf, renderCharacters: false, maxColumn: 90, size: 'proportional' },
      automaticLayout: true,
      scrollBeyondLastLine: false,
      cursorWidth: 2,
      renderLineHighlight: perf ? 'line' : 'all',
      roundedSelection: !perf,
      occurrencesHighlight: !perf,
      bracketPairColorization: { enabled: true, independentColorPoolPerBracketType: !perf },
      guides: { bracketPairs: perf ? false : 'active', indentation: true, highlightActiveIndentation: !perf },
      padding: { top: 10, bottom: 24 },
      suggestOnTriggerCharacters: true,
      quickSuggestions: { other: true, comments: false, strings: false },
      acceptSuggestionOnEnter: 'on',
      tabCompletion: 'on',
      wordBasedSuggestions: 'off',
      suggest: { showWords: false, preview: true, filterGraceful: true, localityBonus: true },
      parameterHints: { enabled: settings.parameterHints, cycle: true },
      fixedOverflowWidgets: true,
      renderWhitespace: 'selection',
      unicodeHighlight: { ambiguousCharacters: false, nonBasicASCII: false },
      stickyTabStops: false,
      overviewRulerBorder: false,
    };
  }, [settings]);

  const symbolAtCursor = useMemo(() => {
    if (!activeTab || !outline || !outline.list) return null;
    let found = null;
    for (const s of outline.list) {
      if (cursor.line >= s.line && cursor.line <= s.endLine) {
        if (!found || s.line >= found.line) found = s;
      }
    }
    return found;
  }, [outline, cursor.line, activeTab && activeTab.id]);

  const crumbs = useMemo(() => {
    if (!activeTab) return [];
    if (activeTab.kind === 'device') return [t('设备'), activeTab.devicePath.replace(/^\//, '')];
    if (activeTab.kind === 'untitled' || !project || !activeTab.path) return [activeTab.name];
    const rel = relativeTo(project.path, activeTab.path);
    return [project.name, ...rel.split('/')];
  }, [activeTab, project]);

  return (
    <div className="editor-area">
      <div className="tabbar">
        <div
          className="tabs-scroll"
          ref={tabsRef}
          onWheel={(e) => { if (tabsRef.current) tabsRef.current.scrollLeft += e.deltaY; }}
        >
          {tabs.map((tab) => {
            const isActive = activeTab && tab.id === activeTab.id;
            const probs = problems[tab.id] && problems[tab.id].errors ? problems[tab.id].errors.length : 0;
            return (
              <div
                key={tab.id}
                className={`tab ${isActive ? 'active' : ''} ${tab.kind === 'device' ? 'device-tab' : ''}`}
                onClick={() => onTabClick(tab.id)}
                onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); onTabClose(tab.id); } }}
                onContextMenu={(e) => onTabContextMenu(e, tab)}
                title={tab.kind === 'device' ? t('设备文件 {path}', { path: tab.devicePath }) : (tab.path || tab.name)}
              >
                <span className="tab-icon"><TabIcon tab={tab} /></span>
                <span className="tab-name">{tab.name}</span>
                {probs > 0 && <span className="tab-prob" title={t('{n} 个问题', { n: probs })} />}
                {tab.dirty ? (
                  <>
                    <span className="tab-dirty-mark"><span className="tab-dot" /></span>
                    <button className="tab-close" title={t('关闭 (Ctrl+W)')} onClick={(e) => { e.stopPropagation(); onTabClose(tab.id); }}><X size={13} /></button>
                  </>
                ) : (
                  <button className="tab-close" title={t('关闭 (Ctrl+W)')} onClick={(e) => { e.stopPropagation(); onTabClose(tab.id); }}><X size={13} /></button>
                )}
              </div>
            );
          })}
        </div>
        <div className="tab-actions">
          <button className="icon-btn sm" title={t('在设备上运行 (F5)')} disabled={!activeTab} onClick={onRun}><Play size={14} /></button>
          <button className="icon-btn sm" title={t('保存 (Ctrl+S)')} disabled={!activeTab || !activeTab.dirty} onClick={onSave}><Save size={14} /></button>
        </div>
      </div>

      {activeTab && (
        <div className="breadcrumbs">
          {crumbs.map((c, i) => (
            <React.Fragment key={`${c}-${i}`}>
              {i > 0 && <span className="sep"><ChevronRight size={12} /></span>}
              <span className={`crumb ${i === crumbs.length - 1 ? 'last' : ''}`}>{c}</span>
            </React.Fragment>
          ))}
          {symbolAtCursor && (
            <>
              <span className="sep"><ChevronRight size={12} /></span>
              <span className="crumb symbol" onClick={() => onReveal && onReveal(symbolAtCursor.line, 1)} title={t('点击跳转到该符号')}>
                {t(symbolAtCursor.kind === 'class' ? '类' : symbolAtCursor.kind === 'var' ? '变量' : '函数')} {symbolAtCursor.name}
              </span>
            </>
          )}
          <span className="grow" />
          {activeTab.kind === 'device' && <span className="chip accent"><Cpu size={11} /> {t('设备文件 · 保存时写回设备')}</span>}
          {activeTab.eol === 'CRLF' && <span className="chip">CRLF</span>}
        </div>
      )}

      <div className="editor-host">
        {activeTab ? (
          <Editor
            path={activeTab.modelPath}
            language={languageOf(activeTab.name)}
            value={activeTab.content}
            theme={EDITOR_THEME[theme] || EDITOR_THEME.dark}
            onChange={(v) => onChangeRef.current(activeTab.id, v == null ? '' : v)}
            onMount={handleMount}
            options={options}
            loading={<div className="editor-loading"><span className="spinner" /> {t('正在加载编辑器内核…')}</div>}
          />
        ) : emptyState}
      </div>
    </div>
  );
}
