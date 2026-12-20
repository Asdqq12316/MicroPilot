import React, { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

const THEMES = {
  dark: {
    background: '#0b1019', foreground: '#dbe6f5', cursor: '#60a5fa', cursorAccent: '#0b1019',
    selectionBackground: '#264f7899', black: '#0b1019', red: '#f87171', green: '#34d399', yellow: '#fbbf24',
    blue: '#60a5fa', magenta: '#c084fc', cyan: '#22d3ee', white: '#e2e8f0',
    brightBlack: '#64748b', brightRed: '#fca5a5', brightGreen: '#6ee7b7', brightYellow: '#fde68a',
    brightBlue: '#93c5fd', brightMagenta: '#d8b4fe', brightCyan: '#67e8f9', brightWhite: '#f8fafc',
  },
  light: {
    background: '#ffffff', foreground: '#1e293b', cursor: '#2563eb', cursorAccent: '#ffffff',
    selectionBackground: '#bfdbfe99', black: '#1e293b', red: '#dc2626', green: '#059669', yellow: '#d97706',
    blue: '#2563eb', magenta: '#7c3aed', cyan: '#0891b2', white: '#475569',
    brightBlack: '#94a3b8', brightRed: '#ef4444', brightGreen: '#10b981', brightYellow: '#f59e0b',
    brightBlue: '#3b82f6', brightMagenta: '#8b5cf6', brightCyan: '#06b6d4', brightWhite: '#0f172a',
  },
};

export default function ReplTerminal({ theme, active, connected, onInput, sinkRef, bufferRef, apiRef }) {
  const hostRef = useRef(null);
  const termRef = useRef(null);
  const fitRef = useRef(null);
  const connectedRef = useRef(connected);
  connectedRef.current = connected;
  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    let term;
    try {
      term = new Terminal({
        fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
        fontSize: 12.5,
        lineHeight: 1.25,
        cursorBlink: true,
        cursorStyle: 'bar',
        scrollback: 3000,
        convertEol: false,
        theme: THEMES[themeRef.current] || THEMES.dark,
      });
    } catch (e) {
      return undefined;
    }
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(hostRef.current);
    termRef.current = term;
    fitRef.current = fit;
    try { fit.fit(); } catch (e) { /* ignore */ }
    term.onData((data) => {
      if (connectedRef.current && onInputRef.current) onInputRef.current(data);
    });
    const sink = (bytes) => {
      try { term.write(bytes); } catch (e) { /* ignore */ }
    };
    sinkRef.current = sink;
    if (bufferRef.current && bufferRef.current.length) {
      const pending = bufferRef.current.splice(0);
      for (const b of pending) sink(b);
    }
    apiRef.current = {
      clear: () => { try { term.clear(); term.write('\x1bc'); } catch (e) { /* ignore */ } },
      focus: () => { try { term.focus(); } catch (e) { /* ignore */ } },
      fit: () => { try { fit.fit(); } catch (e) { /* ignore */ } },
    };
    let ro = null;
    try {
      ro = new ResizeObserver(() => {
        if (hostRef.current && hostRef.current.offsetParent !== null) {
          try { fit.fit(); } catch (e) { /* ignore */ }
        }
      });
      ro.observe(hostRef.current);
    } catch (e) { /* ignore */ }
    return () => {
      if (ro) ro.disconnect();
      sinkRef.current = null;
      apiRef.current = null;
      termRef.current = null;
      try { term.dispose(); } catch (e) { /* ignore */ }
    };
  }, []);

  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = THEMES[theme] || THEMES.dark;
  }, [theme]);

  useEffect(() => {
    if (!active) return undefined;
    const t = setTimeout(() => { try { fitRef.current && fitRef.current.fit(); } catch (e) { /* ignore */ } }, 40);
    return () => clearTimeout(t);
  }, [active]);

  return <div className="repl-term" ref={hostRef} />;
}
