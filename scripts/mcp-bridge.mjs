#!/usr/bin/env node
// MicroPilot MCP stdio 桥接：把 stdin 的 JSON-RPC 行转发到 MicroPilot 的本地 MCP HTTP 服务。
// 适用于只支持 stdio 的 MCP 客户端（Claude Desktop、Claude Code 等）。
// 用法：node scripts/mcp-bridge.mjs   （可用环境变量 MICROPILOT_MCP_URL 覆盖地址）
import readline from 'node:readline';

const url = process.env.MICROPILOT_MCP_URL || 'http://127.0.0.1:3927/mcp';

async function forward(line) {
  let id = null;
  try {
    const parsed = JSON.parse(line);
    if (parsed && parsed.id != null) id = parsed.id;
  } catch (e) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
    return;
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: line,
    });
    const text = await res.text();
    if (text.trim()) process.stdout.write(text.trim() + '\n');
  } catch (e) {
    if (id != null) {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0', id,
        error: { code: -32000, message: `无法连接 MicroPilot MCP 服务（${url}）：${e && e.message ? e.message : e}。请确认 MicroPilot 已启动并在 设置 → MCP 服务 中启用。` },
      }) + '\n');
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();
rl.on('line', (line) => {
  const t = line.trim();
  if (!t) return;
  chain = chain.then(() => forward(t));
});
rl.on('close', () => { chain.then(() => process.exit(0)); });
