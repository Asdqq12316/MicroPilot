import { _electron as electron } from 'playwright-core';
import path from 'path';
import fs from 'fs';
import os from 'os';

const root = path.resolve(import.meta.dirname, '..');
const exePath = process.env.MP_E2E_EXE || '';
const shotDir = process.env.MP_E2E_SHOTS || path.join(root, 'screenshots');
fs.mkdirSync(shotDir, { recursive: true });
const tmpDir = path.join(os.tmpdir(), 'mp-e2e');
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(path.join(tmpDir, 'backup'), { recursive: true });
const userDataDir = path.join(tmpDir, 'userdata');
fs.mkdirSync(userDataDir, { recursive: true });
const savePath = path.join(tmpDir, 'saved_untitled.py');

const results = [];
let failed = 0;
let currentStep = 'startup';
function pass(name) { results.push(`PASS  ${name}`); console.log(`PASS  ${name}`); }
function fail(name, err) { failed++; results.push(`FAIL  ${name}: ${err && err.message ? err.message : err}`); console.log(`FAIL  ${name}: ${err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err}`); }
async function step(name, fn) {
  currentStep = name;
  try { await fn(); pass(name); } catch (e) { fail(name, e); throw e; }
}

const app = await electron.launch({
  ...(exePath ? { executablePath: exePath, args: [] } : { args: ['.'] }),
  cwd: root,
  env: {
    ...process.env,
    MICROPILOT_TEST: '1',
    MICROPILOT_USER_DATA: userDataDir,
    MICROPILOT_TEST_DIALOG_DIR: path.join(tmpDir, 'backup'),
    MICROPILOT_TEST_SAVE_PATH: savePath,
  },
  timeout: 60000,
});
const consoleErrors = [];
app.process().stderr?.on('data', (d) => {
  const t = String(d);
  if (/error|exception/i.test(t) && !/Security Warning|DevTools/i.test(t)) console.log('[electron:err]', t.trim().slice(0, 300));
});
await app.firstWindow({ timeout: 60000 });
let main = null;
for (let i = 0; i < 80; i++) {
  const found = app.windows().find((w) => w.url().includes('index.html'));
  if (found) { main = found; break; }
  await new Promise((r) => setTimeout(r, 300));
}
if (!main) throw new Error('main window not found');
main.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 400)); });
main.on('pageerror', (e) => consoleErrors.push(`pageerror[${currentStep}]: ` + String((e && e.stack) || e.message || e).slice(0, 1200)));

