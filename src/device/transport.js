// Byte transports for MicroPython devices: Web Serial (real boards) and the built-in Python simulator.

export function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const bin = atob(b64 || '');
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const encoder = new TextEncoder();
export const decoder = new TextDecoder('utf-8');

export class WebSerialTransport {
  constructor() {
    this.kind = 'serial';
    this.onData = null;
    this.onClose = null;
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.closed = false;
    this.label = '';
  }

  async open({ baudRate = 115200, label = '' } = {}) {
    if (!('serial' in navigator)) throw new Error('当前环境不支持 Web Serial API');
    this.label = label;
    // requestPort() triggers the custom port picker in the main process.
    this.port = await navigator.serial.requestPort();
    if (!this.port) throw new Error('未选择串口');
    await this.port.open({ baudRate: Number(baudRate) || 115200, dataBits: 8, stopBits: 1, parity: 'none', bufferSize: 16384, flowControl: 'none' });
    this.writer = this.port.writable.getWriter();
    this.closed = false;
    this._readLoop();
  }

  async _readLoop() {
    try {
      this.reader = this.port.readable.getReader();
      while (!this.closed) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value && value.length) this.onData && this.onData(value);
      }
    } catch (e) {
      if (!this.closed && this.onClose) this.onClose(e);
    } finally {
      try { this.reader && this.reader.releaseLock(); } catch (e) { /* ignore */ }
    }
    if (!this.closed && this.onClose) this.onClose(new Error('串口连接已断开'));
  }

  async write(bytes) {
    if (!this.writer) throw new Error('串口尚未打开');
    await this.writer.write(bytes);
  }

  async setSignals(signals) {
    try { await this.port.setSignals(signals); } catch (e) { /* not supported on all platforms */ }
  }

  async close() {
    this.closed = true;
    try { this.reader && (await this.reader.cancel()); } catch (e) { /* ignore */ }
    try { this.reader && this.reader.releaseLock(); } catch (e) { /* ignore */ }
    try { this.writer && (await this.writer.close()); } catch (e) { /* ignore */ }
    try { this.writer && this.writer.releaseLock(); } catch (e) { /* ignore */ }
    try { this.port && (await this.port.close()); } catch (e) { /* ignore */ }
    this.onClose = null;
  }
}

export class SimulatorTransport {
  constructor() {
    this.kind = 'sim';
    this.onData = null;
    this.onClose = null;
    this.closed = false;
    this.unsubs = [];
    this.label = '内置模拟器';
  }

  async open() {
    this.unsubs.push(window.api.sim.onData((b64) => {
      if (!this.closed && this.onData) this.onData(base64ToBytes(b64));
    }));
    this.unsubs.push(window.api.sim.onStderr((text) => {
      if (text && String(text).trim()) console.warn('[simulator]', text);
    }));
    this.unsubs.push(window.api.sim.onExit((info) => {
      if (this.closed) return;
      this.closed = true;
      if (this.onClose) {
        const msg = info && info.error === 'python-not-found'
          ? '内置 Python 运行时不可用，无法运行模拟器。请重新安装 MicroPilot。'
          : info && info.error === 'script-not-found'
            ? '未找到模拟器脚本（mp_simulator.py）。请重新安装 MicroPilot。'
            : info && info.error
              ? `模拟器启动失败：${info.error}`
              : `模拟器进程已退出（代码 ${info && info.code}）`;
        this.onClose(new Error(msg));
      }
    }));
    const res = await window.api.sim.start();
    if (!res || !res.ok) {
      this.cleanup();
      throw new Error((res && res.error) || '启动模拟器失败');
    }
    this.closed = false;
  }

  async write(bytes) {
    if (this.closed) throw new Error('模拟器未连接');
    await window.api.sim.write(bytesToBase64(bytes));
  }

  cleanup() {
    for (const un of this.unsubs) { try { un(); } catch (e) { /* ignore */ } }
    this.unsubs = [];
  }

  async close() {
    this.closed = true;
    this.cleanup();
    try { await window.api.sim.stop(); } catch (e) { /* ignore */ }
    this.onClose = null;
  }
}
