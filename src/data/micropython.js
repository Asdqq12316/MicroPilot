// MicroPython API reference used for completion, hover docs and signature help.
// Kept intentionally compact and practical: every entry has a signature and a short Chinese explanation.

const fn = (signature, doc) => ({ kind: 'function', signature, doc });
const method = (signature, doc) => ({ kind: 'method', signature, doc });
const cls = (signature, doc, members = {}) => ({ kind: 'class', signature, doc, members });
const cst = (signature, doc) => ({ kind: 'constant', signature, doc });
const val = (signature, doc) => ({ kind: 'variable', signature, doc });

export const MODULES = {
  machine: {
    doc: '访问硬件外设：GPIO、ADC、PWM、I2C、SPI、UART、定时器、RTC、看门狗与低功耗控制。',
    members: {
      Pin: cls('Pin(id, mode=-1, pull=-1, *, value=None, drive=0, alt=-1)', 'GPIO 引脚对象。id 为引脚编号或名称；mode 常用 Pin.IN / Pin.OUT / Pin.OPEN_DRAIN。', {
        IN: cst('Pin.IN', '输入模式'),
        OUT: cst('Pin.OUT', '推挽输出模式'),
        OPEN_DRAIN: cst('Pin.OPEN_DRAIN', '开漏输出模式'),
        PULL_UP: cst('Pin.PULL_UP', '内部上拉'),
        PULL_DOWN: cst('Pin.PULL_DOWN', '内部下拉'),
        IRQ_RISING: cst('Pin.IRQ_RISING', '上升沿触发中断'),
        IRQ_FALLING: cst('Pin.IRQ_FALLING', '下降沿触发中断'),
        value: method('value([x])', '不传参数时读取电平（0/1）；传入 x 时设置输出电平。'),
        on: method('on()', '输出高电平（等同于 value(1)）。'),
        off: method('off()', '输出低电平（等同于 value(0)）。'),
        high: method('high()', '输出高电平。'),
        low: method('low()', '输出低电平。'),
        toggle: method('toggle()', '翻转输出电平。'),
        irq: method('irq(handler=None, trigger=IRQ_FALLING|IRQ_RISING, hard=False)', '配置引脚中断及回调函数。'),
        init: method('init(mode=-1, pull=-1, *, value=None, drive=0, alt=-1)', '重新初始化引脚。'),
      }),
      Signal: cls('Signal(pin, invert=False)', '对引脚做逻辑反转包装（支持 value/on/off）。'),
      ADC: cls('ADC(pin)', '模数转换器。ESP32 常用引脚 32–39；atten() 设置量程，read_u16() 返回 0–65535。', {
        ATTN_0DB: cst('ADC.ATTN_0DB', '0 dB 衰减（约 1.1 V 量程）'),
        ATTN_2_5DB: cst('ADC.ATTN_2_5DB', '2.5 dB 衰减'),
        ATTN_6DB: cst('ADC.ATTN_6DB', '6 dB 衰减'),
        ATTN_11DB: cst('ADC.ATTN_11DB', '11 dB 衰减（约 3.3 V 量程）'),
        WIDTH_9BIT: cst('ADC.WIDTH_9BIT', '9 位分辨率（0–511）'),
        WIDTH_10BIT: cst('ADC.WIDTH_10BIT', '10 位分辨率（0–1023）'),
        WIDTH_11BIT: cst('ADC.WIDTH_11BIT', '11 位分辨率（0–2047）'),
        WIDTH_12BIT: cst('ADC.WIDTH_12BIT', '12 位分辨率（0–4095）'),
        read_u16: method('read_u16()', '读取原始值，返回 0–65535 的整数。'),
        read: method('read()', '读取按当前位宽缩放后的值（默认 0–4095）。'),
        atten: method('atten(bits)', '设置输入衰减（量程）。'),
        width: method('width(bits)', '设置采样位宽。'),
      }),
      PWM: cls('PWM(pin, freq=5000, duty_u16=0, duty_ns=0)', '脉冲宽度调制输出，可用于调光、电机调速、舵机控制。', {
        freq: method('freq([value])', '读取或设置 PWM 频率（Hz）。'),
        duty_u16: method('duty_u16([value])', '读取或设置占空比（0–65535）。'),
        duty: method('duty([value])', '读取或设置占空比（旧式 0–1023）。'),
        deinit: method('deinit()', '关闭 PWM 输出。'),
      }),
      I2C: cls('I2C(id=0, *, scl=None, sda=None, freq=400000, timeout=50000)', '硬件 I2C 总线。', {
        scan: method('scan()', '扫描总线，返回在线设备的 7 位地址列表。'),
        readfrom: method('readfrom(addr, nbytes, stop=True)', '从设备读取 nbytes 字节。'),
        writeto: method('writeto(addr, buf, stop=True)', '向设备写入字节缓冲区。'),
        readfrom_mem: method('readfrom_mem(addr, memaddr, nbytes, *, addrsize=8)', '读取设备指定寄存器的数据。'),
        writeto_mem: method('writeto_mem(addr, memaddr, buf, *, addrsize=8)', '向设备指定寄存器写入数据。'),
      }),
      SoftI2C: cls('SoftI2C(scl, sda, *, freq=400000, timeout=50000)', '软件模拟 I2C，可任意指定引脚。', {
        scan: method('scan()', '扫描总线上的设备地址。'),
        readfrom: method('readfrom(addr, nbytes, stop=True)', '读取数据。'),
        writeto: method('writeto(addr, buf, stop=True)', '写入数据。'),
        readfrom_mem: method('readfrom_mem(addr, memaddr, nbytes, *, addrsize=8)', '读取寄存器。'),
        writeto_mem: method('writeto_mem(addr, memaddr, buf, *, addrsize=8)', '写入寄存器。'),
      }),
      SPI: cls('SPI(id=1, baudrate=1000000, polarity=0, phase=0, sck=None, mosi=None, miso=None)', '硬件 SPI 总线。', {
        write: method('write(buf)', '发送缓冲区数据。'),
        read: method('read(nbytes, write=0)', '读取指定字节数。'),
        write_readinto: method('write_readinto(write_buf, read_buf)', '全双工收发。'),
      }),
      SoftSPI: cls('SoftSPI(baudrate=1000000, polarity=0, phase=0, sck=None, mosi=None, miso=None)', '软件模拟 SPI。'),
      UART: cls('UART(id, baudrate=115200, tx=None, rx=None)', '异步串口通信。', {
        write: method('write(buf)', '发送数据，返回字节数。'),
        read: method('read([nbytes])', '读取数据；无数据时返回 None。'),
        readline: method('readline()', '读取一行数据。'),
        any: method('any()', '返回接收缓冲区中的字节数。'),
        deinit: method('deinit()', '释放串口。'),
      }),
      Timer: cls('Timer(id=-1)', '硬件定时器，可周期性调用回调。', {
        ONE_SHOT: cst('Timer.ONE_SHOT', '单次触发'),
        PERIODIC: cst('Timer.PERIODIC', '周期触发'),
        init: method('init(mode=PERIODIC, period=-1, callback=None, freq=None)', '初始化定时器；period 单位为毫秒。'),
        deinit: method('deinit()', '停止定时器。'),
      }),
      RTC: cls('RTC(id=0)', '实时时钟。', {
        datetime: method('datetime([dt])', '不传参数返回 (年,月,日,星期,时,分,秒,微秒)；传入元组则设置时间。'),
      }),
      WDT: cls('WDT(id=0, timeout=5000)', '看门狗定时器，超时未喂狗会复位设备。', {
        feed: method('feed()', '喂狗，重置倒计时。'),
      }),
      SDCard: cls('SDCard(slot=2, width=1, cmd=11, clk=12, cd=None, wp=None, cs=10)', 'SD 卡接口。'),
      freq: fn('freq([hz])', '读取或设置 CPU 主频（Hz）。'),
      reset: fn('reset()', '硬复位设备，相当于重新上电。'),
      soft_reset: fn('soft_reset()', '软复位：重启解释器并重新执行 boot.py。'),
      deepsleep: fn('deepsleep(ms)', '进入深度睡眠，指定毫秒后唤醒（或由唤醒源唤醒）。'),
      lightsleep: fn('lightsleep([ms])', '进入轻度睡眠。'),
      idle: fn('idle()', '短暂进入低功耗空闲状态。'),
      unique_id: fn('unique_id()', '返回设备的唯一 ID（bytes）。'),
      reset_cause: fn('reset_cause()', '返回上次复位原因常量（如 PWRON_RESET、WDT_RESET）。'),
      disable_irq: fn('disable_irq()', '关闭中断并返回之前的状态。'),
      enable_irq: fn('enable_irq(state=0)', '恢复中断。'),
      bitstream: fn('bitstream(pin, encoding, timing, data)', '向引脚输出精确时序的比特流（如驱动 NeoPixel）。'),
    },
  },

  time: {
    doc: '时间与延时：秒级延时、毫秒/微秒节拍计数，适合非阻塞定时与超时判断。',
    members: {
      sleep: fn('sleep(seconds)', '延时指定秒数（可为小数）。'),
      sleep_ms: fn('sleep_ms(ms)', '延时指定毫秒数。'),
      sleep_us: fn('sleep_us(us)', '延时指定微秒数。'),
      time: fn('time()', '返回自 Epoch 起的秒数（整数或浮点，视端口而定）。'),
      time_ns: fn('time_ns()', '返回纳秒时间戳。'),
      ticks_ms: fn('ticks_ms()', '返回递增的毫秒节拍计数器，溢出后回绕。'),
      ticks_us: fn('ticks_us()', '返回递增的微秒节拍计数器。'),
      ticks_add: fn('ticks_add(ticks, delta)', '节拍加法，自动处理回绕，可传负数。'),
      ticks_diff: fn('ticks_diff(ticks1, ticks2)', '计算 ticks1 - ticks2，正确处理计数器回绕。'),
      localtime: fn('localtime([secs])', '返回本地时间 8 元组 (年,月,日,星期,时,分,秒,微秒)。'),
      gmtime: fn('gmtime([secs])', '返回 UTC 时间 8 元组。'),
      mktime: fn('mktime(t)', '把时间元组转换为秒数。'),
      strftime: fn('strftime(format, t=None)', '按格式字符串格式化时间。'),
    },
  },

  os: {
    doc: '文件系统与系统信息（uos 为别名）。路径以 / 为根目录。',
    members: {
      listdir: fn('listdir([dir])', '列出目录内容，默认当前目录。'),
      ilistdir: fn('ilistdir([dir])', '返回迭代器，元素为 (name, type, inode[, size])，type 0x4000 表示目录。'),
      stat: fn('stat(path)', '返回文件状态 10 元组，索引 6 为文件大小。'),
      statvfs: fn('statvfs(path)', '返回文件系统信息 (bsize, frsize, blocks, bfree, ...)。'),
      mkdir: fn('mkdir(path)', '创建目录。'),
      rmdir: fn('rmdir(path)', '删除空目录。'),
      remove: fn('remove(path)', '删除文件。'),
      unlink: fn('unlink(path)', 'remove() 的别名。'),
      rename: fn('rename(old, new)', '重命名或移动文件/目录。'),
      getcwd: fn('getcwd()', '返回当前工作目录。'),
      chdir: fn('chdir(path)', '切换当前工作目录。'),
      sync: fn('sync()', '同步文件系统缓存到存储介质。'),
      uname: fn('uname()', '返回系统信息元组 (sysname, nodename, release, version, machine)。'),
      urandom: fn('urandom(n)', '返回 n 字节随机数据。'),
      dupterm: fn('dupterm(stream_object, index=0)', '将 REPL 复制到指定流（高级用法）。'),
    },
  },

  sys: {
    doc: '解释器相关信息：版本、平台、模块、路径与异常输出。',
    members: {
      platform: val('sys.platform', '平台名称，如 "esp32"、"rp2"、"sim-board"。'),
      implementation: val('sys.implementation', '解释器实现信息（name、version 等）。'),
      version: val('sys.version', '解释器版本字符串。'),
      modules: val('sys.modules', '已导入模块的字典。'),
      path: val('sys.path', '模块搜索路径列表。'),
      argv: val('sys.argv', '命令行参数列表。'),
      maxsize: val('sys.maxsize', '整数最大值。'),
      byteorder: val('sys.byteorder', '字节序，"little" 或 "big"。'),
      print_exception: fn('print_exception(exc)', '打印异常回溯信息。'),
      exit: fn('exit(code=0)', '退出当前程序并返回状态码。'),
    },
  },

  gc: {
    doc: '垃圾回收与内存管理。',
    members: {
      collect: fn('collect()', '立即执行垃圾回收。'),
      mem_free: fn('mem_free()', '返回空闲堆内存字节数。'),
      mem_alloc: fn('mem_alloc()', '返回已分配堆内存字节数。'),
      enable: fn('enable()', '启用自动垃圾回收。'),
      disable: fn('disable()', '禁用自动垃圾回收（谨慎使用）。'),
      isenabled: fn('isenabled()', '返回自动垃圾回收是否启用。'),
      threshold: fn('threshold([value])', '读取或设置 GC 触发阈值。'),
    },
  },

  micropython: {
    doc: 'MicroPython 运行时控制与调试信息。',
    members: {
      const: fn('const(x)', '声明编译期常量，优化内存与速度。'),
      mem_info: fn('mem_info([verbose])', '打印内存使用详情。'),
      qstr_info: fn('qstr_info([verbose])', '打印字符串驻留（qstr）信息。'),
      opt_level: fn('opt_level([level])', '读取或设置字节码优化级别（0–3）。'),
      alloc_emergency_exception_buf: fn('alloc_emergency_exception_buf(size)', '为中断等紧急场景预留异常缓冲区。'),
      schedule: fn('schedule(func, arg)', '安排函数在字节码边界执行（中断中安全）。'),
      stack_use: fn('stack_use()', '返回当前栈使用量。'),
      kbd_intr: fn('kbd_intr(ch)', '设置或禁用 Ctrl-C 中断字符（-1 禁用，3 恢复）。'),
    },
  },

  network: {
    doc: '网络接口配置。ESP32 使用 WLAN 管理 Wi-Fi 站点/热点模式。',
    members: {
      STA_IF: cst('network.STA_IF', '站点模式（连接路由器）'),
      AP_IF: cst('network.AP_IF', '热点模式'),
      STAT_IDLE: cst('network.STAT_IDLE', '空闲'),
      STAT_CONNECTING: cst('network.STAT_CONNECTING', '连接中'),
      STAT_GOT_IP: cst('network.STAT_GOT_IP', '已获取 IP'),
      AUTH_OPEN: cst('network.AUTH_OPEN', '开放网络'),
      AUTH_WPA_WPA2_PSK: cst('network.AUTH_WPA_WPA2_PSK', 'WPA/WPA2 加密'),
      WLAN: cls('WLAN(interface_id=STA_IF)', 'Wi-Fi 接口对象。', {
        active: method('active([is_active])', '读取或设置网卡开关。'),
        connect: method('connect(ssid, key=None, *, security=..., bssid=None)', '连接到指定 Wi-Fi（ESP32 仅支持 2.4 GHz）。'),
        disconnect: method('disconnect()', '断开当前连接。'),
        isconnected: method('isconnected()', '返回是否已连接。'),
        status: method('status([param])', '返回连接状态。'),
        ifconfig: method('ifconfig([config])', '读取或设置 (ip, subnet, gateway, dns)。'),
        config: method('config(**kwargs)', '配置网络参数，如 essid、password、authmode、channel。'),
        scan: method('scan()', '扫描周边 Wi-Fi，返回 (ssid, bssid, channel, rssi, authmode, hidden) 列表。'),
        mac: method('mac()', '返回 MAC 地址（bytes）。'),
      }),
    },
  },

  urequests: {
    doc: '轻量 HTTP 客户端（需设备可访问网络，通常固件已内置）。',
    members: {
      get: fn('get(url, **kwargs)', '发送 GET 请求，返回 Response。'),
      post: fn('post(url, data=None, json=None, **kwargs)', '发送 POST 请求。'),
      put: fn('put(url, data=None, **kwargs)', '发送 PUT 请求。'),
      patch: fn('patch(url, data=None, **kwargs)', '发送 PATCH 请求。'),
      delete: fn('delete(url, **kwargs)', '发送 DELETE 请求。'),
      head: fn('head(url, **kwargs)', '发送 HEAD 请求。'),
      request: fn('request(method, url, data=None, json=None, **kwargs)', '发送任意方法的 HTTP 请求。'),
      Response: cls('Response', 'HTTP 响应对象。', {
        status_code: val('response.status_code', 'HTTP 状态码。'),
        text: val('response.text', '响应正文（字符串）。'),
        content: val('response.content', '响应正文（bytes）。'),
        json: method('json()', '解析 JSON 响应正文。'),
        close: method('close()', '关闭响应，释放连接。'),
      }),
    },
  },

  json: {
    doc: 'JSON 编解码（ujson 为别名）。',
    members: {
      dumps: fn('dumps(obj, separators=None)', '将对象编码为 JSON 字符串。'),
      loads: fn('loads(s)', '将 JSON 字符串解析为 Python 对象。'),
      dump: fn('dump(obj, stream)', '将对象编码并写入流。'),
      load: fn('load(stream)', '从流中读取并解析 JSON。'),
    },
  },

  math: {
    doc: '数学函数（浮点）。',
    members: {
      sqrt: fn('sqrt(x)', '平方根'),
      pow: fn('pow(x, y)', '幂运算 x 的 y 次方'),
      sin: fn('sin(x)', '正弦（弧度）'),
      cos: fn('cos(x)', '余弦（弧度）'),
      tan: fn('tan(x)', '正切（弧度）'),
      asin: fn('asin(x)', '反正弦'),
      acos: fn('acos(x)', '反余弦'),
      atan: fn('atan(x)', '反正切'),
      atan2: fn('atan2(y, x)', '四象限反正切'),
      exp: fn('exp(x)', '自然指数 e^x'),
      log: fn('log(x[, base])', '自然对数或指定底数对数'),
      log10: fn('log10(x)', '常用对数'),
      fabs: fn('fabs(x)', '绝对值（浮点）'),
      floor: fn('floor(x)', '向下取整'),
      ceil: fn('ceil(x)', '向上取整'),
      isfinite: fn('isfinite(x)', '是否为有限数'),
      isnan: fn('isnan(x)', '是否为 NaN'),
      radians: fn('radians(x)', '角度转弧度'),
      degrees: fn('degrees(x)', '弧度转角度'),
      pi: cst('math.pi', '圆周率 π'),
      e: cst('math.e', '自然常数 e'),
    },
  },

  random: {
    doc: '伪随机数生成。',
    members: {
      random: fn('random()', '返回 [0.0, 1.0) 区间的随机浮点数。'),
      randint: fn('randint(a, b)', '返回 [a, b] 区间的随机整数（包含两端）。'),
      randrange: fn('randrange(start, stop[, step])', '返回 range(start, stop, step) 中的随机元素。'),
      choice: fn('choice(seq)', '从非空序列中随机选择一个元素。'),
      getrandbits: fn('getrandbits(n)', '返回 n 位随机整数。'),
      seed: fn('seed(n)', '设置随机种子。'),
      uniform: fn('uniform(a, b)', '返回 [a, b] 区间的随机浮点数。'),
    },
  },

  struct: {
    doc: '二进制数据打包与解包（ustruct 为别名）。',
    members: {
      pack: fn('pack(fmt, *values)', '按格式字符串打包为 bytes。'),
      unpack: fn('unpack(fmt, data)', '按格式字符串解包为元组。'),
      calcsize: fn('calcsize(fmt)', '返回格式字符串对应的字节数。'),
    },
  },

  array: {
    doc: '紧凑数值数组（uarray 为别名）。',
    members: {
      array: cls('array(typecode, [initializer])', '创建数组，typecode 如 "B"、"H"、"i"、"f"。', {
        append: method('append(x)', '追加元素。'),
        extend: method('extend(iterable)', '追加多个元素。'),
      }),
    },
  },

  neopixel: {
    doc: '可寻址 RGB LED（WS2812 / NeoPixel）驱动。',
    members: {
      NeoPixel: cls('NeoPixel(pin, n, bpp=3, timing=1)', '创建灯带对象，n 为灯珠数量。', {
        fill: method('fill(color)', '用同一颜色填充所有灯珠，如 (255, 0, 0)。'),
        write: method('write()', '将颜色缓冲区刷新到灯带。'),
      }),
    },
  },

  dht: {
    doc: 'DHT11 / DHT22 温湿度传感器驱动。',
    members: {
      DHT11: cls('DHT11(pin)', 'DHT11 传感器。', {
        measure: method('measure()', '触发一次测量，成功返回 True。'),
        temperature: method('temperature()', '返回温度（摄氏度）。'),
        humidity: method('humidity()', '返回相对湿度（%）。'),
      }),
      DHT22: cls('DHT22(pin)', 'DHT22 / AM2302 传感器。', {
        measure: method('measure()', '触发一次测量。'),
        temperature: method('temperature()', '返回温度（摄氏度）。'),
        humidity: method('humidity()', '返回相对湿度（%）。'),
      }),
    },
  },

  framebuf: {
    doc: '帧缓冲绘图：在内存位图上绘制像素、线条、矩形与文字。',
    members: {
      MONO_VLSB: cst('framebuf.MONO_VLSB', '单色垂直 LSB 格式'),
      MONO_HLSB: cst('framebuf.MONO_HLSB', '单色水平 LSB 格式'),
      RGB565: cst('framebuf.RGB565', '16 位 RGB565 格式'),
      FrameBuffer: cls('FrameBuffer(buffer, width, height, format, stride=None)', '帧缓冲对象。', {
        fill: method('fill(c)', '用颜色 c 填充整个缓冲。'),
        pixel: method('pixel(x, y[, c])', '读取或设置像素。'),
        hline: method('hline(x, y, w, c)', '绘制水平线。'),
        vline: method('vline(x, y, h, c)', '绘制垂直线。'),
        rect: method('rect(x, y, w, h, c, f=False)', '绘制矩形边框或填充矩形。'),
        fill_rect: method('fill_rect(x, y, w, h, c)', '绘制填充矩形。'),
        line: method('line(x1, y1, x2, y2, c)', '绘制线段。'),
        text: method('text(s, x, y, c=1)', '绘制文字。'),
        blit: method('blit(fbuf, x, y, key=-1, palette=None)', '将另一个帧缓冲绘制到当前缓冲。'),
        scroll: method('scroll(xstep, ystep)', '滚动画面。'),
      }),
    },
  },

  ssd1306: {
    doc: 'SSD1306 OLED 显示屏驱动（I2C / SPI）。',
    members: {
      SSD1306_I2C: cls('SSD1306_I2C(width, height, i2c, addr=0x3C, external_vcc=False)', 'I2C 接口 OLED。', {
        fill: method('fill(c)', '填充屏幕。'),
        pixel: method('pixel(x, y[, c])', '读取或设置像素。'),
        hline: method('hline(x, y, w, c)', '水平线。'),
        vline: method('vline(x, y, h, c)', '垂直线。'),
        rect: method('rect(x, y, w, h, c, f=False)', '矩形。'),
        fill_rect: method('fill_rect(x, y, w, h, c)', '填充矩形。'),
        text: method('text(s, x, y, c=1)', '显示文字。'),
        blit: method('blit(fbuf, x, y, key=-1, palette=None)', '绘制帧缓冲。'),
        show: method('show()', '将缓冲区内容刷新到屏幕。'),
        poweroff: method('poweroff()', '关闭显示。'),
        contrast: method('contrast(c)', '设置对比度（0–255）。'),
        invert: method('invert(v)', '反色显示。'),
      }),
      SSD1306_SPI: cls('SSD1306_SPI(width, height, spi, dc, res, cs, external_vcc=False)', 'SPI 接口 OLED。'),
    },
  },

  bluetooth: {
    doc: '低功耗蓝牙（BLE）接口（ubluetooth 为别名）。',
    members: {
      FLAG_READ: cst('bluetooth.FLAG_READ', '特征可读'),
      FLAG_WRITE: cst('bluetooth.FLAG_WRITE', '特征可写'),
      FLAG_NOTIFY: cst('bluetooth.FLAG_NOTIFY', '特征可通知'),
      BLE: cls('BLE()', 'BLE 射频对象。', {
        active: method('active([bool])', '启用或关闭 BLE。'),
        config: method('config(**kwargs)', '配置 BLE 参数，如 mtu。'),
        irq: method('irq(handler)', '注册事件回调。'),
        gap_advertise: method('gap_advertise(interval_us, payload=None)', '开始广播。'),
        gap_scan: method('gap_scan(duration_ms, interval_us=..., window_us=..., active=False)', '扫描周边设备。'),
        gatts_register_services: method('gatts_register_services(services_definition)', '注册 GATT 服务并返回属性句柄。'),
        gatts_write: method('gatts_write(attr_handle, data, send_update=False)', '写入本地特征值。'),
        gatts_read: method('gatts_read(attr_handle)', '读取本地特征值。'),
        gatts_notify: method('gatts_notify(conn_handle, attr_handle, data=None)', '向客户端发送通知。'),
      }),
    },
  },

  esp32: {
    doc: 'ESP32 专用功能：睡眠唤醒源、芯片温度与霍尔传感器。',
    members: {
      wake_on_ext0: fn('wake_on_ext0(pin, level)', '配置 EXT0 唤醒源。'),
      wake_on_ext1: fn('wake_on_ext1(pins, level)', '配置 EXT1 唤醒源。'),
      wake_on_touch: fn('wake_on_touch(wake)', '配置触摸唤醒。'),
      deepsleep: fn('deepsleep(ms)', '进入深度睡眠。'),
      raw_temperature: fn('raw_temperature()', '读取芯片内部温度原始值。'),
      hall_sensor: fn('hall_sensor()', '读取霍尔传感器原始值。'),
    },
  },

  mip: {
    doc: 'MicroPython 包管理：从 micropython-lib 或 URL 安装包到设备。',
    members: {
      install: fn('install(package, index=None, target=None)', '安装包。package 可为包名、micropython-lib 路径或 JSON 索引 URL；target 默认 /lib。'),
    },
  },
};

