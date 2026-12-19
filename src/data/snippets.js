// Built-in MicroPython snippet library. Searchable in the sidebar, insertable at cursor.
export const SNIPPET_CATEGORIES = ['全部', '入门', 'GPIO', '传感器', '通信', '网络', '系统与存储'];

export const SNIPPETS = [
  {
    id: 'hello', title: 'Hello MicroPython', category: '入门', tags: ['print', '入门', 'hello'],
    desc: '打印问候语与设备信息',
    code: `import sys
import gc

print("Hello, MicroPython!")
print("平台:", sys.platform)
print("可用内存:", gc.mem_free(), "bytes")
`,
  },
  {
    id: 'blink', title: 'LED 闪烁', category: '入门', tags: ['pin', 'led', 'blink', 'gpio'],
    desc: 'GPIO 输出电平并循环闪烁',
    code: `import time
from machine import Pin

led = Pin(2, Pin.OUT)
while True:
    led.toggle()
    time.sleep(0.5)
`,
  },
  {
    id: 'button', title: '按键读取（带消抖）', category: 'GPIO', tags: ['pin', 'button', '按键', '消抖', '中断'],
    desc: '轮询按键并做软件消抖',
    code: `import time
from machine import Pin

button = Pin(0, Pin.IN, Pin.PULL_UP)
last_state = 1
last_time = 0

while True:
    state = button.value()
    if state != last_state and time.ticks_diff(time.ticks_ms(), last_time) > 50:
        last_time = time.ticks_ms()
        last_state = state
        if state == 0:
            print("按键按下")
    time.sleep_ms(10)
`,
  },
  {
    id: 'pwm_fade', title: 'PWM 呼吸灯', category: 'GPIO', tags: ['pwm', 'led', '呼吸灯', 'fade'],
    desc: '用 PWM 占空比渐变实现呼吸灯',
    code: `import time
from machine import Pin, PWM

pwm = PWM(Pin(2), freq=1000)

while True:
    for duty in range(0, 65536, 1024):
        pwm.duty_u16(duty)
        time.sleep_ms(8)
    for duty in range(65535, 0, -1024):
        pwm.duty_u16(duty)
        time.sleep_ms(8)
`,
  },
  {
    id: 'adc_read', title: 'ADC 读取电压', category: 'GPIO', tags: ['adc', '电压', '模拟', '传感器'],
    desc: '读取模拟引脚并换算为电压',
    code: `import time
from machine import ADC, Pin

adc = ADC(Pin(34))
adc.atten(ADC.ATTN_11DB)

for _ in range(10):
    raw = adc.read()
    voltage = raw / 4095 * 3.3
    print("raw=%d  voltage=%.3fV" % (raw, voltage))
    time.sleep(0.2)
`,
  },
  {
    id: 'servo', title: '舵机角度控制', category: 'GPIO', tags: ['pwm', 'servo', '舵机'],
    desc: '通过 50Hz PWM 控制舵机角度',
    code: `import time
from machine import Pin, PWM

class Servo:
    def __init__(self, pin, min_us=500, max_us=2500):
        self.pwm = PWM(Pin(pin), freq=50)
        self.min_us = min_us
        self.max_us = max_us

    def angle(self, deg):
        deg = max(0, min(180, deg))
        us = self.min_us + (self.max_us - self.min_us) * deg / 180
        self.pwm.duty_u16(int(us * 65535 / 20000))

servo = Servo(13)
for a in (0, 45, 90, 135, 180, 90):
    servo.angle(a)
    time.sleep(0.6)
`,
  },
  {
    id: 'dht22', title: 'DHT22 温湿度', category: '传感器', tags: ['dht', '温湿度', '传感器'],
    desc: '读取 DHT22 温度与湿度',
    code: `import time
from machine import Pin
from dht import DHT22

sensor = DHT22(Pin(4))

while True:
    try:
        sensor.measure()
        print("温度: %.1f°C  湿度: %.1f%%" % (sensor.temperature(), sensor.humidity()))
    except OSError as e:
        print("读取失败:", e)
    time.sleep(2)
`,
  },
  {
    id: 'i2c_scan', title: 'I2C 总线扫描', category: '传感器', tags: ['i2c', '扫描', 'oled'],
    desc: '扫描 I2C 设备地址',
    code: `from machine import Pin, SoftI2C

i2c = SoftI2C(scl=Pin(22), sda=Pin(21), freq=100000)
devices = i2c.scan()
if devices:
    print("发现设备:", [hex(a) for a in devices])
else:
    print("未发现 I2C 设备")
`,
  },
  {
    id: 'oled_text', title: 'OLED 显示文字', category: '传感器', tags: ['oled', 'ssd1306', 'i2c', '显示'],
    desc: '在 SSD1306 屏幕上显示文字',
    code: `from machine import Pin, SoftI2C
from ssd1306 import SSD1306_I2C

i2c = SoftI2C(scl=Pin(22), sda=Pin(21))
oled = SSD1306_I2C(128, 64, i2c)

oled.fill(0)
oled.text("MicroPilot", 8, 8, 1)
oled.text("Hello, World!", 8, 24, 1)
oled.show()
`,
  },
  {
    id: 'uart_echo', title: 'UART 回显', category: '通信', tags: ['uart', '串口', '通信'],
    desc: '把串口收到的数据原样发回',
    code: `import time
from machine import UART

uart = UART(1, baudrate=115200, tx=17, rx=16)
print("UART 回显已启动")

while True:
    if uart.any():
        data = uart.read()
        if data:
            print("收到:", data)
            uart.write(data)
    time.sleep_ms(20)
`,
  },
  {
    id: 'spi_read', title: 'SPI 读写', category: '通信', tags: ['spi', '通信'],
    desc: 'SPI 发送并读取数据的基本模板',
    code: `from machine import Pin, SPI

spi = SPI(1, baudrate=1000000, polarity=0, phase=0, sck=Pin(18), mosi=Pin(23), miso=Pin(19))
cs = Pin(5, Pin.OUT, value=1)

def transfer(tx):
    cs.value(0)
    rx = spi.write_readinto(tx, bytearray(len(tx)))
    cs.value(1)
    return rx

print("SPI 收发完成")
`,
  },
  {
    id: 'neopixel', title: 'NeoPixel 灯带', category: '通信', tags: ['neopixel', 'ws2812', 'rgb', '灯带'],
    desc: '点亮可寻址 RGB 灯带',
    code: `import time
from machine import Pin
from neopixel import NeoPixel

np = NeoPixel(Pin(27), 8)

def fill(color):
    np.fill(color)
    np.write()

while True:
    fill((255, 0, 0))
    time.sleep(1)
    fill((0, 255, 0))
    time.sleep(1)
    fill((0, 0, 255))
    time.sleep(1)
`,
  },
  {
    id: 'wifi_connect', title: '连接 Wi-Fi', category: '网络', tags: ['wifi', 'network', '联网'],
    desc: '以 station 模式连接路由器并打印 IP',
    code: `import time
import network

SSID = "YOUR_WIFI_SSID"
PASSWORD = "YOUR_WIFI_PASSWORD"

wlan = network.WLAN(network.STA_IF)
wlan.active(True)
if not wlan.isconnected():
    print("正在连接 Wi-Fi…")
    wlan.connect(SSID, PASSWORD)
    for _ in range(30):
        if wlan.isconnected():
            break
        time.sleep(0.5)

if wlan.isconnected():
    print("已连接，IP:", wlan.ifconfig()[0])
else:
    print("连接失败，请检查 SSID / 密码")
`,
  },
  {
    id: 'http_get', title: 'HTTP GET 请求', category: '网络', tags: ['http', 'urequests', '网络'],
    desc: '使用 urequests 获取网页/接口内容',
    code: `import urequests

url = "http://httpbin.org/get"
try:
    res = urequests.get(url)
    print("状态码:", res.status_code)
    print(res.text[:200])
    res.close()
except Exception as e:
    print("请求失败:", repr(e))
`,
  },
  {
    id: 'wifi_ap', title: '开启 Wi-Fi 热点', category: '网络', tags: ['ap', 'wifi', '热点', 'network'],
    desc: '把开发板配置为 AP 热点',
    code: `import network

ap = network.WLAN(network.AP_IF)
ap.active(True)
ap.config(essid="MicroPilot-AP", password="12345678", authmode=network.AUTH_WPA_WPA2_PSK)
print("热点已开启:", ap.ifconfig()[0])
`,
  },
  {
    id: 'deep_sleep', title: '深度睡眠', category: '系统与存储', tags: ['sleep', 'deepsleep', '低功耗', '省电'],
    desc: '进入深度睡眠指定时间后唤醒',
    code: `import machine
import time

print("3 秒后进入深度睡眠…")
time.sleep(1)
# 参数为微秒：10 分钟 = 10 * 60 * 1000000
machine.deepsleep(10 * 60 * 1000000)
`,
  },
  {
    id: 'timer_led', title: '定时器周期任务', category: '系统与存储', tags: ['timer', '定时器', '中断'],
    desc: '使用硬件 Timer 周期性执行回调',
    code: `from machine import Pin, Timer

led = Pin(2, Pin.OUT)
timer = Timer(0)

def tick(t):
    led.toggle()

timer.init(mode=Timer.PERIODIC, period=500, callback=tick)
print("定时器已启动，LED 每 500ms 翻转一次")
`,
  },
  {
    id: 'wdt', title: '看门狗', category: '系统与存储', tags: ['wdt', '看门狗', '复位'],
    desc: '启用看门狗并在主循环喂狗',
    code: `import time
from machine import WDT

wdt = WDT(timeout=5000)  # 5 秒内必须喂狗

while True:
    # 执行主任务…
    time.sleep(1)
    wdt.feed()
`,
  },
  {
    id: 'file_ops', title: '文件读写', category: '系统与存储', tags: ['file', 'open', '文件', '存储'],
    desc: '写入、追加并读取文本文件',
    code: `with open("log.txt", "w") as f:
    f.write("boot ok\\n")

with open("log.txt", "a") as f:
    f.write("temperature=25.3\\n")

with open("log.txt") as f:
    for line in f:
        print(line.strip())
`,
  },
  {
    id: 'json_config', title: 'JSON 配置读写', category: '系统与存储', tags: ['json', 'config', '配置'],
    desc: '把配置字典保存为 JSON 并重新读取',
    code: `import json

config = {"device": "sensor-01", "interval": 5, "wifi": "Lab"}

with open("config.json", "w") as f:
    json.dump(config, f)

with open("config.json") as f:
    loaded = json.load(f)

print("设备:", loaded["device"], "间隔:", loaded["interval"])
`,
  },
  {
    id: 'rtc', title: 'RTC 实时时钟', category: '系统与存储', tags: ['rtc', '时间', '时钟'],
    desc: '设置并读取 RTC 时间',
    code: `from machine import RTC

rtc = RTC()
rtc.datetime((2026, 1, 1, 4, 12, 0, 0, 0))  # (年, 月, 日, 星期, 时, 分, 秒, 微秒)
print("当前时间:", rtc.datetime())
`,
  },
  {
    id: 'class_template', title: '类与实例', category: '入门', tags: ['class', 'oop', '类', '面向对象'],
    desc: '定义带属性和方法的类',
    code: `class Led:
    def __init__(self, pin):
        self.pin = pin
        self.state = 0

    def toggle(self):
        self.state = 1 - self.state
        return self.state

    def __repr__(self):
        return "Led(pin=%s, state=%s)" % (self.pin, self.state)

led = Led(2)
print(led, led.toggle(), led)
`,
  },
  {
    id: 'soft_timer', title: '非阻塞节拍任务', category: '系统与存储', tags: ['ticks_ms', '非阻塞', '调度', 'loop'],
    desc: '用 ticks_ms 实现两个不同周期的任务',
    code: `import time

last_blink = time.ticks_ms()
last_report = time.ticks_ms()

while True:
    now = time.ticks_ms()
    if time.ticks_diff(now, last_blink) >= 500:
        last_blink = now
        print("tick 500ms")
    if time.ticks_diff(now, last_report) >= 2000:
        last_report = now
        print("report 2s")
    time.sleep_ms(10)
`,
  },
  {
    id: 'mip_install', title: 'mip 安装包', category: '网络', tags: ['mip', '安装', '包管理'],
    desc: '在设备上通过 mip 安装库（需要联网）',
    code: `import mip

# 安装到 /lib 目录，重启后仍可使用
mip.install("ssd1306")
print("安装完成")
`,
  },
  {
    id: 'exception', title: '异常处理模板', category: '入门', tags: ['try', 'except', '异常'],
    desc: '捕获异常并打印可读错误信息',
    code: `try:
    value = int("not-a-number")
except ValueError as e:
    print("数值转换失败:", e)
except Exception as e:
    print("发生未知错误:", repr(e))
else:
    print("解析结果:", value)
finally:
    print("流程结束")
`,
  },
];
