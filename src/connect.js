// 预置了哪些 Agent，每一家怎么把工作台加进去。设置里复制的提示词和 node agent.mjs connect 用的是同一份。
// 能运行命令或改自己配置的，让它自己加；豆包和 WorkBuddy 只能由人在设置里加，就让它停下来说清楚点哪里。
const entry = (value) => `"studio": ${JSON.stringify(value)}`;
const workbuddy = (path, after) => (url) => `先停下，告诉我怎么加：${path}，在 mcpServers 里加上 ${entry({ type: 'http', url })}，保留已有的其他服务，${after}。`;
export const agents = [
  { id: 'claudeCode', name: 'Claude Code', add: (url) => `运行 claude mcp add --scope user --transport http studio ${url}。提示已经有 studio，就先运行 claude mcp remove --scope user studio。找不到 claude 命令，就在 ~/.claude.json 最外层的 mcpServers 里加上 ${entry({ type: 'http', url })}，保留其他内容。` },
  { id: 'antigravity', name: 'Antigravity', add: (url) => `在 ~/.gemini/config/mcp_config.json 的 mcpServers 里加上 ${entry({ serverUrl: url })}，保留已有的其他服务，再提醒我重启 Antigravity。` },
  { id: 'codex', name: 'ChatGPT / Codex', add: (url) => `运行 codex mcp add studio --url ${url}。找不到 codex 命令，就在 ~/.codex/config.toml 里加上 [mcp_servers.studio]，下一行写 url = "${url}"。如果现在是不能运行命令的「聊天」模式，让我换到「工作」模式再发一次。` },
  { id: 'workbuddy', name: 'WorkBuddy 国内版', add: workbuddy('点左侧「发现」→「插件」→ 右上角「我的」→「添加」→「自定义连接器」→「添加 MCP」', '保存后点「信任」') },
  { id: 'workbuddyAi', name: 'WorkBuddy AI 海外版', add: workbuddy('点左侧「Experts · Skills · Connectors」→「Connectors」→ 右上角「Custom connectors」→「Add MCP Server」', '再点「Save」') },
  { id: 'doubao', name: '豆包', add: (url) => `先停下，告诉我怎么加：点左下角的设置图标 →「插件·技能·连接器」→「连接器」→ 右上角「添加」→「新建自定义连接器」，名称填 studio，传输类型选 HTTP，服务器 URL 填 ${url}，再点「保存」。` },
  { id: 'cursor', name: 'Cursor', add: (url) => `在 ~/.cursor/mcp.json 的 mcpServers 里加上 ${entry({ url })}，保留已有的其他服务，再提醒我在 Cursor 的 MCP 设置里确认 studio 已经打开。` },
  { id: 'vscode', name: 'VS Code', add: (url) => `运行 code --add-mcp '${JSON.stringify({ name: 'studio', type: 'http', url })}'。找不到 code 命令，就先停下，让我在命令面板运行「MCP: Add Server」，选 HTTP，地址填上面这个，名称填 studio。` },
  { id: 'agent', name: '其他 Agent', add: (url) => `把它加成远程 MCP 服务，名称 studio，类型 HTTP，地址 ${url}。自己加不了，就先停下，告诉我在哪里加。` },
];
export const connectPrompt = (id, url) => {
  const { name, add } = agents.find((a) => a.id === id);
  const ask = (method, params) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
  return `把「桌面短剧工作台」接入你自己，它能写剧本、操作模拟的电脑和手机、录制和剪辑。
MCP 地址是 ${url}，就在这台电脑上，不用登录，也不用 API Key。

1. 先看有没有 studio 工具。没有就加上，有就把地址换成上面这个。
   ${id === 'agent' ? '' : name + '：'}${add(url)}
2. 刚加的工具，这次对话里可能还用不了。能运行命令就不用等，直接向 MCP 地址发 POST：
   看有哪些工具：${ask('tools/list')}
   用一个工具：${ask('tools/call', { name: 'list_projects', arguments: {} })}
   不能运行命令，就让我新开一个对话。
3. 用 list_projects 列出所有项目，告诉我已经接好，等我安排。`;
};
