'use strict';
// MCP 配置生成与使用教程（设置页「MCP 服务」与导出功能共用）。

function buildConfigs({ url, bridgePath, execPath, version }) {
  const httpObj = { mcpServers: { micropilot: { url } } };
  const stdioObj = {
    mcpServers: {
      micropilot: {
        command: execPath || 'MicroPilot.exe',
        args: [bridgePath || 'mcp-bridge.mjs'],
        env: { ELECTRON_RUN_AS_NODE: '1', MICROPILOT_MCP_URL: url },
      },
    },
  };
  return {
    url,
    bridgePath: bridgePath || '',
    version: version || '',
    httpObj,
    stdioObj,
    http: JSON.stringify(httpObj, null, 2) + '\n',
    stdio: JSON.stringify(stdioObj, null, 2) + '\n',
  };
}

function tutorialMarkdown({ url, bridgePath, execPath, version, port }) {
  const p = port || 3927;
  return `# MicroPilot MCP 使用教程

> 适用版本：MicroPilot ${version || '2.1.0-beta'} · 服务地址：\`${url || `http://127.0.0.1:${p}/mcp`}\`

MicroPilot 内置本地 **MCP（Model Context Protocol）** 服务，让 Claude Desktop、Cursor、VS Code（Cline / Copilot）等 AI 客户端连接 IDE：读取与修改编辑器内容、运行 MicroPython 代码、连接模拟器 / 串口设备、读写设备文件与项目文件。

服务只监听本机 \`127.0.0.1\`，不会暴露到局域网；可在「设置 → MCP 服务」中启用、停用或修改端口。

## 一、快速开始

1. 打开 MicroPilot，按 \`Ctrl+,\` 打开设置，进入 **MCP 服务**。
2. 确认「启用 MCP 服务」已开启，服务状态显示「运行中 · 16 个工具」。默认端口 \`${p}\`，被占用时会自动尝试后续端口。
3. 选择接入方式（任选其一）：
   - **方式一：Streamable HTTP（推荐）** —— 直接填写 URL \`${url || `http://127.0.0.1:${p}/mcp`}\`，适用于 Cursor、Windsurf、VS Code 等支持 HTTP MCP 的客户端。
   - **方式二：stdio 桥接** —— 客户端启动 \`mcp-bridge.mjs\` 子进程，把 stdio 消息转发到上面的 HTTP 地址。适用于 Claude Desktop、Claude Code 等只支持 stdio 的客户端。
4. 点击设置页的「导出 HTTP 配置」/「导出 stdio 配置」/「导出配置包」保存配置文件，或直接点击「复制配置」。
5. 把配置粘贴到 AI 客户端的 MCP 配置文件中并重启客户端。

## 二、导出文件说明

| 文件 | 用途 |
| --- | --- |
| \`mcp.json\` | Streamable HTTP 配置（通用 \`mcpServers\` 格式） |
| \`mcp-stdio.json\` | stdio 桥接配置（通过 MicroPilot 自带的 Node 运行时执行桥接脚本，无需另装 Node.js） |
| \`MCP-使用教程.md\` | 本教程 |

stdio 配置中 \`command\` 指向 MicroPilot 可执行文件，\`env.ELECTRON_RUN_AS_NODE=1\` 让它以 Node 模式运行桥接脚本：

\`\`\`json
${JSON.stringify({ mcpServers: { micropilot: { command: execPath || 'MicroPilot.exe', args: [bridgePath || 'mcp-bridge.mjs'], env: { ELECTRON_RUN_AS_NODE: '1', MICROPILOT_MCP_URL: url || `http://127.0.0.1:${p}/mcp` } } } }, null, 2)}
\`\`\`

> 如果本机已安装 Node.js，也可以把 \`command\` 改为 \`node\`、\`args\` 只保留桥接脚本路径。

## 三、客户端配置示例

### 1. Cursor（\`.cursor/mcp.json\` 或 设置 → MCP → Add new MCP server）

\`\`\`json
{
  "mcpServers": {
    "micropilot": { "url": "${url || `http://127.0.0.1:${p}/mcp`}" }
  }
}
\`\`\`

### 2. Claude Desktop（\`claude_desktop_config.json\`）

Windows 路径：\`%APPDATA%\\Claude\\claude_desktop_config.json\`

\`\`\`json
{
  "mcpServers": {
    "micropilot": {
      "command": "${(execPath || 'C:\\\\Program Files\\\\MicroPilot\\\\MicroPilot.exe').replace(/\\/g, '\\\\')}",
      "args": ["${(bridgePath || '').replace(/\\/g, '\\\\')}"],
      "env": { "ELECTRON_RUN_AS_NODE": "1", "MICROPILOT_MCP_URL": "${url || `http://127.0.0.1:${p}/mcp`}" }
    }
  }
}
\`\`\`

### 3. VS Code（\`.vscode/mcp.json\`，Copilot / Cline 等扩展）

\`\`\`json
{
  "servers": {
    "micropilot": { "type": "http", "url": "${url || `http://127.0.0.1:${p}/mcp`}" }
  }
}
\`\`\`

### 4. 通用 stdio 客户端（Claude Code 等）

\`\`\`bash
claude mcp add micropilot --env ELECTRON_RUN_AS_NODE=1 --env MICROPILOT_MCP_URL=${url || `http://127.0.0.1:${p}/mcp`} -- "${execPath || 'MicroPilot.exe'}" "${bridgePath || 'mcp-bridge.mjs'}"
\`\`\`

## 四、验证连接

浏览器或命令行访问健康检查：

\`\`\`bash
curl http://127.0.0.1:${p}/health
\`\`\`

返回 JSON 示例：\`{"ok":true,"name":"micropilot-mcp","tools":16,...}\`

手动调用 MCP（初始化）：

\`\`\`bash
curl -X POST http://127.0.0.1:${p}/mcp -H "Content-Type: application/json" -d "{\\"jsonrpc\\":\\"2.0\\",\\"id\\":1,\\"method\\":\\"initialize\\",\\"params\\":{\\"protocolVersion\\":\\"2025-03-26\\",\\"capabilities\\":{},\\"clientInfo\\":{\\"name\\":\\"curl\\",\\"version\\":\\"1\\"}}}"
\`\`\`

## 五、16 个可用工具

| 工具 | 说明 |
| --- | --- |
| \`get_state\` | 获取当前项目、标签页、设备、运行状态与插件状态 |
| \`get_editor_text\` | 读取当前编辑器文本 |
| \`set_editor_text\` | 替换当前编辑器全部文本 |
| \`insert_editor_text\` | 在光标处插入文本 |
| \`open_file\` | 打开项目内文件（相对路径）或绝对路径文件 |
| \`run_code\` | 在设备上运行代码（未连接时自动连接模拟器），返回 stdout / stderr |
| \`stop_run\` | 停止当前运行任务 |
| \`connect_device\` | 连接设备（\`kind: "sim"\` 或 \`"serial"\`） |
| \`disconnect_device\` | 断开设备 |
| \`list_device_files\` | 列出设备文件 |
| \`read_device_file\` | 读取设备文件 |
| \`write_device_file\` | 写入设备文件 |
| \`list_project_files\` | 列出当前项目文件 |
| \`read_project_file\` | 读取项目文件（禁止 \`..\` 越界） |
| \`write_project_file\` | 写入项目文件（自动建目录，界面同步刷新） |
| \`get_output\` | 读取输出面板最近日志 |

## 六、常见问题

- **端口被占用**：服务会自动尝试后续端口，以设置页显示的实际 URL 为准；也可手动修改端口并点击「应用」。
- **客户端连不上**：确认 MicroPilot 正在运行、MCP 服务为「运行中」，并用 \`curl http://127.0.0.1:${p}/health\` 验证。
- **stdio 客户端启动失败**：确认 \`command\` 路径存在（安装版为安装目录下的 \`MicroPilot.exe\`），\`args\` 指向 \`mcp-bridge.mjs\`；便携版解压后的缓存目录为 \`%LOCALAPPDATA%\\MicroPilotPortable\\app\\resources\\mcp-bridge.mjs\`。
- **安全提示**：MCP 服务仅监听本机回环地址；任何能访问本机端口的程序都可以调用工具，请勿将端口转发到公网。
`;
}

module.exports = { buildConfigs, tutorialMarkdown };
