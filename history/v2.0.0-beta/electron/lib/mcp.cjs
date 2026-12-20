'use strict';
// MicroPilot MCP (Model Context Protocol) server.
// JSON-RPC 2.0 over Streamable HTTP on 127.0.0.1 (POST /mcp). No external dependencies.
const http = require('http');
const path = require('path');
const fs = require('fs');
const fsapi = require('./fsapi.cjs');

const HOST = '127.0.0.1';
const DEFAULT_PORT = 3927;
const MAX_BODY = 4 * 1024 * 1024;

let server = null;
let desiredEnabled = false;
let actualPort = 0;
let hooks = { callRenderer: null, version: '0.0.0' };
const stats = { startedAt: null, requests: 0, errors: 0, lastError: '' };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, mcp-session-id, accept',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

function configure(next) {
  hooks = { ...hooks, ...(next || {}) };
}

function needRenderer() {
  if (!hooks.callRenderer) throw new Error('MCP 桥接尚未初始化');
  return hooks.callRenderer;
}

async function projectRoot() {
  const st = await needRenderer()('get_state');
  const root = st && st.project && st.project.path;
  if (!root) throw new Error('当前没有打开的项目文件夹，请先打开项目或在 MicroPilot 中打开文件夹');
  return root;
}

function resolveInProject(root, p) {
  const s = String(p == null ? '' : p).trim();
  if (!s) throw new Error('缺少 path 参数');
  const abs = path.isAbsolute(s) ? path.normalize(s) : path.resolve(root, s);
  const rel = path.relative(root, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('路径超出当前项目目录：' + s);
  return abs;
}

function normalizeRemote(p) {
  let s = String(p == null ? '' : p).replace(/\\/g, '/').trim();
  if (!s) throw new Error('缺少 path 参数');
  if (!s.startsWith('/')) s = '/' + s;
  return s.replace(/\/+/g, '/');
}

const TOOLS = [
  {
    name: 'get_state',
    description: '获取 MicroPilot 当前状态：打开的项目、活动文件、标签页、设备连接状态、运行状态与主题。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => needRenderer()('get_state'),
  },
  {
    name: 'get_editor_text',
    description: '读取当前编辑器中打开的文件的完整文本内容。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => needRenderer()('get_editor_text'),
  },
  {
    name: 'set_editor_text',
    description: '用给定文本替换当前编辑器内容；如果当前没有打开任何文件，会自动新建一个未命名文件并写入。',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: '要写入编辑器的完整文本' } },
      required: ['text'],
      additionalProperties: false,
    },
    handler: async (a) => {
      if (typeof a.text !== 'string') throw new Error('缺少 text 参数（字符串）');
      return needRenderer()('set_editor_text', { text: a.text });
    },
  },
  {
    name: 'insert_editor_text',
    description: '在当前编辑器光标位置插入文本（没有打开文件时新建未命名文件）。',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', description: '要插入的文本' } },
      required: ['text'],
      additionalProperties: false,
    },
    handler: async (a) => {
      if (typeof a.text !== 'string') throw new Error('缺少 text 参数（字符串）');
      return needRenderer()('insert_editor_text', { text: a.text });
    },
  },
  {
    name: 'open_file',
    description: '在编辑器中打开文件。path 可以是项目内相对路径（如 lib/main.py）或绝对路径。',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: '项目相对路径或绝对路径' } },
      required: ['path'],
      additionalProperties: false,
    },
    handler: async (a) => needRenderer()('open_file', { path: a.path }),
  },
  {
    name: 'run_code',
    description: '在设备上运行 MicroPython 代码并返回 stdout/stderr。不传 code 时运行当前编辑器内容；设备未连接时会自动连接内置模拟器。',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: '要运行的 MicroPython 代码；省略则运行当前编辑器内容' },
        filename: { type: 'string', description: '脚本显示名称，默认取当前文件名或 mcp_script.py' },
        auto_connect: { type: 'boolean', description: '设备未连接时是否自动连接内置模拟器，默认 true' },
        soft_reset: { type: 'boolean', description: '运行前是否软复位设备，默认跟随设置' },
        timeout_ms: { type: 'number', description: '运行超时毫秒数，默认 20000，最大 120000' },
      },
      additionalProperties: false,
    },
    handler: async (a) => needRenderer()('run_code', a || {}),
  },
  {
    name: 'stop_run',
    description: '停止当前正在运行的程序（设备端发送中断，电脑端结束进程）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => needRenderer()('stop_run'),
  },
  {
    name: 'connect_device',
    description: '连接设备。kind 为 sim（内置模拟器，默认）或 serial（串口设备）。',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['sim', 'serial'], description: '连接类型，默认 sim' },
        baudRate: { type: 'number', description: '串口波特率，默认 115200' },
      },
      additionalProperties: false,
    },
    handler: async (a) => needRenderer()('connect_device', a || {}),
  },
  {
    name: 'disconnect_device',
    description: '断开当前设备连接。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => needRenderer()('disconnect_device'),
  },
  {
    name: 'list_device_files',
    description: '列出已连接设备上的全部文件与目录。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => needRenderer()('list_device_files'),
  },
  {
    name: 'read_device_file',
    description: '读取设备上的文本文件内容。',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: '设备文件路径，例如 /main.py' } },
      required: ['path'],
      additionalProperties: false,
    },
    handler: async (a) => needRenderer()('read_device_file', { path: normalizeRemote(a.path) }),
  },
  {
    name: 'write_device_file',
    description: '把文本内容写入（上传）到设备上的指定路径。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '设备文件路径，例如 /main.py' },
        content: { type: 'string', description: '文件文本内容' },
      },
      required: ['path', 'content'],
      additionalProperties: false,
    },
    handler: async (a) => {
      if (typeof a.content !== 'string') throw new Error('缺少 content 参数（字符串）');
      return needRenderer()('write_device_file', { path: normalizeRemote(a.path), content: a.content });
    },
  },
  {
    name: 'list_project_files',
    description: '列出当前打开项目中的文件（相对路径）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    handler: async () => {
      const root = await projectRoot();
      const files = await fsapi.listFiles(root, 1000);
      return { project: root, count: files.length, files: files.map((f) => f.relPath) };
    },
  },
  {
    name: 'read_project_file',
    description: '读取项目中的文件内容。path 为项目相对路径或项目内绝对路径。',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: '项目相对路径，例如 main.py' } },
      required: ['path'],
      additionalProperties: false,
    },
    handler: async (a) => {
      const root = await projectRoot();
      const abs = resolveInProject(root, a.path);
      const res = await fsapi.readFile(abs);
      return { path: path.relative(root, abs).replace(/\\/g, '/'), content: res.content, eol: res.eol };
    },
  },
  {
    name: 'write_project_file',
    description: '创建或覆盖项目中的文件（文本）。已打开且未修改的编辑器标签会自动重新加载。',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '项目相对路径，例如 lib/sensor.py' },
        content: { type: 'string', description: '文件文本内容' },
      },
      required: ['path', 'content'],
      additionalProperties: false,
    },
    handler: async (a) => {
      if (typeof a.content !== 'string') throw new Error('缺少 content 参数（字符串）');
      const root = await projectRoot();
      const abs = resolveInProject(root, a.path);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      const res = await fsapi.writeFile(abs, a.content, 'LF');
      try { await needRenderer()('file_written', { path: abs }); } catch (e) { /* 渲染进程刷新失败不影响写入结果 */ }
      return { ok: true, path: path.relative(root, abs).replace(/\\/g, '/'), bytes: Buffer.byteLength(a.content, 'utf8'), mtime: res && res.mtime };
    },
  },
  {
    name: 'get_output',
    description: '读取输出面板最近的日志文本，便于排查运行错误。',
    inputSchema: {
      type: 'object',
      properties: { lines: { type: 'number', description: '返回最近多少行，默认 80，最大 500' } },
      additionalProperties: false,
    },
    handler: async (a) => needRenderer()('get_output', { lines: a && a.lines }),
  },
];

