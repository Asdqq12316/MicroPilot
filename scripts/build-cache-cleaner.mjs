#!/usr/bin/env node
// 编译便携版缓存清理工具（build/cache-cleaner.nsi）。
// 用法：node scripts/build-cache-cleaner.mjs [--out tools/MicroPilot-CacheCleaner.exe]
// 依赖 electron-builder 缓存中的 NSIS（首次打包 electron-builder 时会自动下载），也可用环境变量 MAKENSIS 指定 makensis.exe。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
function opt(name, def = '') {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  return args[i + 1] || def;
}
const outFile = path.resolve(root, opt('out', 'tools/MicroPilot-CacheCleaner.exe'));
const icon = path.resolve(root, 'build/icon.ico');
const script = path.resolve(root, 'build/cache-cleaner.nsi');

function findMakensis() {
  if (process.env.MAKENSIS && fs.existsSync(process.env.MAKENSIS)) return process.env.MAKENSIS;
  const cacheRoot = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'electron-builder', 'Cache', 'nsis');
  const candidates = [];
  if (fs.existsSync(cacheRoot)) {
    for (const ent of fs.readdirSync(cacheRoot, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      candidates.push(path.join(cacheRoot, ent.name, 'makensis.exe'));
      candidates.push(path.join(cacheRoot, ent.name, 'Bin', 'makensis.exe'));
    }
  }
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return 'makensis';
}

const makensis = findMakensis();
fs.mkdirSync(path.dirname(outFile), { recursive: true });
console.log('使用 makensis：' + makensis);
console.log('编译缓存清理工具：' + path.relative(root, outFile));
const res = spawnSync(makensis, ['/INPUTCHARSET', 'UTF8', `/DOUTFILE=${outFile}`, `/DICON=${icon}`, script], { cwd: root, stdio: 'inherit', windowsHide: true });
if (res.error) { console.error('无法启动 makensis：' + res.error.message); process.exit(1); }
if (res.status !== 0) { console.error('NSIS 编译失败，退出码 ' + res.status); process.exit(res.status || 1); }
const st = fs.statSync(outFile);
console.log(`已生成：${path.relative(root, outFile)}（${st.size.toLocaleString()} 字节）`);
