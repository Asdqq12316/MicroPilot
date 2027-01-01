import * as monaco from 'monaco-editor';
import { loader } from '@monaco-editor/react';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import {
  MODULES, MODULE_ALIASES, BUILTINS, KEYWORDS, COMPLETION_SNIPPETS,
} from './data/micropython';
import { parseSymbols } from './lib/pythonSymbols';

self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new jsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
    if (label === 'typescript' || label === 'javascript') return new tsWorker();
    return new editorWorker();
  },
};
loader.config({ monaco });

monaco.editor.defineTheme('micropilot-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '5f7188', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'c792ea' },
    { token: 'keyword.control', foreground: 'c792ea' },
    { token: 'string', foreground: 'a5e075' },
    { token: 'string.escape', foreground: 'f78c6c' },
    { token: 'number', foreground: 'f78c6c' },
    { token: 'type.identifier', foreground: 'ffcb6b' },
    { token: 'identifier', foreground: 'dbe6f5' },
    { token: 'delimiter', foreground: '89ddff' },
    { token: 'operator', foreground: '89ddff' },
    { token: 'constant', foreground: 'f78c6c' },
  ],
  colors: {
    'editor.background': '#0b1019',
    'editor.foreground': '#dbe6f5',
    'editorLineNumber.foreground': '#3d4a60',
    'editorLineNumber.activeForeground': '#93c5fd',
    'editor.selectionBackground': '#264f7899',
    'editor.inactiveSelectionBackground': '#264f7855',
    'editor.lineHighlightBackground': '#101a2b',
    'editor.lineHighlightBorder': '#00000000',
    'editorCursor.foreground': '#60a5fa',
    'editorIndentGuide.background1': '#192334',
    'editorIndentGuide.activeBackground1': '#33465f',
    'editorWhitespace.foreground': '#243147',
    'editorBracketHighlight.foreground1': '#60a5fa',
    'editorBracketHighlight.foreground2': '#f472b6',
    'editorBracketHighlight.foreground3': '#fbbf24',
    'editorBracketHighlight.foreground4': '#34d399',
    'editorBracketHighlight.foreground5': '#a78bfa',
    'editorBracketHighlight.foreground6': '#fb7185',
    'editorWidget.background': '#0f1725',
    'editorWidget.border': '#22304a',
    'editorSuggestWidget.background': '#0f1725',
    'editorSuggestWidget.border': '#22304a',
    'editorSuggestWidget.selectedBackground': '#1a2a45',
    'editorSuggestWidget.highlightForeground': '#60a5fa',
    'editorSuggestWidget.focusHighlightForeground': '#93c5fd',
    'editorHoverWidget.background': '#0f1725',
    'editorHoverWidget.border': '#22304a',
    'editorGutter.background': '#0b1019',
    'editorOverviewRuler.border': '#00000000',
    'scrollbarSlider.background': '#33415555',
    'scrollbarSlider.hoverBackground': '#47556988',
    'scrollbarSlider.activeBackground': '#64748baa',
    'editorError.foreground': '#f87171',
    'editorWarning.foreground': '#fbbf24',
    'editorInfo.foreground': '#60a5fa',
    'focusBorder': '#3b82f6',
    'input.background': '#0d1522',
    'input.border': '#22304a',
    'list.hoverBackground': '#152033',
    'list.focusBackground': '#1a2a45',
  },
});

