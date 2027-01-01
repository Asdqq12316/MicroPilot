// 功能测试：MCP 连接接口 / 性能优化设置 / 插件系统
// 用法：node scripts/feature-test.mjs            （开发版，electron .）
//      MP_FEATURE_EXE=path/to/MicroPilot.exe node scripts/feature-test.mjs （打包版）
import { _electron as electron } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const root = path.resolve(import.meta.dirname, '..');
const exePath = process.env.MP_FEATURE_EXE || '';
const tmpDir = path.join(os.tmpdir(), 'mp-feature-test');
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(path.join(tmpDir, 'userdata'), { recursive: true });
const userDataDir = path.join(tmpDir, 'userdata');
// 实际端口在应用启动后从测试实例的 MCP 状态读取（3927 被其他实例占用时会自动顺延）
let MCP_BASE = 'http://127.0.0.1:3927';

const results = [];
let failed = 0;
let currentStep = 'startup';
function pass(name) { results.push(`PASS  ${name}`); console.log(`PASS  ${name}`); }
function fail(name, err) { failed++; results.push(`FAIL  ${name}: ${err && err.message ? err.message : err}`); console.log(`FAIL  ${name}: ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`); }
async function step(name, fn) {
  currentStep = name;
  try { await fn(); pass(name); } catch (e) { fail(name, e); throw e; }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(base, method, params, id = 1) {
  const res = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} }),
  });
  const text = await res.text();
  if (!text.trim()) return { status: res.status, body: null };
  return { status: res.status, body: JSON.parse(text) };
}
async function tool(base, name, args) {
  const r = await rpc(base, 'tools/call', { name, arguments: args || {} }, Math.floor(Math.random() * 1e6));
  if (!r.body || !r.body.result) throw new Error(`tools/call ${name} 无结果: ${JSON.stringify(r.body).slice(0, 300)}`);
  const text = (r.body.result.content && r.body.result.content[0] && r.body.result.content[0].text) || '';
  if (r.body.result.isError) throw new Error(`工具 ${name} 返回错误: ${text.slice(0, 300)}`);
  try { return JSON.parse(text); } catch (e) { return text; }
}
async function health(base, timeoutMs = 15000) {
  const t0 = Date.now();
  let lastErr = '';
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(`${base}/health`);
      if (res.ok) return await res.json();
    } catch (e) { lastErr = e.message; }
    await sleep(300);
  }
  throw new Error(`无法连接 ${base}/health：${lastErr}`);
}

function startMockAi() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET' && /\/models/.test(req.url)) {
          res.end(JSON.stringify({ data: [{ id: 'mock-model' }, { id: 'mock-coder' }] }));
          return;
        }
        if (req.method === 'POST' && /\/chat\/completions/.test(req.url)) {
          let parsed = {};
          try { parsed = JSON.parse(body || '{}'); } catch (e) { parsed = {}; }
          const msgs = Array.isArray(parsed.messages) ? parsed.messages : [];
          const all = msgs.map((m) => String((m && m.content) || '')).join('\n');
          const isInline = /completion engine|code_before_cursor/i.test(all);
          const content = isInline ? 'print("mock completion")' : 'mock reply from local server';
          res.end(JSON.stringify({ id: 'mock', model: parsed.model || 'mock-model', choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 10 } }));
          return;
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ error: { message: 'not found' } }));
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ base: 'http://127.0.0.1:' + port + '/v1', close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

const app = await electron.launch({
  ...(exePath ? { executablePath: exePath, args: [] } : { args: ['.'] }),
  cwd: root,
  env: {
    ...process.env,
    MICROPILOT_TEST: '1',
    MICROPILOT_USER_DATA: userDataDir,
  },
  timeout: 60000,
});
const consoleErrors = [];
await app.firstWindow({ timeout: 60000 });
let main = null;
for (let i = 0; i < 80; i++) {
  const found = app.windows().find((w) => w.url().includes('index.html'));
  if (found) { main = found; break; }
  await sleep(300);
}
if (!main) throw new Error('main window not found');
main.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 400)); });
main.on('pageerror', (e) => consoleErrors.push(`pageerror[${currentStep}]: ` + String((e && e.stack) || e.message || e).slice(0, 1200)));

const bodyText = async () => (await main.locator('body').innerText()).replace(/\s+/g, ' ');
const waitBody = async (needle, timeout = 15000) => {
  await main.waitForFunction((n) => document.body.innerText.includes(n), needle, { timeout });
};
const openSettings = async () => {
  await main.keyboard.press('Control+,');
  await main.waitForSelector('.settings-layout');
  await main.waitForTimeout(300);
};
const gotoTab = async (label) => {
  await main.locator('.set-nav-item', { hasText: label }).click();
  await main.waitForTimeout(450);
};
const closeSettings = async () => {
  await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
  await main.waitForTimeout(300);
};
const getSettings = () => main.evaluate(() => window.api.app.getSettings());
const runPalette = async (query) => {
  await main.keyboard.press('Control+Shift+P');
  await main.waitForSelector('.palette');
  await main.locator('.palette input').fill(query);
  await main.waitForTimeout(350);
  await main.locator('.palette input').press('Enter');
};

const acceptLanguage = async () => {
  await main.waitForFunction(() => !!document.querySelector('.lang-picker') || !!document.querySelector('.app-shell'), null, { timeout: 30000 });
  if (await main.locator('.lang-picker').count()) {
    const n = await main.locator('.lp-item').count();
    if (n < 10) throw new Error('language picker should list 10 languages, got ' + n);
    await main.locator('[data-lang-confirm]').click();
  }
  await main.waitForSelector('.app-shell', { timeout: 25000 });
};