async function callTool(params) {
  const name = params && params.name;
  const args = (params && params.arguments) || {};
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { content: [{ type: 'text', text: '未知工具：' + name }], isError: true };
  try {
    const out = await tool.handler(args);
    let text;
    if (typeof out === 'string') text = out;
    else if (out && typeof out === 'object' && typeof out.text === 'string' && Object.keys(out).length === 1) text = out.text;
    else text = JSON.stringify(out, null, 2);
    stats.requests++;
    return { content: [{ type: 'text', text }] };
  } catch (e) {
    stats.errors++;
    stats.lastError = String((e && e.message) || e);
    return { content: [{ type: 'text', text: '错误：' + stats.lastError }], isError: true };
  }
}

async function handleRpc(msg) {
  if (!msg || typeof msg !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;
  if (isNotification) return null; // notifications/initialized, notifications/cancelled ...
  try {
    let result;
    switch (method) {
      case 'initialize':
        result = {
          protocolVersion: (params && params.protocolVersion) || '2024-11-05',
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'micropilot-mcp', title: 'MicroPilot MCP Server', version: hooks.version },
          instructions: 'MicroPilot MicroPython IDE 的本地 MCP 服务。可用工具读写编辑器、运行代码、管理设备与项目文件。',
        };
        break;
      case 'ping':
        result = {};
        break;
      case 'tools/list':
        result = { tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) };
        break;
      case 'tools/call':
        result = await callTool(params || {});
        break;
      case 'resources/list':
        result = { resources: [] };
        break;
      case 'prompts/list':
        result = { prompts: [] };
        break;
      default:
        return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
    }
    return { jsonrpc: '2.0', id, result };
  } catch (e) {
    return { jsonrpc: '2.0', id, error: { code: -32603, message: String((e && e.message) || e) } };
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...CORS,
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function onRequest(req, res) {
  let pathname = '/';
  try { pathname = new URL(req.url, 'http://127.0.0.1').pathname; } catch (e) { pathname = '/'; }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  if (req.method === 'GET' && pathname === '/health') {
    sendJson(res, 200, { ok: true, name: 'micropilot-mcp', version: hooks.version, ...getStatus() });
    return;
  }
  if (req.method === 'GET') {
    // Streamable HTTP 的 SSE 通道未实现：按规范返回 405，客户端会改用 POST。
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST, OPTIONS', ...CORS });
    res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'SSE stream not supported; POST JSON-RPC to /mcp' }, id: null }));
    return;
  }
  if (req.method !== 'POST') {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8', Allow: 'POST, OPTIONS', ...CORS });
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }
  if (pathname !== '/mcp' && pathname !== '/' && pathname !== '/messages') {
    sendJson(res, 404, { error: 'Not Found. Use POST /mcp' });
    return;
  }

  let payload;
  try {
    const raw = await readBody(req);
    payload = raw ? JSON.parse(raw) : null;
  } catch (e) {
    sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: ' + e.message } });
    return;
  }
  if (!payload) {
    sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } });
    return;
  }

  if (Array.isArray(payload)) {
    const responses = [];
    for (const m of payload) {
      const r = await handleRpc(m);
      if (r) responses.push(r);
    }
    if (!responses.length) { res.writeHead(202, CORS); res.end(); return; }
    sendJson(res, 200, responses);
    return;
  }

  const isNotification = payload.id === undefined || payload.id === null;
  if (isNotification) {
    await handleRpc(payload);
    res.writeHead(202, CORS);
    res.end();
    return;
  }
  const response = await handleRpc(payload);
  sendJson(res, 200, response);
}

