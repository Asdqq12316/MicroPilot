// MicroPython device service: raw REPL / raw-paste protocol, file operations, progress reporting.
import {
  WebSerialTransport, SimulatorTransport, encoder, decoder, bytesToBase64, base64ToBytes,
} from './transport';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function concatBytes(a, b) {
  if (!a.length) return b;
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function indexOfSeq(hay, needle) {
  if (!needle.length) return 0;
  outer: for (let i = 0; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (hay[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function pyStr(s) {
  return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'";
}

function lastLine(text) {
  const lines = String(text || '').trim().split(/\r?\n/).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '';
}

function cleanMsg(e) {
  return String((e && e.message) || e || '未知错误').replace(/^Error:\s*/, '');
}

function normalizeRemote(p) {
  let s = String(p || '').replace(/\\/g, '/').trim();
  if (!s.startsWith('/')) s = '/' + s;
  s = s.replace(/\/+/g, '/');
  if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s;
}

function intOf(v) {
  if (v == null) return null;
  const m = String(v).match(/-?\d+/);
  return m ? parseInt(m[0], 10) : null;
}

const INFO_CODE = `import sys, os, gc
_impl = sys.implementation
print('impl=' + str(_impl.name))
print('version=' + '.'.join([str(x) for x in _impl.version]))
print('platform=' + str(sys.platform))
try:
    _u = os.uname()
    print('sysname=' + str(_u[0]))
    print('release=' + str(_u[2]))
    print('machine=' + str(_u[4]))
except Exception:
    pass
try:
    import machine
    print('freq=' + str(machine.freq()))
    print('uid=' + ''.join(['%02x' % _b for _b in machine.unique_id()]))
except Exception:
    pass
try:
    print('memfree=' + str(gc.mem_free()))
    print('memalloc=' + str(gc.mem_alloc()))
except Exception:
    pass
try:
    _s = os.statvfs('/')
    print('fsfree=' + str(_s[0] * _s[3]))
    print('fssize=' + str(_s[0] * _s[2]))
except Exception:
    pass
`;

function parseInfo(stdout) {
  const info = { impl: '', version: '', platform: '', sysname: '', release: '', machine: '', freq: null, uid: '', memFree: null, memAlloc: null, fsFree: null, fsSize: null };
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    if (k === 'freq') info.freq = intOf(v);
    else if (k === 'memfree') info.memFree = intOf(v);
    else if (k === 'memalloc') info.memAlloc = intOf(v);
    else if (k === 'fsfree') info.fsFree = intOf(v);
    else if (k === 'fssize') info.fsSize = intOf(v);
    else if (k in info) info[k] = v;
  }
  return info;
}

function parseFileList(stdout) {
  const files = [];
  for (const line of String(stdout || '').split(/\r?\n/)) {
    if (!line) continue;
    const parts = line.split('\t');
    if (parts[0] === 'D' && parts[1]) {
      const path = normalizeRemote(parts[1]);
      files.push({ path, name: path.split('/').filter(Boolean).pop() || '/', isDir: true, size: 0, depth: Math.max(0, path.split('/').filter(Boolean).length - 1) });
    } else if (parts[0] === 'F' && parts[2]) {
      const path = normalizeRemote(parts.slice(2).join('\t'));
      files.push({ path, name: path.split('/').filter(Boolean).pop() || path, isDir: false, size: parseInt(parts[1], 10) || 0, depth: Math.max(0, path.split('/').filter(Boolean).length - 1) });
    }
  }
  const seen = new Set();
  return files.filter((f) => {
    if (seen.has(f.path)) return false;
    seen.add(f.path);
    return true;
  }).sort((a, b) => a.path.localeCompare(b.path, 'en'));
}

const INITIAL_STATE = {
  status: 'disconnected',
  transportKind: null,
  label: '',
  connecting: false,
  connectStep: '',
  connectPercent: 0,
  busy: false,
  running: false,
  stopping: false,
  replMode: 'friendly',
  info: null,
  files: [],
  rawPaste: false,
  lastError: '',
};

export class DeviceService {
  constructor(callbacks = {}) {
    this.cb = { onState: () => {}, onReplData: () => {}, onOutput: () => {}, onLog: () => {}, onProgress: () => {}, onFiles: () => {}, ...callbacks };
    this.state = { ...INITIAL_STATE };
    this.transport = null;
    this.replMode = 'friendly';
    this.rx = new Uint8Array(0);
    this._waiters = [];
    this._consumer = null;
    this._consumerFail = null;
    this.rawPaste = false;
    this._queue = Promise.resolve();
  }

  configure(cbs) {
    this.cb = { ...this.cb, ...cbs };
  }

  _set(partial) {
    this.state = { ...this.state, ...partial };
    this.cb.onState({ ...this.state });
  }

  _progress(id, percent, detail, label, active = true) {
    this.cb.onProgress({ id, percent, detail, label, active });
  }

  _log(level, text) {
    this.cb.onLog(level, text);
  }

  _enqueue(fn) {
    const run = this._queue.then(fn, fn);
    this._queue = run.catch(() => {});
    return run;
  }

  // ------------------------------------------------------------------ data path
  _onData(chunk) {
    if (this.replMode === 'friendly') {
      this.cb.onReplData(chunk);
      return;
    }
    this.rx = concatBytes(this.rx, chunk);
    if (this._consumer) {
      try { this._consumer(); } catch (e) { /* ignore */ }
    }
    if (this._waiters.length) {
      for (const w of this._waiters.slice()) {
        try { w.check(); } catch (e) { /* ignore */ }
      }
    }
  }

  _abortPending(err) {
    const ws = this._waiters;
    this._waiters = [];
    for (const w of ws) { try { w.fail(err); } catch (e) { /* ignore */ } }
    if (this._consumerFail) {
      const f = this._consumerFail;
      this._consumer = null;
      this._consumerFail = null;
      try { f(err); } catch (e) { /* ignore */ }
    }
  }

  _readUntil(needle, timeout = 10000) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        this._waiters = this._waiters.filter((w) => w !== waiter);
      };
      const check = () => {
        const idx = indexOfSeq(this.rx, needle);
        if (idx >= 0) {
          const out = this.rx.slice(0, idx + needle.length);
          this.rx = this.rx.slice(idx + needle.length);
          cleanup();
          resolve(out);
        }
      };
      const waiter = { check, fail: (err) => { cleanup(); reject(err); } };
      this._waiters.push(waiter);
      if (timeout > 0) {
        timer = setTimeout(() => { cleanup(); reject(new Error('等待设备响应超时')); }, timeout);
      }
      check();
    });
  }

  async _readUntilText(text, timeout = 10000) {
    const bytes = await this._readUntil(encoder.encode(text), timeout);
    return decoder.decode(bytes);
  }

  _readExact(n, timeout = 10000) {
    if (n <= 0) return Promise.resolve(new Uint8Array(0));
    return new Promise((resolve, reject) => {
      let timer = null;
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        this._waiters = this._waiters.filter((w) => w !== waiter);
      };
      const check = () => {
        if (this.rx.length >= n) {
          const out = this.rx.slice(0, n);
          this.rx = this.rx.slice(n);
          cleanup();
          resolve(out);
        }
      };
      const waiter = { check, fail: (err) => { cleanup(); reject(err); } };
      this._waiters.push(waiter);
      if (timeout > 0) {
        timer = setTimeout(() => { cleanup(); reject(new Error('等待设备响应超时')); }, timeout);
      }
      check();
    });
  }

  _readUntilByte(byte, timeout = 0) {
    return this._readUntil(new Uint8Array([byte]), timeout).then((b) => b.slice(0, b.length - 1));
  }

  _readStderr(timeout = 0) {
    return this._readUntilByte(4, timeout).then((b) => decoder.decode(b));
  }

  _followStdout(onChunk, timeout = 0) {
    return new Promise((resolve, reject) => {
      let timer = null;
      const cleanup = () => {
        if (timer) clearTimeout(timer);
        if (this._consumer === consume) this._consumer = null;
        if (this._consumerFail === fail) this._consumerFail = null;
      };
      const fail = (err) => { cleanup(); reject(err); };
      const consume = () => {
        const idx = this.rx.indexOf(4);
        if (idx >= 0) {
          if (idx > 0) onChunk(this.rx.slice(0, idx));
          this.rx = this.rx.slice(idx + 1);
          cleanup();
          resolve();
        } else if (this.rx.length) {
          const chunk = this.rx;
          this.rx = new Uint8Array(0);
          onChunk(chunk);
        }
      };
      this._consumer = consume;
      this._consumerFail = fail;
      if (timeout > 0) {
        timer = setTimeout(() => { cleanup(); reject(new Error('脚本执行超时')); }, timeout);
      }
      consume();
    });
  }

  // ------------------------------------------------------------------ raw REPL
  async enterRawRepl({ softReset = false, timeout = 10000 } = {}) {
    this.replMode = 'raw';
    this.rx = new Uint8Array(0);
    this._consumer = null;
    await this.transport.write(encoder.encode('\r\x03'));
    await sleep(70);
    this.rx = new Uint8Array(0);
    await this.transport.write(encoder.encode('\r\x01'));
    await this._readUntilText('raw REPL; CTRL-B to exit\r\n>', timeout);
    if (softReset) {
      await this.transport.write(new Uint8Array([4]));
      await this._readUntilText('soft reboot\r\n', timeout);
      await this._readUntilText('raw REPL; CTRL-B to exit\r\n', timeout);
      await this._readUntilText('>', 3000);
    }
    this.rx = new Uint8Array(0);
    this.rawPaste = true;
  }

  async exitRawRepl() {
    if (!this.transport) { this.replMode = 'friendly'; return; }
    this.rx = new Uint8Array(0);
    this._consumer = null;
    try { await this.transport.write(encoder.encode('\r\x02')); } catch (e) { /* ignore */ }
    await sleep(90);
    const buf = this.rx;
    this.rx = new Uint8Array(0);
    this.replMode = 'friendly';
    if (buf.length) this.cb.onReplData(buf);
  }

  async _probeRawPaste() {
    this.rx = new Uint8Array(0);
    await this.transport.write(new Uint8Array([0x05, 0x41, 0x01]));
    let hdr;
    try {
      hdr = await this._readExact(2, 2500);
    } catch (e) {
      return { paste: false };
    }
    if (hdr[0] === 0x52 && hdr[1] === 0x01) {
      const wb = await this._readExact(2, 2500);
      return { paste: true, window: wb[0] | (wb[1] << 8) };
    }
    if (hdr[0] === 0x52 && hdr[1] === 0x00) return { paste: false };
    // Device didn't understand raw-paste and echoed the raw REPL banner instead.
    try { await this._readUntilText('w REPL; CTRL-B to exit\r\n>', 2500); } catch (e) { /* ignore */ }
    return { paste: false };
  }

  async _rawPasteSend(bytes, windowSize, onProgress) {
    // Per the raw-paste protocol the initial remaining window equals one window-size increment
    // (the explicit 0x01 token that follows the window size in the probe response adds another).
    let remain = windowSize;
    let offset = 0;
    let aborted = false;
    const pump = () => {
      while (this.rx.length) {
        const b = this.rx[0];
        if (b === 1) { remain += windowSize; this.rx = this.rx.slice(1); }
        else if (b === 4) { aborted = true; this.rx = this.rx.slice(1); break; }
        else break;
      }
    };
    pump();
    while (offset < bytes.length && !aborted) {
      if (remain <= 0) {
        const b = await this._readExact(1, 10000);
        if (b[0] === 1) remain += windowSize;
        else if (b[0] === 4) { aborted = true; break; }
        continue;
      }
      const n = Math.min(remain, bytes.length - offset);
      const chunk = bytes.slice(offset, offset + n);
      await this.transport.write(chunk);
      offset += n;
      remain -= n;
      pump();
      if (onProgress) onProgress(offset, bytes.length);
    }
    await this.transport.write(new Uint8Array([4]));
    if (aborted) return;
    await this._readUntil(new Uint8Array([4]), 20000);
  }

  async _sendRawCommand(code, { onStdout, timeout = 0, onSendProgress } = {}) {
    const bytes = encoder.encode(code);
    let usedPaste = false;
    if (this.rawPaste) {
      const probe = await this._probeRawPaste();
      if (probe.paste) {
        usedPaste = true;
        await this._rawPasteSend(bytes, probe.window || 128, onSendProgress);
      } else {
        this.rawPaste = false;
      }
    }
    if (!usedPaste) {
      this.rx = new Uint8Array(0);
      for (let i = 0; i < bytes.length; i += 256) {
        const chunk = bytes.slice(i, Math.min(i + 256, bytes.length));
        await this.transport.write(chunk);
        if (onSendProgress) onSendProgress(Math.min(i + chunk.length, bytes.length), bytes.length);
        await sleep(10);
      }
      await this.transport.write(new Uint8Array([4]));
      const ok = await this._readExact(2, 10000);
      if (!(ok[0] === 0x4F && ok[1] === 0x4B)) {
        throw new Error('设备未确认执行（响应：' + JSON.stringify(decoder.decode(ok)) + '）');
      }
    }
    if (onSendProgress) onSendProgress(bytes.length, bytes.length);

    const dec = new TextDecoder('utf-8');
    let stdout = '';
    const emit = (text) => {
      if (!text) return;
      stdout += text;
      if (onStdout) onStdout(text);
    };
    await this._followStdout((chunk) => emit(dec.decode(chunk, { stream: true })), timeout);
    emit(dec.decode());
    const stderr = await this._readStderr(timeout);
    return { stdout, stderr };
  }

  async _execLocked(code, opts = {}) {
    return this._sendRawCommand(code, { timeout: 12000, ...opts });
  }

  async _withDeviceRaw(fn, { softReset = false, timeout = 12000, id = 'op', label = '设备操作' } = {}) {
    return this._enqueue(async () => {
      if (!this.transport || this.state.status !== 'connected') throw new Error('设备未连接，请先连接串口或启动模拟器');
      const wasFriendly = this.replMode === 'friendly';
      try {
        if (wasFriendly) await this.enterRawRepl({ softReset, timeout });
        else this.rx = new Uint8Array(0);
        return await fn();
      } finally {
        if (this.transport && this.replMode === 'raw') {
          try { await this.exitRawRepl(); } catch (e) { /* ignore */ }
        }
      }
    });
  }

  // ------------------------------------------------------------------ connection
  _connectStep(percent, step, detail) {
    this._set({ connectPercent: percent, connectStep: step });
    this._progress('connect', percent, detail || step, '连接设备', true);
  }

  async connect({ kind = 'sim', baudRate = 115200, label = '', autoReadFiles = true } = {}) {
    if (this.state.status !== 'disconnected') {
      try { await this.disconnect(); } catch (e) { /* ignore */ }
    }
    this._set({ ...INITIAL_STATE, status: 'connecting', connecting: true, transportKind: kind, label: kind === 'sim' ? '内置模拟器' : (label || '串口设备'), connectStep: '准备连接', connectPercent: 3 });
    this._progress('connect', 3, '准备连接', '连接设备', true);
    try {
      const transport = kind === 'sim' ? new SimulatorTransport() : new WebSerialTransport();
      this.transport = transport;
      this.replMode = 'friendly';
      this.rx = new Uint8Array(0);
      this._consumer = null;
      this._consumerFail = null;
      this._waiters = [];
      this.rawPaste = false;
      transport.onData = (chunk) => this._onData(chunk);
      transport.onClose = (err) => this._handleTransportClosed(err);

      this._connectStep(14, '打开连接通道', kind === 'sim' ? '正在启动内置模拟器…' : `正在打开串口 ${label || ''}…`);
      await transport.open({ baudRate, label });
      this._connectStep(36, '进入原始 REPL', '中断当前程序并切换到 Raw REPL');
      this.replMode = 'friendly';
      try {
        await this.enterRawRepl({ softReset: false, timeout: 10000 });
      } catch (e) {
        // The built-in simulator can be slow to cold-start (antivirus scan, first launch):
        // retry the handshake once before reporting a connection failure.
        if (kind !== 'sim') throw e;
        this._waiters = [];
        this.rx = new Uint8Array(0);
        await this.enterRawRepl({ softReset: false, timeout: 15000 });
      }
      this._connectStep(54, '读取设备信息', '查询固件版本、芯片、内存与存储');
      const infoRes = await this._execLocked(INFO_CODE, { timeout: 8000 });
      if (infoRes.stderr && infoRes.stderr.trim() && !infoRes.stdout.includes('version=')) {
        throw new Error('读取设备信息失败：' + lastLine(infoRes.stderr));
      }
      const info = parseInfo(infoRes.stdout);
      let files = [];
      if (autoReadFiles) {
        this._connectStep(74, '读取设备文件', '列出设备文件系统');
        try { files = await this._listFilesLocked(); } catch (e) { files = []; }
      }
      this._connectStep(92, '进入交互模式', '恢复友好 REPL 提示符');
      await this.exitRawRepl();
      this._set({ status: 'connected', connecting: false, connectPercent: 100, connectStep: '已连接', info, files, rawPaste: this.rawPaste, label: kind === 'sim' ? '内置模拟器' : (label || '串口设备') });
      this.cb.onFiles(files);
      this._log('success', `已连接${kind === 'sim' ? '内置模拟器' : '串口设备'}${info.version ? ' · MicroPython ' + info.version : ''}`);
      this._progress('connect', 100, '连接成功', '连接设备', true);
      setTimeout(() => this.cb.onProgress({ id: 'connect', active: false }), 700);
      return true;
    } catch (e) {
      const msg = cleanMsg(e);
      try { if (this.transport) await this.transport.close(); } catch (er) { /* ignore */ }
      this.transport = null;
      this.replMode = 'friendly';
      this._abortPending(new Error(msg));
      this._set({ ...INITIAL_STATE, lastError: msg, connectStep: '连接失败' });
      this._progress('connect', 100, '连接失败：' + msg, '连接设备', true);
      setTimeout(() => this.cb.onProgress({ id: 'connect', active: false }), 900);
      this._log('error', '连接失败：' + msg);
      throw new Error(msg);
    }
  }

  _handleTransportClosed(err) {
    const msg = cleanMsg(err) || '连接已断开';
    this._abortPending(new Error(msg));
    if (this.state.status === 'connecting' || this.state.status === 'disconnected') return;
    const t = this.transport;
    this.transport = null;
    if (t) { try { t.close(); } catch (e) { /* ignore */ } }
    this.replMode = 'friendly';
    this.rx = new Uint8Array(0);
    this._set({ ...INITIAL_STATE, lastError: msg });
    this.cb.onFiles([]);
    this._log('error', '设备连接已断开：' + msg);
  }

  async disconnect() {
    const t = this.transport;
    this.transport = null;
    this._abortPending(new Error('连接已断开'));
    if (t) { try { await t.close(); } catch (e) { /* ignore */ } }
    this.replMode = 'friendly';
    this.rx = new Uint8Array(0);
    this._consumer = null;
    this._waiters = [];
    this._set({ ...INITIAL_STATE });
    this.cb.onFiles([]);
    this._log('info', '设备已断开连接');
  }

  async writeFriendly(text) {
    if (!this.transport || this.state.status !== 'connected' || this.replMode !== 'friendly') return false;
    try {
      await this.transport.write(typeof text === 'string' ? encoder.encode(text) : text);
      return true;
    } catch (e) {
      return false;
    }
  }

  async interrupt() {
    if (!this.transport || this.state.status !== 'connected') return false;
    this._set({ stopping: true });
    try {
      await this.transport.write(encoder.encode('\r\x03'));
    } catch (e) {
      this._set({ stopping: false });
      return false;
    }
    if (!this.state.busy) {
      setTimeout(() => { if (!this.state.busy) this._set({ stopping: false }); }, 350);
    }
    return true;
  }

  async softReboot() {
    return this._enqueue(async () => {
      if (!this.transport || this.state.status !== 'connected') throw new Error('设备未连接');
      this._set({ busy: true });
      try {
        if (this.replMode === 'friendly') {
          await this.transport.write(encoder.encode('\r\x03'));
          await sleep(80);
          await this.transport.write(encoder.encode('\r\x04'));
          await sleep(500);
        } else {
          this.rx = new Uint8Array(0);
          await this.enterRawRepl({ softReset: true, timeout: 10000 });
          await this.exitRawRepl();
        }
        this._log('info', '设备已软复位');
      } finally {
        if (this.transport && this.replMode === 'raw') { try { await this.exitRawRepl(); } catch (e) { /* ignore */ } }
        this._set({ busy: false });
      }
    });
  }

  // ------------------------------------------------------------------ device info / files
  async _listFilesLocked() {
    const code = `import os
def _mp_walk(_p):
    try:
        _it = os.ilistdir(_p)
    except Exception:
        return
    for _e in _it:
        _n = _e[0]
        _t = _e[1]
        _full = _p.rstrip('/') + '/' + _n
        if (_t & 0x4000) == 0x4000:
            print('D\\t' + _full)
            _mp_walk(_full)
        else:
            try:
                _s = _e[3] if len(_e) > 3 else os.stat(_full)[6]
            except Exception:
                _s = 0
            print('F\\t' + str(_s) + '\\t' + _full)
_mp_walk('/')
`;
    const res = await this._execLocked(code, { timeout: 12000 });
    if (res.stderr && res.stderr.trim()) throw new Error(lastLine(res.stderr));
    return parseFileList(res.stdout);
  }

  async refreshFiles() {
    const files = await this._withDeviceRaw(async () => this._listFilesLocked());
    this._set({ files });
    this.cb.onFiles(files);
    return files;
  }

  async runScript(code, { filename = 'main.py', softReset = false, onStdout, onStep } = {}) {
    return this._enqueue(async () => {
      if (!this.transport || this.state.status !== 'connected') throw new Error('设备未连接，请先连接串口或启动模拟器');
      this._set({ busy: true, running: true, stopping: false });
      this._progress('run', 2, '准备运行环境', '在设备上运行', true);
      try {
        if (this.replMode === 'friendly') {
          if (onStep) onStep('进入原始 REPL');
          this._progress('run', 6, '进入原始 REPL', '在设备上运行', true);
          await this.enterRawRepl({ softReset: !!softReset, timeout: 12000 });
        } else {
          this.rx = new Uint8Array(0);
        }
        if (onStep) onStep('传输代码到设备');
        this._progress('run', 12, '传输代码到设备', '在设备上运行', true);
        const res = await this._sendRawCommand(code, {
          timeout: 0,
          onStdout: (text) => { if (onStdout) onStdout(text); },
          onSendProgress: (sent, total) => {
            if (sent >= total) this._progress('run', 60, '脚本运行中，等待输出…', '在设备上运行', true);
            else this._progress('run', 12 + Math.round((sent / total) * 43), '传输代码到设备', '在设备上运行', true);
          },
        });
        this._progress('run', 97, '脚本执行完成', '在设备上运行', true);
        return { ...res, filename };
      } catch (e) {
        if (this.transport && this.replMode === 'raw') {
          try { await this.transport.write(new Uint8Array([3])); } catch (er) { /* ignore */ }
        }
        throw e;
      } finally {
        if (this.transport && this.replMode === 'raw') {
          try { await this.exitRawRepl(); } catch (e) { /* ignore */ }
        }
        this._set({ busy: false, running: false, stopping: false });
        this._progress('run', 100, '完成', '在设备上运行', true);
        setTimeout(() => this.cb.onProgress({ id: 'run', active: false }), 800);
      }
    });
  }

  // ------------------------------------------------------------------ file transfer
  async _mkdirpLocked(remoteDir) {
    const parts = normalizeRemote(remoteDir).split('/').filter(Boolean);
    let cur = '';
    for (const p of parts) {
      cur += '/' + p;
      const code = `import os\ntry:\n    os.mkdir(${pyStr(cur)})\nexcept OSError:\n    pass\n`;
      await this._execLocked(code, { timeout: 5000 });
    }
  }

  async _uploadEntriesLocked(entries, hooks = {}) {
    const chunkSize = Math.max(512, hooks.chunkSize || 4096);
    const prepared = entries.map((e) => ({
      remotePath: normalizeRemote(e.remotePath),
      bytes: typeof e.content === 'string' ? encoder.encode(e.content) : e.content,
    }));
    const totalBytes = prepared.reduce((n, e) => n + e.bytes.length, 0) || 1;
    let doneBytes = 0;
    const dirs = new Set();
    for (let i = 0; i < prepared.length; i++) {
      if (hooks.isCancelled && hooks.isCancelled()) return { cancelled: true, uploaded: i };
      const ent = prepared[i];
      const dir = ent.remotePath.slice(0, ent.remotePath.lastIndexOf('/'));
      if (dir && !dirs.has(dir)) { await this._mkdirpLocked(dir); dirs.add(dir); }
      const report = (filePercent) => hooks.onProgress && hooks.onProgress({
        phase: 'upload', file: ent.remotePath, fileIndex: i, fileCount: prepared.length,
        filePercent, overallPercent: Math.min(99, Math.round((doneBytes / totalBytes) * 100)),
      });
      report(0);
      let offset = 0;
      let first = true;
      while (offset < ent.bytes.length || first) {
        if (hooks.isCancelled && hooks.isCancelled()) return { cancelled: true, uploaded: i };
        const chunk = ent.bytes.slice(offset, offset + chunkSize);
        const b64 = bytesToBase64(chunk);
        const code = `import ubinascii as _b\n_f = open(${pyStr(ent.remotePath)}, ${pyStr(first ? 'wb' : 'ab')})\n_f.write(_b.a2b_base64(${pyStr(b64)}))\n_f.close()\n`;
        const res = await this._execLocked(code, { timeout: 8000 });
        if (res.stderr && res.stderr.trim()) throw new Error(`写入 ${ent.remotePath} 失败：${lastLine(res.stderr)}`);
        first = false;
        offset += chunk.length;
        doneBytes += chunk.length;
        report(ent.bytes.length ? Math.round((offset / ent.bytes.length) * 100) : 100);
        if (chunk.length === 0) break;
      }
      const v = await this._execLocked(`import os\nprint(os.stat(${pyStr(ent.remotePath)})[6])\n`, { timeout: 5000 });
      const sz = parseInt(String(v.stdout).trim().split(/\s+/).pop(), 10);
      if (!isNaN(sz) && sz !== ent.bytes.length) {
        throw new Error(`写入校验失败：${ent.remotePath} 期望 ${ent.bytes.length} 字节，设备上为 ${sz} 字节`);
      }
      report(100);
    }
    return { cancelled: false, uploaded: prepared.length };
  }

  async uploadBatch(entries, hooks = {}) {
    return this._withDeviceRaw(async () => {
      const res = await this._uploadEntriesLocked(entries, hooks);
      try {
        const files = await this._listFilesLocked();
        this._set({ files });
        this.cb.onFiles(files);
      } catch (e) { /* ignore refresh errors */ }
      return res;
    }, { id: 'upload', label: '上传到设备' });
  }

  async uploadFile(remotePath, content, hooks = {}) {
    return this.uploadBatch([{ remotePath, content }], hooks);
  }

  async _downloadFileLocked(remotePath) {
    const code = `import ubinascii as _b
_f = open(${pyStr(remotePath)}, 'rb')
while True:
    _d = _f.read(512)
    if not _d:
        break
    print(_b.b2a_base64(_d).decode().strip())
_f.close()
`;
    const res = await this._execLocked(code, { timeout: 20000 });
    if (res.stderr && res.stderr.trim()) throw new Error('读取失败：' + lastLine(res.stderr));
    const b64 = String(res.stdout).split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join('');
    return base64ToBytes(b64);
  }

  async downloadFile(remotePath) {
    return this._withDeviceRaw(async () => this._downloadFileLocked(remotePath), { id: 'download', label: '下载设备文件' });
  }

  async readTextFile(remotePath) {
    const bytes = await this.downloadFile(remotePath);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  async deleteDevicePath(remotePath, isDir) {
    return this._withDeviceRaw(async () => {
      const code = `import os\nos.${isDir ? 'rmdir' : 'remove'}(${pyStr(remotePath)})\n`;
      const res = await this._execLocked(code, { timeout: 6000 });
      if (res.stderr && res.stderr.trim()) throw new Error(lastLine(res.stderr));
      const files = await this._listFilesLocked();
      this._set({ files });
      this.cb.onFiles(files);
      return true;
    }, { id: 'fileop', label: '删除设备文件' });
  }

  async renameDevicePath(oldPath, newPath) {
    return this._withDeviceRaw(async () => {
      const code = `import os\nos.rename(${pyStr(oldPath)}, ${pyStr(newPath)})\n`;
      const res = await this._execLocked(code, { timeout: 6000 });
      if (res.stderr && res.stderr.trim()) throw new Error(lastLine(res.stderr));
      const files = await this._listFilesLocked();
      this._set({ files });
      this.cb.onFiles(files);
      return true;
    }, { id: 'fileop', label: '重命名设备文件' });
  }

  async makeDeviceDir(remotePath) {
    return this._withDeviceRaw(async () => {
      await this._mkdirpLocked(remotePath);
      const files = await this._listFilesLocked();
      this._set({ files });
      this.cb.onFiles(files);
      return true;
    }, { id: 'fileop', label: '新建设备目录' });
  }

  async backupFiles(hooks = {}) {
    return this._withDeviceRaw(async () => {
      const files = await this._listFilesLocked();
      const real = files.filter((f) => !f.isDir);
      let done = 0;
      let bytes = 0;
      for (let i = 0; i < real.length; i++) {
        if (hooks.isCancelled && hooks.isCancelled()) return { cancelled: true, count: done, bytes, total: real.length };
        if (hooks.onProgress) hooks.onProgress({ phase: 'download', file: real[i].path, index: i, count: real.length, percent: Math.round((i / Math.max(1, real.length)) * 80) });
        const data = await this._downloadFileLocked(real[i].path);
        if (hooks.onFile) await hooks.onFile(real[i].path, data);
        done++;
        bytes += data.length;
        if (hooks.onProgress) hooks.onProgress({ phase: 'save', file: real[i].path, index: i + 1, count: real.length, percent: Math.round(((i + 1) / Math.max(1, real.length)) * 80) });
      }
      return { cancelled: false, count: done, bytes, total: real.length };
    }, { id: 'backup', label: '备份设备文件' });
  }

  async installPackage(pkg, hooks = {}) {
    return this._withDeviceRaw(async () => {
      const code = `import mip\nmip.install(${pyStr(pkg)})\nprint('__MIP_OK__')\n`;
      const res = await this._execLocked(code, { timeout: 180000, onStdout: hooks.onOutput });
      if (!String(res.stdout).includes('__MIP_OK__') || (res.stderr && res.stderr.trim())) {
        throw new Error(res.stderr && res.stderr.trim() ? lastLine(res.stderr) : '安装失败，设备未返回成功标记');
      }
      try {
        const files = await this._listFilesLocked();
        this._set({ files });
        this.cb.onFiles(files);
      } catch (e) { /* ignore */ }
      return res;
    }, { id: 'mip', label: '安装 mip 包', timeout: 20000 });
  }
}

export { parseFileList, parseInfo, normalizeRemote, pyStr, INITIAL_STATE };