try {
  await acceptLanguage();
  await main.evaluate(() => localStorage.clear());
  await main.reload();
  await acceptLanguage();
  await main.waitForTimeout(1000);
  for (let i = 0; i < 40; i++) {
    const st = await main.evaluate(() => window.api.mcp.status()).catch(() => null);
    if (st && st.running && st.port) { MCP_BASE = `http://127.0.0.1:${st.port}`; break; }
    await sleep(250);
  }

  // ============================================================ UI 图形图片化
  await step('UI: graphics are pre-rendered images (no runtime SVG icons)', async () => {
    const r = await main.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img.app-logo'));
      const loaded = imgs.filter((i) => i.complete && i.naturalWidth > 0);
      const icons = Array.from(document.querySelectorAll('.ui-ic'));
      const first = icons[0];
      const mask = first ? (getComputedStyle(first).webkitMaskImage || getComputedStyle(first).maskImage || '') : '';
      const svgHosts = ['.titlebar', '.activity-bar', '.welcome', '.wc-hero', '.wc-grid']
        .map((sel) => ({ sel, svg: Array.from(document.querySelectorAll(sel + ' svg')).length }));
      return {
        logoCount: imgs.length,
        logoLoaded: loaded.length,
        logoInTitlebar: !!document.querySelector('.titlebar img.app-logo'),
        iconCount: icons.length,
        iconMask: mask,
        svgHosts,
      };
    });
    if (!r.logoInTitlebar) throw new Error('titlebar logo should be an <img>');
    if (r.logoLoaded < 1 || r.logoLoaded !== r.logoCount) throw new Error('logo images not loaded: ' + JSON.stringify(r));
    if (r.iconCount < 20) throw new Error('expected many .ui-ic image icons, got ' + r.iconCount);
    if (!/icons/.test(r.iconMask)) throw new Error('icon should use pre-rendered sprite as mask: ' + r.iconMask);
    const bad = r.svgHosts.filter((x) => x.svg > 0);
    if (bad.length) throw new Error('runtime svg still rendered: ' + JSON.stringify(bad));
  });

  // ===================================================================== MCP
  await step('MCP: server starts on 127.0.0.1 and health responds', async () => {
    const h = await health(MCP_BASE, 20000);
    if (!h.ok || h.name !== 'micropilot-mcp') throw new Error('unexpected health: ' + JSON.stringify(h));
    if (h.tools !== 16) throw new Error('expected 16 tools, got ' + h.tools);
  });

  await step('MCP: initialize + tools/list + ping', async () => {
    const init = await rpc(MCP_BASE, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'feature-test', version: '1.0' } });
    if (!init.body || !init.body.result) throw new Error('initialize failed: ' + JSON.stringify(init.body).slice(0, 200));
    if (init.body.result.serverInfo.name !== 'micropilot-mcp') throw new Error('bad serverInfo');
    if (init.body.result.protocolVersion !== '2025-03-26') throw new Error('protocolVersion not echoed');
    const notif = await fetch(`${MCP_BASE}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
    if (notif.status !== 202) throw new Error('notification should return 202, got ' + notif.status);
    const list = await rpc(MCP_BASE, 'tools/list', {});
    const names = list.body.result.tools.map((t) => t.name);
    for (const need of ['get_state', 'get_editor_text', 'set_editor_text', 'run_code', 'connect_device', 'write_device_file', 'write_project_file']) {
      if (!names.includes(need)) throw new Error('missing tool ' + need);
    }
    const ping = await rpc(MCP_BASE, 'ping', {});
    if (!ping.body || !ping.body.result) throw new Error('ping failed');
    const unknown = await rpc(MCP_BASE, 'no/such/method', {});
    if (!unknown.body || unknown.body.error.code !== -32601) throw new Error('unknown method should return -32601');
  });

  await step('MCP: editor read/write + run_code on simulator (auto connect)', async () => {
    const code = 'print("mcp hello")\nx = 1 + 2\nprint("sum", x)\n';
    await tool(MCP_BASE, 'set_editor_text', { text: code });
    await main.waitForTimeout(500);
    const ed = await tool(MCP_BASE, 'get_editor_text', {});
    if (!String(ed.text).includes('mcp hello')) throw new Error('editor text not updated: ' + JSON.stringify(ed).slice(0, 200));
    const run = await tool(MCP_BASE, 'run_code', { timeout_ms: 20000 });
    if (!String(run.stdout).includes('mcp hello') || !String(run.stdout).includes('sum 3')) throw new Error('unexpected run output: ' + JSON.stringify(run).slice(0, 400));
    if (!run.auto_connected) throw new Error('should have auto-connected simulator');
    const st = await tool(MCP_BASE, 'get_state', {});
    if (!st.device || !st.device.connected) throw new Error('state should show device connected');
    const ins = await tool(MCP_BASE, 'insert_editor_text', { text: '# inserted by mcp\n' });
    if (!ins.ok) throw new Error('insert failed');
  });

  await step('MCP: device file write/read/list', async () => {
    const w = await tool(MCP_BASE, 'write_device_file', { path: '/mcp_test.txt', content: 'from mcp bridge\nline2' });
    if (!w.ok) throw new Error('write_device_file failed');
    const r = await tool(MCP_BASE, 'read_device_file', { path: '/mcp_test.txt' });
    if (!String(r.content).includes('from mcp bridge')) throw new Error('device file content mismatch: ' + JSON.stringify(r).slice(0, 200));
    const files = await tool(MCP_BASE, 'list_device_files', {});
    if (!files.files.some((f) => f.path === '/mcp_test.txt')) throw new Error('device file not listed: ' + JSON.stringify(files).slice(0, 300));
  });

  await step('MCP: create project in UI, then project file tools', async () => {
    await runPalette('新建项目');
    await main.waitForSelector('.modal .tpl-card', { timeout: 8000 });
    await main.locator('.tpl-card', { hasText: 'I2C 扫描仪' }).click();
    const inputs = main.locator('.modal input.input');
    await inputs.nth(0).fill('mcp_demo');
    await inputs.nth(1).fill(tmpDir);
    await main.locator('.modal-foot .btn.primary', { hasText: '创建项目' }).click();
    await main.waitForSelector('.tab .tab-name', { timeout: 20000 });
    await main.waitForSelector('.monaco-editor', { timeout: 25000 });
    await main.waitForTimeout(1200);
    const list = await tool(MCP_BASE, 'list_project_files', {});
    if (!list.files.includes('main.py')) throw new Error('project files missing main.py: ' + JSON.stringify(list).slice(0, 300));
    const mainSrc = await tool(MCP_BASE, 'read_project_file', { path: 'main.py' });
    if (!String(mainSrc.content).includes('I2C')) throw new Error('unexpected main.py content');
    const w = await tool(MCP_BASE, 'write_project_file', { path: 'lib/mcp_lib.py', content: 'def greet():\n    return "hi from mcp"\n' });
    if (!w.ok) throw new Error('write_project_file failed');
    if (!fs.existsSync(path.join(tmpDir, 'mcp_demo', 'lib', 'mcp_lib.py'))) throw new Error('project file not written to disk');
    const r = await tool(MCP_BASE, 'read_project_file', { path: 'lib/mcp_lib.py' });
    if (!String(r.content).includes('hi from mcp')) throw new Error('read_project_file mismatch');
    const op = await tool(MCP_BASE, 'open_file', { path: 'lib/mcp_lib.py' });
    if (!op.ok) throw new Error('open_file failed');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('mcp_lib.py'), null, { timeout: 10000 });
    let bad = null;
    try { await tool(MCP_BASE, 'read_project_file', { path: '../../outside.txt' }); } catch (e) { bad = e; }
    if (!bad) throw new Error('path traversal should be rejected');
  });

  await step('MCP: get_output + stop_run + disconnect_device', async () => {
    const out = await tool(MCP_BASE, 'get_output', { lines: 200 });
    if (!String(out.text).includes('mcp hello')) throw new Error('output log missing run output');
    const stop = await tool(MCP_BASE, 'stop_run', {});
    if (stop.stopped !== false) throw new Error('stop_run should report nothing running');
    const dc = await tool(MCP_BASE, 'disconnect_device', {});
    if (dc.connected !== false) throw new Error('disconnect failed');
    const st = await tool(MCP_BASE, 'get_state', {});
    if (st.device.connected) throw new Error('state still connected after disconnect');
  });

  await step('MCP: stdio bridge forwards JSON-RPC', async () => {
    const bridge = path.join(root, 'scripts', 'mcp-bridge.mjs');
    const child = spawn(process.execPath, [bridge], { env: { ...process.env, MICROPILOT_MCP_URL: `${MCP_BASE}/mcp` }, stdio: ['pipe', 'pipe', 'pipe'] });
    const lines = [];
    child.stdout.on('data', (d) => { for (const l of String(d).split('\n')) if (l.trim()) lines.push(l.trim()); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'bridge-test', version: '1' } } }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
    const t0 = Date.now();
    while (lines.length < 2 && Date.now() - t0 < 10000) await sleep(150);
    child.kill();
    if (lines.length < 2) throw new Error('stdio bridge returned ' + lines.length + ' responses');
    const r1 = JSON.parse(lines[0]); const r2 = JSON.parse(lines[1]);
    if (r1.id !== 1 || !r1.result || r1.result.serverInfo.name !== 'micropilot-mcp') throw new Error('bad bridge initialize response');
    if (r2.id !== 2 || !Array.isArray(r2.result.tools) || r2.result.tools.length !== 16) throw new Error('bad bridge tools/list response');
  });

  await step('MCP: config builder + export files + tutorial', async () => {
    const cfg = await main.evaluate(() => window.api.mcp.config());
    if (!cfg || !cfg.httpObj || !cfg.httpObj.mcpServers || cfg.httpObj.mcpServers.micropilot.url !== `${MCP_BASE}/mcp`) throw new Error('bad http config: ' + JSON.stringify(cfg).slice(0, 200));
    const std = cfg.stdioObj && cfg.stdioObj.mcpServers && cfg.stdioObj.mcpServers.micropilot;
    if (!std || !std.command || !Array.isArray(std.args) || !/mcp-bridge\.mjs$/.test(std.args[0])) throw new Error('bad stdio config: ' + JSON.stringify(std).slice(0, 200));
    if (!std.env || std.env.ELECTRON_RUN_AS_NODE !== '1' || std.env.MICROPILOT_MCP_URL !== `${MCP_BASE}/mcp`) throw new Error('bad stdio env');
    const expDir = path.join(tmpDir, 'mcp-export');
    const r1 = await main.evaluate((p) => window.api.mcp.exportConfig('http', p), path.join(expDir, 'mcp.json'));
    const r2 = await main.evaluate((p) => window.api.mcp.exportConfig('stdio', p), path.join(expDir, 'mcp-stdio.json'));
    const r3 = await main.evaluate((p) => window.api.mcp.exportConfig('bundle', p), expDir);
    if (!r1 || !fs.existsSync(r1.path)) throw new Error('http export missing');
    if (!r2 || !fs.existsSync(r2.path)) throw new Error('stdio export missing');
    if (!r3 || !r3.paths || r3.paths.length !== 3) throw new Error('bundle export failed: ' + JSON.stringify(r3));
    const tut = fs.readFileSync(path.join(expDir, 'MCP-使用教程.md'), 'utf8');
    if (!tut.includes('MicroPilot MCP 使用教程') || !tut.includes('Claude Desktop') || !tut.includes('mcp-bridge.mjs')) throw new Error('tutorial content incomplete');
    const parsed = JSON.parse(fs.readFileSync(path.join(expDir, 'mcp-stdio.json'), 'utf8'));
    if (parsed.mcpServers.micropilot.env.ELECTRON_RUN_AS_NODE !== '1') throw new Error('exported stdio json invalid');
    // 设置页 MCP 标签应展示导出按钮与教程
    await openSettings();
    await gotoTab('MCP 服务');
    const txt = await main.locator('.settings-content').innerText();
    if (!txt.includes('使用教程') || !txt.includes('导出 mcp.json') || !txt.includes('导出配置包')) throw new Error('MCP settings UI missing tutorial/export: ' + txt.slice(0, 300));
    await closeSettings();
  });

  await step('MCP: settings toggle & port change restart server', async () => {
    const st0 = await main.evaluate(() => window.api.mcp.status());
    const port0 = (st0 && st0.port) || 3927;
    await main.evaluate(() => window.api.app.setSettings({ mcpEnabled: false }));
    let down = false;
    try { await fetch(`${MCP_BASE}/health`, { signal: AbortSignal.timeout(1200) }); } catch (e) { down = true; }
    if (!down) throw new Error('MCP should be stopped when disabled');
    await main.evaluate(() => window.api.app.setSettings({ mcpEnabled: true, mcpPort: 3931 }));
    const h2 = await health('http://127.0.0.1:3931', 10000);
    if (!h2.ok) throw new Error('MCP did not restart on new port');
    const st = await main.evaluate(() => window.api.mcp.status());
    if (!st.running || st.port !== 3931) throw new Error('status mismatch: ' + JSON.stringify(st));
    await main.evaluate((p) => window.api.app.setSettings({ mcpPort: p }), port0);
    const st2 = await main.evaluate(() => window.api.mcp.status());
    if (!st2.running) throw new Error('MCP did not restart on original port: ' + JSON.stringify(st2));
    MCP_BASE = `http://127.0.0.1:${st2.port}`;
    await health(MCP_BASE, 10000);
  });

  // ===================================================================== Performance
  await step('Perf: settings tab shows startup timing and toggles apply', async () => {
    await openSettings();
    await gotoTab('性能');
    await main.waitForSelector('.perf-card');
    const perfText = await main.locator('.settings-content').innerText();
    if (!perfText.includes('上次启动耗时') || !/ms/.test(perfText)) throw new Error('startup timing not shown: ' + perfText.slice(0, 200));
    // 性能模式
    await main.locator('.set-row', { hasText: '性能模式' }).locator('.switch').click();
    await main.waitForTimeout(500);
    let s = await getSettings();
    if (s.perfMode !== true) throw new Error('perfMode not persisted');
    const rm = await main.evaluate(() => document.documentElement.dataset.reducedMotion);
    if (rm !== '1') throw new Error('reduced motion dataset not applied: ' + rm);
    // 状态栏性能指标
    await main.locator('.set-row', { hasText: '状态栏显示性能指标' }).locator('.switch').click();
    await main.waitForTimeout(400);
    s = await getSettings();
    if (s.perfShowStats !== true) throw new Error('perfShowStats not persisted');
    // 语法检查延迟
    await main.locator('.set-row', { hasText: '语法检查延迟' }).locator('button', { hasText: '1000 ms' }).click();
    await main.waitForTimeout(350);
    s = await getSettings();
    if (s.lintDebounce !== 1000) throw new Error('lintDebounce not persisted: ' + s.lintDebounce);
    // 外部修改检测间隔
    await main.locator('.set-row', { hasText: '外部修改检测间隔' }).locator('select').selectOption('0');
    await main.waitForTimeout(350);
    s = await getSettings();
    if (s.watcherInterval !== 0) throw new Error('watcherInterval not persisted: ' + s.watcherInterval);
    // 动效等级滑条拉到最低（性能优先）
    await main.waitForSelector('[data-motion-range]');
    await main.locator('[data-motion-range]').evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '1');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await main.waitForTimeout(350);
    s = await getSettings();
    if (s.motion !== 1 || s.animations !== false) throw new Error('motion level not persisted: ' + JSON.stringify({ motion: s.motion, animations: s.animations }));
  });

  await step('Perf: status bar shows memory stats; clear output cache works', async () => {
    await main.waitForFunction(() => /MB · \d\d:\d\d/.test(document.querySelector('.statusbar')?.innerText || ''), null, { timeout: 6000 });
    await main.locator('.perf-actions .btn', { hasText: '清空输出缓存' }).click();
    await main.waitForTimeout(400);
    await closeSettings();
    await main.waitForFunction(() => !(document.querySelector('.output-list')?.innerText || '').includes('mcp hello'), null, { timeout: 5000 });
    // 恢复默认，避免影响后续测试
    await main.evaluate(() => window.api.app.setSettings({ perfMode: false, motion: 7, animations: true, lintDebounce: 520, watcherInterval: 2600, perfShowStats: false }));
    await main.waitForTimeout(400);
  });

  // ===================================================================== Plugins
  await step('Plugins: install sample from settings', async () => {
    await openSettings();
    await gotoTab('插件');
    await main.waitForSelector('.plugin-card.system', { timeout: 8000 });
    const sysText = await main.locator('.plugin-card.system').innerText();
    if (!sysText.includes('Thonny 文件逻辑') || !sysText.includes('系统插件')) throw new Error('system plugin card missing: ' + sysText.slice(0, 200));
    if (await main.locator('.plugin-card.system .icon-btn[title="卸载插件"]').count()) throw new Error('system plugin should not be uninstallable');
    await main.locator('.plugin-toolbar .btn', { hasText: '安装示例插件' }).click();
    await main.waitForFunction(() => document.querySelectorAll('.plugin-card').length >= 2, null, { timeout: 8000 });
    const t = await main.locator('.plugin-list').innerText();
    if (!t.includes('示例插件 · 代码工具') || !t.includes('4 条命令')) throw new Error('sample plugin not listed correctly: ' + t.slice(0, 200));
    if (!fs.existsSync(path.join(userDataDir, 'plugins', 'hello-plugin', 'plugin.json'))) throw new Error('sample plugin files not created');
    if (!fs.existsSync(path.join(userDataDir, 'plugins', 'hello-plugin', 'style.css'))) throw new Error('sample plugin style.css missing');
    if (!t.includes('界面元素')) throw new Error('permission badges missing: ' + t.slice(0, 300));
    await closeSettings();
  });

  await step('Plugins: commands appear in palette and work on editor', async () => {
    // 打开 main.py
    await main.keyboard.press('Control+P');
    await main.waitForSelector('.palette');
    await main.keyboard.type('main');
    await main.waitForTimeout(350);
    await main.keyboard.press('Enter');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('main.py'), null, { timeout: 8000 });
    await main.waitForTimeout(400);
    // 统计行数
    await runPalette('统计当前文件行数');
    await waitBody('当前文件共', 6000);
    // 插入文件头注释
    await main.waitForTimeout(300);
    await runPalette('插入 MicroPython 文件头注释');
    await waitBody('已插入文件头注释', 6000);
    await main.waitForTimeout(600);
    const ed = await tool(MCP_BASE, 'get_editor_text', {});
    if (!String(ed.text).includes('由 MicroPilot 示例插件生成')) throw new Error('plugin did not modify editor content');
    const out = await tool(MCP_BASE, 'get_output', { lines: 50 });
    if (!String(out.text).includes('[插件]')) throw new Error('plugin output log missing');
  });

  await step('Plugins: UI hooks (status bar item, style file, storage persist)', async () => {
    await runPalette('切换示例插件界面增强');
    await main.waitForSelector('.plugin-status-item', { timeout: 6000 });
    const st = await main.locator('.statusbar').innerText();
    if (!st.includes('示例插件已开启')) throw new Error('status bar item missing: ' + st.slice(0, 200));
    const styled = await main.evaluate(() => !!document.querySelector('style[data-plugin="hello-plugin"]'));
    if (!styled) throw new Error('plugin style not injected');
    await main.waitForTimeout(450);
    const stored = await main.evaluate(() => window.api.plugins.list().then((l) => (l.find((p) => p.id === 'hello-plugin') || {}).storage));
    if (!stored || stored.fancy !== true) throw new Error('plugin storage not persisted: ' + JSON.stringify(stored));
    await runPalette('切换示例插件界面增强');
    await main.waitForFunction(() => !document.querySelector('.plugin-status-item'), null, { timeout: 5000 });
    const styledOff = await main.evaluate(() => !!document.querySelector('style[data-plugin="hello-plugin"]'));
    if (styledOff) throw new Error('plugin style should be removed after toggle off');
  });

  await step('Plugins: UI kit sidebar panel renders and interacts', async () => {
    await main.locator('.activity-btn[data-activity="plugin:hello-panel"]').click();
    await main.waitForSelector('.plugin-panel-host .pk-root', { timeout: 6000 });
    const head = await main.locator('.plugin-panel-host').innerText();
    if (!head.includes('示例插件面板') || !head.includes('UI 组件库')) throw new Error('ui kit panel content missing: ' + head.slice(0, 200));
    await main.locator('.plugin-panel-host .btn', { hasText: '计数 0' }).click();
    await main.waitForFunction(() => (document.querySelector('.plugin-panel-host')?.innerText || '').includes('计数 1'), null, { timeout: 4000 });
    await main.locator('.plugin-panel-host .pk-tab', { hasText: '表格' }).click();
    await main.waitForSelector('.plugin-panel-host .pk-table', { timeout: 4000 });
    await main.locator('.plugin-panel-host .btn', { hasText: '打开对话框' }).click();
    await main.waitForSelector('.pk-dialog', { timeout: 4000 });
    await main.locator('.pk-dialog-foot .btn.primary', { hasText: '确定' }).click();
    await main.waitForFunction(() => !document.querySelector('.pk-dialog'), null, { timeout: 4000 });
    await main.locator('.activity-btn[data-activity="explorer"]').click();
    await main.waitForTimeout(300);
  });

  await step('Plugins: disable, enable, uninstall', async () => {
    await openSettings();
    await gotoTab('插件');
    await main.waitForSelector('.plugin-card');
    const sampleCard = main.locator('.plugin-card', { hasText: '示例插件 · 代码工具' });
    // 禁用
    await sampleCard.locator('.switch').click();
    await main.waitForTimeout(500);
    let s = await getSettings();
    if (!(s.pluginsDisabled || []).includes('hello-plugin')) throw new Error('plugin not marked disabled');
    await closeSettings();
    await main.keyboard.press('Control+Shift+P');
    await main.waitForSelector('.palette');
    await main.locator('.palette input').fill('统计当前文件行数');
    await main.waitForTimeout(350);
    const count = await main.locator('.palette-item').count();
    await main.keyboard.press('Escape');
    if (count !== 0) throw new Error('disabled plugin command still in palette: ' + count);
    // 重新启用
    await openSettings();
    await gotoTab('插件');
    await sampleCard.locator('.switch').click();
    await main.waitForTimeout(500);
    s = await getSettings();
    if ((s.pluginsDisabled || []).includes('hello-plugin')) throw new Error('plugin still disabled');
    // 卸载
    await sampleCard.locator('.icon-btn[title="卸载插件"]').click();
    await main.waitForFunction(() => !(document.querySelector('.plugin-list')?.innerText || '').includes('示例插件'), null, { timeout: 6000 });
    if (fs.existsSync(path.join(userDataDir, 'plugins', 'hello-plugin'))) throw new Error('plugin folder not removed');
    await closeSettings();
  });

  await step('Plugins: install from folder + invalid folder rejected + reload', async () => {
    const src = path.join(tmpDir, 'my-plugin');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, 'plugin.json'), JSON.stringify({ id: 'line-tools', name: '行工具', version: '0.2.0', description: '测试插件', author: 'tester', main: 'index.js' }));
    fs.writeFileSync(path.join(src, 'index.js'), "module.exports = { activate(m) { m.commands.register('shout', '输出欢呼', () => { m.notify.success('插件运行成功'); m.output.log('shout!'); }); } };\n");
    const installed = await main.evaluate((p) => window.api.plugins.installPath(p), src);
    if (!installed || installed.id !== 'line-tools') throw new Error('installPath failed');
    const bad = path.join(tmpDir, 'bad-plugin');
    fs.mkdirSync(bad, { recursive: true });
    const err = await main.evaluate((p) => window.api.plugins.installPath(p).then(() => '').catch((e) => e.message), bad);
    if (!/plugin\.json/.test(err)) throw new Error('invalid plugin folder should be rejected: ' + err);
    await openSettings();
    await gotoTab('插件');
    await main.locator('.plugin-toolbar .btn', { hasText: '重新加载' }).click();
    await main.waitForSelector('.plugin-card');
    const t = await main.locator('.plugin-list').innerText();
    if (!t.includes('行工具') || !t.includes('v0.2.0')) throw new Error('installed folder plugin not listed: ' + t.slice(0, 200));
    await closeSettings();
    await runPalette('输出欢呼');
    await waitBody('插件运行成功', 6000);
    // 清理
    await main.evaluate(() => window.api.plugins.uninstall('line-tools'));
  });

  await step('Plugins: permissions gate + sandbox + security scan blocks risky plugin', async () => {
    const src = path.join(tmpDir, 'perm-plugin');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, 'plugin.json'), JSON.stringify({ id: 'perm-test', name: '权限测试', version: '1.0.0', main: 'index.js', apiVersion: '2', permissions: ['commands', 'storage'] }));
    fs.writeFileSync(path.join(src, 'index.js'), `module.exports = { activate(m) {
      m.storage.set('probe', typeof window === 'undefined' && typeof require === 'undefined' && typeof fetch === 'undefined' && !m.settings && !m.ui && !m.files && !m.net);
      m.commands.register('probe', '权限探针', () => { m.notify.success('probe=' + m.storage.get('probe')); });
    } };`);
    const p1 = await main.evaluate((p) => window.api.plugins.installPath(p), src);
    if (!p1 || p1.id !== 'perm-test') throw new Error('perm plugin install failed');
    if (p1.permissions.includes('settings') || p1.permissions.includes('ui')) throw new Error('permissions not filtered: ' + JSON.stringify(p1.permissions));
    const risky = path.join(tmpDir, 'risky-plugin');
    fs.mkdirSync(risky, { recursive: true });
    fs.writeFileSync(path.join(risky, 'plugin.json'), JSON.stringify({ id: 'risky-test', name: '高风险测试', version: '1.0.0', main: 'index.js', apiVersion: '2', permissions: ['commands'] }));
    fs.writeFileSync(path.join(risky, 'index.js'), "const cp = require('child_process'); module.exports = { activate(m) { cp.exec('calc'); } };");
    const p2 = await main.evaluate((p) => window.api.plugins.installPath(p), risky);
    if (!p2 || !p2.security || p2.security.level !== 'high') throw new Error('risky plugin should be flagged high: ' + JSON.stringify(p2 && p2.security));
    await openSettings();
    await gotoTab('插件');
    await main.locator('.plugin-toolbar .btn', { hasText: '重新加载' }).click();
    await main.waitForSelector('.plugin-card');
    const listText = await main.locator('.plugin-list').innerText();
    if (!listText.includes('权限测试') || !listText.includes('高风险测试')) throw new Error('new plugins not listed: ' + listText.slice(0, 300));
    if (!listText.includes('已拦截') || !listText.includes('高风险')) throw new Error('risky plugin not blocked in UI: ' + listText.slice(0, 400));
    await closeSettings();
    await runPalette('权限探针');
    await waitBody('probe=true', 6000);
  });

  await step('Plugins: repair tool enables safe mode, clears storage, disables all', async () => {
    await openSettings();
    await gotoTab('插件');
    await main.waitForSelector('.plugin-card');
    await main.locator('.plugin-toolbar .btn', { hasText: '修复工具' }).click();
    await main.waitForSelector('.plugin-safemode', { timeout: 10000 });
    await main.waitForSelector('.plugin-repair-report', { timeout: 10000 });
    const s = await getSettings();
    if (s.pluginsSafeMode !== true) throw new Error('safe mode not enabled');
    if (!Array.isArray(s.pluginsDisabled) || s.pluginsDisabled.length < 2) throw new Error('plugins not disabled: ' + JSON.stringify(s.pluginsDisabled));
    if ((s.pluginsDisabled || []).includes('system-thonny')) throw new Error('system plugin must not be disabled by repair');
    const dataDir = path.join(userDataDir, 'plugin-data');
    const left = fs.existsSync(dataDir) ? fs.readdirSync(dataDir).filter((f) => f.endsWith('.json')) : [];
    if (left.length) throw new Error('plugin storage not cleared: ' + left.join(','));
    const reportText = await main.locator('.plugin-repair-report').innerText();
    if (!reportText.includes('安全模式')) throw new Error('repair report missing');
    await main.locator('.plugin-safemode .btn', { hasText: '退出安全模式' }).click();
    await main.waitForFunction(() => !document.querySelector('.plugin-safemode'), null, { timeout: 10000 });
    const s2 = await getSettings();
    if (s2.pluginsSafeMode !== false) throw new Error('safe mode not cleared');
    await main.evaluate(() => Promise.all(['perm-test', 'risky-test'].map((id) => window.api.plugins.uninstall(id))));
    await main.locator('.plugin-toolbar .btn', { hasText: '重新加载' }).click();
    await main.waitForTimeout(600);
    await closeSettings();
  });

  await step('Plugins: install from zip URL via local HTTP server', async () => {
    const zipSrc = path.join(tmpDir, 'url-plugin-src');
    fs.mkdirSync(zipSrc, { recursive: true });
    fs.writeFileSync(path.join(zipSrc, 'plugin.json'), JSON.stringify({ id: 'url-test', name: '链接安装测试', version: '1.2.3', description: 'from url', main: 'index.js', apiVersion: '2', permissions: ['commands', 'notifications'] }));
    fs.writeFileSync(path.join(zipSrc, 'index.js'), "module.exports = { activate(m) { m.commands.register('ping', '链接插件问候', () => m.notify.success('url plugin ok')); } };");
    const zipPath = path.join(tmpDir, 'url-plugin.zip');
    const zr = spawnSync('C:////Windows////System32////tar.exe', ['-a', '-c', '-f', zipPath, '-C', zipSrc, '.'], { windowsHide: true });
    if (zr.status !== 0) throw new Error('zip create failed: ' + String(zr.stderr));
    const server = http.createServer((req, res) => {
      if (req.url === '/plugin.zip') { res.writeHead(200, { 'Content-Type': 'application/zip' }); fs.createReadStream(zipPath).pipe(res); }
      else { res.writeHead(404); res.end(); }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    try {
      const p = await main.evaluate((u) => window.api.plugins.installUrl(u), `http://127.0.0.1:${port}/plugin.zip`);
      if (!p || p.id !== 'url-test' || p.version !== '1.2.3') throw new Error('url install failed: ' + JSON.stringify(p).slice(0, 200));
      if (!fs.existsSync(path.join(userDataDir, 'plugins', 'url-test', 'index.js'))) throw new Error('url plugin files missing');
      await openSettings();
      await gotoTab('插件');
      await main.locator('.plugin-url-input input').fill(`http://127.0.0.1:${port}/plugin.zip`);
      await main.locator('.plugin-url-input .btn', { hasText: '从链接安装' }).click();
      await main.waitForFunction(() => (document.querySelector('.plugin-list')?.innerText || '').includes('链接安装测试'), null, { timeout: 15000 });
      await closeSettings();
      await runPalette('链接插件问候');
      await waitBody('url plugin ok', 6000);
      await main.evaluate(() => window.api.plugins.uninstall('url-test'));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await step('System plugin: Thonny file mode switch, This PC tree, recent files, welcome', async () => {
    const sys = await main.evaluate(() => window.api.plugins.list().then((l) => l.find((p) => p.id === 'system-thonny')));
    if (!sys || !sys.system || !(sys.permissions || []).includes('filesystem')) throw new Error('system plugin manifest invalid: ' + JSON.stringify(sys && { system: sys.system, perms: sys.permissions }));
    const unErr = await main.evaluate(() => window.api.plugins.uninstall('system-thonny').then(() => '').catch((e) => e.message));
    if (!/系统插件/.test(unErr)) throw new Error('system plugin uninstall should be rejected: ' + unErr);
    await openSettings();
    await gotoTab('外观');
    await main.locator('.seg button', { hasText: 'Thonny 风格' }).click();
    await main.waitForTimeout(500);
    const s = await getSettings();
    if (s.fileMode !== 'thonny') throw new Error('fileMode not persisted: ' + s.fileMode);
    await closeSettings();
    await main.waitForFunction(() => document.body.classList.contains('mp-thonny-mode'), null, { timeout: 5000 });
    const hidden = await main.evaluate(() => ['explorer', 'search'].every((a) => {
      const el = document.querySelector('.activity-btn[data-activity="' + a + '"]');
      return !el || getComputedStyle(el).display === 'none';
    }));
    if (!hidden) throw new Error('explorer/search should be hidden in thonny mode');
    if (!(await main.locator('.plugin-panel-host .tf-panel').count())) {
      await main.locator('.activity-btn[data-activity="plugin:thonny-files"]').click();
    }
    await main.waitForSelector('.plugin-panel-host .tf-panel', { timeout: 6000 });
    if (!(await main.locator('.plugin-panel-host .tf-section.pc').count()) || !(await main.locator('.plugin-panel-host .tf-section.dev').count())) {
      throw new Error('thonny panel should have This PC section on top and device section below');
    }
    const devTxt = await main.locator('.plugin-panel-host .tf-section.dev').innerText();
    if (!/设备文件/.test(devTxt)) throw new Error('device pane missing: ' + devTxt.slice(0, 120));
    const roots = await main.locator('.plugin-panel-host .tf-section.pc .tf-tree > div').count();
    if (roots < 2) throw new Error('this pc roots missing: ' + roots);
    await main.locator('.plugin-panel-host .tf-section.pc .tf-row').first().click();
    await main.waitForFunction(() => document.querySelectorAll('.plugin-panel-host .tf-row').length > 1, null, { timeout: 6000 });
    const s2 = await getSettings();
    if (!Array.isArray(s2.recentFiles) || !s2.recentFiles.some((r) => /main\.py$/.test(r.path))) throw new Error('recentFiles not recorded: ' + JSON.stringify(s2.recentFiles));
    // 关闭全部标签页 -> 显示 Thonny 风格欢迎页
    for (let i = 0; i < 20; i++) {
      if (!(await main.locator('.tab').count())) break;
      const firstTab = main.locator('.tab').first();
      await firstTab.hover().catch(() => {});
      await firstTab.locator('.tab-close').click({ timeout: 3000 }).catch(() => {});
      await main.waitForTimeout(380);
      for (let k = 0; k < 2; k++) {
        const discard = main.locator('.modal .btn', { hasText: '不保存' });
        if (!(await discard.count())) break;
        await discard.first().click({ timeout: 3000 }).catch(() => {});
        await main.waitForTimeout(380);
      }
    }
    const tabsLeft = await main.locator('.tab').count();
    const hostHtml = await main.evaluate(() => (document.querySelector('.editor-host')?.innerHTML || '').slice(0, 300));
    if (tabsLeft) {
      const tabNames = await main.evaluate(() => Array.from(document.querySelectorAll('.tab')).map((t) => t.innerText.replace(/\s+/g, ' ').slice(0, 40) + (t.className.includes('active') ? '*' : '')));
      const modalTxt = await main.evaluate(() => (document.querySelector('.modal')?.innerText || '').slice(0, 160).replace(/\s+/g, ' '));
      throw new Error('tabs still open before welcome: ' + tabsLeft + ' ' + JSON.stringify(tabNames) + ' modal=' + modalTxt);
    }
    await main.waitForSelector('.plugin-welcome .tw-wrap', { timeout: 6000 }).catch(() => {
      throw new Error('welcome missing; host=' + hostHtml);
    });
    const wtxt = await main.locator('.plugin-welcome').innerText();
    if (!wtxt.includes('Thonny 文件模式') || !wtxt.includes('最近文件')) throw new Error('thonny welcome missing: ' + wtxt.slice(0, 200));
    await main.locator('.plugin-welcome .tw-recent-row').first().click();
    await main.waitForSelector('.tab.active', { timeout: 6000 });
    // 切回当前布局
    await openSettings();
    await gotoTab('外观');
    await main.locator('.seg button', { hasText: '当前布局' }).click();
    await main.waitForTimeout(500);
    await closeSettings();
    await main.waitForFunction(() => !document.body.classList.contains('mp-thonny-mode'), null, { timeout: 5000 });
    const s3 = await getSettings();
    if (s3.fileMode !== 'micro') throw new Error('fileMode not restored: ' + s3.fileMode);
    if (!(await main.locator('.activity-btn[data-activity="explorer"]').isVisible())) throw new Error('explorer should be visible in micro mode');
  });

  await step('2.3: motion slider, language switch, AI assistant (mock OpenAI), blank project, device new file', async () => {
    // ---- motion slider (1..10) & spinner stays animated at level 1
    await openSettings();
    await gotoTab('性能');
    await main.waitForSelector('[data-motion-range]');
    const setRange = async (v) => {
      await main.locator('[data-motion-range]').evaluate((el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }, v);
    };
    await setRange(1);
    await main.waitForFunction(() => document.documentElement.dataset.motion === '1' && document.documentElement.dataset.reducedMotion === '1', null, { timeout: 5000 });
    const spin = await main.evaluate(() => {
      const el = document.createElement('span');
      el.className = 'spinner';
      document.body.appendChild(el);
      const cs = getComputedStyle(el);
      const r = { d: cs.animationDuration, n: cs.animationName };
      el.remove();
      return r;
    });
    if (spin.n !== 'spin' || spin.d === '0.001ms' || spin.d === '0s') throw new Error('spinner broken at motion level 1: ' + JSON.stringify(spin));
    await setRange(10);
    await main.waitForFunction(() => document.documentElement.dataset.motion === '10' && document.documentElement.dataset.reducedMotion === '0', null, { timeout: 5000 });
    const mv = await main.locator('[data-motion-val]').innerText();
    if (!/10 \/ 10/.test(mv)) throw new Error('motion value not shown: ' + mv);
    const sMotion = await getSettings();
    if (Number(sMotion.motion) !== 10) throw new Error('motion not persisted: ' + sMotion.motion);

    // ---- language switch (10 languages) live updates the UI
    await gotoTab('界面语言');
    await main.waitForSelector('.lang-grid .lang-opt');
    const langCount = await main.locator('.lang-grid .lang-opt').count();
    if (langCount !== 10) throw new Error('expected 10 languages, got ' + langCount);
    await main.locator('[data-set-lang="en-US"]').click();
    await main.waitForFunction(() => document.documentElement.lang === 'en-US' && document.querySelector('.activity-btn[data-activity="explorer"]')?.title === 'Explorer', null, { timeout: 6000 });
    const enNav = await main.locator('.set-nav-item').first().innerText();
    if (!/Appearance/.test(enNav)) throw new Error('settings nav not translated: ' + enNav);
    await main.locator('[data-set-lang="zh-CN"]').click();
    await main.waitForFunction(() => document.documentElement.lang === 'zh-CN' && document.querySelector('.activity-btn[data-activity="explorer"]')?.title === '资源管理器', null, { timeout: 6000 });

    // ---- AI assistant settings (anti-Anthropic notice + OpenAI-compatible endpoint)
    await gotoTab('AI 助手');
    await main.waitForSelector('[data-ai-anti]');
    const anti = await main.locator('[data-ai-anti]').innerText();
    if (!/反对Anthropic/.test(anti)) throw new Error('anti-Anthropic notice missing: ' + anti);
    const mock = await startMockAi();
    try {
      await main.locator('[data-ai-base]').fill(mock.base);
      await main.locator('[data-ai-key]').fill('sk-test-local');
      await main.locator('[data-ai-model]').fill('mock-model');
      await main.waitForTimeout(500);
      const sAi = await getSettings();
      if (sAi.aiBaseUrl !== mock.base || sAi.aiApiKey !== 'sk-test-local' || sAi.aiModel !== 'mock-model') throw new Error('AI settings not persisted: ' + JSON.stringify({ b: sAi.aiBaseUrl, m: sAi.aiModel }));
      await main.locator('[data-ai-models]').click();
      await main.waitForSelector('.ai-models .chip', { timeout: 8000 });
      const modelsTxt = await main.locator('.ai-models').innerText();
      if (!/mock-model/.test(modelsTxt)) throw new Error('model list missing: ' + modelsTxt);
      await main.locator('[data-ai-test]').click();
      await main.waitForFunction(() => /已连接 AI 服务/.test(document.querySelector('[data-ai-msg]')?.innerText || ''), null, { timeout: 8000 });
      const chat = await main.evaluate(() => window.api.ai.chat({ messages: [{ role: 'user', content: 'hi' }] }));
      if (!chat || !/mock reply/.test(chat.text || '')) throw new Error('AI chat failed: ' + JSON.stringify(chat));
      const comp = await main.evaluate(() => window.api.ai.complete({ prefix: 'import time\n', suffix: '', language: 'python' }));
      if (!comp || !/mock completion/.test(comp.text || '')) throw new Error('AI complete failed: ' + JSON.stringify(comp));
      try {
        await main.waitForFunction(() => window.__mp && window.__mp.aiInline && window.__mp.aiInline().enabled === true, null, { timeout: 5000 });
      } catch (e) {
        const dbg = await main.evaluate(async () => ({
          mp: !!window.__mp,
          ai: window.__mp && window.__mp.aiInline ? window.__mp.aiInline() : null,
          s: await window.api.app.getSettings(),
        }));
        throw new Error('aiInline not enabled: ' + JSON.stringify({ mp: dbg.mp, ai: dbg.ai, aiEnabled: dbg.s.aiEnabled, aiInlineComplete: dbg.s.aiInlineComplete, aiBaseUrl: dbg.s.aiBaseUrl, aiModel: dbg.s.aiModel, hasKey: !!dbg.s.aiApiKey }));
      }
      // Anthropic endpoints must be rejected
      await main.locator('[data-ai-base]').fill('https://api.anthropic.com/v1');
      await main.waitForTimeout(400);
      const antiErr = await main.evaluate(() => window.api.ai.chat({ messages: [{ role: 'user', content: 'hi' }] }).then(() => '').catch((e) => String(e.message || e)));
      if (!/反对Anthropic/.test(antiErr)) throw new Error('Anthropic endpoint should be rejected: ' + antiErr);
      await main.locator('[data-ai-base]').fill(mock.base);
      await main.waitForTimeout(400);
    } finally {
      await main.locator('[data-ai-base]').fill('');
      await main.locator('[data-ai-key]').fill('');
      await main.locator('[data-ai-model]').fill('');
      await main.waitForTimeout(300);
      await mock.close();
    }
    await closeSettings();

    // ---- AI panel in the activity bar
    await main.locator('.activity-btn[title="AI 助手"]').click();
    await main.waitForSelector('.ai-panel');
    const aiPanelTxt = await main.locator('.ai-panel').innerText();
    if (!/反对Anthropic/.test(aiPanelTxt)) throw new Error('AI panel notice missing: ' + aiPanelTxt.slice(0, 120));

    // ---- blank project template
    const tpls = await main.evaluate(() => window.api.project.templates());
    if (!tpls.some((x) => x.id === 'blank')) throw new Error('blank template missing');
    await main.evaluate((dir) => window.api.project.create({ templateId: 'blank', name: 'blank_proj', parentDir: dir }), tmpDir);
    const blankPath = path.join(tmpDir, 'blank_proj', 'main.py');
    if (!fs.existsSync(blankPath)) throw new Error('blank project main.py missing');
    if (/Pin\(|while True|print\(/.test(fs.readFileSync(blankPath, 'utf8'))) throw new Error('blank template should not include sample code');

    // ---- create a file directly on the device from the device panel
    await main.locator('.activity-btn[data-activity="device"]').click();
    await main.waitForTimeout(500);
    if (!(await main.locator('.dev-card').count())) {
      const heroBtn = main.locator('.dev-connect-btns .btn').first();
      if (await heroBtn.count()) { await heroBtn.click(); await main.waitForSelector('.dev-card', { timeout: 25000 }); }
    }
    await main.locator('.dfh-actions .icon-btn[title="新建设备文件"]').click();
    await main.waitForSelector('.modal input.input');
    // PromptModal 会在挂载 30ms 后按扩展名设置选区，等它完成后再填写，避免选区竞争把值拼成 .py.py
    await main.waitForTimeout(180);
    await main.locator('.modal input.input').fill('/auto_new.py');
    await main.waitForTimeout(80);
    const typedPath = await main.locator('.modal input.input').inputValue();
    if (typedPath !== '/auto_new.py') throw new Error('device file path input mismatch: ' + typedPath);
    await main.locator('.modal-foot .btn.primary').click();
    await main.waitForFunction(() => document.body.innerText.includes('已在设备上创建 /auto_new.py'), null, { timeout: 15000 });
    await main.waitForTimeout(900);
    const dfiles = await main.evaluate(() => ((window.__mp && window.__mp.device && window.__mp.device.state && window.__mp.device.state.files) || []).map((f) => f.path));
    if (!dfiles.some((x) => /auto_new\.py$/.test(x))) throw new Error('new device file missing: ' + JSON.stringify(dfiles));
    const disc = main.locator('.dev-footer-tools .btn', { hasText: '断开连接' });
    if (await disc.count()) { await disc.first().click().catch(() => {}); await main.waitForTimeout(500); }
    // 恢复默认动效等级，避免影响后续主题测试
    await openSettings();
    await gotoTab('性能');
    await main.waitForSelector('[data-motion-range]');
    await setRange(7);
    await closeSettings();
  });

  await step('Theme: switch between 专业 and 绚丽 styles (dark & light)', async () => {
    const rootVars = () => main.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        style: document.documentElement.dataset.style,
        theme: document.documentElement.dataset.theme,
        bgApp: cs.getPropertyValue('--bg-app').trim(),
        accent: cs.getPropertyValue('--accent').trim(),
        accent2: cs.getPropertyValue('--accent-2').trim(),
        radius: cs.getPropertyValue('--radius').trim(),
        font: cs.getPropertyValue('--font-ui').trim(),
      };
    });
    await openSettings();
    await gotoTab('外观');
    const styleRow = main.locator('.set-row', { hasText: '界面风格' });
    const themeRow = main.locator('.set-row', { hasText: '界面主题' });
    let v = await rootVars();
    if (v.style !== 'professional') throw new Error('default style should be professional: ' + JSON.stringify(v));
    await styleRow.locator('.seg button', { hasText: '绚丽' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.style === 'vivid', null, { timeout: 5000 });
    await main.waitForTimeout(400);
    v = await rootVars();
    if (v.bgApp.toLowerCase() !== '#070b12') throw new Error('vivid dark --bg-app mismatch: ' + v.bgApp);
    if (v.accent !== '#4d8dff') throw new Error('vivid accent mismatch: ' + v.accent);
    if (v.accent2 !== '#38bdf8') throw new Error('vivid accent-2 mismatch: ' + v.accent2);
    if (v.radius !== '10px') throw new Error('vivid radius mismatch: ' + v.radius);
    if (!/Inter/.test(v.font)) throw new Error('vivid font mismatch: ' + v.font);
    let s = await getSettings();
    if (s.style !== 'vivid') throw new Error('style not persisted: ' + s.style);
    await themeRow.locator('.seg button', { hasText: '亮色' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 5000 });
    await main.waitForTimeout(350);
    v = await rootVars();
    if (v.bgApp.toLowerCase() !== '#eef2f8') throw new Error('vivid light --bg-app mismatch: ' + v.bgApp);
    await themeRow.locator('.seg button', { hasText: '暗色' }).click();
    await styleRow.locator('.seg button', { hasText: '专业' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.style === 'professional', null, { timeout: 5000 });
    await main.waitForTimeout(350);
    v = await rootVars();
    if (v.bgApp.toLowerCase() !== '#171717') throw new Error('professional --bg-app mismatch: ' + v.bgApp);
    if (v.accent !== '#4a7fb5') throw new Error('professional accent mismatch: ' + v.accent);
    if (v.radius !== '4px') throw new Error('professional radius mismatch: ' + v.radius);
    s = await getSettings();
    if (s.style !== 'professional') throw new Error('style not restored: ' + s.style);
    await closeSettings();
  });

  await step('Simulator: quick reconnect keeps session alive and REPL works', async () => {
    const devBtn = main.locator('.activity-btn[title="设备与模拟器"]');
    if (!(await main.locator('.device-panel').first().isVisible().catch(() => false))) {
      await devBtn.click();
      await main.waitForTimeout(500);
    }
    const disc = main.locator('.dev-footer-tools .btn', { hasText: '断开连接' });
    if (await disc.count()) {
      await disc.first().click();
      await main.waitForSelector('.dev-hero', { timeout: 10000 });
    }
    await main.waitForSelector('.dev-connect-btns .btn', { timeout: 10000 });
    if ((await main.locator('.dev-connect-btns .btn').count()) < 2) throw new Error('simulator and serial connect buttons should have equal prominence');
    await main.locator('.dev-connect-btns .btn').first().click();
    await main.waitForSelector('.dev-card', { timeout: 25000 });
    await main.waitForTimeout(120);
    // 立即断开并重连：旧 Python 进程在 stop() 后 400ms 被回收，它的退出事件不能误伤新会话
    await main.locator('.dev-footer-tools .btn', { hasText: '断开连接' }).click();
    await main.waitForSelector('.dev-connect-btns .btn', { timeout: 8000 });
    await main.locator('.dev-connect-btns .btn').first().click();
    await main.waitForSelector('.dev-card', { timeout: 25000 });
    await main.waitForTimeout(1300);
    if (!(await main.locator('.dev-card').count()) || (await main.locator('.dev-hero').count())) {
      throw new Error('simulator did not stay connected after quick reconnect');
    }
    const cardText = (await main.locator('.dev-card').innerText()).replace(/\s+/g, ' ');
    if (!cardText.includes('已连接') || !cardText.includes('MicroPython')) throw new Error('unexpected device card: ' + cardText);
    await main.locator('.panel-tab', { hasText: 'REPL 终端' }).click();
    await main.waitForTimeout(500);
    const box = await main.locator('.repl-term').boundingBox();
    await main.mouse.click(box.x + 60, box.y + 40);
    await main.waitForTimeout(200);
    await main.keyboard.type('print(6*7)');
    await main.keyboard.press('Enter');
    await main.waitForFunction(() => /(^|[^0-9])42([^0-9]|$)/.test(document.querySelector('.repl-term')?.innerText || ''), null, { timeout: 8000 });
    await main.locator('.dev-footer-tools .btn', { hasText: '断开连接' }).click();
    await main.waitForSelector('.dev-hero', { timeout: 10000 });
  });

  const realErrors = consoleErrors.filter((e) => !/Security Warning|Content-Security-Policy|Autofill|DevTools/i.test(e));
  if (realErrors.length) fail('renderer console clean', new Error(realErrors.slice(0, 6).join(' || ')));
  else pass('renderer console clean');
} catch (e) {
  console.log('ABORTED at failure:', e && e.message);
} finally {
  try { await main.evaluate(() => window.api.app.confirmClose()); } catch (e) { /* ignore */ }
  await sleep(500);
  await app.close().catch(() => {});
  console.log('\n===== SUMMARY =====');
  for (const r of results) console.log(r);
  console.log(`failed: ${failed}, consoleErrors: ${consoleErrors.length}`);
  if (consoleErrors.length) for (const e of consoleErrors.slice(0, 10)) console.log('  CE:', e);
  process.exit(failed ? 1 : 0);
}