monaco.editor.defineTheme('micropilot-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '94a3b8', fontStyle: 'italic' },
    { token: 'keyword', foreground: '7c3aed' },
    { token: 'keyword.control', foreground: '7c3aed' },
    { token: 'string', foreground: '047857' },
    { token: 'string.escape', foreground: 'c2410c' },
    { token: 'number', foreground: 'c2410c' },
    { token: 'type.identifier', foreground: 'b45309' },
    { token: 'identifier', foreground: '1e293b' },
    { token: 'delimiter', foreground: '0369a1' },
    { token: 'operator', foreground: '0369a1' },
    { token: 'constant', foreground: 'c2410c' },
  ],
  colors: {
    'editor.background': '#ffffff',
    'editor.foreground': '#1e293b',
    'editorLineNumber.foreground': '#a3b0c2',
    'editorLineNumber.activeForeground': '#2563eb',
    'editor.selectionBackground': '#bfdbfe99',
    'editor.inactiveSelectionBackground': '#bfdbfe55',
    'editor.lineHighlightBackground': '#f4f7fb',
    'editor.lineHighlightBorder': '#00000000',
    'editorCursor.foreground': '#2563eb',
    'editorIndentGuide.background1': '#e8eef6',
    'editorIndentGuide.activeBackground1': '#c3d2e4',
    'editorBracketHighlight.foreground1': '#2563eb',
    'editorBracketHighlight.foreground2': '#db2777',
    'editorBracketHighlight.foreground3': '#d97706',
    'editorBracketHighlight.foreground4': '#059669',
    'editorBracketHighlight.foreground5': '#7c3aed',
    'editorBracketHighlight.foreground6': '#e11d48',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#dbe3ee',
    'editorSuggestWidget.background': '#ffffff',
    'editorSuggestWidget.border': '#dbe3ee',
    'editorSuggestWidget.selectedBackground': '#eff6ff',
    'editorSuggestWidget.highlightForeground': '#2563eb',
    'editorHoverWidget.background': '#ffffff',
    'editorHoverWidget.border': '#dbe3ee',
    'editorGutter.background': '#ffffff',
    'scrollbarSlider.background': '#94a3b833',
    'scrollbarSlider.hoverBackground': '#64748b55',
    'scrollbarSlider.activeBackground': '#47556977',
    'editorError.foreground': '#dc2626',
    'editorWarning.foreground': '#d97706',
    'focusBorder': '#3b82f6',
    'input.background': '#ffffff',
    'input.border': '#cbd5e1',
    'list.hoverBackground': '#f1f5f9',
    'list.focusBackground': '#eff6ff',
  },
});

export const EDITOR_THEME = { dark: 'micropilot-dark', light: 'micropilot-light' };

// ---------------------------------------------------------------------------
// Import analysis helpers
// ---------------------------------------------------------------------------
function normalizeModule(name) {
  const base = String(name || '').split('.')[0];
  if (MODULES[base]) return base;
  if (MODULE_ALIASES[base] && MODULES[MODULE_ALIASES[base]]) return MODULE_ALIASES[base];
  return null;
}

