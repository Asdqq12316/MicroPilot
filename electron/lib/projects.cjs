'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { app } = require('electron');

const TEMPLATES = [
  {
    id: 'blank',
    name: '空白工程',
    tagline: '仅 main.py · 从零开始',
    description: '只包含一个空的 main.py，不添加任何示例代码，适合从零编写自己的程序。',
    color: '#64748b',
    entry: 'main.py',
    files: {
      'main.py': `# MicroPilot 空白工程
# 在这里编写你的 MicroPython 代码

`,
    },
  },
  {
    id: 'blink',
    name: 'LED 闪烁',
    tagline: 'GPIO 输出 · 入门首选',
    description: '点亮板载 LED 并循环闪烁，学习 Pin 输出与延时。',
    color: '#f59e0b',
    entry: 'main.py',
    files: {
      'main.py': `# MicroPilot 示例：LED 闪烁
# 大多数 ESP32 开发板的板载 LED 接在 GPIO 2
import time
from machine import Pin

led = Pin(2, Pin.OUT)
print("LED 闪烁已启动，按 Ctrl+F2 停止")

while True:
    led.value(1)
    print("LED ON")
    time.sleep(0.5)
    led.value(0)
    print("LED OFF")
    time.sleep(0.5)
`,
      'README.md': `# LED 闪烁

## 硬件
- 一块运行 MicroPython 的开发板（或直接使用 MicroPilot 内置模拟器）
- 板载 LED（默认 GPIO 2，可按开发板修改）

## 运行
1. 连接设备或启动模拟器
2. 按 **F5** 在设备上运行
3. 按 **Ctrl+F2** 停止程序
`,
    },
  },
  {
    id: 'sensor',
    name: '传感器采集',
    tagline: 'ADC · 均值滤波 · CSV 输出',
    description: '读取模拟传感器，做滑动平均后按 CSV 格式输出，可直接串口绘图。',
    color: '#22c55e',
    entry: 'main.py',
    files: {
      'main.py': `# MicroPilot 示例：ADC 传感器采集与滑动平均
import time
from machine import ADC, Pin

adc = ADC(Pin(34))
adc.atten(ADC.ATTN_11DB)

SAMPLES = 8
window = []

def read_voltage():
    raw = adc.read()
    window.append(raw)
    if len(window) > SAMPLES:
        window.pop(0)
    avg = sum(window) / len(window)
    # ESP32 ADC 12 位，11dB 衰减下量程约 3.3V
    return avg, avg / 4095 * 3.3

print("time_ms,raw_avg,voltage")
start = time.ticks_ms()
for i in range(20):
    raw, volt = read_voltage()
    print("%d,%.1f,%.3f" % (time.ticks_diff(time.ticks_ms(), start), raw, volt))
    time.sleep_ms(200)
print("采集完成，共 20 组数据")
`,
      'README.md': `# 传感器采集

读取 ADC 引脚并输出 CSV：\`time_ms,raw_avg,voltage\`。

- 默认使用 GPIO 34（ESP32 仅输入引脚），可按接线修改
- 修改 \`range(20)\` 可调整采样次数
- 输出可直接粘贴到表格软件中绘图
`,
    },
  },
  {
    id: 'wifi',
    name: 'Wi-Fi 联网',
    tagline: 'station 模式 · HTTP 请求',
    description: '连接 Wi-Fi 并请求 HTTP 接口，包含重试与错误处理。',
    color: '#38bdf8',
    entry: 'main.py',
    files: {
      'main.py': `# MicroPilot 示例：Wi-Fi 连接与 HTTP 请求
import time
import network
import urequests

SSID = "YOUR_WIFI_SSID"
PASSWORD = "YOUR_WIFI_PASSWORD"
URL = "http://httpbin.org/get"

def connect_wifi(ssid, password, timeout=15):
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        print("正在连接 Wi-Fi:", ssid)
        wlan.connect(ssid, password)
        start = time.time()
        while not wlan.isconnected():
            if time.time() - start > timeout:
                raise OSError("Wi-Fi 连接超时，请检查 SSID 与密码")
            time.sleep(0.5)
    print("Wi-Fi 已连接，IP:", wlan.ifconfig()[0])
    return wlan

try:
    wlan = connect_wifi(SSID, PASSWORD)
    print("请求:", URL)
    res = urequests.get(URL)
    print("HTTP 状态码:", res.status_code)
    print(res.text[:300])
    res.close()
except Exception as e:
    print("请求失败:", repr(e))
`,
      'README.md': `# Wi-Fi 联网

1. 将 \`SSID\`、\`PASSWORD\` 改为你的 Wi-Fi 信息（ESP32 仅支持 2.4 GHz）
2. 连接真实开发板后按 F5 运行
3. 模拟器不提供真实网络，运行时会给出提示

> 提示：需要设备固件内置 \`urequests\`，若缺失可在「设备 → 安装 mip 包」中安装。
`,
    },
  },
  {
    id: 'i2c_scan',
    name: 'I2C 扫描仪',
    tagline: '总线探测 · 排查接线',
    description: '扫描 I2C 总线上的所有地址，快速确认传感器是否在线。',
    color: '#a78bfa',
    entry: 'main.py',
    files: {
      'main.py': `# MicroPilot 示例：I2C 总线扫描仪
from machine import Pin, SoftI2C

# ESP32 默认 I2C 引脚：SDA=21, SCL=22（可按接线修改）
i2c = SoftI2C(scl=Pin(22), sda=Pin(21), freq=100000)

print("I2C 扫描中，SDA=GPIO21 SCL=GPIO22")
devices = i2c.scan()

if not devices:
    print("未发现 I2C 设备，请检查接线与供电")
else:
    print("发现 %d 个设备：" % len(devices))
    for addr in devices:
        print("  - 0x%02X (%d)" % (addr, addr))
print("扫描完成")
`,
      'README.md': `# I2C 扫描仪

- 默认 SDA=GPIO21，SCL=GPIO22
- 常见地址：0x3C（OLED）、0x68（MPU6050）、0x76/0x77（BMP280）
- 模拟器会返回两个虚拟设备（0x3C、0x68），便于测试流程
`,
    },
  },
];

function safeName(name) {
  const n = String(name || '').trim().replace(/[\\/:*?"<>|]/g, '').replace(/\.+$/g, '');
  if (!n) throw new Error('项目名称不能为空');
  if (n === '.' || n === '..') throw new Error('项目名称无效');
  return n.slice(0, 60);
}

function listTemplates() {
  return TEMPLATES.map((t) => ({ id: t.id, name: t.name, tagline: t.tagline, description: t.description, color: t.color, entry: t.entry, files: Object.keys(t.files) }));
}

async function createProject({ templateId = 'blink', parentDir, name }) {
  const tpl = TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) throw new Error('未知的项目模板');
  const projectName = safeName(name);
  const parent = parentDir || path.join(app.getPath('documents'), 'MicroPilotProjects');
  const dir = path.join(parent, projectName);
  try {
    const st = await fsp.stat(dir);
    if (st.isDirectory()) {
      const existing = await fsp.readdir(dir);
      if (existing.length > 0) throw new Error('目标文件夹已存在且不为空：' + dir);
    }
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  await fsp.mkdir(dir, { recursive: true });
  for (const [rel, content] of Object.entries(tpl.files)) {
    const full = path.join(dir, rel);
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, content, 'utf8');
  }
  return { path: dir, name: projectName, entryFile: path.join(dir, tpl.entry), templateId };
}

module.exports = { TEMPLATES, listTemplates, createProject };
