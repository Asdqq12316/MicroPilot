'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

let detected = null;

function runCapture(cmd, args, timeout = 8000, opts = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { windowsHide: true, ...opts });
    } catch (e) {
      resolve({ code: -1, stdout: '', stderr: String(e.message || e), error: e });
      return;
    }
    let stdout = '';
    let stderr = '';
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(() => {
      try { child.kill(); } catch (e) { /* ignore */ }
      finish({ code: -2, stdout, stderr, error: new Error('timeout') });
    }, timeout);
    child.stdout && child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr && child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (e) => finish({ code: -1, stdout, stderr, error: e }));
    child.on('close', (code) => finish({ code: code == null ? -1 : code, stdout, stderr }));
    if (opts.input) {
      try { child.stdin.write(opts.input); child.stdin.end(); } catch (e) { /* ignore */ }
    }
  });
}

const PY_PROBE = 'import sys; print("__MP__" + sys.executable); print("__VER__" + sys.version.split()[0]); print("__PLAT__" + sys.platform)';

// The app ships with its own portable Python runtime so end users never have to install or
// configure Python / esptool themselves. In development it lives in <project>/runtime/python,
// in packaged builds it is copied to <resources>/python via electron-builder extraResources.
function bundledPython() {
  const rel = process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3'];
  const roots = [];
  if (process.resourcesPath) roots.push(path.join(process.resourcesPath, 'python'));
  roots.push(path.join(__dirname, '..', '..', 'runtime', 'python'));
  for (const root of roots) {
    const exe = path.join(root, ...rel);
    try { if (fs.existsSync(exe)) return exe; } catch (e) { /* ignore */ }
  }
  return '';
}

// Scripts (simulator, syntax checker) must live outside app.asar so Python can read them.
function scriptPath(name) {
  if (process.resourcesPath) {
    const packed = path.join(process.resourcesPath, 'python-scripts', name);
    try { if (fs.existsSync(packed)) return packed; } catch (e) { /* ignore */ }
  }
  return path.join(__dirname, '..', 'python', name);
}

function pythonCandidates(explicit) {
  const list = [];
  const add = (cmd, prefixArgs = [], extra = {}) => {
    if (!cmd) return;
    if (list.some((c) => c.cmd === cmd && c.prefixArgs.join(' ') === prefixArgs.join(' '))) return;
    list.push({ cmd, prefixArgs, ...extra });
  };
  // 1. Bundled runtime always wins: zero external dependencies.
  const bundled = bundledPython();
  if (bundled) add(bundled, [], { bundled: true });
  if (explicit && explicit.trim()) add(explicit.trim());
  if (process.env.MICROPILOT_PYTHON) add(process.env.MICROPILOT_PYTHON);
  add('python');
  add('python3');
  add('py', ['-3']);
  // Common Windows install locations (glob-ish, safe)
  const roots = [
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Python'),
    'C:\\',
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps'),
  ];
  for (const root of roots) {
    try {
      if (!root || !fs.existsSync(root)) continue;
      const entries = fs.readdirSync(root, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isDirectory()) continue;
        const exe = path.join(root, ent.name, 'python.exe');
        if (fs.existsSync(exe)) add(exe);
      }
    } catch (e) { /* ignore */ }
  }
  return list;
}

async function findPython(explicit) {
  for (const cand of pythonCandidates(explicit)) {
    const res = await runCapture(cand.cmd, [...cand.prefixArgs, '-X', 'utf8', '-c', PY_PROBE], 6000);
    if (res.code === 0 && res.stdout.includes('__MP__')) {
      const lines = res.stdout.split(/\r?\n/);
      const exe = (lines.find((l) => l.startsWith('__MP__')) || '').slice(6).trim();
      const version = (lines.find((l) => l.startsWith('__VER__')) || '').slice(7).trim();
      const platform = (lines.find((l) => l.startsWith('__PLAT__')) || '').slice(8).trim();
      return {
        available: true,
        path: exe || cand.cmd,
        launcher: cand.cmd,
        prefixArgs: cand.prefixArgs,
        version,
        platform,
        bundled: !!cand.bundled,
        source: cand.bundled ? 'bundled' : 'system',
      };
    }
  }
  return { available: false, path: '', version: '', platform: '' };
}

async function findEsptool(py) {
  if (py && py.available) {
    const res = await runCapture(py.path || py.launcher, [...(py.prefixArgs || []), '-m', 'esptool', 'version'], 12000);
    if (res.code === 0) {
      const text = (res.stdout + '\n' + res.stderr).trim();
      const m = text.match(/esptool(?:\.py)?\s+v?([\d.]+)/i);
      return { available: true, mode: 'module', version: m ? m[1] : text.split(/\r?\n/)[0] || '已安装', raw: text };
    }
  }
  for (const cmd of ['esptool', 'esptool.exe', 'esptool.py']) {
    const res = await runCapture(cmd, ['version'], 8000);
    if (res.code === 0) {
      const text = (res.stdout + '\n' + res.stderr).trim();
      const m = text.match(/esptool(?:\.py)?\s+v?([\d.]+)/i);
      return { available: true, mode: 'binary', version: m ? m[1] : text.split(/\r?\n/)[0] || '已安装', command: cmd, raw: text };
    }
  }
  return { available: false, mode: '', version: '' };
}

let detectPromise = null;
let detectKey = '';

function detectAll(explicitPython) {
  // Coalesce concurrent probes (splash pre-warm + renderer tools:get) so Python/esptool are only
  // spawned once per settings value.
  const key = String(explicitPython || '');
  if (detectPromise && detectKey === key) return detectPromise;
  detectKey = key;
  detectPromise = (async () => {
    const py = await findPython(explicitPython);
    const esptool = await findEsptool(py);
    detected = {
      python: py,
      esptool,
      platform: process.platform,
      arch: process.arch,
      node: process.versions.node,
      electron: process.versions.electron,
      at: Date.now(),
    };
    return detected;
  })().finally(() => {
    if (detectKey === key) detectPromise = null;
  });
  return detectPromise;
}

function getDetected() {
  return detected;
}

async function ensurePython() {
  if (detected && detected.python && detected.python.available) return detected.python;
  const py = await findPython(storePythonPath());
  if (!detected) detected = { python: py };
  else detected.python = py;
  return py;
}

function storePythonPath() {
  try { return require('./store.cjs').get().pythonPath || ''; } catch (e) { return ''; }
}

module.exports = { runCapture, findPython, findEsptool, detectAll, getDetected, ensurePython, bundledPython, scriptPath };
