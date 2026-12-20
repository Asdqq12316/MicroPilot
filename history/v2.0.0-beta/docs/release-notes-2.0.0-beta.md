## MicroPilot 2.0.0 Beta — MCP 连接接口 · 性能优化设置 · 插件系统

> 这是 2.0.0 的**预发布版本（Pre-release）**，在 1.0.0 的基础上新增三大能力：让 AI 客户端直接操作 IDE 的 MCP 服务、可精细调节的性能选项、以及轻量插件系统。1.0.0 正式版仍可在 Releases 中下载。

### 下载哪个？

| 文件 | 大小 | 说明 |
| --- | --- | --- |
| `MicroPilot-Setup-2.0.0-beta.exe` | 139,302,270 字节（约 133 MB） | **推荐**。标准安装版：可选安装目录，自动创建桌面与开始菜单快捷方式，可在「Windows 设置 → 应用」中卸载 |
| `MicroPilot-Portable-2.0.0-beta.exe` | 126,326,724 字节（约 121 MB） | 便携单文件版：无需安装，双击即用（首次启动会解压到临时目录，约需 30 秒） |

系统要求：Windows 10 / 11 x64。仍然**零依赖**：安装包内置便携 Python 3.13.14 与 esptool 4.8.1，无需安装任何运行环境。

> 安装包未购买代码签名证书，首次运行时 Windows SmartScreen 可能提示「已保护你的电脑」——点击「更多信息 → 仍要运行」即可。

### 🆕 1. MCP 连接接口

MicroPilot 启动后在本机 `127.0.0.1:3927` 提供 MCP 服务（JSON-RPC 2.0，Streamable HTTP，`POST /mcp`），可在「设置 → MCP 服务」中启停、改端口并一键复制客户端配置：

```json
{
  "mcpServers": {
    "micropilot": {
      "url": "http://127.0.0.1:3927/mcp"
    }
  }
}
```

只支持 stdio 的客户端可使用内置桥接脚本 `scripts/mcp-bridge.mjs`（需要本机有 Node.js）。

**16 个工具**：`get_state`、`get_editor_text`、`set_editor_text`、`insert_editor_text`、`open_file`、`run_code`（设备未连接时自动连接内置模拟器并返回 stdout/stderr）、`stop_run`、`connect_device`、`disconnect_device`、`list_device_files`、`read_device_file`、`write_device_file`、`list_project_files`、`read_project_file`、`write_project_file`、`get_output`。

### 🆕 2. 性能优化设置

「设置 → 性能」新增以下真实生效的选项：

- **性能模式**：一键关闭缩略图、粘性滚动、界面动画与平滑光标，并把语法检查延迟与外部修改检测间隔加倍
- **界面动画与过渡**开关
- **语法检查延迟**：200 / 520 / 1000 ms
- **外部修改检测间隔**：2.6 秒 / 5 秒 / 10 秒 / 关闭检测
- **状态栏性能指标**：显示渲染进程 JS 堆内存与界面运行时长
- **启动耗时与内存**：上次启动总耗时、各阶段耗时（加载配置 → 检测工具链 → 准备工作区 → 构建界面 → 初始化编辑器 → 就绪）
- **清空输出缓存 / 重载界面并释放内存** 两个快捷按钮

### 🆕 3. 简单插件系统

插件放在用户数据目录的 `plugins/<插件ID>/` 下，由 `plugin.json` 清单 + `index.js` 入口组成，通过宿主 API 注册命令、读写编辑器、输出日志与弹出通知：

```js
module.exports = {
  activate(micropilot) {
    micropilot.commands.register('count-lines', '统计当前文件行数', () => {
      const lines = (micropilot.editor.getText() || '').split(/\r?\n/).length;
      micropilot.notify.info('当前文件共 ' + lines + ' 行');
    });
  },
};
```

「设置 → 插件」支持：打开插件目录、安装示例插件（插入文件头注释 / 统计行数 / 插入 LED 闪烁模板）、从文件夹安装、启用 / 禁用、重新加载与卸载。已启用插件的命令会进入命令面板（`Ctrl+Shift+P`）的「插件」分类与「工具」菜单。插件在渲染进程内以普通 JS 执行，请只安装你信任的插件。

### 其他变更

- 功能清单更新为 **61 项实用功能**，设置中心扩展为 7 组（外观、编辑器、运行环境、设备与运行、性能、MCP 服务、插件）
- 新增 `scripts/feature-test.mjs`（`npm run test:features`）：15 步功能测试覆盖 MCP、性能与插件，开发版与打包版均全部通过
- 新增 `scripts/mcp-bridge.mjs`（MCP stdio 桥接）与 `scripts/publish-release.mjs`（GitHub Release 发布脚本）
- 原有 20 步端到端测试（`npm run test:e2e`）回归通过，渲染进程控制台错误 0

### 校验值（SHA-256）

```
7d4e6bdf9e4dc59ff41c44d19949b648609f8a3039f32a117d9b9b5682fe6012  MicroPilot-Setup-2.0.0-beta.exe
7c0ff85c7a7148fe4e64df1dd25e33731ad036dea62050f47c774344047de937  MicroPilot-Portable-2.0.0-beta.exe
```

### 从 1.0.0 升级

直接覆盖安装即可，设置、模拟器文件系统保持不变。安装后可在「帮助 → 关于」中确认版本号为 `2.0.0-beta`。

更多说明、快捷键与架构文档见 [README](https://github.com/Asdqq12316/MicroPilot#readme)。
