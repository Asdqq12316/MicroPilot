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

// Detach every listener from a process we are abandoning so that its late 'close' / 'error'
// events can never be forwarded to the renderer as the exit of a newer session.
function detach(child) {
  try { child.removeAllListeners(); } catch (e) { /* ignore */ }
  try { child.stdout && child.stdout.removeAllListeners(); } catch (e) { /* ignore */ }
  try { child.stderr && child.stderr.removeAllListeners(); } catch (e) { /* ignore */ }
  try { child.stdin && child.stdin.removeAllListeners(); } catch (e) { /* ignore */ }
  // Swallow late stream/process errors from the abandoned child.
  try { child.on('error', () => { /* ignore */ }); } catch (e) { /* ignore */ }
  try { child.stdin && child.stdin.on('error', () => { /* ignore */ }); } catch (e) { /* ignore */ }
}

function sendExit(payload) {
  if (senderRef && !senderRef.isDestroyed()) {
    try { senderRef.send('sim:exit', payload); } catch (e) { /* ignore */ }
  }
}

async function start(sender) {
  // Replace any previous instance first. Its listeners are detached before it is killed, so the
  // delayed exit of the old Python process is never mistaken for the new session exiting.
  if (proc) {
    const old = proc;
    proc = null;
    detach(old);
    try { killTree(old); } catch (e) { /* ignore */ }
  }
  senderRef = sender;
  let py;
  try { py = await tools.ensurePython(); } catch (e) { py = { available: false }; }
  if (!py || !py.available) {
    sendExit({ code: -1, error: 'python-not-found' });
    return { ok: false, error: '未找到内置 Python 运行时，无法启动模拟器。请重新安装 MicroPilot。' };
  }
  const dir = ensureFsDir();
  const script = tools.scriptPath('mp_simulator.py');
  if (!script || !fs.existsSync(script)) {
    sendExit({ code: -1, error: 'script-not-found' });
    return { ok: false, error: '未找到模拟器脚本（mp_simulator.py），无法启动模拟器。请重新安装 MicroPilot。' };
  }
  let child;
  try {
    child = spawn(py.path || py.launcher, [...(py.prefixArgs || []), '-u', '-X', 'utf8', script, '--fs', dir], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
    });
  } catch (e) {
    return { ok: false, error: '启动模拟器失败：' + (e && e.message ? e.message : e) };
  }
  proc = child;
  // Wait until the process actually spawned (or failed to) so start() can report a real error
  // instead of claiming success and disconnecting right after.
  const spawned = await new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => done({ ok: true }), 2000);
    function done(v) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(v);
    }
    child.once('spawn', () => done({ ok: true }));
    child.once('error', (e) => done({ ok: false, error: e && e.message ? e.message : String(e) }));
  });
  if (!spawned.ok) {
    if (proc === child) proc = null;
    detach(child);
    try { killTree(child); } catch (e) { /* ignore */ }
    return { ok: false, error: '启动模拟器失败：' + spawned.error };
  }
  try { child.stdin.on('error', () => { /* ignore EPIPE when the simulator is stopping */ }); } catch (e) { /* ignore */ }
  child.stdout.on('data', (d) => {
    if (proc !== child) return;
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:data', d.toString('base64'));
  });
  child.stderr.on('data', (d) => {
    if (proc !== child) return;
    if (senderRef && !senderRef.isDestroyed()) senderRef.send('sim:stderr', d.toString('utf8'));
  });
  child.on('error', (e) => {
    if (proc !== child) return;
    proc = null;
    sendExit({ code: -1, error: e && e.message ? e.message : String(e) });
  });
  child.on('close', (code) => {
    // Ignore stale processes: only the current instance may report an exit.
    if (proc !== child) return;
    proc = null;
    sendExit({ code: code == null ? -1 : code });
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
  const t = setTimeout(() => { try { killTree(p); } catch (e) { /* ignore */ } }, 400);
  if (t.unref) t.unref();
  return true;
}

function resetFs() {
  const dir = fsDir();
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function stopSync() {
  if (proc) {
    const p = proc;
    proc = null;
    detach(p);
    try { killTree(p); } catch (e) { /* ignore */ }
  }
}

module.exports = { start, write, stop, resetFs, stopSync, fsDir };
