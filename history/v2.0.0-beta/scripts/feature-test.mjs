// 功能测试：MCP 连接接口 / 性能优化设置 / 插件系统
// 用法：node scripts/feature-test.mjs            （开发版，electron .）
//      MP_FEATURE_EXE=path/to/MicroPilot.exe node scripts/feature-test.mjs （打包版）
import { _electron as electron } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const root = path.resolve(import.meta.dirname, '..');
const exePath = process.env.MP_FEATURE_EXE || '';
const tmpDir = path.join(os.tmpdir(), 'mp-feature-test');
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(path.join(tmpDir, 'userdata'), { recursive: true });
const userDataDir = path.join(tmpDir, 'userdata');
const MCP_BASE = 'http://127.0.0.1:3927';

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

try {
  await main.waitForSelector('.app-shell', { timeout: 25000 });
  await main.evaluate(() => localStorage.clear());
  await main.reload();
  await main.waitForSelector('.app-shell', { timeout: 25000 });
  await main.waitForTimeout(1000);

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

  await step('MCP: settings toggle & port change restart server', async () => {
    await main.evaluate(() => window.api.app.setSettings({ mcpEnabled: false }));
    let down = false;
    try { await fetch(`${MCP_BASE}/health`, { signal: AbortSignal.timeout(1200) }); } catch (e) { down = true; }
    if (!down) throw new Error('MCP should be stopped when disabled');
    await main.evaluate(() => window.api.app.setSettings({ mcpEnabled: true, mcpPort: 3931 }));
    const h2 = await health('http://127.0.0.1:3931', 10000);
    if (!h2.ok) throw new Error('MCP did not restart on new port');
    const st = await main.evaluate(() => window.api.mcp.status());
    if (!st.running || st.port !== 3931) throw new Error('status mismatch: ' + JSON.stringify(st));
    await main.evaluate(() => window.api.app.setSettings({ mcpPort: 3927 }));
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
    // 动画关闭
    await main.locator('.set-row', { hasText: '界面动画与过渡' }).locator('.switch').click();
    await main.waitForTimeout(350);
    s = await getSettings();
    if (s.animations !== false) throw new Error('animations not persisted');
  });

  await step('Perf: status bar shows memory stats; clear output cache works', async () => {
    await main.waitForFunction(() => /MB · \d\d:\d\d/.test(document.querySelector('.statusbar')?.innerText || ''), null, { timeout: 6000 });
    await main.locator('.perf-actions .btn', { hasText: '清空输出缓存' }).click();
    await main.waitForTimeout(400);
    await closeSettings();
    await main.waitForFunction(() => !(document.querySelector('.output-list')?.innerText || '').includes('mcp hello'), null, { timeout: 5000 });
    // 恢复默认，避免影响后续测试
    await main.evaluate(() => window.api.app.setSettings({ perfMode: false, animations: true, lintDebounce: 520, watcherInterval: 2600, perfShowStats: false }));
    await main.waitForTimeout(400);
  });

  // ===================================================================== Plugins
  await step('Plugins: install sample from settings', async () => {
    await openSettings();
    await gotoTab('插件');
    await main.waitForSelector('.plugin-empty');
    await main.locator('.plugin-toolbar .btn', { hasText: '安装示例插件' }).click();
    await main.waitForSelector('.plugin-card', { timeout: 8000 });
    const t = await main.locator('.plugin-list').innerText();
    if (!t.includes('示例插件 · 代码工具') || !t.includes('3 条命令')) throw new Error('sample plugin not listed correctly: ' + t.slice(0, 200));
    if (!fs.existsSync(path.join(userDataDir, 'plugins', 'hello-plugin', 'plugin.json'))) throw new Error('sample plugin files not created');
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

  await step('Plugins: disable, enable, uninstall', async () => {
    await openSettings();
    await gotoTab('插件');
    await main.waitForSelector('.plugin-card');
    // 禁用
    await main.locator('.plugin-card .switch').click();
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
    await main.locator('.plugin-card .switch').click();
    await main.waitForTimeout(500);
    s = await getSettings();
    if ((s.pluginsDisabled || []).includes('hello-plugin')) throw new Error('plugin still disabled');
    // 卸载
    await main.locator('.plugin-card .icon-btn[title="卸载插件"]').click();
    await main.waitForSelector('.plugin-empty', { timeout: 6000 });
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
