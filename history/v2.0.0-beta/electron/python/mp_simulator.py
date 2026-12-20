#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MicroPilot built-in MicroPython simulator.

Emulates the byte-level MicroPython REPL protocol (friendly REPL, raw REPL and
raw-paste mode) so the IDE can talk to it exactly like a real board.
User code runs on CPython with lightweight emulation of common MicroPython
modules (machine, time, os, network, neopixel, ...).
"""
import sys
import os
import io
import json
import math
import random
import struct
import binascii
import hashlib
import gc
import errno
import heapq
import array
import cmath
import codecs
import codeop
import types
import time as _real_time
import threading
import ctypes
import traceback
import builtins as _builtins

REAL_OS = os
REAL_TIME = _real_time
REAL_OPEN = _builtins.open
REAL_SLEEP = _real_time.sleep
REAL_STDOUT_BUF = sys.stdout.buffer
REAL_STDERR_BUF = sys.stderr.buffer

try:
    import msvcrt
    msvcrt.setmode(sys.stdin.fileno(), REAL_OS.O_BINARY)
    msvcrt.setmode(sys.stdout.fileno(), REAL_OS.O_BINARY)
except Exception:
    msvcrt = None

# ---------------------------------------------------------------------------
# Globals / I/O helpers
# ---------------------------------------------------------------------------
SIM_ROOT = REAL_OS.getcwd()
SIM_TOTAL_BYTES = 2 * 1024 * 1024
out_lock = threading.RLock()
capture_lock = threading.Lock()
capture = None            # list[str] while a job is running
exec_busy = threading.Event()
interrupt_flag = threading.Event()
worker_thread = None
job_lock = threading.Lock()


def write_bytes(data):
    if isinstance(data, str):
        data = data.encode("utf-8", "replace")
    with out_lock:
        try:
            REAL_STDOUT_BUF.write(data)
            REAL_STDOUT_BUF.flush()
        except Exception:
            pass


def write_text(text):
    write_bytes(wire(text))


def wire(text):
    if not text:
        return ""
    return text.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\r\n")


class SimStdout(io.TextIOBase):
    def write(self, s):
        if not isinstance(s, str):
            s = str(s)
        with out_lock:
            # Stream output immediately so the IDE sees live output while a
            # long-running script (e.g. an infinite loop) is still executing.
            write_text(s)
        return len(s)

    def flush(self):
        pass

    def isatty(self):
        return False

    def writable(self):
        return True


# ---------------------------------------------------------------------------
# Virtual filesystem helpers
# ---------------------------------------------------------------------------
def _norm_user_path(p):
    if isinstance(p, bytes):
        p = p.decode("utf-8", "replace")
    elif not isinstance(p, str):
        try:
            p = REAL_OS.fspath(p)
            if isinstance(p, bytes):
                p = p.decode("utf-8", "replace")
        except Exception:
            p = str(p)
    return p.replace("\\", "/")


def to_real(p):
    p = _norm_user_path(p)
    if p.startswith("/"):
        rel = p.lstrip("/")
        real = REAL_OS.path.join(SIM_ROOT, *[x for x in rel.split("/") if x]) if rel else SIM_ROOT
    else:
        real = REAL_OS.path.join(SIM_ROOT, p)
    real = REAL_OS.path.normpath(real)
    root = REAL_OS.path.normpath(SIM_ROOT)
    if real != root and not real.startswith(root + REAL_OS.sep):
        raise OSError(errno.EACCES, "Permission denied")
    return real


def fake_open(file, mode="r", *args, **kwargs):
    if isinstance(file, int):
        return REAL_OPEN(file, mode, *args, **kwargs)
    if "b" not in mode:
        kwargs.setdefault("encoding", "utf-8")
        kwargs.setdefault("newline", "\n")
    return REAL_OPEN(to_real(file), mode, *args, **kwargs)


def _dir_size(path):
    total = 0
    for base, dirs, files in REAL_OS.walk(path):
        for f in files:
            try:
                total += REAL_OS.path.getsize(REAL_OS.path.join(base, f))
            except OSError:
                pass
    return total


def fake_stat(p):
    st = REAL_OS.stat(to_real(p))
    is_dir = REAL_OS.path.isdir(to_real(p))
    mode = (0o040777 if is_dir else 0o100666)
    return (mode, st.st_ino, st.st_dev, 1, 0, 0, st.st_size, int(st.st_atime), int(st.st_mtime), int(st.st_ctime))


def fake_ilistdir(p="/"):
    real = to_real(p)
    try:
        names = REAL_OS.listdir(real)
    except OSError as e:
        raise OSError(e.errno, e.strerror)
    for name in names:
        full = REAL_OS.path.join(real, name)
        try:
            st = REAL_OS.stat(full)
        except OSError:
            continue
        is_dir = REAL_OS.path.isdir(full)
        yield (name, 0x4000 if is_dir else 0x8000, st.st_ino, 0 if is_dir else st.st_size)


def fake_statvfs(p="/"):
    used = _dir_size(SIM_ROOT)
    free = max(SIM_TOTAL_BYTES - used, 64 * 1024)
    block = 4096
    return (block, block, SIM_TOTAL_BYTES // block, free // block, 255, 255, 0, 0, 0, 0)


def build_fake_os():
    m = types.ModuleType("os")
    m.sep = "/"
    m.name = "posix"
    m.getcwd = lambda: "/"
    m.chdir = lambda p: None
    m.listdir = lambda p="/": REAL_OS.listdir(to_real(p))
    m.ilistdir = fake_ilistdir
    m.stat = fake_stat
    m.statvfs = fake_statvfs
    m.mkdir = lambda p: REAL_OS.mkdir(to_real(p))
    m.rmdir = lambda p: REAL_OS.rmdir(to_real(p))
    m.remove = lambda p: REAL_OS.remove(to_real(p))
    m.unlink = m.remove
    m.rename = lambda a, b: REAL_OS.rename(to_real(a), to_real(b))
    m.sync = lambda: None
    m.urandom = lambda n: REAL_OS.urandom(n)
    m.dupterm = lambda *a, **k: None
    m.dupterm_notify = lambda *a, **k: None
    m.umount = lambda *a, **k: None
    m.uname = lambda: ("sim-board", "sim", "1.23.0", "MicroPilot Simulator", "Virtual-MPU")
    return m


# ---------------------------------------------------------------------------
# Time module (interruptible sleeps)
# ---------------------------------------------------------------------------
def interruptible_sleep(seconds):
    try:
        seconds = float(seconds)
    except Exception:
        seconds = 0.0
    end = REAL_TIME.monotonic() + max(0.0, seconds)
    while True:
        if interrupt_flag.is_set():
            raise KeyboardInterrupt
        rem = end - REAL_TIME.monotonic()
        if rem <= 0:
            break
        REAL_SLEEP(min(0.015, rem))


def build_fake_time():
    m = types.ModuleType("time")
    m.sleep = interruptible_sleep
    m.sleep_ms = lambda ms: interruptible_sleep(ms / 1000.0)
    m.sleep_us = lambda us: interruptible_sleep(us / 1000000.0)
    m.time = lambda: REAL_TIME.time()
    m.time_ns = lambda: REAL_TIME.time_ns()
    m.monotonic = lambda: REAL_TIME.monotonic()
    m.localtime = lambda secs=None: REAL_TIME.localtime(secs)
    m.gmtime = lambda secs=None: REAL_TIME.gmtime(secs)
    m.mktime = lambda t: REAL_TIME.mktime(t)
    m.strftime = lambda fmt, t=None: REAL_TIME.strftime(fmt, t if t is not None else REAL_TIME.localtime())
    m.ticks_ms = lambda: int(REAL_TIME.monotonic() * 1000) & 0x3FFFFFFF
    m.ticks_us = lambda: int(REAL_TIME.monotonic() * 1000000) & 0x3FFFFFFF
    m.ticks_cpu = m.ticks_us
    m.ticks_add = lambda t, d: (t + d) & 0x3FFFFFFF
    m.ticks_diff = lambda a, b: ((a - b + 0x20000000) & 0x3FFFFFFF) - 0x20000000
    return m


# ---------------------------------------------------------------------------
# Reset exception
# ---------------------------------------------------------------------------
class ResetRequest(Exception):
    pass


# ---------------------------------------------------------------------------
# Fake modules
# ---------------------------------------------------------------------------
def build_machine():
    m = types.ModuleType("machine")
    pins = {}

    class Pin:
        IN = 0
        OUT = 1
        OPEN_DRAIN = 2
        ALT = 3
        PULL_UP = 1
        PULL_DOWN = 2
        IRQ_RISING = 1
        IRQ_FALLING = 2
        WAKE_LOW = 4
        WAKE_HIGH = 5

        def __init__(self, id, mode=-1, pull=-1, *, value=None, drive=0, alt=-1):
            self.id = id
            self._mode = mode
            self._pull = pull
            self._value = 0 if value is None else (1 if value else 0)
            pins[id] = self
            if value is not None:
                print("[GPIO%s] 输出 -> %d" % (self.id, self._value))

        def init(self, mode=-1, pull=-1, *, value=None, drive=0, alt=-1):
            if mode != -1:
                self._mode = mode
            if value is not None:
                self.value(value)

        def value(self, v=None):
            if v is None:
                if self._mode == Pin.IN:
                    return 1 if (int(REAL_TIME.monotonic() * 2 + (hash(str(self.id)) % 3)) % 2) else 0
                return self._value
            self._value = 1 if v else 0
            print("[GPIO%s] 输出 -> %d" % (self.id, self._value))
            return None

        def __call__(self, v=None):
            return self.value(v)

        def on(self):
            self.value(1)

        def off(self):
            self.value(0)

        def high(self):
            self.value(1)

        def low(self):
            self.value(0)

        def toggle(self):
            self.value(1 - self._value)

        def irq(self, handler=None, trigger=0, hard=False):
            return None

    class Signal(Pin):
        def __init__(self, pin, invert=False):
            self._pin = pin if isinstance(pin, Pin) else Pin(pin)
            self._invert = invert
            self.id = self._pin.id
            self._mode = Pin.OUT
            self._value = 0

        def value(self, v=None):
            if v is None:
                val = self._pin.value()
                return (1 - val) if self._invert else val
            val = 1 - v if self._invert else v
            self._pin.value(val)
            self._value = val
            return None

    class ADC:
        ATTN_0DB = 0
        ATTN_2_5DB = 1
        ATTN_6DB = 2
        ATTN_11DB = 3
        WIDTH_9BIT = 511
        WIDTH_10BIT = 1023
        WIDTH_11BIT = 2047
        WIDTH_12BIT = 4095

        def __init__(self, pin):
            self.pin = pin.id if isinstance(pin, Pin) else pin
            self._atten = 3
            self._width = 4095
            self._t0 = REAL_TIME.monotonic()

        def atten(self, v):
            self._atten = v

        def width(self, v):
            self._width = v

        def read_u16(self):
            t = REAL_TIME.monotonic() - self._t0
            return int(32768 + 9000 * math.sin(t * 1.7) + 1200 * math.sin(t * 7.3))

        def read(self):
            return self.read_u16() * self._width // 65535

    class PWM:
        def __init__(self, pin, freq=5000, duty_u16=0, duty_ns=0):
            self.pin = pin
            self._freq = freq
            self._duty = duty_u16

        def freq(self, v=None):
            if v is None:
                return self._freq
            self._freq = v

        def duty_u16(self, v=None):
            if v is None:
                return self._duty
            self._duty = v

        def duty(self, v=None):
            if v is None:
                return self._duty * 1023 // 65535
            self._duty = v * 65535 // 1023

        def deinit(self):
            pass

    class I2C:
        def __init__(self, id=0, *, scl=None, sda=None, freq=400000, timeout=50000):
            self.id = id
            self.scl = scl
            self.sda = sda
            self.freq = freq

        def scan(self):
            return [0x3C, 0x68]

        def readfrom(self, addr, nbytes, stop=True):
            return bytes((i * 7 + addr) & 0xFF for i in range(nbytes))

        def writeto(self, addr, buf, stop=True):
            return len(buf)

        def readfrom_mem(self, addr, memaddr, nbytes, *, addrsize=8):
            return bytes([0] * nbytes)

        def writeto_mem(self, addr, memaddr, buf, *, addrsize=8):
            return None

    class SoftI2C(I2C):
        def __init__(self, scl=None, sda=None, *, freq=400000, timeout=50000):
            super().__init__(0, scl=scl, sda=sda, freq=freq, timeout=timeout)

    class SPI:
        MSB = 0
        LSB = 1
        def __init__(self, id=1, baudrate=1000000, polarity=0, phase=0, sck=None, mosi=None, miso=None):
            self.id = id
            self.baudrate = baudrate
        def write(self, buf):
            return None
        def read(self, nbytes, write=0):
            return bytes(nbytes)
        def write_readinto(self, write_buf, read_buf):
            return None

    class SoftSPI(SPI):
        def __init__(self, baudrate=1000000, polarity=0, phase=0, sck=None, mosi=None, miso=None):
            super().__init__(0, baudrate=baudrate, polarity=polarity, phase=phase, sck=sck, mosi=mosi, miso=miso)

    class UART:
        def __init__(self, id, baudrate=115200, tx=None, rx=None, **kwargs):
            self.id = id
            self.baudrate = baudrate
            self._rx = bytearray()
        def write(self, buf):
            print("[UART%s] TX: %s" % (self.id, bytes(buf)))
            return len(buf)
        def read(self, nbytes=None):
            if not self._rx:
                return None
            if nbytes is None:
                data = bytes(self._rx); self._rx.clear(); return data
            data = bytes(self._rx[:nbytes]); del self._rx[:nbytes]; return data
        def readline(self):
            return self.read()
        def any(self):
            return len(self._rx)
        def deinit(self):
            pass

    class Timer:
        ONE_SHOT = 0
        PERIODIC = 1
        def __init__(self, id=-1):
            self.id = id
        def init(self, mode=PERIODIC, period=-1, callback=None, freq=None):
            self.mode = mode
            self.period = period
            self.callback = callback
            print("[Timer%s] 已配置 period=%sms" % (self.id, period))
        def deinit(self):
            pass

    class RTC:
        def __init__(self, id=0):
            self.id = id
        def datetime(self, dt=None):
            if dt is not None:
                return None
            t = REAL_TIME.localtime()
            return (t.tm_year, t.tm_mon, t.tm_mday, t.tm_wday + 1, t.tm_hour, t.tm_min, t.tm_sec, 0)

    class WDT:
        def __init__(self, id=0, timeout=5000):
            self.timeout = timeout
        def feed(self):
            pass

    class SDCard:
        def __init__(self, *a, **k):
            pass
        def mount(self, *a, **k):
            return None

    m.Pin = Pin
    m.Signal = Signal
    m.ADC = ADC
    m.PWM = PWM
    m.I2C = I2C
    m.SoftI2C = SoftI2C
    m.SPI = SPI
    m.SoftSPI = SoftSPI
    m.UART = UART
    m.Timer = Timer
    m.RTC = RTC
    m.WDT = WDT
    m.SDCard = SDCard
    m.freq = lambda hz=None: 160000000
    m.unique_id = lambda: bytes([0x4D, 0x50, 0x59, 0x53, 0x49, 0x4D])
    m.idle = lambda: interruptible_sleep(0.001)
    m.sleep = lambda ms: interruptible_sleep(ms / 1000.0)
    m.lightsleep = lambda ms=None: interruptible_sleep((ms or 10) / 1000.0)
    m.deepsleep = lambda ms=None: (_ for _ in ()).throw(ResetRequest("deep sleep"))
    m.reset = lambda: (_ for _ in ()).throw(ResetRequest("hard reset"))
    m.soft_reset = lambda: (_ for _ in ()).throw(ResetRequest("soft reset"))
    m.reset_cause = lambda: 1
    m.disable_irq = lambda: 0
    m.enable_irq = lambda state=0: None
    m.bitstream = lambda *a, **k: None
    m.PWRON_RESET = 1
    m.HARD_RESET = 2
    m.WDT_RESET = 3
    m.DEEPSLEEP_RESET = 4
    m.SOFT_RESET = 5
    return m


def build_micropython():
    m = types.ModuleType("micropython")
    m.const = lambda x: x
    m.opt_level = lambda level=None: 0
    def mem_info(verbose=None):
        alloc = gc.mem_alloc(); free = gc.mem_free()
        print("mem: total=%d, current=%d, peak=%d" % (alloc + free, alloc, alloc))
        print("stack: 2080 out of 7936")
        print("GC: total: 128000, used: %d, free: %d" % (alloc, free))
        print(" No. of 1-blocks: 24, 2-blocks: 8, max blk sz: 64, max free sz: 4421")
    m.mem_info = mem_info
    m.qstr_info = lambda verbose=None: print("qstr pool: n_pool=1, n_qstr=86, n_str_data_bytes=1543, n_total_bytes=5207")
    m.stack_use = lambda: 2080
    m.alloc_emergency_exception_buf = lambda n: None
    m.schedule = lambda func, arg: func(arg)
    m.kbd_intr = lambda ch: None
    return m


def build_misc_modules():
    mods = {}

    # gc stub (MicroPython exposes mem_free/mem_alloc on gc)
    g = types.ModuleType("gc")
    _gc_state = {"alloc": 26432}
    def _gc_alloc():
        return _gc_state["alloc"]
    def _gc_free():
        return max(128000 - _gc_state["alloc"], 1024)
    def _gc_collect():
        _gc_state["alloc"] = 22016
        return None
    g.mem_alloc = _gc_alloc
    g.mem_free = _gc_free
    g.collect = _gc_collect
    g.enable = lambda: None
    g.disable = lambda: None
    g.isenabled = lambda: True
    g.threshold = lambda *a: -1
    mods["gc"] = g

    # neopixel
    neo = types.ModuleType("neopixel")

    class NeoPixel:
        def __init__(self, pin, n, bpp=3, timing=1):
            self.pin = pin
            self.n = n
            self.bpp = bpp
            self.buf = bytearray(n * bpp)
            self.brightness = 0.5

        def __setitem__(self, index, value):
            start = index * self.bpp
            for i in range(self.bpp):
                self.buf[start + i] = value[i] if i < len(value) else 0

        def __getitem__(self, index):
            start = index * self.bpp
            return tuple(self.buf[start:start + self.bpp])

        def __len__(self):
            return self.n

        def fill(self, color):
            for i in range(self.n):
                self[i] = color

        def write(self):
            sample = [tuple(self.buf[i * self.bpp:(i + 1) * self.bpp]) for i in range(min(self.n, 4))]
            print("[NeoPixel] %d 颗灯珠已刷新 %s%s" % (self.n, sample, " ..." if self.n > 4 else ""))

    neo.NeoPixel = NeoPixel
    mods["neopixel"] = neo

    # dht
    dht = types.ModuleType("dht")
    class _DHTBase:
        def __init__(self, pin):
            self._pin = pin
            self._t = REAL_TIME.monotonic()
        def measure(self):
            self._t = REAL_TIME.monotonic()
            return True
        def temperature(self):
            return round(24.0 + 2.5 * math.sin((REAL_TIME.monotonic() - self._t) * 0.5 + 1.0), 1)
        def humidity(self):
            return round(55.0 + 6.0 * math.sin((REAL_TIME.monotonic() - self._t) * 0.4), 1)
    class DHT11(_DHTBase):
        pass
    class DHT22(_DHTBase):
        pass
    dht.DHT11 = DHT11
    dht.DHT22 = DHT22
    mods["dht"] = dht

    # network
    net = types.ModuleType("network")
    net.STA_IF = 0
    net.AP_IF = 1
    net.STAT_IDLE = 0
    net.STAT_CONNECTING = 1
    net.STAT_GOT_IP = 3
    net.AUTH_OPEN = 0
    net.AUTH_WPA_WPA2_PSK = 4

    class WLAN:
        def __init__(self, interface_id=0):
            self._if = interface_id
            self._active = False
            self._connected = False
        def active(self, is_active=None):
            if is_active is None:
                return self._active
            self._active = bool(is_active)
        def connect(self, ssid=None, key=None, **kwargs):
            self._connected = self._active
            if self._connected:
                print("[Wi-Fi] 已连接（模拟）SSID=%s" % (ssid,))
        def disconnect(self):
            self._connected = False
        def isconnected(self):
            return self._connected
        def status(self):
            return net.STAT_GOT_IP if self._connected else net.STAT_IDLE
        def ifconfig(self, config=None):
            if config is not None:
                return None
            return ("192.168.4.20", "255.255.255.0", "192.168.4.1", "8.8.8.8")
        def config(self, **kwargs):
            return None
        def scan(self):
            return [("MicroPilot-Lab", b"\xaa\xbb\xcc\xdd\xee\xff", 1, -48, 3, False)]
        def mac(self):
            return b"\x02\x00\x00\x00\x00\x01"

    net.WLAN = WLAN
    mods["network"] = net

    # urequests (no real network)
    ureq = types.ModuleType("urequests")
    class Response:
        def __init__(self, status_code=200, text=""):
            self.status_code = status_code
            self.text = text
            self.content = text.encode("utf-8") if isinstance(text, str) else text
        def json(self):
            return json.loads(self.text)
        def close(self):
            pass
    def _no_network(*args, **kwargs):
        raise OSError("模拟器未连接真实网络，请在真实开发板上运行网络请求")
    ureq.get = _no_network
    ureq.post = _no_network
    ureq.put = _no_network
    ureq.patch = _no_network
    ureq.delete = _no_network
    ureq.head = _no_network
    ureq.request = _no_network
    ureq.Response = Response
    mods["urequests"] = ureq
    mods["requests"] = ureq

    # mip
    mip = types.ModuleType("mip")
    def _mip_install(package, index=None, target=None):
        if not package:
            raise ValueError("package is required")
        name = str(package).rstrip("/").split("/")[-1]
        if name.endswith(".json"):
            name = name[:-5]
        target = target or "/lib"
        print("Installing %s to %s" % (package, target))
        interruptible_sleep(0.55)
        real_dir = to_real(target)
        REAL_OS.makedirs(real_dir, exist_ok=True)
        fname = name.replace("-", "_") + ".py"
        path = REAL_OS.path.join(real_dir, fname)
        if not REAL_OS.path.exists(path):
            with REAL_OPEN(path, "w", encoding="utf-8", newline="\n") as f:
                f.write('# Simulated package installed by mip (MicroPilot simulator)\n')
                f.write('# Package: %s\n' % package)
                f.write('__version__ = "0.0.0-sim"\n\n')
                f.write('def __getattr__(name):\n')
                f.write('    raise AttributeError("模拟器中的 %s 仅用于演示安装流程，请在真实设备上使用完整库" % name)\n')
        print("Package %s installed (simulated)" % name)
    mip.install = _mip_install
    mods["mip"] = mip

    # framebuf
    fb = types.ModuleType("framebuf")
    fb.MONO_VLSB = 0
    fb.RGB565 = 1
    fb.GS4_HMSB = 2
    fb.MONO_HLSB = 3
    fb.MONO_HMSB = 4
    class FrameBuffer:
        def __init__(self, buffer, width, height, format=0, stride=None):
            self.buffer = buffer
            self.width = width
            self.height = height
            self.format = format
        def fill(self, c):
            for i in range(len(self.buffer)):
                self.buffer[i] = c & 0xFF
        def pixel(self, x, y, c=None):
            if c is not None:
                return None
            return 0
        def hline(self, x, y, w, c): pass
        def vline(self, x, y, h, c): pass
        def rect(self, x, y, w, h, c, f=False): pass
        def fill_rect(self, x, y, w, h, c): pass
        def line(self, x1, y1, x2, y2, c): pass
        def text(self, s, x, y, c=1): pass
        def blit(self, fbuf, x, y, key=-1, palette=None): pass
        def scroll(self, xstep, ystep): pass
    fb.FrameBuffer = FrameBuffer
    mods["framebuf"] = fb

    # ssd1306
    ssd = types.ModuleType("ssd1306")
    class SSD1306_I2C:
        def __init__(self, width, height, i2c, addr=0x3C, external_vcc=False):
            self.width = width
            self.height = height
            self.i2c = i2c
            self.addr = addr
            self.fb = FrameBuffer(bytearray(width * height // 8), width, height)
        def fill(self, c): self.fb.fill(c)
        def pixel(self, x, y, c=None): return self.fb.pixel(x, y, c)
        def hline(self, *a): pass
        def vline(self, *a): pass
        def rect(self, *a): pass
        def fill_rect(self, *a): pass
        def text(self, s, x, y, c=1): pass
        def blit(self, *a, **k): pass
        def scroll(self, *a): pass
        def show(self):
            print("[OLED %dx%d @0x%02X] 帧缓冲已刷新" % (self.width, self.height, self.addr))
        def poweroff(self): pass
        def contrast(self, c): pass
        def invert(self, v): pass
    class SSD1306_SPI(SSD1306_I2C):
        def __init__(self, width, height, spi, dc, res, cs, external_vcc=False):
            super().__init__(width, height, None)
    ssd.SSD1306_I2C = SSD1306_I2C
    ssd.SSD1306_SPI = SSD1306_SPI
    mods["ssd1306"] = ssd

    # bluetooth
    bt = types.ModuleType("bluetooth")
    bt.FLAG_READ = 0x0002
    bt.FLAG_WRITE = 0x0008
    bt.FLAG_NOTIFY = 0x0010
    class BLE:
        def __init__(self):
            self._active = False
            self._adv = None
        def active(self, v=None):
            if v is None:
                return self._active
            self._active = bool(v)
        def config(self, **kwargs): pass
        def irq(self, handler): pass
        def gap_advertise(self, interval_us, payload=None, **kwargs):
            self._adv = payload
            print("[BLE] 广播已启动 interval=%dus" % interval_us)
        def gap_scan(self, duration_ms, interval_us=1280000, window_us=1126400, active=False):
            return None
        def gap_connect(self, addr, scan_duration_ms=2000): pass
        def gap_disconnect(self, conn_handle): pass
        def gatts_register_services(self, services_definition):
            return tuple((65535,) * len(s) for s in services_definition)
        def gatts_write(self, attr_handle, data, send_update=False): pass
        def gatts_notify(self, conn_handle, attr_handle, data=None): pass
        def gatts_read(self, attr_handle): return b""
    bt.BLE = BLE
    mods["bluetooth"] = bt
    mods["ubluetooth"] = bt

    # esp / esp32
    esp = types.ModuleType("esp32")
    esp.wake_on_ext0 = lambda *a, **k: None
    esp.wake_on_ext1 = lambda *a, **k: None
    esp.wake_on_touch = lambda *a, **k: None
    esp.deepsleep = lambda ms=0: (_ for _ in ()).throw(ResetRequest("deep sleep"))
    esp.raw_temperature = lambda: 41.5
    esp.hall_sensor = lambda: 12
    esp.idf_heap_info = lambda cap: []
    mods["esp32"] = esp
    mods["esp"] = esp

    # sys stub
    sy = types.ModuleType("sys")
    sy.platform = "sim-board"
    sy.version = "3.4.0; MicroPilot Simulator"
    sy.implementation = types.SimpleNamespace(name="micropython", version=(1, 23, 0), _machine="SIM", _mpy=0, _little_endian=True)
    sy.maxsize = 2 ** 31 - 1
    sy.byteorder = "little"
    sy.path = [""]
    sy.modules = sys.modules
    sy.argv = [""]
    sy.stdin = sys.stdin
    sy.stdout = SimStdout()
    sy.stderr = SimStdout()
    def _print_exception(exc, file=None):
        text = format_user_traceback(exc)
        if file is not None:
            file.write(text)
        else:
            write_text(text)
    def _sy_exit(code=0):
        raise SystemExit(code)
    sy.print_exception = _print_exception
    sy.exit = _sy_exit
    sy.getsizeof = sys.getsizeof
    sy.intern = sys.intern
    sy.exc_info = sys.exc_info
    mods["sys"] = sy
    mods["usys"] = sy

    # json aliases
    mods["ujson"] = json
    mods["uos"] = build_fake_os()
    mods["utime"] = build_fake_time()
    mods["ustruct"] = struct
    mods["ubinascii"] = binascii
    mods["uhashlib"] = hashlib
    mods["ucollections"] = __import__("collections")
    mods["uheapq"] = heapq
    mods["uarray"] = array
    mods["uio"] = io
    mods["uerrno"] = errno
    mods["ucmath"] = cmath
    mods["umath"] = math
    mods["urandom"] = random
    mods["utime"] = build_fake_time()
    return mods


def build_modules():
    mods = {}
    mods.update(build_misc_modules())
    mods["os"] = mods["uos"]
    mods["time"] = mods["utime"]
    mods["machine"] = build_machine()
    mods["micropython"] = build_micropython()
    return mods


MODULES = build_modules()
gc = MODULES["gc"]
_stdout_proxy = SimStdout()
sys.stdout = _stdout_proxy
sys.stderr = _stdout_proxy

REAL_IMPORT = _builtins.__import__


def sim_import(name, globals=None, locals=None, fromlist=(), level=0):
    if level == 0:
        if name in MODULES:
            return MODULES[name]
        base = name.split(".")[0]
        if base in MODULES:
            return MODULES[base]
    return REAL_IMPORT(name, globals, locals, fromlist, level)


USER_BUILTINS = dict(vars(_builtins))
USER_BUILTINS["open"] = fake_open
USER_BUILTINS["__import__"] = sim_import


def new_user_globals():
    return {"__name__": "__main__", "__builtins__": USER_BUILTINS}


user_globals = new_user_globals()


def reset_user_globals():
    global user_globals
    user_globals = new_user_globals()
    _builtins._ = None


# ---------------------------------------------------------------------------
# Traceback formatting
# ---------------------------------------------------------------------------
def format_user_traceback(exc):
    if isinstance(exc, SyntaxError):
        line = exc.lineno or 1
        msg = exc.msg or "invalid syntax"
        return 'Traceback (most recent call last):\r\n  File "<stdin>", line %d\r\nSyntaxError: %s\r\n' % (line, msg)
    frames = []
    tb = exc.__traceback__
    while tb is not None:
        fn = tb.tb_frame.f_code.co_filename
        if fn == "<stdin>":
            frames.append(tb)
        tb = tb.tb_next
    lines = ["Traceback (most recent call last):"]
    for t in frames:
        lines.append('  File "<stdin>", line %d, in %s' % (t.tb_lineno, t.tb_frame.f_code.co_name))
    name = type(exc).__name__
    msg = str(exc)
    lines.append("%s: %s" % (name, msg) if msg else "%s: " % name)
    return "\r\n".join(lines) + "\r\n"


# ---------------------------------------------------------------------------
# Execution
# ---------------------------------------------------------------------------
def _interrupt_worker():
    interrupt_flag.set()
    th = worker_thread
    if th is not None and th.is_alive():
        try:
            ctypes.pythonapi.PyThreadState_SetAsyncExc(ctypes.c_ulong(th.ident), ctypes.py_object(KeyboardInterrupt))
        except Exception:
            pass


def run_job(source, mode, on_done):
    """Execute source in a worker thread. on_done(stdout, stderr, status)."""
    global capture, worker_thread
    exec_busy.set()
    interrupt_flag.clear()

    def worker():
        global capture
        buf = []
        with capture_lock:
            capture = buf
        status = "ok"
        err = ""
        try:
            if mode == "raw":
                code = compile(source, "<stdin>", "exec")
            else:
                code = compile(source, "<stdin>", "single")
            exec(code, user_globals)
        except KeyboardInterrupt:
            status = "interrupted"
            err = 'Traceback (most recent call last):\r\n  File "<stdin>", line 1, in <module>\r\nKeyboardInterrupt: \r\n'
        except ResetRequest:
            status = "reset"
            reset_user_globals()
        except SystemExit:
            status = "exit"
        except BaseException as e:  # noqa
            status = "error"
            err = format_user_traceback(e)
        finally:
            with capture_lock:
                out = "".join(buf)
                capture = None
            interrupt_flag.clear()
            exec_busy.clear()
        try:
            on_done(out, err, status)
        except Exception:
            pass

    th = threading.Thread(target=worker, name="mp-sim-worker", daemon=True)
    worker_thread = th
    th.start()


def raw_on_done(out, err, status):
    if status == "reset":
        write_bytes(b"\x04\x04>\r\nMPY: soft reboot\r\nraw REPL; CTRL-B to exit\r\n>")
        return
    write_bytes(
        wire(out).encode("utf-8", "replace")
        + b"\x04"
        + wire(err).encode("utf-8", "replace")
        + b"\x04>"
    )


def friendly_on_done(out, err, status):
    if status == "reset":
        write_text("\r\nMPY: soft reboot\r\n>>> ")
        return
    text = out
    if text and not text.endswith("\n"):
        text += "\r\n"
    if err:
        text += err
        if not text.endswith("\n"):
            text += "\r\n"
    write_text(text + ">>> ")


# ---------------------------------------------------------------------------
# REPL state machine
# ---------------------------------------------------------------------------
MODE_FRIENDLY = "friendly"
MODE_RAW = "raw"
mode = MODE_FRIENDLY
line_buf = ""
friendly_lines = []
utf8_decoder = codecs.getincrementaldecoder("utf-8")("ignore")

raw_buf = bytearray()
paste_active = False
paste_buf = bytearray()
paste_window = 128
paste_remain = 0


def enter_raw():
    global mode, raw_buf, paste_active, paste_buf, line_buf, friendly_lines
    mode = MODE_RAW
    raw_buf = bytearray()
    paste_active = False
    paste_buf = bytearray()
    line_buf = ""
    friendly_lines = []
    write_bytes(b"\r\nraw REPL; CTRL-B to exit\r\n>")


def exit_raw():
    global mode, raw_buf, paste_active, paste_buf, line_buf, friendly_lines
    mode = MODE_FRIENDLY
    raw_buf = bytearray()
    paste_active = False
    paste_buf = bytearray()
    line_buf = ""
    friendly_lines = []
    write_bytes(b"\r\n>>> ")


def soft_reset_raw():
    reset_user_globals()
    write_bytes(b"\r\nMPY: soft reboot\r\nMicroPython v1.23.0 on MicroPilot Simulator (Virtual-MPU)\r\nraw REPL; CTRL-B to exit\r\n>")


def soft_reset_friendly():
    reset_user_globals()
    write_bytes(b"\r\nMPY: soft reboot\r\nMicroPython v1.23.0 on 2026-01-01; MicroPilot Simulator (Virtual-MPU)\r\nType \"help()\" for more information.\r\n>>> ")


def start_raw_job(code, already_acked):
    if not already_acked:
        write_bytes(b"OK")

    def done(out, err, status):
        raw_on_done(out, err, status)

    run_job(code, "raw", done)


def handle_paste_byte(c):
    global paste_active, paste_remain, paste_buf
    if c == 0x04:
        code = bytes(paste_buf).decode("utf-8", "replace")
        paste_buf = bytearray()
        paste_active = False
        # Acknowledge end of data, then execute (no "OK" in raw-paste mode)
        write_bytes(b"\x04")
        start_raw_job(code, already_acked=True)
        return
    if c == 0x03:
        # Abort paste reception: tell sender to end, then return to idle raw REPL
        paste_active = False
        paste_buf = bytearray()
        write_bytes(b"\x04")
        return
    paste_buf.append(c)
    paste_remain -= 1
    if paste_remain <= 0:
        write_bytes(b"\x01")
        paste_remain += paste_window


def handle_raw_byte(c):
    global paste_active, paste_remain, paste_window, raw_buf
    if exec_busy.is_set():
        if c == 0x03:
            _interrupt_worker()
        return
    if paste_active:
        handle_paste_byte(c)
        return
    if c == 0x03:
        raw_buf = bytearray()
        return
    if c == 0x02:  # Ctrl-B: leave raw REPL, back to friendly REPL
        raw_buf = bytearray()
        exit_raw()
        return
    if c == 0x01 and (not raw_buf or bytes(raw_buf).strip(b"\r\n") == b""):
        # Ctrl-A while already in raw mode: re-announce the raw REPL prompt.
        raw_buf = bytearray()
        write_bytes(b"\r\nraw REPL; CTRL-B to exit\r\n>")
        return
    if c == 0x04:
        if not raw_buf:
            soft_reset_raw()
            return
        code = bytes(raw_buf).decode("utf-8", "replace")
        raw_buf = bytearray()
        start_raw_job(code, already_acked=False)
        return
    raw_buf.append(c)
    if len(raw_buf) == 3 and raw_buf == bytearray(b"\x05A\x01"):
        raw_buf = bytearray()
        paste_active = True
        paste_buf = bytearray()
        paste_window = 128
        paste_remain = paste_window * 2
        write_bytes(b"R\x01" + struct.pack("<H", paste_window) + b"\x01")


def friendly_echo(s):
    write_bytes(s.encode("utf-8", "replace"))


def process_friendly_line():
    global line_buf, friendly_lines
    raw_line = line_buf
    line_buf = ""
    if not friendly_lines and not raw_line.strip():
        write_text(">>> ")
        return
    friendly_lines.append(raw_line)
    candidate = "\n".join(friendly_lines) + "\n"
    try:
        code = codeop.compile_command(candidate, "<stdin>", "single")
    except (SyntaxError, OverflowError, ValueError) as e:
        friendly_lines = []
        write_text(format_user_traceback(e) + ">>> ")
        return
    if code is None:
        # Need more input: simple auto-indent
        stripped = raw_line.rstrip()
        indent = len(raw_line) - len(raw_line.lstrip(" "))
        if stripped.endswith(":"):
            indent += 4
        elif stripped.split(" ")[-1] in ("return", "break", "continue", "pass", "raise"):
            indent = max(0, indent - 4)
        line_buf = " " * indent
        write_bytes(b"\r\n... " + line_buf.encode("utf-8"))
        return
    friendly_lines = []
    write_bytes(b"\r\n")

    def done(out, err, status):
        if status == "reset":
            friendly_on_done(out, err, status)
            return
        text = out
        if text and not text.endswith("\n"):
            text += "\r\n"
        if err:
            text += err
            if not text.endswith("\n"):
                text += "\r\n"
        write_text(text + ">>> ")

    run_job(candidate, "friendly", done)


def handle_friendly_byte(c):
    global line_buf, friendly_lines, utf8_decoder
    if exec_busy.is_set():
        if c == 0x03:
            _interrupt_worker()
        return
    if c == 0x03:  # Ctrl-C
        line_buf = ""
        friendly_lines = []
        write_bytes(b"\r\nKeyboardInterrupt\r\n>>> ")
        return
    if c == 0x01:  # Ctrl-A -> raw REPL
        enter_raw()
        return
    if c == 0x02:  # Ctrl-B (already friendly)
        line_buf = ""
        friendly_lines = []
        write_bytes(b"\r\n>>> ")
        return
    if c == 0x04:  # Ctrl-D
        if not line_buf and not friendly_lines:
            soft_reset_friendly()
        return
    if c in (0x0D, 0x0A):
        process_friendly_line()
        return
    if c in (0x08, 0x7F):
        if line_buf:
            line_buf = line_buf[:-1]
            write_bytes(b"\x08 \x08")
        return
    if c == 0x09:  # Tab -> 4 spaces
        line_buf += "    "
        write_bytes(b"    ")
        return
    if 0x20 <= c < 0x7F:
        ch = chr(c)
        line_buf += ch
        write_bytes(bytes([c]))
        return
    if c >= 0x80:
        ch = utf8_decoder.decode(bytes([c]))
        if ch:
            line_buf += ch
            write_bytes(ch.encode("utf-8"))


def handle_byte(c):
    if mode == MODE_FRIENDLY:
        handle_friendly_byte(c)
    else:
        handle_raw_byte(c)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
def main():
    global SIM_ROOT
    args = sys.argv[1:]
    if "--fs" in args:
        i = args.index("--fs")
        if i + 1 < len(args):
            SIM_ROOT = REAL_OS.path.abspath(args[i + 1])
    REAL_OS.makedirs(SIM_ROOT, exist_ok=True)
    # Sanity: ensure root exists and lib dir is optional
    write_text('MicroPython v1.23.0 on 2026-01-01; MicroPilot Simulator (Virtual-MPU)\r\nType "help()" for more information.\r\n>>> ')
    stdin = sys.stdin.buffer
    while True:
        try:
            b = stdin.read(1)
        except KeyboardInterrupt:
            continue
        except Exception:
            break
        if not b:
            break
        try:
            handle_byte(b[0])
        except Exception as e:
            write_text("\r\n[simulator internal error] %r\r\n>>> " % (e,))


if __name__ == "__main__":
    main()
