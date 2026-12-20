'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const tools = require('./tools.cjs');
const { killTree } = require('./pyapi.cjs');

let proc = null;
let senderRef = null;

function fsDir() {
  return path.join(app.getPath('userData'), 'simulator_fs');
}

function ensureFsDir() {
  const dir = fsDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function start(sender) {
  if (proc) {
    try { proc.kill(); } catch (e) { /* ignore */ }
    proc = null;
  }
  senderRef = sender;
  const py = await tools.ensurePython();
  if (!py.available) {
    sender.send('sim:exit', { code: -1, error: 'python-not-found' });
    return { ok: false, error: '未找到内置 Python 运行时，无法启动模拟器。请重新安装 MicroPilot。' };
  }
  const dir = ensureFsDir();
  const script = tools.scriptPath('mp_simulator.py');
  const child = spawn(py.path || py.launcher, [...(py.prefixArgs || []), '-u', '-X', 'utf8', script, '--fs', dir], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
  });
  proc = child;
  child.stdout.on('data', (d) => {
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:data', d.toString('base64'));
  });
  child.stderr.on('data', (d) => {
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:stderr', d.toString('utf8'));
  });
  child.on('error', (e) => {
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:exit', { code: -1, error: e.message });
  });
  child.on('close', (code) => {
    if (proc === child) proc = null;
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:exit', { code: code == null ? -1 : code });
  });
  return { ok: true, fsDir: dir, python: py.path || py.launcher };
}

function write(base64) {
  if (!proc || !proc.stdin.writable) return false;
  try {
    proc.stdin.write(Buffer.from(base64, 'base64'));
    return true;
  } catch (e) {
    return false;
  }
}

function stop() {
  if (!proc) return false;
  const p = proc;
  proc = null;
  try { p.stdin.write(Buffer.from([3, 2])); } catch (e) { /* ignore */ }
  try { p.stdin.end(); } catch (e) { /* ignore */ }
  setTimeout(() => { try { killTree(p); } catch (e) { /* ignore */ } }, 400);
  return true;
}

function resetFs() {
  const dir = fsDir();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function stopSync() {
  if (proc) { try { killTree(proc); } catch (e) { /* ignore */ } proc = null; }
}

module.exports = { start, write, stop, resetFs, stopSync, fsDir };
