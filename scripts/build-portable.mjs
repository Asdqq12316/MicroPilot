#!/usr/bin/env node
// 编译自定义便携版启动器（build/portable.nsi）。
// 用法：node scripts/build-portable.mjs [--app-dir release/win-unpacked] [--out release/MicroPilot-Portable-<ver>.exe]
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
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = opt('version', pkg.version);
// NSIS 的 VIProductVersion 必须是 X.X.X.X 纯数字，预发布后缀（-beta/-rc）在此剥离
const version4 = (() => {
  const nums = String(version).replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  while (nums.length < 4) nums.push(0);
  return nums.slice(0, 4).join('.');
})();
const appDir = path.resolve(root, opt('app-dir', 'release/win-unpacked'));
const outFile = path.resolve(root, opt('out', `release/MicroPilot-Portable-${version}.exe`));
const icon = path.resolve(root, 'build/icon.ico');
const script = path.resolve(root, 'build/portable.nsi');

if (!fs.existsSync(path.join(appDir, 'MicroPilot.exe'))) {
  console.error(`找不到已打包的应用目录：${appDir}（请先运行 electron-builder --dir 或 nsis 目标生成 win-unpacked）`);
  process.exit(1);
}

function findMakensis() {
  if (process.env.MAKENSIS && fs.existsSync(process.env.MAKENSIS)) return process.env.MAKENSIS;
  const localCache = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'electron-builder', 'Cache');
  const builderCache = process.env.ELECTRON_BUILDER_CACHE;
  const roots = [builderCache && path.join(builderCache, 'nsis'), builderCache, path.join(localCache, 'nsis'), localCache].filter(Boolean);
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const queue = [[root, 0]];
    while (queue.length) {
      const [dir, depth] = queue.shift();
      let ents = [];
      try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { continue; }
      for (const ent of ents) {
        const p = path.join(dir, ent.name);
        if (ent.isFile() && ent.name.toLowerCase() === 'makensis.exe') return p;
        if (ent.isDirectory() && depth < 3) queue.push([p, depth + 1]);
      }
    }
  }
  return 'makensis';
}

const makensis = findMakensis();
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const runArgs = [
  '/INPUTCHARSET', 'UTF8',
  `/DVERSION=${version}`,
  `/DVERSION4=${version4}`,
  `/DAPPDIR=${appDir}`,
  `/DOUTFILE=${outFile}`,
  `/DICON=${icon}`,
  script,
];
console.log('使用 makensis：' + makensis);
console.log('编译便携版：' + path.relative(root, outFile));
const res = spawnSync(makensis, runArgs, { cwd: root, stdio: 'inherit', windowsHide: true });
if (res.error) {
  console.error('无法启动 makensis：' + res.error.message);
  process.exit(1);
}
if (res.status !== 0) {
  console.error('NSIS 编译失败，退出码 ' + res.status);
  process.exit(res.status || 1);
}
const st = fs.statSync(outFile);
console.log(`便携版已生成：${path.relative(root, outFile)}（${st.size.toLocaleString()} 字节）`);
