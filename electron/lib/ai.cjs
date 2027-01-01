'use strict';
// OpenAI-compatible AI client (main process).
// 只支持 OpenAI 兼容的 /chat/completions 与 /models 接口；按设计不支持 Anthropic 接口。
const DEFAULT_TIMEOUT = 60000;

function normalizeBase(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  s = s.replace(/\/+$/, '');
  s = s.replace(/\/(chat\/completions|completions|models)$/i, '');
  return s;
}

function settingsOf() {
  const store = require('./store.cjs');
  const s = store.get();
  return {
    baseUrl: normalizeBase(s.aiBaseUrl),
    apiKey: String(s.aiApiKey || '').trim(),
    model: String(s.aiModel || '').trim(),
    timeout: Math.max(5000, Math.min(180000, Number(s.aiTimeoutMs) || DEFAULT_TIMEOUT)),
  };
}

function assertConfig(cfg, needModel = true) {
  if (!cfg.baseUrl) throw new Error('AI 服务地址未配置：请在「设置 → AI 助手」填写 OpenAI 兼容接口地址（例如 https://api.openai.com/v1 或本地 http://127.0.0.1:11434/v1）');
  if (!/^https?:\/\//i.test(cfg.baseUrl)) throw new Error('AI 服务地址必须以 http:// 或 https:// 开头');
  if (/anthropic\.com/i.test(cfg.baseUrl)) throw new Error('本软件不支持 Anthropic 接口，请使用 OpenAI 兼容接口。反对Anthropic！！！');
  if (!cfg.apiKey) throw new Error('AI API Key 未配置：请在「设置 → AI 助手」填写');
  if (needModel && !cfg.model) throw new Error('AI 模型未配置：请在「设置 → AI 助手」填写模型名称，或点击「获取模型列表」选择');
}

async function callJson(cfg, path, { method = 'POST', body, timeoutMs } = {}) {
  const ms = timeoutMs || cfg.timeout || DEFAULT_TIMEOUT;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  let res;
  try {
    res = await fetch(cfg.baseUrl + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e && e.name === 'AbortError') throw new Error(`AI 请求超时（${Math.round(ms / 1000)} 秒）`);
    const cause = e && e.cause && (e.cause.code || e.cause.message);
    throw new Error('无法连接 AI 服务：' + String((e && e.message) || e) + (cause ? `（${cause}）` : ''));
  }
  clearTimeout(timer);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && ((data.error && (data.error.message || data.error.code)) || data.message)) || String(text || '').slice(0, 300) || `HTTP ${res.status}`;
    let hint = '';
    if (res.status === 401) hint = '（API Key 无效或已过期）';
    else if (res.status === 402) hint = '（账户余额不足）';
    else if (res.status === 404) hint = '（接口地址或模型不存在）';
    else if (res.status === 422) hint = '（模型名称不存在或格式不正确，请点击「获取模型列表」选择并注意区分大小写）';
    else if (res.status === 429) hint = '（请求过于频繁）';
    const err = new Error(`AI 服务返回 ${res.status}${hint}：${msg}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function listModels() {
  const cfg = settingsOf();
  assertConfig(cfg, false);
  const data = await callJson(cfg, '/models', { method: 'GET', timeoutMs: 25000 });
  const arr = data && Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : (data && Array.isArray(data.models) ? data.models : []));
  return arr.map((m) => (typeof m === 'string' ? m : (m && (m.id || m.name)))).filter(Boolean);
}

async function chat({ messages, temperature, maxTokens, model, timeoutMs } = {}) {
  const cfg = settingsOf();
  assertConfig(cfg, true);
  const msgs = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && m.role && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content }));
  if (!msgs.length) throw new Error('消息内容不能为空');
  const body = { model: String(model || cfg.model), messages: msgs, stream: false };
  if (temperature != null && Number.isFinite(Number(temperature))) body.temperature = Math.max(0, Math.min(2, Number(temperature)));
  if (maxTokens) body.max_tokens = Math.max(1, Math.min(8192, Number(maxTokens)));
  const run = async (maxTokensValue) => {
    const b = { ...body };
    if (maxTokensValue) b.max_tokens = Math.max(1, Math.min(8192, Number(maxTokensValue)));
    const data = await callJson(cfg, '/chat/completions', { body: b, timeoutMs });
    const choice = data && data.choices && data.choices[0];
    const text = (choice && ((choice.message && choice.message.content) || choice.text)) || '';
    return { data, choice, text: String(text) };
  };
  let r = await run(body.max_tokens);
  // 部分推理型模型会先输出思考内容；若 max_tokens 过小导致正文为空且被截断，自动放大额度重试一次
  if (!r.text && r.choice && r.choice.finish_reason === 'length') {
    const bigger = Math.min(8192, Math.max(256, (Number(body.max_tokens) || 64) * 4));
    if (bigger > (Number(body.max_tokens) || 0)) r = await run(bigger);
  }
  if (!r.text) {
    const cut = r.choice && r.choice.finish_reason === 'length';
    throw new Error('AI 服务返回了空内容' + (cut ? '（输出被 max_tokens 截断，思考型模型会先输出推理内容，请增大 max_tokens 或更换模型）' : ''));
  }
  return { text: r.text, model: (r.data && r.data.model) || body.model, usage: (r.data && r.data.usage) || null };
}

async function complete({ prefix, suffix, language, model } = {}) {
  const cfg = settingsOf();
  assertConfig(cfg, true);
  const before = String(prefix || '').slice(-3000);
  const after = String(suffix || '').slice(0, 800);
  const sys = 'You are a MicroPython code completion engine. Complete the code at the cursor. Output ONLY the raw code to insert at the cursor, with no markdown fences and no explanations. Keep it short (1-6 lines). If nothing useful can be completed, output an empty string.';
  const user = `Language: ${language || 'python'}\n<code_before_cursor>\n${before}\n</code_before_cursor>\n<code_after_cursor>\n${after}\n</code_after_cursor>\nComplete the code at the cursor.`;
  const res = await chat({
    messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
    temperature: 0.2,
    maxTokens: 320,
    model,
  });
  const text = res.text.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '');
  return { text, model: res.model };
}

function status() {
  const cfg = settingsOf();
  return {
    configured: !!(cfg.baseUrl && cfg.apiKey && cfg.model),
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    hasKey: !!cfg.apiKey,
  };
}

module.exports = { normalizeBase, listModels, chat, complete, status };
