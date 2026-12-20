## MicroPilot 1.1.0 — 启动速度优化 · 便携版秒开 · 历史版本归档

这是 1.x 稳定线的新版本：**2.0.0-beta 已停止开发并归档**，本版本基于 1.0.0 稳定版优化启动体验，功能仍为 58 项实用功能。

### 下载哪个？

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `MicroPilot-Setup-1.1.0.exe` | 139,282,904 字节（约 133 MB） | **推荐**。标准安装版：可选安装目录，自动创建桌面与开始菜单快捷方式，可在「Windows 设置 → 应用」中卸载；安装后双击图标约 1 秒内出现启动闪屏 |
| `MicroPilot-Portable-1.1.0.exe` | 179,795,412 字节（约 171 MB） | 便携单文件版：无需安装，双击即用。**首次启动**会立即弹出解压窗口并把运行文件缓存到 `%LOCALAPPDATA%\MicroPilotPortable\app`（本机约 25 秒），**之后每次启动直接复用缓存，约 1 秒内出现启动闪屏** |

系统要求：Windows 10 / 11 x64。仍然**零依赖**：内置便携 Python 3.13.14 与 esptool 4.8.1，无需安装任何运行环境。

> 安装包未购买代码签名证书，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」——点击「更多信息 → 仍要运行」即可。

### 🚀 1. 启动速度优化

本次重点解决「双击之后要等很久才出现加载进度窗口」的问题：

- **启动窗口立即显示**：Electron 就绪后立刻创建并显示启动闪屏，不再等待协议注册、IPC 注册或闪屏页面加载完成；闪屏使用与窗口一致的深色背景，出现后很快绘制出进度条。
- **工具链检测并行化**：Python / esptool 探测改为后台执行，与工作区准备、界面构建重叠，不再阻塞主窗口创建；同时对并发探测做了去重，避免重复启动 Python 进程。
- **缩短闪屏最短展示时间**：由 2.3 秒缩短为 1.5 秒，启动阶段文案更新为「加载配置 → 准备环境 → 构建界面 → 初始化编辑器 → 启动完成」。
- **实测数据（本机 Windows 10 x64）**：
  - 免安装 / 安装版：双击后约 **0.4~0.5 秒**出现启动窗口，约 **3.8 秒**进入主界面（优化前约 3.5 秒才出现启动窗口）。
  - 便携版二次启动：约 **0.5 秒**出现启动闪屏。
- **启动诊断**：设置环境变量 `MICROPILOT_STARTUP_LOG=<文件路径>` 后，主进程会把各阶段毫秒时间戳写入该文件，便于定位慢启动环节。

### 📦 2. 便携版启动器重写

旧版便携 exe 使用 electron-builder 默认 portable 目标，**每次启动都会把 400 多 MB 的应用重新解压到临时目录**，在本机上需要 50 秒以上且没有任何窗口反馈。

新版便携版改为自定义 NSIS 缓存启动器（`build/portable.nsi` + `scripts/build-portable.mjs`）：

- 首次启动：启动器窗口在 1 秒内出现，把运行文件解压到 `%LOCALAPPDATA%\MicroPilotPortable\app` 并写入版本标记，完成后自动拉起应用并关闭窗口（本机解压约 25 秒）。
- 再次启动：只比对版本标记，直接启动缓存中的应用，约 0.5 秒出现启动闪屏。
- 版本升级：检测到版本变化时自动清理旧缓存并重新解压。
- 删除 `%LOCALAPPDATA%\MicroPilotPortable` 可重置便携版缓存，不影响设置与模拟器数据。

### 📚 3. 历史版本归档 `history/`

仓库新增 [`history/`](https://github.com/Asdqq12316/MicroPilot/tree/main/history) 目录，保存早期版本的全部源码文件与索引：

- `history/v1.0.0/` — v1.0.0 完整源码快照（603 个文件）
- `history/v2.0.0-beta/` — v2.0.0-beta 完整源码快照（610 个文件，含 MCP 接口、性能设置与插件系统实现）
- `history/README.md` — 版本索引、对应提交、安装包大小与 SHA-256 校验值

> 安装包单文件超过 GitHub 仓库 100 MB 限制，因此 exe 不放入 `history/`，仍保存在 Releases（[v1.0.0](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.0.0)、[v2.0.0-beta](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.0.0-beta)）。

### 其他变更

- 版本号升级为 `1.1.0`（`package.json`、`package-lock.json`、启动闪屏）。
- 打包流程：`npm run dist` 生成 NSIS 安装包后调用 `scripts/build-portable.mjs` 编译便携版；`npm run portable` 可单独重编便携版。
- 新增 `scripts/publish-release.mjs`（支持 `--dry-run` 校验）。
- 功能清单「启动闪屏与真实分阶段进度」描述同步更新。
- 回归测试：20 步端到端测试（打包版）全部通过，渲染进程无控制台错误。

### 校验值（SHA-256）

```
06d8680f9f3deac15f3728e1713bc3e6306b4904f44f8dfd323858cfac085b6a  MicroPilot-Setup-1.1.0.exe
3e27e999b12c0d4ed4321fd1c21699b1beae5e29509ea2e6d8b8ac79b42c9cd8  MicroPilot-Portable-1.1.0.exe
```

### 升级说明

- 从 1.0.0 升级：直接安装 1.1.0 覆盖即可，设置、最近项目与模拟器文件系统保留。
- 从 2.0.0-beta 回到稳定线：2.0.0-beta 的 MCP / 性能设置 / 插件属于实验功能，已停止开发并归档；1.1.0 不包含这些功能。如需使用 1.1.0，建议先卸载 2.0.0-beta 再安装。