export const MODULE_ALIASES = {
  utime: 'time', uos: 'os', usys: 'sys', ujson: 'json', umath: 'math', urandom: 'random',
  ustruct: 'struct', uarray: 'array', ubinascii: 'binascii', uhashlib: 'hashlib',
  ucollections: 'collections', uheapq: 'heapq', uio: 'io', uerrno: 'errno', ucmath: 'cmath',
  ubluetooth: 'bluetooth', uasyncio: 'asyncio',
};

const bi = (signature, doc) => ({ kind: 'function', signature, doc });
const bc = (signature, doc) => ({ kind: 'class', signature, doc });

export const BUILTINS = {
  print: bi('print(*objects, sep=" ", end="\\n")', '将对象打印到终端，多个对象默认以空格分隔。'),
  len: bi('len(obj)', '返回对象的长度（元素个数）。'),
  range: bi('range(stop) / range(start, stop[, step])', '生成整数序列，常用于 for 循环。'),
  int: bi('int(x=0, base=10)', '将数字或字符串转换为整数。'),
  float: bi('float(x=0)', '转换为浮点数。'),
  str: bi('str(object="")', '转换为字符串。'),
  bool: bi('bool(x)', '转换为布尔值。'),
  list: bi('list([iterable])', '创建列表。'),
  dict: bi('dict(**kwargs)', '创建字典。'),
  tuple: bi('tuple([iterable])', '创建元组。'),
  set: bi('set([iterable])', '创建集合。'),
  bytes: bi('bytes([source])', '创建不可变字节序列。'),
  bytearray: bi('bytearray([source])', '创建可变字节数组。'),
  type: bi('type(obj)', '返回对象类型；也可用 type(name, bases, dict) 动态创建类。'),
  isinstance: bi('isinstance(obj, classinfo)', '判断对象是否为指定类型（或类型元组）的实例。'),
  enumerate: bi('enumerate(iterable, start=0)', '返回 (索引, 元素) 迭代器。'),
  zip: bi('zip(*iterables)', '并行迭代多个可迭代对象。'),
  map: bi('map(func, iterable)', '对每个元素应用函数并返回迭代器。'),
  filter: bi('filter(func, iterable)', '保留使函数返回真的元素。'),
  sum: bi('sum(iterable, start=0)', '求和。'),
  min: bi('min(iterable, *, key=None, default=...)', '返回最小值。'),
  max: bi('max(iterable, *, key=None, default=...)', '返回最大值。'),
  abs: bi('abs(x)', '返回绝对值。'),
  round: bi('round(number[, ndigits])', '四舍五入到指定小数位。'),
  sorted: bi('sorted(iterable, *, key=None, reverse=False)', '返回排序后的新列表。'),
  reversed: bi('reversed(seq)', '返回反向迭代器。'),
  open: bi('open(file, mode="r")', '打开文件。mode 可为 "r"、"w"、"a"、"rb"、"wb" 等。'),
  input: bi('input([prompt])', '从标准输入读取一行（交互式 REPL 中使用）。'),
  repr: bi('repr(obj)', '返回对象的可打印表示字符串。'),
  chr: bi('chr(i)', '返回 Unicode 码位对应的字符。'),
  ord: bi('ord(c)', '返回字符的 Unicode 码位。'),
  hex: bi('hex(x)', '返回十六进制字符串。'),
  bin: bi('bin(x)', '返回二进制字符串。'),
  oct: bi('oct(x)', '返回八进制字符串。'),
  id: bi('id(obj)', '返回对象标识。'),
  dir: bi('dir([obj])', '返回对象的属性名列表。'),
  help: bi('help([obj])', '显示帮助信息。'),
  any: bi('any(iterable)', '任一元素为真则返回 True。'),
  all: bi('all(iterable)', '所有元素为真则返回 True。'),
  pow: bi('pow(base, exp[, mod])', '幂运算。'),
  divmod: bi('divmod(a, b)', '返回 (商, 余数)。'),
  format: bi('format(value, format_spec="")', '按格式规范格式化值。'),
  callable: bi('callable(obj)', '判断对象是否可调用。'),
  hasattr: bi('hasattr(obj, name)', '判断对象是否有指定属性。'),
  getattr: bi('getattr(obj, name[, default])', '读取对象属性，可提供默认值。'),
  setattr: bi('setattr(obj, name, value)', '设置对象属性。'),
  iter: bi('iter(obj)', '返回迭代器。'),
  next: bi('next(iterator[, default])', '返回迭代器的下一个元素。'),
  super: bi('super()', '返回父类代理对象，用于调用父类方法。'),
  staticmethod: bi('staticmethod(func)', '静态方法装饰器。'),
  classmethod: bi('classmethod(func)', '类方法装饰器。'),
  property: bi('property(fget, fset=None)', '属性装饰器。'),
  object: bc('object', '所有类的基类。'),
  Exception: bc('Exception', '所有异常的基类。'),
  ValueError: bc('ValueError', '值不合法。'),
  TypeError: bc('TypeError', '类型不匹配。'),
  OSError: bc('OSError', '操作系统/IO 错误，如文件不存在、网络失败。'),
  IndexError: bc('IndexError', '序列索引越界。'),
  KeyError: bc('KeyError', '字典中不存在该键。'),
  RuntimeError: bc('RuntimeError', '运行时错误。'),
  StopIteration: bc('StopIteration', '迭代结束。'),
  AttributeError: bc('AttributeError', '对象没有该属性。'),
  ImportError: bc('ImportError', '导入模块失败。'),
  MemoryError: bc('MemoryError', '内存不足。'),
  KeyboardInterrupt: bc('KeyboardInterrupt', '用户按下 Ctrl-C 中断程序。'),
  SystemExit: bc('SystemExit', '程序退出。'),
  ZeroDivisionError: bc('ZeroDivisionError', '除零错误。'),
  NotImplementedError: bc('NotImplementedError', '方法尚未实现。'),
};

