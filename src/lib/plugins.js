// 渲染进程插件宿主（2.1）：
// - 读取主进程扫描到的插件（含权限、静态安全扫描结果、样式与存储快照）
// - 高风险插件（security.level === 'high'）直接阻止加载
// - 在受限作用域中执行插件代码（屏蔽 window / document / require / process / fetch 等全局）
// - 通过 makeApi 注入按权限裁剪的宿主 API，并收集清理函数供禁用 / 重载时回收资源

export async function loadPlugins({ disabled = [], safeMode = false, makeApi } = {}) {
  const disabledSet = new Set(disabled || []);
  let files = [];
  try {
    files = await window.api.plugins.list();
  } catch (e) {
    return { plugins: [], commands: [], cleanup: () => {}, error: String((e && e.message) || e) };
  }
  const plugins = [];
  const commands = [];
  const allDisposers = [];
  for (const f of files) {
    const entry = {
      id: f.id,
      name: f.name,
      version: f.version,
      description: f.description,
      author: f.author,
      homepage: f.homepage || '',
      dir: f.dir,
      apiVersion: f.apiVersion || '1',
      permissions: f.permissions || [],
      legacy: !!f.legacy,
      unknownPermissions: f.unknownPermissions || [],
      security: f.security || { level: 'low', findings: [] },
      contributes: f.contributes || {},
      system: !!f.system,
      enabled: false,
      blocked: false,
      commands: [],
      error: f.error || '',
    };
    const isSystem = !!f.system;
    // 系统插件不受安全模式影响（安全模式只暂停用户插件），但仍遵循用户显式禁用
    const wanted = isSystem ? !disabledSet.has(f.id) : (!safeMode && !disabledSet.has(f.id));
    if (wanted && !f.error) {
      if (!isSystem && f.security && f.security.level === 'high') {
        entry.blocked = true;
        const highs = (f.security.findings || []).filter((x) => x.severity === 'high').map((x) => x.message);
        entry.error = '已阻止加载：安全扫描发现高风险代码（' + highs.slice(0, 2).join('；') + '）';
        plugins.push(entry);
        continue;
      }
      const local = [];
      const disposers = [];
      try {
        const register = (cmdId, title, run) => {
          const cmd = {
            id: `plugin:${f.id}:${cmdId}`,
            cmdId: String(cmdId),
            pluginId: f.id,
            pluginName: f.name,
            title: String(title || cmdId),
            run: typeof run === 'function' ? run : () => {},
          };
          local.push(cmd);
          return {
            dispose: () => {
              const i = local.indexOf(cmd);
              if (i >= 0) local.splice(i, 1);
              const j = commands.indexOf(cmd);
              if (j >= 0) commands.splice(j, 1);
            },
          };
        };
        const addDisposer = (fn) => { if (typeof fn === 'function') disposers.push(fn); };
        const api = makeApi ? makeApi(f, { register, addDisposer }) : null;
        const mod = { exports: {} };
        // 屏蔽危险全局：插件只能通过 micropilot 宿主 API 访问能力（按 manifest.permissions 授权）
        const deny = undefined;
        // eslint-disable-next-line no-new-func
        const factory = new Function(
          'micropilot', 'module', 'exports', 'window', 'document', 'globalThis', 'fetch', 'XMLHttpRequest',
          'WebSocket', 'Function', 'require', 'process', 'electron', 'ipcRenderer',
          'localStorage', 'sessionStorage', 'navigator', 'location', 'alert', 'self', 'top', 'parent',
          '"use strict";\n' + f.source + `\n//# sourceURL=plugin://${f.id}/${f.main}`
        );
        factory.call(
          mod.exports, api, mod, mod.exports,
          deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny, deny
        );
        if (mod.exports && typeof mod.exports.activate === 'function') {
          const ret = await mod.exports.activate(api);
          if (typeof ret === 'function') disposers.push(ret);
        }
        entry.enabled = true;
        entry.commands = local.map((c) => ({ id: c.id, cmdId: c.cmdId, title: c.title }));
        for (const c of local) commands.push(c);
        for (const d of disposers) allDisposers.push(d);
      } catch (e) {
        // 回收 activate 过程中已创建的资源（样式、状态栏项、菜单项等）
        for (const d of disposers) allDisposers.push(d);
        entry.error = '加载失败：' + String((e && e.message) || e);
      }
    }
    plugins.push(entry);
  }
  const cleanup = () => {
    for (let i = allDisposers.length - 1; i >= 0; i--) {
      try { allDisposers[i](); } catch (e) { /* ignore */ }
    }
    allDisposers.length = 0;
  };
  return { plugins, commands, cleanup };
}