function parseImports(text) {
  const aliases = {};
  const imported = [];
  const src = String(text || '');
  const importRe = /^[ \t]*import[ \t]+([\w.]+)(?:[ \t]+as[ \t]+(\w+))?/gm;
  let m;
  while ((m = importRe.exec(src))) {
    const mod = normalizeModule(m[1]);
    if (mod) aliases[m[2] || m[1]] = mod;
  }
  const fromRe = /^[ \t]*from[ \t]+([\w.]+)[ \t]+import[ \t]+([^\n#]+)/gm;
  while ((m = fromRe.exec(src))) {
    const mod = normalizeModule(m[1]);
    if (!mod) continue;
    for (const part of m[2].replace(/[()]/g, '').split(',')) {
      const seg = part.trim();
      if (!seg || seg === '*') continue;
      const pieces = seg.split(/\s+as\s+/);
      const orig = pieces[0].trim();
      const alias = (pieces[1] || pieces[0]).trim();
      if (orig) imported.push({ module: mod, name: orig, alias });
    }
  }
  return { aliases, imported };
}

function resolveObject(pathStr, text) {
  const parts = String(pathStr || '').split('.').filter(Boolean);
  if (!parts.length) return null;
  const { aliases, imported } = parseImports(text);
  const first = parts[0];
  let cur = null;
  if (aliases[first]) cur = MODULES[aliases[first]];
  else if (MODULES[first]) cur = MODULES[first];
  else if (MODULE_ALIASES[first] && MODULES[MODULE_ALIASES[first]]) cur = MODULES[MODULE_ALIASES[first]];
  else {
    const imp = imported.find((i) => i.alias === first || i.name === first);
    if (imp) {
      const mod = MODULES[imp.module];
      cur = mod && mod.members ? mod.members[imp.name] : null;
      if (!cur && mod && mod.members) cur = mod.members[first] || null;
    }
    if (!cur && BUILTINS[first]) cur = BUILTINS[first];
  }
  if (!cur) return null;
  for (let i = 1; i < parts.length; i++) {
    const key = parts[i];
    if (cur && cur.members && cur.members[key]) cur = cur.members[key];
    else return null;
  }
  return cur;
}

function kindOf(kind) {
  switch (kind) {
    case 'method': return monaco.languages.CompletionItemKind.Method;
    case 'function': return monaco.languages.CompletionItemKind.Function;
    case 'class': return monaco.languages.CompletionItemKind.Class;
    case 'constant': return monaco.languages.CompletionItemKind.Constant;
    case 'variable': return monaco.languages.CompletionItemKind.Variable;
    case 'module': return monaco.languages.CompletionItemKind.Module;
    case 'keyword': return monaco.languages.CompletionItemKind.Keyword;
    case 'snippet': return monaco.languages.CompletionItemKind.Snippet;
    default: return monaco.languages.CompletionItemKind.Text;
  }
}

function callableMember(name, member, range, sortPrefix = '1') {
  const isCallable = member.kind === 'function' || member.kind === 'method' || member.kind === 'class';
  const doc = member.doc ? `\n\n${member.doc}` : '';
  return {
    label: { label: name, detail: member.kind === 'constant' || member.kind === 'variable' ? '' : `  ${member.signature || ''}`, description: member.kind },
    kind: kindOf(member.kind),
    detail: member.signature || '',
    documentation: { value: `\`\`\`python\n${member.signature || name}\n\`\`\`${doc}` },
    insertText: isCallable ? `${name}($0)` : name,
    insertTextRules: isCallable ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
    range,
    sortText: sortPrefix + name,
    filterText: name,
  };
}

function wordInfo(model, position) {
  const w = model.getWordUntilPosition(position);
  return {
    word: w.word,
    range: new monaco.Range(position.lineNumber, w.startColumn, position.lineNumber, w.endColumn),
  };
}

// ---------------------------------------------------------------------------
// Completion provider
// ---------------------------------------------------------------------------
const completionProvider = monaco.languages.registerCompletionItemProvider('python', {
  triggerCharacters: ['.'],
  provideCompletionItems(model, position) {
    const { range, word } = wordInfo(model, position);
    const line = model.getLineContent(position.lineNumber);
    const before = line.slice(0, position.column - 1);
    const dotMatch = /([A-Za-z_][\w.]*)\.\s*(\w*)$/.exec(before);
    const text = model.getValue();
    const suggestions = [];

    if (dotMatch) {
      const resolved = resolveObject(dotMatch[1], text);
      if (resolved && resolved.members) {
        for (const [name, member] of Object.entries(resolved.members)) {
          if (member.kind === 'class' || member.kind === 'function' || member.kind === 'method') {
            suggestions.push(callableMember(name, member, range, '0'));
          } else if (member.kind === 'constant') {
            suggestions.push(callableMember(name, member, range, '1'));
          } else {
            suggestions.push(callableMember(name, member, range, '2'));
          }
        }
      }
      return { suggestions };
    }

    const seen = new Set();
    const push = (label, fn) => {
      if (seen.has(label)) return;
      seen.add(label);
      suggestions.push(fn());
    };

    const { aliases, imported } = parseImports(text);
    // Modules
    for (const name of Object.keys(MODULES)) {
      push(name, () => ({
        label: name, kind: monaco.languages.CompletionItemKind.Module, detail: 'MicroPython 模块',
        documentation: { value: `**${name}**\n\n${MODULES[name].doc}` },
        insertText: name, range, sortText: '2' + name,
      }));
    }
    // Import aliases & imported symbols
    for (const [alias, mod] of Object.entries(aliases)) {
      push(alias, () => ({
        label: alias, kind: monaco.languages.CompletionItemKind.Module, detail: `模块别名 → ${mod}`,
        documentation: { value: `\`${alias}\` 是模块 \`${mod}\` 的别名。` }, insertText: alias, range, sortText: '1' + alias,
      }));
    }
    for (const imp of imported) {
      const mod = MODULES[imp.module];
      const mem = mod && mod.members ? mod.members[imp.name] : null;
      if (!mem) continue;
      push(imp.alias, () => callableMember(imp.alias, mem, range, '1'));
    }
    // Builtins
    for (const [name, member] of Object.entries(BUILTINS)) {
      push(name, () => callableMember(name, { ...member, kind: member.kind === 'class' ? 'class' : 'function' }, range, '3'));
    }
    // Keywords
    for (const kw of KEYWORDS) {
      push(kw, () => ({
        label: kw, kind: monaco.languages.CompletionItemKind.Keyword, detail: '关键字', insertText: kw, range, sortText: '6' + kw,
      }));
    }
    // Snippets
    for (const sn of COMPLETION_SNIPPETS) {
      push(sn.label, () => ({
        label: sn.label, kind: monaco.languages.CompletionItemKind.Snippet, detail: sn.detail, documentation: { value: sn.doc },
        insertText: sn.insertText, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range, sortText: '5' + sn.label, filterText: sn.label,
      }));
    }
    // Document words (local variables / functions)
    const wordRe = /[A-Za-z_]\w{2,}/g;
    let wm;
    while ((wm = wordRe.exec(text))) {
      const w = wm[0];
      if (w === word || seen.has(w)) continue;
      seen.add(w);
      suggestions.push({
        label: w, kind: monaco.languages.CompletionItemKind.Text, detail: '文档中的单词', insertText: w, range, sortText: '9' + w, filterText: w,
      });
    }
    return { suggestions };
  },
});

// ---------------------------------------------------------------------------
// Hover provider
// ---------------------------------------------------------------------------
function hoverFor(name, target, range, prefix = '') {
  const title = prefix ? `${prefix}.${name}` : name;
  const kindLabel = { module: '模块', class: '类', function: '函数', method: '方法', constant: '常量', variable: '变量' }[target.kind || 'module'] || '';
  const code = target.kind === 'module' ? `import ${name}` : (target.signature || name);
  const doc = target.doc || '';
  const parts = [`\`\`\`python\n${code}\n\`\`\``];
  if (doc) parts.push(doc);
  if (kindLabel) parts.push(`*${kindLabel}${prefix ? ` · ${prefix}` : ''}*`);
  return { contents: parts.map((value) => ({ value })), range };
}

const hoverProvider = monaco.languages.registerHoverProvider('python', {
  provideHover(model, position) {
    const word = model.getWordAtPosition(position);
    if (!word) return null;
    const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
    const line = model.getLineContent(position.lineNumber);
    const before = line.slice(0, word.startColumn - 1);
    const dm = /([A-Za-z_][\w.]*)\.\s*$/.exec(before);
    const text = model.getValue();
    if (dm) {
      const resolved = resolveObject(dm[1], text);
      if (resolved && resolved.members && resolved.members[word.word]) {
        return hoverFor(word.word, resolved.members[word.word], range, dm[1]);
      }
      return null;
    }
    const modName = MODULES[word.word] ? word.word : (MODULE_ALIASES[word.word] && MODULES[MODULE_ALIASES[word.word]] ? MODULE_ALIASES[word.word] : null);
    if (modName) return hoverFor(word.word, { kind: 'module', doc: MODULES[modName].doc }, range);
    if (BUILTINS[word.word]) return hoverFor(word.word, BUILTINS[word.word], range);
    const { aliases, imported } = parseImports(text);
    if (aliases[word.word]) {
      const mod = MODULES[aliases[word.word]];
      return hoverFor(word.word, { kind: 'module', doc: `模块 \`${aliases[word.word]}\` 的别名。\n\n${mod.doc}` }, range);
    }
    const imp = imported.find((i) => i.alias === word.word || i.name === word.word);
    if (imp) {
      const mod = MODULES[imp.module];
      const mem = mod && mod.members ? mod.members[imp.name] : null;
      if (mem) return hoverFor(word.word, mem, range, imp.module);
    }
    return null;
  },
});

// ---------------------------------------------------------------------------
// Signature help provider
// ---------------------------------------------------------------------------
function parseSignature(signature) {
  const open = signature.indexOf('(');
  const close = signature.lastIndexOf(')');
  if (open < 0) return { label: signature, params: [] };
  const inside = signature.slice(open + 1, close < 0 ? undefined : close);
  const raw = [];
  let depth = 0, cur = '';
  for (const ch of inside) {
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { raw.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) raw.push(cur.trim());
  const params = raw.filter((p) => p && p !== '*' && p !== '/');
  return { label: signature, params };
}

const signatureProvider = monaco.languages.registerSignatureHelpProvider('python', {
  signatureHelpTriggerCharacters: ['(', ','],
  signatureHelpRetriggerCharacters: [','],
  provideSignatureHelp(model, position) {
    const before = model.getValueInRange(new monaco.Range(1, 1, position.lineNumber, position.column));
    let depth = 0, openIdx = -1;
    let inStr = null;
    for (let i = before.length - 1; i >= 0; i--) {
      const ch = before[i];
      if (inStr) {
        if (ch === inStr && before[i - 1] !== '\\') inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'") { inStr = ch; continue; }
      if (ch === ')') depth++;
      else if (ch === '(') {
        if (depth === 0) { openIdx = i; break; }
        depth--;
      }
    }
    if (openIdx < 0) return null;
    const head = before.slice(0, openIdx);
    const m = /([A-Za-z_][\w.]*)\s*$/.exec(head);
    if (!m) return null;
    const path = m[1];
    const target = resolveObject(path, model.getValue());
    if (!target || !target.signature || !['function', 'method', 'class'].includes(target.kind)) return null;
    const inner = before.slice(openIdx + 1);
    let active = 0, d = 0;
    inStr = null;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (inStr) { if (ch === inStr && inner[i - 1] !== '\\') inStr = null; continue; }
      if (ch === '"' || ch === "'") { inStr = ch; continue; }
      if ('([{'.includes(ch)) d++;
      else if (')]}'.includes(ch)) d--;
      else if (ch === ',' && d === 0) active++;
    }
    const sig = parseSignature(target.signature);
    const activeParameter = sig.params.length ? Math.min(active, sig.params.length - 1) : 0;
    return {
      value: {
        signatures: [{
          label: sig.label,
          documentation: { value: target.doc || '' },
          parameters: sig.params.map((p) => ({ label: p, documentation: '' })),
        }],
        activeSignature: 0,
        activeParameter,
      },
      dispose() {},
    };
  },
});

// ---------------------------------------------------------------------------
// Document symbols (outline / quick outline)
// ---------------------------------------------------------------------------
const symbolProvider = monaco.languages.registerDocumentSymbolProvider('python', {
  provideDocumentSymbols(model) {
    const { list } = parseSymbols(model.getValue());
    return list.map((s) => {
      const col = model.getLineContent(s.line).indexOf(s.name) + 1;
      const selCol = col > 0 ? col : 1;
      return {
        name: s.name,
        detail: s.kind === 'function' ? `(${s.params})` : s.kind === 'class' ? 'class' : '变量',
        kind: s.kind === 'class' ? monaco.languages.SymbolKind.Class : s.kind === 'function' ? monaco.languages.SymbolKind.Function : monaco.languages.SymbolKind.Variable,
        range: new monaco.Range(s.line, 1, s.endLine, model.getLineMaxColumn(s.endLine)),
        selectionRange: new monaco.Range(s.line, selCol, s.line, selCol + s.name.length),
        children: [],
      };
    });
  },
});

export const providerDisposables = [completionProvider, hoverProvider, signatureProvider, symbolProvider];

// ---------------------------------------------------------------------------
// AI inline completions (OpenAI-compatible service configured in Settings → AI)
// ---------------------------------------------------------------------------
const aiInline = { enabled: false, model: '', lastAt: 0, lastKey: '', lastText: '', lastError: '', count: 0 };
export function configureAiInline(opts) {
  if (opts && 'enabled' in opts) aiInline.enabled = !!opts.enabled;
  if (opts && 'model' in opts) aiInline.model = String(opts.model || '');
}
export function getAiInlineDebug() {
  return { enabled: aiInline.enabled, model: aiInline.model, lastText: aiInline.lastText, lastError: aiInline.lastError, count: aiInline.count };
}
const aiInlineProvider = monaco.languages.registerInlineCompletionsProvider({ pattern: '**' }, {
  async provideInlineCompletions(model, position, _context, token) {
    if (!aiInline.enabled) return { items: [] };
    if (typeof window === 'undefined' || !window.api || !window.api.ai) return { items: [] };
    const now = Date.now();
    if (now - aiInline.lastAt < 450) return { items: [] };
    const offset = model.getOffsetAt(position);
    const full = model.getValue();
    const prefix = full.slice(Math.max(0, offset - 2000), offset);
    const suffix = full.slice(offset, offset + 600);
    if (!prefix.trim()) return { items: [] };
    aiInline.lastAt = now;
    try {
      const res = await window.api.ai.complete({ prefix, suffix, language: model.getLanguageId(), model: aiInline.model || undefined });
      if (token && token.isCancellationRequested) return { items: [] };
      let text = String((res && res.text) || '').replace(/\r/g, '');
      if (!text.trim()) return { items: [] };
      // Trim text that repeats the end of what the user already typed.
      const tail = prefix.slice(-Math.min(80, prefix.length));
      for (let k = Math.min(tail.length, text.length); k >= 6; k--) {
        if (tail.endsWith(text.slice(0, k))) { text = text.slice(k); break; }
      }
      if (!text) return { items: [] };
      aiInline.lastText = text;
      aiInline.lastError = '';
      aiInline.count += 1;
      return {
        items: [{
          insertText: text,
          range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column),
        }],
      };
    } catch (e) {
      aiInline.lastError = String((e && e.message) || e);
      return { items: [] };
    }
  },
  freeInlineCompletions() {},
});

export { aiInlineProvider };
