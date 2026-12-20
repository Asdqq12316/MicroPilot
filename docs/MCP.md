# MicroPilot MCP 使用教程

> 适用版本：MicroPilot 2.1.0-beta · 默认地址：`http://127.0.0.1:3927/mcp`

MicroPilot 内置本地 **MCP（Model Context Protocol）** 服务，让 Claude Desktop、Cursor、VS Code（Copilot / Cline）、Claude Code 等 AI 客户端直接连接 IDE：读取与修改编辑器内容、运行 MicroPython 代码、连接模拟器 / 串口设备、读写设备文件与项目文件、读取输出日志。

服务只监听本机 `127.0.0.1`，不会暴露到局域网；可在 **设置 → MCP 服务** 中启用、停用、修改端口、复制或导出配置文件，并查看内置使用教程。

---

## 一、快速开始

1. 打开 MicroPilot，按 `Ctrl+,` 打开设置，进入 **MCP 服务**。
2. 确认「启用 MCP 服务」已开启，服务状态显示「运行中 · 16 个工具」。默认端口 `3927`，被占用时会自动尝试后续端口（3928、3929…），请以状态卡片显示的实际 URL 为准。
3. 选择接入方式（任选其一）：
   - **方式一：Streamable HTTP（推荐）** —— 直接填写 URL `http://127.0.0.1:3927/mcp`，适用于 Cursor、Windsurf、VS Code 等支持 HTTP MCP 的客户端。
   - **方式二：stdio 桥接** —— 客户端启动 `mcp-bridge.mjs` 子进程，把 stdio 消息转发到上面的 HTTP 地址。适用于 Claude Desktop、Claude Code 等只支持 stdio 的客户端。
4. 点击设置页的「复制配置」，或使用导出功能保存配置文件：
   - 「导出 mcp.json」：Streamable HTTP 配置
   - 「导出 mcp-stdio.json」：stdio 桥接配置
   - 「导出配置包」：一次导出 `mcp.json`、`mcp-stdio.json` 与 `MCP-使用教程.md` 到指定文件夹
5. 把配置粘贴或放置到 AI 客户端的 MCP 配置文件中，重启客户端即可。

---

## 二、导出文件说明

| 文件 | 用途 |
| --- | --- |
| `mcp.json` | Streamable HTTP 配置（通用 `mcpServers` 格式） |
| `mcp-stdio.json` | stdio 桥接配置（通过 MicroPilot 自带的 Node 运行时执行桥接脚本，**无需另装 Node.js**） |
| `MCP-使用教程.md` | 本教程 |

stdio 配置示例（`command` 指向安装目录下的 `MicroPilot.exe`，`args` 指向 `resources\mcp-bridge.mjs`，`env.ELECTRON_RUN_AS_NODE=1` 让 MicroPilot 以 Node 模式运行桥接脚本）：

```json
{
  "mcpServers": {
    "micropilot": {
      "command": "C:\\Users\\<用户名>\\AppData\\Local\\Programs\\MicroPilot\\MicroPilot.exe",
      "args": ["C:\\Users\\<用户名>\\AppData\\Local\\Programs\\MicroPilot\\resources\\mcp-bridge.mjs"],
      "env": {
        "ELECTRON_RUN_AS_NODE": "1",
        "MICROPILOT_MCP_URL": "http://127.0.0.1:3927/mcp"
      }
    }
  }
}
```

> 如果本机已安装 Node.js，也可以把 `command` 改为 `node`、`args` 只保留桥接脚本路径。
>
> 便携版解压后的缓存目录为 `%LOCALAPPDATA%\MicroPilotPortable\app\`，对应的桥接脚本在 `%LOCALAPPDATA%\MicroPilotPortable\app\resources\mcp-bridge.mjs`；缓存清理后该路径会变化，建议清理缓存后重新从设置页复制配置。

---

## 三、客户端配置示例

### 1. Cursor

配置文件：项目根目录 `.cursor/mcp.json`，或 设置 → MCP → Add new MCP server。

```json
{
  "mcpServers": {
    "micropilot": { "url": "http://127.0.0.1:3927/mcp" }
  }
}
```

### 2. Claude Desktop

配置文件（Windows）：`%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "micropilot": {
      "command": "C:\\Users\\<用户名>\\AppData\\Local\\Programs\\MicroPilot\\MicroPilot.exe",
      "args": ["C:\\Users\\<用户名>\\AppData\\Local\\Programs\\MicroPilot\\resources\\mcp-bridge.mjs"],
      "env": { "ELECTRON_RUN_AS_NODE": "1", "MICROPILOT_MCP_URL": "http://127.0.0.1:3927/mcp" }
    }
  }
}
```

### 3. VS Code（Copilot / Cline 等扩展）

配置文件：`.vscode/mcp.json`

```json
{
  "servers": {
    "micropilot": { "type": "http", "url": "http://127.0.0.1:3927/mcp" }
  }
}
```

### 4. Claude Code（命令行）

```bash
claude mcp add micropilot \
  --env ELECTRON_RUN_AS_NODE=1 \
  --env MICROPILOT_MCP_URL=http://127.0.0.1:3927/mcp \
  -- "C:\Users\<用户名>\AppData\Local\Programs\MicroPilot\MicroPilot.exe" "C:\Users\<用户名>\AppData\Local\Programs\MicroPilot\resources\mcp-bridge.mjs"
