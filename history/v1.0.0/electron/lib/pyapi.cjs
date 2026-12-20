'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const tools = require('./tools.cjs');

const runs = new Map();
let checkSeq = 0;

function killTree(proc) {
  if (!proc || proc.killed) return;
  const pid = proc.pid;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      try { process.kill(-pid, 'SIGKILL'); } catch (e) { proc.kill('SIGKILL'); }
    }
  } catch (e) { /* ignore */ }
}

async function checkSyntax(code, filename = 'main.py') {
  const py = await tools.ensurePython();
  if (!py.available) return { ok: true, unavailable: true, errors: [] };
  const script = tools.scriptPath('check_syntax.py');
  const id = ++checkSeq;
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(py.path || py.launcher, [...(py.prefixArgs || []), '-X', 'utf8', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ ok: true, unavailable: true, errors: [] });
      return;
    }
    let out = '';
    let err = '';
    let finished = false;
    const done = (res) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = setTimeout(() => {
      try { child.kill(); } catch (e) { /* ignore */ }
      done({ ok: true, unavailable: true, errors: [] });
    }, 5000);
    child.stdout.on('data', (d) => { out += d.toString('utf8'); });
    child.stderr.on('data', (d) => { err += d.toString('utf8'); });
    child.on('error', () => done({ ok: true, unavailable: true, errors: [] }));
    child.on('close', () => {
      try {
        const parsed = JSON.parse(out.trim() || '{}');
        parsed.id = id;
        done(parsed);
      } catch (e) {
        done({ ok: true, unavailable: true, errors: [], detail: err || out });
      }
    });
    try {
      child.stdin.write(JSON.stringify({ code, filename }));
      child.stdin.end();
    } catch (e) { /* ignore */ }
  });
}

function runFile(sender, { runId, filePath, code, cwd }) {
  return new Promise(async (resolve) => {
    const py = await tools.ensurePython();
    if (!py.available) {
      sender.send('run:data', { runId, stream: 'stderr', text: '未找到可用的 Python 运行时，无法在电脑上运行。请重新安装 MicroPilot。\n' });
      sender.send('run:exit', { runId, code: -1, error: 'python-not-found' });
      resolve(false);
      return;
    }
    let target = filePath;
    let tempFile = null;
    if (code != null) {
      tempFile = path.join(os.tmpdir(), `micropilot_run_${runId}_${Date.now()}.py`);
      fs.writeFileSync(tempFile, code, 'utf8');
      target = tempFile;
    }
    let child;
    try {
      child = spawn(py.path || py.launcher, [...(py.prefixArgs || []), '-u', target], {
        cwd: cwd || (filePath ? path.dirname(filePath) : os.tmpdir()),
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      sender.send('run:data', { runId, stream: 'stderr', text: '启动 Python 失败：' + e.message + '\n' });
      sender.send('run:exit', { runId, code: -1, error: e.message });
      if (tempFile) { try { fs.unlinkSync(tempFile); } catch (er) { /* ignore */ } }
      resolve(false);
      return;
    }
    runs.set(runId, { proc: child, tempFile });
    let lastErr = '';
    child.stdout.on('data', (d) => sender.send('run:data', { runId, stream: 'stdout', text: d.toString('utf8') }));
    child.stderr.on('data', (d) => { lastErr += d.toString('utf8'); sender.send('run:data', { runId, stream: 'stderr', text: d.toString('utf8') }); });
    child.on('error', (e) => {
      sender.send('run:data', { runId, stream: 'stderr', text: '进程错误：' + e.message + '\n' });
    });
    child.on('close', (codeExit, signal) => {
      runs.delete(runId);
      if (tempFile) { try { fs.unlinkSync(tempFile); } catch (e) { /* ignore */ } }
      sender.send('run:exit', { runId, code: codeExit == null ? -1 : codeExit, signal: signal || null });
      resolve(true);
    });
  });
}

function stopRun(runId) {
  const rec = runs.get(runId);
  if (!rec) return false;
  killTree(rec.proc);
  return true;
}

function stopAll() {
  for (const rec of runs.values()) killTree(rec.proc);
  runs.clear();
}

module.exports = { checkSyntax, runFile, stopRun, stopAll, killTree };