export const KEYWORDS = [
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
  'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in',
  'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
];

export const COMPLETION_SNIPPETS = [
  { label: 'fori', detail: 'for i in range(...)', doc: '带索引的 for 循环', insertText: 'for ${1:i} in range(${2:10}):\n    $0' },
  { label: 'forr', detail: 'for item in iterable', doc: '遍历可迭代对象', insertText: 'for ${1:item} in ${2:items}:\n    $0' },
  { label: 'while', detail: 'while condition', doc: 'while 循环', insertText: 'while ${1:True}:\n    $0' },
  { label: 'if', detail: 'if / elif / else', doc: '条件分支', insertText: 'if ${1:condition}:\n    $0' },
  { label: 'def', detail: '函数定义', doc: '定义函数', insertText: 'def ${1:function_name}(${2:args}):\n    ${3:pass}' },
  { label: 'class', detail: '类定义', doc: '定义类', insertText: 'class ${1:Name}:\n    def __init__(self, ${2:args}):\n        $0' },
  { label: 'try', detail: 'try / except', doc: '异常处理', insertText: 'try:\n    ${1:pass}\nexcept ${2:Exception} as e:\n    print(${3:repr(e)})' },
  { label: 'with', detail: 'with 上下文管理', doc: 'with 语句', insertText: 'with ${1:expr} as ${2:name}:\n    $0' },
  { label: 'pinout', detail: '初始化输出引脚', doc: '创建输出 Pin', insertText: '${1:led} = Pin(${2:2}, Pin.OUT)' },
  { label: 'sleep', detail: 'time.sleep(...)', doc: '延时', insertText: 'time.sleep(${1:1})' },
];

// Flattened class index: class name -> members (for `Pin.` style completion)
export const CLASS_INDEX = {};
for (const mod of Object.values(MODULES)) {
  for (const [name, member] of Object.entries(mod.members || {})) {
    if (member.kind === 'class' && member.members) CLASS_INDEX[name] = member;
  }
}
for (const [name, member] of Object.entries(BUILTINS)) {
  if (member.kind === 'class' && member.members) CLASS_INDEX[name] = member;
}