```

---

## 四、验证连接

健康检查：

```bash
curl http://127.0.0.1:3927/health
```

返回 JSON 示例：

```json
{"ok":true,"name":"micropilot-mcp","version":"2.1.0-beta","tools":16,"requests":0,"errors":0}
```

手动调用 MCP（初始化握手）：

```bash
curl -X POST http://127.0.0.1:3927/mcp \
  -H "Content-Type: application/json" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},\"clientInfo\":{\"name\":\"curl\",\"version\":\"1\"}}}"
```

协议要点：

- 端点：`POST /mcp`（`/`、`/messages` 也接受），请求与响应均为 JSON-RPC 2.0；通知（无 `id`）返回 `202`；支持批量数组请求。
- 支持方法：`initialize`、`ping`、`tools/list`、`tools/call`、`resources/list`、`prompts/list`；未知方法返回 `-32601`。
- 不支持 SSE 推送（`GET /mcp` 返回 405）；`GET /health` 返回服务状态。
- 默认协议版本 `2024-11-05`，`initialize` 会回显客户端传入的 `protocolVersion`。

---

## 五、16 个可用工具

| 工具 | 参数 | 说明 |
| --- | --- | --- |
| `get_state` | — | 获取当前项目、标签页、设备、运行状态与插件状态 |
| `get_editor_text` | — | 读取当前编辑器文本 |
| `set_editor_text` | `text` | 替换当前编辑器全部文本 |
| `insert_editor_text` | `text` | 在光标处插入文本 |
| `open_file` | `path` | 打开项目内文件（相对路径）或绝对路径文件 |
| `run_code` | `code?`, `filename?`, `timeout_ms?`, `auto_connect?`, `soft_reset?` | 在设备上运行代码（未连接时自动连接内置模拟器），返回 `stdout` / `stderr` / `timed_out` / `auto_connected` |
| `stop_run` | — | 停止当前运行任务 |
| `connect_device` | `kind?`（`sim` / `serial`）, `baudRate?` | 连接设备 |
| `disconnect_device` | — | 断开设备 |
| `list_device_files` | — | 列出设备文件 |
| `read_device_file` | `path` | 读取设备文件 |
| `write_device_file` | `path`, `content` | 写入设备文件 |
| `list_project_files` | — | 列出当前项目文件 |
| `read_project_file` | `path` | 读取项目文件（禁止 `..` 越界） |
| `write_project_file` | `path`, `content` | 写入项目文件（自动建目录，界面标签页与资源管理器同步刷新） |
| `get_output` | `lines?` | 读取输出面板最近日志 |

示例：让 AI 调用 `run_code` 运行一段代码并返回输出，或调用 `write_project_file` 生成 `main.py`。

---

## 六、常见问题

- **端口被占用**：服务会自动尝试后续端口，以设置页显示的实际 URL 为准；也可手动修改端口并点击「应用」。修改端口或启停服务后，请重新复制配置。
- **客户端连不上**：确认 MicroPilot 正在运行、MCP 服务为「运行中」，并用 `curl http://127.0.0.1:3927/health` 验证。
- **stdio 客户端启动失败**：确认 `command` 路径存在（安装版为安装目录下的 `MicroPilot.exe`），`args` 指向 `mcp-bridge.mjs`，并保留 `ELECTRON_RUN_AS_NODE=1` 环境变量。
- **AI 调用 `run_code` 超时**：默认 20 秒超时，可在参数中传入更大的 `timeout_ms`（最大 120000）；超时后会自动发送中断。
- **安全提示**：MCP 服务仅监听本机回环地址；任何能访问本机端口的程序都可以调用工具，请勿将端口转发到公网。使用完毕后可在设置中关闭服务。