const shot = async (name) => { await main.screenshot({ path: path.join(shotDir, name + '.png') }); };
const text = async (sel) => (await main.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const waitText = async (sel, needle, timeout = 15000) => {
  await main.waitForFunction(({ sel, needle }) => {
    const el = document.querySelector(sel);
    return !!(el && el.innerText && el.innerText.includes(needle));
  }, { sel, needle }, { timeout });
};
const waitBody = async (needle, timeout = 15000) => {
  await main.waitForFunction((needle) => document.body.innerText.includes(needle), needle, { timeout });
};

const acceptLanguage = async () => {
  await main.waitForFunction(() => !!document.querySelector('.lang-picker') || !!document.querySelector('.app-shell'), null, { timeout: 30000 });
  if (await main.locator('.lang-picker').count()) {
    const n = await main.locator('.lp-item').count();
    if (n < 10) throw new Error('language picker should list 10 languages, got ' + n);
    await main.locator('[data-lang-confirm]').click();
  }
  await main.waitForSelector('.app-shell', { timeout: 20000 });
};

try {
  await acceptLanguage();
  await main.evaluate(() => localStorage.clear());
  await main.reload();
  await acceptLanguage();
  await main.waitForTimeout(900);
  await step('welcome page renders', async () => {
    await main.waitForSelector('.welcome');
    await waitBody('80 项实用功能');
    await shot('01-welcome');
  });

  await step('vivid style (绚丽) selectable in appearance settings', async () => {
    await main.keyboard.press('Control+,');
    await main.waitForSelector('.settings-layout');
    await main.waitForTimeout(350);
    await main.locator('.set-row', { hasText: '界面风格' }).locator('.seg button', { hasText: '绚丽' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.style === 'vivid', null, { timeout: 5000 });
    await main.waitForTimeout(500);
    await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
    await main.waitForTimeout(450);
    await shot('21-style-vivid-welcome');
    // 切回专业风格，后续步骤继续以专业风格运行
    await main.keyboard.press('Control+,');
    await main.waitForSelector('.settings-layout');
    await main.waitForTimeout(350);
    await main.locator('.set-row', { hasText: '界面风格' }).locator('.seg button', { hasText: '专业' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.style === 'professional', null, { timeout: 5000 });
    await main.waitForTimeout(450);
    await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
    await main.waitForTimeout(400);
  });

  await step('connect built-in simulator with progress', async () => {
    await main.locator('.wc-action', { hasText: '连接内置模拟器' }).click();
    await main.waitForSelector('.dev-card', { timeout: 25000 });
    await main.waitForFunction(() => document.querySelector('.statusbar')?.innerText.includes('内置模拟器'), null, { timeout: 15000 });
    await main.waitForTimeout(500);
    const t = await text('.dev-card');
    if (!t.includes('已连接')) throw new Error('device card missing 已连接: ' + t);
    if (!t.includes('MicroPython')) throw new Error('device info missing MicroPython: ' + t);
    await shot('02-device-connected');
  });

  await step('REPL terminal accepts commands', async () => {
    await main.locator('.panel-tab', { hasText: 'REPL 终端' }).click();
    await main.waitForTimeout(600);
    const box = await main.locator('.repl-term').boundingBox();
    await main.mouse.click(box.x + 60, box.y + 40);
    await main.waitForTimeout(200);
    await main.keyboard.type('print("hello repl")');
    await main.keyboard.press('Enter');
    await main.waitForTimeout(900);
    await shot('03-repl');
  });

  await step('create project from I2C template', async () => {
    await main.locator('.wc-action', { hasText: '新建项目' }).click();
    await main.waitForSelector('.modal .tpl-card');
    await main.locator('.tpl-card', { hasText: 'I2C 扫描仪' }).click();
    const inputs = main.locator('.modal input.input');
    await inputs.nth(0).fill('e2e_demo');
    await inputs.nth(1).fill(tmpDir);
    await main.locator('.modal-foot .btn.primary', { hasText: '创建项目' }).click();
    await main.waitForSelector('.tab .tab-name', { timeout: 15000 });
    await main.waitForSelector('.monaco-editor', { timeout: 20000 });
    await main.waitForTimeout(1600);
    const tabText = await text('.tab.active');
    if (!tabText.includes('main.py')) throw new Error('active tab is not main.py: ' + tabText);
    if (!fs.existsSync(path.join(tmpDir, 'e2e_demo', 'main.py'))) throw new Error('project files not created');
    await waitBody('无问题', 8000);
    await shot('04-project-editor');
  });

  await step('F5 runs template on device and streams output', async () => {
    await main.keyboard.press('F5');
    await main.waitForFunction(() => document.querySelector('.output-list')?.innerText.includes('扫描完成'), null, { timeout: 25000 });
    const out = await text('.output-list');
    if (!out.includes('I2C')) throw new Error('unexpected output: ' + out.slice(0, 200));
    await main.waitForTimeout(700);
    await shot('05-run-output');
  });

  await step('syntax errors shown in problems panel, then fixed', async () => {
    await main.locator('.editor-host').click({ position: { x: 320, y: 180 } });
    const bad = 'import time\ndef broken(:\n    pass\n';
    await main.evaluate((c) => window.api.clipboard.writeText(c), bad);
    await main.keyboard.press('Control+A');
    await main.keyboard.press('Control+V');
    await main.waitForFunction(() => document.querySelector('.statusbar')?.innerText.includes('个错误'), null, { timeout: 10000 });
    await main.locator('.status-item.has-err').click();
    await main.waitForSelector('.problem-row', { timeout: 5000 });
    await main.waitForTimeout(400);
    await shot('06-problems');
    const good = 'import time\ncount = 0\nwhile True:\n    count += 1\n    print("tick", count)\n    time.sleep(0.4)\n';
    await main.locator('.editor-host').click({ position: { x: 320, y: 180 } });
    await main.evaluate((c) => window.api.clipboard.writeText(c), good);
    await main.keyboard.press('Control+A');
    await main.keyboard.press('Control+V');
    await main.waitForFunction(() => document.querySelector('.statusbar')?.innerText.includes('无问题'), null, { timeout: 10000 });
    await main.keyboard.press('Control+s');
    await waitBody('已保存 main.py', 8000);
    const onDisk = fs.readFileSync(path.join(tmpDir, 'e2e_demo', 'main.py'), 'utf8');
    if (!onDisk.includes('print("tick", count)')) throw new Error('file content not saved to disk');
  });

  await step('F5 infinite loop streams, Ctrl+F2 interrupts', async () => {
    await main.keyboard.press('F5');
    await main.waitForFunction(() => document.querySelector('.output-list')?.innerText.includes('tick 1'), null, { timeout: 25000 });
    await main.waitForSelector('.status-stop', { timeout: 5000 });
    await main.waitForTimeout(900);
    await main.keyboard.press('Control+F2');
    await main.waitForFunction(() => !document.querySelector('.status-stop'), null, { timeout: 15000 });
    await main.waitForTimeout(500);
    await shot('07-interrupted');
  });

  await step('upload current file to device', async () => {
    const devBtn = main.locator('.activity-btn[title="设备与模拟器"]');
    await devBtn.click();
    try {
      await main.waitForSelector('.dev-card', { timeout: 1500 });
    } catch (e) {
      await devBtn.click();
      await main.waitForSelector('.dev-card', { timeout: 5000 });
    }
    await main.locator('.dev-actions .btn', { hasText: '上传当前文件' }).click();
    await waitBody('已上传 main.py', 15000);
    await main.waitForTimeout(900);
    const files = await text('.dev-files');
    if (!files.includes('main.py')) throw new Error('uploaded file not listed: ' + files);
    await shot('08-device-files');
  });

  await step('sync project to device', async () => {
    await main.locator('.dev-actions .btn', { hasText: '同步项目' }).click();
    await waitBody('项目已同步到设备', 30000);
    await main.waitForTimeout(800);
    const files = await text('.dev-files');
    if (!files.includes('README.md')) throw new Error('README.md not synced: ' + files);
  });

  await step('backup device files to local folder', async () => {
    await main.locator('.dev-actions .btn', { hasText: '备份文件' }).click();
    await waitBody('已备份', 30000);
    await main.waitForTimeout(500);
    if (!fs.existsSync(path.join(tmpDir, 'backup', 'main.py'))) throw new Error('backup main.py missing');
    if (!fs.existsSync(path.join(tmpDir, 'backup', 'README.md'))) throw new Error('backup README.md missing');
  });

  await step('device file manager: open, rename, new folder, delete', async () => {
    // new folder
    await main.locator('.dfh-actions .icon-btn[title="新建设备目录"]').click();
    await main.waitForSelector('.modal input.input');
    await main.locator('.modal input.input').fill('/data');
    await main.locator('.modal-foot .btn.primary').click();
    await waitBody('已创建设备目录 /data', 10000);
    await main.waitForTimeout(700);
    // create a new file directly on the device
    await main.locator('.dfh-actions .icon-btn[title="新建设备文件"]').click();
    await main.waitForSelector('.modal input.input');
    await main.locator('.modal input.input').fill('/new_dev.py');
    await main.locator('.modal-foot .btn.primary').click();
    await waitBody('已在设备上创建 /new_dev.py', 15000);
    await main.waitForTimeout(900);
    if (!(await main.locator('.tab.active').innerText()).includes('new_dev.py')) throw new Error('new device file did not open');
    await main.locator('.dev-file-row', { hasText: 'main.py' }).first().locator('.df-name').click();
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('main.py'), null, { timeout: 10000 });
    // rename README.md -> NOTES.md
    const row = main.locator('.dev-file-row', { hasText: 'README.md' }).first();
    await row.hover();
    await row.locator('.icon-btn[title="重命名"]').click();
    await main.waitForSelector('.modal input.input');
    await main.locator('.modal input.input').fill('NOTES.md');
    await main.locator('.modal-foot .btn.primary').click();
    await waitBody('已重命名为 NOTES.md', 10000);
    await main.waitForTimeout(800);
    // open main.py from device
    const mrow = main.locator('.dev-file-row', { hasText: 'main.py' }).first();
    await mrow.locator('.df-name').click();
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('main.py') && !!document.querySelector('.tab.active.device-tab'), null, { timeout: 15000 });
    await main.waitForTimeout(600);
    // delete NOTES.md
    const nrow = main.locator('.dev-file-row', { hasText: 'NOTES.md' }).first();
    await nrow.hover();
    await nrow.locator('.icon-btn[title="删除"]').click();
    await main.waitForSelector('.modal-foot .btn.danger');
    await main.locator('.modal-foot .btn.danger').click();
    await waitBody('已删除 NOTES.md', 10000);
    await main.waitForTimeout(700);
    await shot('09-device-file-manager');
  });

  await step('explorer: create, rename, delete file; tree refresh', async () => {
    await main.locator('.activity-btn[title="资源管理器"]').click();
    await main.waitForSelector('.explorer .tree-row');
    await main.locator('.side-actions .icon-btn[title="新建文件"]').click();
    await main.waitForSelector('.modal input.input');
    await main.locator('.modal input.input').fill('lib/test.py');
    await main.locator('.modal-foot .btn.primary').click();
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('test.py'), null, { timeout: 10000 });
    await main.waitForSelector('.tree-row .tree-name:text("test.py")', { timeout: 8000 });
    // rename via context menu
    await main.locator('.tree-row', { hasText: 'test.py' }).click({ button: 'right' });
    await main.waitForSelector('.ctx-menu');
    await main.locator('.ctx-item', { hasText: '重命名' }).click();
    await main.waitForSelector('.modal input.input');
    await main.locator('.modal input.input').fill('sensor.py');
    await main.locator('.modal-foot .btn.primary').click();
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('sensor.py'), null, { timeout: 10000 });
    // delete via context menu
    await main.waitForTimeout(500);
    await main.locator('.tree-row', { hasText: 'sensor.py' }).click({ button: 'right' });
    await main.waitForSelector('.ctx-menu');
    await main.locator('.ctx-item', { hasText: '删除' }).click();
    await main.waitForSelector('.modal-foot .btn.danger');
    await main.locator('.modal-foot .btn.danger').click();
    await waitBody('已删除 sensor.py', 10000);
    await main.waitForTimeout(900);
    await shot('10-explorer');
  });

  await step('project full-text search + jump to result', async () => {
    await main.locator('.activity-btn[title="全局搜索"]').click();
    await main.waitForSelector('.search-input');
    await main.locator('.search-input').fill('tick');
    await main.waitForSelector('.sr-row', { timeout: 10000 });
    const sum = await text('.search-sum');
    if (!/个结果/.test(sum)) throw new Error('missing search summary: ' + sum);
    await shot('11-search');
    await main.locator('.sr-row').first().click();
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('main.py'), null, { timeout: 8000 });
  });

  await step('command palette toggles theme (dark -> light -> dark)', async () => {
    await main.keyboard.press('Control+Shift+P');
    await main.waitForSelector('.palette');
    await main.locator('.palette input').fill('主题');
    await main.waitForTimeout(300);
    await shot('12-palette');
    await main.locator('.palette input').press('Enter');
    await main.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 8000 });
    await main.waitForTimeout(700);
    await shot('13-light-theme');
    await main.keyboard.press('Control+Shift+P');
    await main.waitForSelector('.palette');
    await main.locator('.palette input').fill('主题');
    await main.waitForTimeout(250);
    await main.locator('.palette input').press('Enter');
    await main.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 8000 });
    await main.waitForTimeout(400);
  });

  await step('quick open (Ctrl+P) opens project file', async () => {
    await main.keyboard.press('Control+P');
    await main.waitForSelector('.palette');
    await main.keyboard.type('readme');
    await main.waitForTimeout(400);
    const first = await text('.palette-item.active .pi-title');
    if (!/README/i.test(first)) throw new Error('quick open did not match README: ' + first);
    await main.keyboard.press('Enter');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('README.md'), null, { timeout: 8000 });
  });

  await step('settings modal renders and updates option', async () => {
    await main.keyboard.press('Control+,');
    await main.waitForSelector('.settings-layout');
    await main.waitForTimeout(400);
    await shot('14-settings-appearance');
    await main.locator('.set-nav-item', { hasText: '运行环境' }).click();
    await main.waitForTimeout(400);
    const tc = await text('.tool-cards');
    if (!tc.includes('Python')) throw new Error('toolchain cards missing python: ' + tc);
    await shot('15-settings-runtime');
    await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
    await main.waitForTimeout(300);
  });

  await step('motion slider, AI panel, language settings, blank project entry', async () => {
    await main.keyboard.press('Control+,');
    await main.waitForSelector('.settings-layout');
    await main.locator('.set-nav-item', { hasText: '性能' }).click();
    await main.waitForSelector('[data-motion-range]');
    await main.locator('[data-motion-range]').evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '3');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await main.waitForFunction(() => document.documentElement.dataset.motion === '3', null, { timeout: 5000 });
    const mv = await text('[data-motion-val]');
    if (!mv.includes('3 / 10')) throw new Error('motion value not updated: ' + mv);
    const spinDur = await main.evaluate(() => {
      const el = document.createElement('span');
      el.className = 'spinner';
      document.body.appendChild(el);
      const d = getComputedStyle(el).animationDuration;
      const n = getComputedStyle(el).animationName;
      el.remove();
      return { d, n };
    });
    if (spinDur.d === '0.001ms' || spinDur.d === '0s' || spinDur.n !== 'spin') throw new Error('spinner animation was disabled: ' + JSON.stringify(spinDur));
    await main.locator('.set-nav-item', { hasText: '界面语言' }).click();
    await main.waitForSelector('.lang-grid .lang-opt');
    const langCount = await main.locator('.lang-grid .lang-opt').count();
    if (langCount !== 10) throw new Error('expected 10 languages, got ' + langCount);
    await shot('24-settings-language');
    await main.locator('.set-nav-item', { hasText: 'AI 助手' }).click();
    await main.waitForSelector('[data-ai-anti]');
    const anti = await text('[data-ai-anti]');
    if (!anti.includes('反对Anthropic')) throw new Error('anti-Anthropic notice missing: ' + anti);
    await main.waitForSelector('[data-ai-base]');
    await shot('25-settings-ai');
    await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
    await main.waitForTimeout(300);
    await main.locator('.activity-btn[title="AI 助手"]').click();
    await main.waitForSelector('.ai-panel');
    const aiText = await text('.ai-panel');
    if (!aiText.includes('反对Anthropic')) throw new Error('AI panel notice missing: ' + aiText);
    await shot('26-ai-panel');
    await main.keyboard.press('Control+Shift+P');
    await main.waitForSelector('.palette');
    await main.keyboard.type('新建空白工程');
    await main.waitForTimeout(400);
    await main.keyboard.press('Enter');
    await main.waitForSelector('.modal .tpl-card.active');
    const activeTpl = await text('.modal .tpl-card.active');
    if (!activeTpl.includes('空白工程')) throw new Error('blank template not preselected: ' + activeTpl);
    await main.locator('.modal-foot .btn', { hasText: '取消' }).click();
    await main.waitForTimeout(250);
  });

  await step('help modal: feature list and shortcuts', async () => {
    await main.locator('.activity-btn[title="帮助与功能清单"]').click();
    await main.waitForSelector('.features');
    await main.waitForTimeout(400);
    await shot('16-help-features');
    await main.locator('.help-tabs button', { hasText: '快捷键' }).click();
    await main.waitForSelector('.shortcuts');
    await shot('17-help-shortcuts');
    await main.locator('.modal-foot .btn.primary', { hasText: '关闭' }).click();
    await main.waitForTimeout(250);
  });

  await step('outline and snippets panels', async () => {
    await main.keyboard.press('Control+P');
    await main.waitForSelector('.palette');
    await main.keyboard.type('main');
    await main.waitForTimeout(350);
    await main.keyboard.press('Enter');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('main.py'), null, { timeout: 8000 });
    await main.waitForTimeout(300);
    await main.locator('.activity-btn[title="大纲"]').click();
    await main.waitForSelector('.outline-panel');
    await main.waitForTimeout(300);
    await shot('18-outline');
    await main.locator('.activity-btn[title="代码片段库"]').click();
    await main.waitForSelector('.snip-card');
    await main.locator('.snip-card .snip-head').first().click();
    await main.waitForSelector('.snip-code');
    await main.waitForTimeout(300);
    await shot('19-snippets');
    await main.locator('.snip-actions .btn.primary').first().click();
    await waitBody('代码片段', 5000);
    await main.waitForTimeout(500);
  });

  await step('untitled file save-as flow + reopen closed tab', async () => {
    await main.keyboard.press('Control+n');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('Untitled'), null, { timeout: 8000 });
    await main.locator('.editor-host').click({ position: { x: 300, y: 160 } });
    await main.evaluate(() => window.api.clipboard.writeText('print("saved from untitled")\n'));
    await main.keyboard.press('Control+V');
    await main.waitForTimeout(300);
    await main.keyboard.press('Control+s');
    await waitBody('已保存 saved_untitled.py', 8000);
    if (!fs.existsSync(savePath)) throw new Error('save-as file not written: ' + savePath);
    await main.keyboard.press('Control+w');
    await main.waitForTimeout(400);
    await main.keyboard.press('Control+Shift+t');
    await main.waitForFunction(() => document.querySelector('.tab.active')?.innerText.includes('saved_untitled.py'), null, { timeout: 8000 });
    await shot('20-editor-final');
  });

  await step('disconnect device', async () => {
    await main.locator('.activity-btn[title="设备与模拟器"]').click();
    await main.waitForSelector('.dev-footer-tools');
    await main.locator('.dev-footer-tools .btn', { hasText: '断开连接' }).click();
    await main.waitForSelector('.dev-hero', { timeout: 10000 });
    await main.waitForFunction(() => document.querySelector('.statusbar')?.innerText.includes('未连接设备'), null, { timeout: 8000 });
  });

  await step('vivid style editor and settings view', async () => {
    await main.keyboard.press('Control+,');
    await main.waitForSelector('.settings-layout');
    await main.waitForTimeout(350);
    await main.locator('.set-row', { hasText: '界面风格' }).locator('.seg button', { hasText: '绚丽' }).click();
    await main.waitForFunction(() => document.documentElement.dataset.style === 'vivid', null, { timeout: 5000 });
    await main.waitForTimeout(600);
    await shot('22-style-vivid-settings');
    await main.locator('.modal-foot .btn.primary', { hasText: '完成' }).click();
    await main.waitForTimeout(500);
    await main.locator('.editor-host').click({ position: { x: 300, y: 160 } });
    await main.waitForTimeout(500);
    await shot('23-style-vivid-editor');
  });

  const realErrors = consoleErrors.filter((e) => !/Security Warning|Content-Security-Policy|Autofill|DevTools/i.test(e));
  if (realErrors.length) {
    fail('renderer console clean', new Error(realErrors.slice(0, 6).join(' || ')));
  } else {
    pass('renderer console clean');
  }
} catch (e) {
  await shot('99-failure').catch(() => {});
  console.log('ABORTED at failure:', e && e.message);
} finally {
  try { await main.evaluate(() => window.api.app.confirmClose()); } catch (e) { /* ignore */ }
  await new Promise((r) => setTimeout(r, 500));
  await app.close().catch(() => {});
  console.log('\n===== SUMMARY =====');
  for (const r of results) console.log(r);
  console.log(`failed: ${failed}, consoleErrors: ${consoleErrors.length}`);
  if (consoleErrors.length) for (const e of consoleErrors.slice(0, 10)) console.log('  CE:', e);
  process.exit(failed ? 1 : 0);
}
