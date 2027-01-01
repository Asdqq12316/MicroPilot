import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles, CornerDownRight, Square, Trash2, Plus, Replace, Copy, Settings as SettingsIcon, AlertTriangle, Code2, Wrench, Info,
} from '../lib/icons';
import { t, getLocale } from '../i18n';

const QUICK = [
  { id: 'explain', label: '解释选中代码', prompt: '请用简洁的中文解释下面这段 MicroPython 代码的作用、关键步骤和可能的坑：' },
  { id: 'fix', label: '修复选中代码', prompt: '请检查下面这段 MicroPython 代码中的错误并给出修复后的完整代码，用代码块输出：' },
  { id: 'comment', label: '为选中代码生成注释', prompt: '请为下面这段 MicroPython 代码补充清晰、简洁的中文注释，并返回完整代码：' },
  { id: 'example', label: '为选中代码生成示例', prompt: '请基于下面这段 MicroPython 代码，给出一个可以直接在 ESP32 上运行的完整示例：' },
];

function extractCode(text) {
  const m = /```[a-zA-Z0-9_+-]*\n([\s\S]*?)```/.exec(String(text || ''));
  return m ? m[1].replace(/\s+$/, '') : String(text || '').trim();
}

export default function AiPanel({ settings, activeTab, getSelection, insertText, replaceSelection, onOpenSettings, onToast }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const abortRef = useRef(false);

  const s = settings || {};
  const configured = !!(s.aiBaseUrl && s.aiApiKey && s.aiModel);
  const enabled = s.aiEnabled !== false;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  const systemPrompt = () => {
    const loc = getLocale();
    const langName = loc === 'zh-CN' || loc === 'zh-TW' ? 'Simplified Chinese' : 'the same language as the user';
    return [
      'You are the built-in AI assistant of MicroPilot, a MicroPython IDE for ESP32 / ESP8266 / RP2040.',
      'Give accurate, concise answers and complete, runnable MicroPython code. Prefer machine / time / network / urequests modules.',
      `Reply in ${langName}.`,
      activeTab ? `Current file: ${activeTab.name}` : '',
    ].filter(Boolean).join(' ');
  };

  const send = async (text, opts = {}) => {
    const content = String(text || '').trim();
    if (!content || busy) return;
    if (!enabled) { onToast && onToast('warn', 'AI 助手已在设置中关闭'); return; }
    if (!configured) { onToast && onToast('warn', 'AI 助手尚未配置，请先在设置中填写服务地址、API Key 与模型'); return; }
    const nextMsgs = [...messages, { role: 'user', content }];
    setMessages(nextMsgs);
    if (!opts.keepInput) setInput('');
    setBusy(true);
    abortRef.current = false;
    try {
      const res = await window.api.ai.chat({
        messages: [{ role: 'system', content: systemPrompt() }, ...nextMsgs.slice(-12).map((m) => ({ role: m.role, content: m.content }))],
        temperature: 0.3,
      });
      if (abortRef.current) return;
      setMessages((prev) => [...prev, { role: 'assistant', content: res.text, model: res.model }]);
    } catch (e) {
      const msg = String((e && e.message) || e);
      setMessages((prev) => [...prev, { role: 'assistant', content: msg, error: true }]);
      onToast && onToast('error', msg);
    } finally {
      setBusy(false);
    }
  };

  const quick = (q) => {
    const sel = getSelection ? getSelection() : { text: '', name: '' };
    if (!activeTab) { onToast && onToast('warn', t('请先打开一个文件')); return; }
    if (!sel.text || !sel.text.trim()) { onToast && onToast('warn', t('请先选中代码')); return; }
    const content = `${q.prompt}\n\n文件：${activeTab.name}\n\`\`\`python\n${sel.text}\n\`\`\``;
    send(content);
  };

  const copyMsg = async (text) => {
    try { await window.api.clipboard.writeText(text); onToast && onToast('success', t('已复制')); } catch (e) { /* ignore */ }
  };

  return (
    <div className="ai-panel">
      <div className="ai-head">
        <div className="ai-title">
          <span className="ai-logo"><Sparkles size={15} /></span>
          <div>
            <b>{t('AI 助手')}</b>
            <small>{t('AI 助手 · OpenAI 兼容 · 不支持 Anthropic')}</small>
          </div>
        </div>
        <span className="ai-anti" title="OpenAI compatible only">{t('反对Anthropic！！！')}</span>
      </div>

      {!enabled || !configured ? (
        <div className="ai-setup">
          <AlertTriangle size={18} />
          <div>
            <b>{!enabled ? 'AI 助手已关闭' : t('AI 助手尚未配置')}</b>
            <p>{t('前往设置填写服务地址、API Key 与模型后即可使用。')}</p>
          </div>
          <button className="btn sm primary" onClick={onOpenSettings}><SettingsIcon size={13} /> {t('打开 AI 设置')}</button>
        </div>
      ) : (
        <>
          <div className="ai-quick">
            {QUICK.map((q) => (
              <button key={q.id} className="ai-chip" onClick={() => quick(q)} disabled={busy} title={q.prompt}>
                {q.id === 'explain' ? <Info size={12} /> : q.id === 'fix' ? <Wrench size={12} /> : <Code2 size={12} />} {t(q.label)}
              </button>
            ))}
          </div>
          <div className="ai-messages" ref={listRef}>
            {!messages.length && (
              <div className="ai-empty">
                <Sparkles size={22} />
                <p>{t('向 AI 提问，或选中代码后使用快捷指令…')}</p>
                <small>{t('输入问题，Enter 发送，Shift+Enter 换行')}</small>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`ai-msg ${m.role} ${m.error ? 'error' : ''}`}>
                <div className="ai-msg-role">{m.role === 'user' ? 'You' : 'AI'}{m.model && m.role === 'assistant' && !m.error ? ` · ${m.model}` : ''}</div>
                <div className="ai-msg-body">{m.content}</div>
                {m.role === 'assistant' && !m.error && (
                  <div className="ai-msg-actions">
                    <button className="link-btn" onClick={() => { insertText(extractCode(m.content)); onToast && onToast('success', t('已插入到编辑器')); }}><Plus size={12} /> {t('插入到编辑器')}</button>
                    <button className="link-btn" onClick={() => { replaceSelection(extractCode(m.content)); onToast && onToast('success', t('已替换选中内容')); }}><Replace size={12} /> {t('替换选中内容')}</button>
                    <button className="link-btn" onClick={() => copyMsg(m.content)}><Copy size={12} /> {t('复制')}</button>
                  </div>
                )}
              </div>
            ))}
            {busy && <div className="ai-msg assistant"><div className="ai-msg-body"><span className="spinner" style={{ width: 12, height: 12 }} /> {t('思考中…')}</div></div>}
          </div>
          <div className="ai-compose">
            <textarea
              className="ai-input"
              value={input}
              rows={3}
              placeholder={t('向 AI 提问，或选中代码后使用快捷指令…')}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
              }}
              spellCheck={false}
            />
            <div className="ai-compose-actions">
              <button className="icon-btn sm" title={t('新对话')} onClick={() => { abortRef.current = true; setMessages([]); setBusy(false); }}><Trash2 size={13} /></button>
              <span className="grow" />
              {busy ? (
                <button className="btn sm" onClick={() => { abortRef.current = true; setBusy(false); }}><Square size={12} /> {t('停止')}</button>
              ) : (
                <button className="btn sm primary" onClick={() => send(input)} disabled={!input.trim()}><CornerDownRight size={12} /> {t('发送')}</button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