function getStatus() {
  return {
    enabled: desiredEnabled,
    running: !!server,
    host: HOST,
    port: actualPort,
    url: actualPort ? `http://${HOST}:${actualPort}/mcp` : '',
    healthUrl: actualPort ? `http://${HOST}:${actualPort}/health` : '',
    tools: TOOLS.length,
    requests: stats.requests,
    errors: stats.errors,
    lastError: stats.lastError || '',
    startedAt: stats.startedAt,
  };
}

function stop() {
  desiredEnabled = false;
  if (server) {
    try { server.close(); } catch (e) { /* ignore */ }
    try { if (typeof server.closeAllConnections === 'function') server.closeAllConnections(); } catch (e) { /* ignore */ }
    server = null;
  }
  actualPort = 0;
}

function start({ port, version } = {}) {
  stop();
  desiredEnabled = true;
  if (version) hooks.version = version;
  return new Promise((resolve) => {
    const base = Math.max(1024, Math.min(65535, Number(port) || DEFAULT_PORT));
    let attempt = 0;
    const tryListen = (p) => {
      const srv = http.createServer((req, res) => {
        onRequest(req, res).catch((e) => {
          stats.errors++;
          stats.lastError = String((e && e.message) || e);
          try { if (!res.headersSent) sendJson(res, 500, { error: stats.lastError }); else res.end(); } catch (err) { /* ignore */ }
        });
      });
      srv.once('error', (err) => {
        try { srv.close(); } catch (e) { /* ignore */ }
        if ((err.code === 'EADDRINUSE' || err.code === 'EACCES') && attempt < 10) {
          attempt++;
          tryListen(p + 1);
        } else {
          server = null;
          actualPort = 0;
          stats.lastError = String(err.message || err);
          resolve(getStatus());
        }
      });
      srv.listen(p, HOST, () => {
        server = srv;
        actualPort = p;
        stats.startedAt = Date.now();
        stats.lastError = '';
        resolve(getStatus());
      });
    };
    tryListen(base);
  });
}

// 根据设置启用 / 停用 / 换端口
async function apply({ enabled, port, version } = {}) {
  if (version) hooks.version = version;
  if (enabled === false) { stop(); return getStatus(); }
  const cur = getStatus();
  const wantPort = Math.max(1024, Math.min(65535, Number(port) || DEFAULT_PORT));
  if (server && cur.port === wantPort) { desiredEnabled = true; return getStatus(); }
  return start({ port: wantPort, version });
}

module.exports = { configure, start, stop, apply, getStatus, TOOLS };
