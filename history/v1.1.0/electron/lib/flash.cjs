'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const tools = require('./tools.cjs');
const { killTree } = require('./pyapi.cjs');

let current = null;

async function listPorts() {
  const ports = new Set();
  const res = await tools.runCapture('powershell.exe', ['-NoProfile', '-Command', '[System.IO.Ports.SerialPort]::GetPortNames()'], 6000);
  if (res.code === 0) {
    for (const line of res.stdout.split(/\r?\n/)) {
      const m = line.trim().match(/^COM\d+$/i);
      if (m) ports.add(m[0].toUpperCase());
    }
  }
  if (!ports.size) {
    const reg = await tools.runCapture('reg', ['query', 'HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM'], 4000);
    for (const line of reg.stdout.split(/\r?\n/)) {
      const m = line.match(/(COM\d+)/i);
      if (m) ports.add(m[1].toUpperCase());
    }
  }
  return [...ports].sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10));
}

async function getEsptool() {
  let det = tools.getDetected();
  if (!det || !det.esptool || !det.esptool.available) {
    det = await tools.detectAll();
  }
  if (!det.esptool || !det.esptool.available) return null;
  const py = det.python && det.python.available ? det.python : null;
  if (det.esptool.mode === 'module' && py) {
    return { cmd: py.path || py.launcher, prefix: [...(py.prefixArgs || []), '-m', 'esptool'] };
  }
  return { cmd: det.esptool.command || 'esptool', prefix: [] };
}

function esptoolArgs(prefix, { port, baud, chip, extra }) {
  const args = [...prefix, '-p', port, '-b', String(baud)];
  if (chip && chip !== 'auto') args.push('--chip', chip);
  args.push(...extra);
  return args;
}

async function start(sender, opts) {
  if (current) throw new Error('已有烧录任务正在进行');
  const { port, firmwarePath, chip = 'auto', baud = 460800, erase = false } = opts || {};
  if (!port) throw new Error('请选择串口');
  if (!firmwarePath || !fs.existsSync(firmwarePath)) throw new Error('固件文件不存在');
  const esptool = await getEsptool();
  if (!esptool) {
    sender.send('flash:done', { ok: false, error: '未检测到 esptool，请先执行：pip install esptool' });
    return;
  }
  const run = { proc: null, cancelled: false, phase: erase ? 'erase' : 'write', sender, id: Date.now() };
  current = run;
  const total = erase ? 2 : 1;
  let stepIndex = 0;

  const runStep = (phase) => new Promise((resolve) => {
    stepIndex++;
    const extra = phase === 'erase'
      ? ['erase_flash']
      : ['write_flash', '-z', '0x0', firmwarePath];
    const args = esptoolArgs(esptool.prefix, { port, baud, chip, extra });
    sender.send('flash:log', { text: `\n$ esptool ${args.slice(esptool.prefix.length).join(' ')}\n` });
    sender.send('flash:progress', { phase, percent: phase === 'erase' ? 2 : (erase ? 30 : 3), message: phase === 'erase' ? '正在擦除整片 Flash…' : '正在写入固件…' });
    let child;
    try {
      child = spawn(esptool.cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      resolve({ code: -1, error: e.message });
      return;
    }
    run.proc = child;
    let buf = '';
    const handleText = (text) => {
      sender.send('flash:log', { text });
      const lines = text.split(/\r|\n/);
      for (const line of lines) {
        const m = line.match(/\((\d+)\s*%\)/);
        if (m) {
          const p = parseInt(m[1], 10);
          let percent;
          if (phase === 'erase') percent = Math.min(28, 3 + p * 0.25);
          else if (erase) percent = 32 + p * 0.62;
          else percent = 3 + p * 0.92;
          const msg = phase === 'erase' ? `正在擦除 Flash… ${p}%` : `正在写入固件… ${p}%`;
          sender.send('flash:progress', { phase, percent, message: msg });
        } else if (/Erasing flash/i.test(line) && phase === 'write') {
          sender.send('flash:progress', { phase, percent: erase ? 32 : 5, message: '正在擦除写入区域…' });
        } else if (/Hash of data verified|Verifying/i.test(line)) {
          sender.send('flash:progress', { phase: 'verify', percent: 96, message: '正在校验固件…' });
        } else if (/Hard resetting|Leaving\.\.\./i.test(line)) {
          sender.send('flash:progress', { phase: 'reset', percent: 99, message: '正在复位设备…' });
        }
      }
    };
    child.stdout.on('data', (d) => { const s = d.toString('utf8'); buf += s; handleText(s); });
    child.stderr.on('data', (d) => { const s = d.toString('utf8'); buf += s; handleText(s); });
    child.on('error', (e) => resolve({ code: -1, error: e.message }));
    child.on('close', (code) => resolve({ code: code == null ? -1 : code, output: buf }));
  });

  try {
    if (erase) {
      const er = await runStep('erase');
      if (run.cancelled) { sender.send('flash:done', { ok: false, cancelled: true }); return; }
      if (er.code !== 0) { sender.send('flash:done', { ok: false, error: '擦除失败，请检查串口与接线。\n' + tail(er.output) }); return; }
    }
    const wr = await runStep('write');
    if (run.cancelled) { sender.send('flash:done', { ok: false, cancelled: true }); return; }
    if (wr.code === 0) {
      sender.send('flash:progress', { phase: 'done', percent: 100, message: '烧录完成' });
      sender.send('flash:done', { ok: true });
    } else {
      sender.send('flash:done', { ok: false, error: '烧录失败（退出码 ' + wr.code + '）。\n' + tail(wr.output) });
    }
  } catch (e) {
    sender.send('flash:done', { ok: false, error: String(e.message || e) });
  } finally {
    current = null;
  }
}

function tail(text, n = 1200) {
  if (!text) return '';
  const clean = String(text).replace(/\r/g, '\n').split('\n').filter(Boolean).slice(-12).join('\n');
  return clean.slice(-n);
}

function cancel() {
  if (!current) return false;
  current.cancelled = true;
  killTree(current.proc);
  return true;
}

module.exports = { listPorts, start, cancel };
