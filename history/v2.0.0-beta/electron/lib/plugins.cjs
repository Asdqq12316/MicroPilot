'use strict';
// MicroPilot simple plugin system: plugins live in <userData>/plugins/<id>/ with plugin.json + index.js.
// Plugins run in the renderer through a small host API (see src/lib/plugins.js).
const fs = require('fs');
const path = require('path');
const { app, dialog, shell } = require('electron');

function rootDir() {
  return path.join(app.getPath('userData'), 'plugins');
}

function ensureDir() {
  const dir = rootDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeId(id) {
  const s = String(id == null ? '' : id).trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,48}$/i.test(s)) throw new Error('插件 ID 不合法：' + s);
  return s;
}

function readPlugin(dir) {
  const manifestPath = path.join(dir, 'plugin.json');
  if (!fs.existsSync(manifestPath)) return null;
  const fallbackId = path.basename(dir);
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (e) {
    return { id: fallbackId, name: fallbackId, version: '0.0.0', description: '', author: '', main: 'index.js', dir, source: '', error: 'plugin.json 解析失败：' + e.message };
  }
  const id = String(manifest.id || fallbackId);
  const main = String(manifest.main || 'index.js');
  let source = '';
  let error = '';
  try {
    source = fs.readFileSync(path.join(dir, main), 'utf8');
  } catch (e) {
    error = `入口文件 ${main} 不存在`;
  }
  return {
    id,
    name: String(manifest.name || id),
    version: String(manifest.version || '0.0.0'),
    description: String(manifest.description || ''),
    author: String(manifest.author || ''),
    main,
    dir,
    source,
    error,
  };
}

function list() {
  ensureDir();
  const out = [];
  let entries = [];
  try { entries = fs.readdirSync(rootDir(), { withFileTypes: true }); } catch (e) { return out; }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const p = readPlugin(path.join(rootDir(), ent.name));
    if (p) out.push(p);
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

const SAMPLE_MANIFEST = {
  id: 'hello-plugin',
  name: '示例插件 · 代码工具',
  version: '1.0.0',
  description: '演示插件系统：插入文件头注释、统计代码行数、插入 LED 闪烁模板。',
  author: 'MicroPilot',
  main: 'index.js',
};

const SAMPLE_SOURCE = `// MicroPilot 示例插件：在命令面板（Ctrl+Shift+P）的「插件」分类中使用
module.exports = {
  activate(micropilot) {
    micropilot.commands.register('insert-header', '插入 MicroPython 文件头注释', () => {
      const name = micropilot.editor.getFileName() || 'main.py';
      const stamp = new Date().toISOString().slice(0, 10);
      const header = '# ' + name + '\\n# 由 MicroPilot 示例插件生成 · ' + stamp + '\\n# 开发板：ESP32 / ESP8266 / RP2040\\n\\n';
      micropilot.editor.insertText(header);
      micropilot.notify.success('已插入文件头注释');
    });

    micropilot.commands.register('count-lines', '统计当前文件行数', () => {
      const text = micropilot.editor.getText() || '';
      const lines = text ? text.split(/\\r?\\n/).length : 0;
      const code = text.split(/\\r?\\n/).filter((l) => l.trim() && !l.trim().startsWith('#')).length;
      micropilot.output.info('插件统计：共 ' + lines + ' 行，其中代码 ' + code + ' 行');
      micropilot.notify.info('当前文件共 ' + lines + ' 行（代码 ' + code + ' 行）');
    });

    micropilot.commands.register('blink-template', '插入 LED 闪烁模板', () => {
      micropilot.editor.insertText(
        'from machine import Pin\\nimport time\\n\\nled = Pin(2, Pin.OUT)\\nwhile True:\\n    led.value(not led.value())\\n    time.sleep(0.5)\\n'
      );
      micropilot.notify.success('已插入 LED 闪烁模板');
    });
  },
};
`;

function installSample() {
  const dir = path.join(ensureDir(), 'hello-plugin');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify(SAMPLE_MANIFEST, null, 2), 'utf8');
  fs.writeFileSync(path.join(dir, 'index.js'), SAMPLE_SOURCE, 'utf8');
  return readPlugin(dir);
}

function installPath(srcDir) {
  const src = String(srcDir || '').trim();
  if (!src) throw new Error('未选择插件文件夹');
  const manifestPath = path.join(src, 'plugin.json');
  if (!fs.existsSync(manifestPath)) throw new Error('所选文件夹不是有效的插件（缺少 plugin.json）');
  const probe = readPlugin(src);
  if (!probe) throw new Error('所选文件夹不是有效的插件（缺少 plugin.json）');
  if (probe.error) throw new Error('插件无效：' + probe.error);
  const id = safeId(probe.id);
  const dst = path.join(ensureDir(), id);
  if (path.resolve(dst) === path.resolve(src)) return readPlugin(dst);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (s) => !/[\\/](node_modules|\.git|__pycache__)([\\/]|$)/.test(s),
  });
  return readPlugin(dst);
}

async function installFromDialog() {
  const res = await dialog.showOpenDialog({
    title: '选择插件文件夹（包含 plugin.json）',
    properties: ['openDirectory'],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return installPath(res.filePaths[0]);
}

function uninstall(id) {
  const dir = path.join(rootDir(), safeId(id));
  const rel = path.relative(rootDir(), dir);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('插件路径不合法');
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

async function openDir() {
  const dir = ensureDir();
  await shell.openPath(dir);
  return dir;
}

module.exports = { rootDir, ensureDir, list, installSample, installPath, installFromDialog, uninstall, openDir };
