// 渲染进程插件宿主：读取主进程扫描到的插件源码，在受控 API 中执行并收集命令。
export async function loadPlugins(disabledIds, makeApi) {
  const disabled = new Set(disabledIds || []);
  let files = [];
  try {
    files = await window.api.plugins.list();
  } catch (e) {
    return { plugins: [], commands: [], error: String((e && e.message) || e) };
  }
  const plugins = [];
  const commands = [];
  for (const f of files) {
    const enabled = !disabled.has(f.id);
    const entry = {
      id: f.id, name: f.name, version: f.version, description: f.description, author: f.author,
      dir: f.dir, enabled, commands: [], error: f.error || '',
    };
    if (enabled && !f.error) {
      try {
        const local = [];
        const register = (cmdId, title, run) => {
          local.push({
            id: `plugin:${f.id}:${cmdId}`,
            pluginId: f.id,
            pluginName: f.name,
            title: String(title || cmdId),
            run: typeof run === 'function' ? run : () => {},
          });
        };
        const api = makeApi(f, register);
        const mod = { exports: {} };
        // eslint-disable-next-line no-new-func
        const factory = new Function('micropilot', 'module', 'exports', '"use strict";\n' + f.source + `\n//# sourceURL=plugin://${f.id}/${f.main}`);
        factory.call(mod.exports, api, mod, mod.exports);
        if (mod.exports && typeof mod.exports.activate === 'function') await mod.exports.activate(api);
        entry.commands = local.map((c) => ({ id: c.id, title: c.title }));
        for (const c of local) commands.push(c);
      } catch (e) {
        entry.error = '加载失败：' + String((e && e.message) || e);
      }
    }
    plugins.push(entry);
  }
  return { plugins, commands };
}
