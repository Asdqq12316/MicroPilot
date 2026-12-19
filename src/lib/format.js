export const IS_WIN = typeof navigator !== 'undefined' && /Win/i.test(navigator.platform || '');

export function basename(p) {
  if (!p) return '';
  const s = String(p).replace(/[\\/]+$/, '');
  const i = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\'));
  return i >= 0 ? s.slice(i + 1) : s;
}

export function dirname(p) {
  const s = String(p || '').replace(/[\\/]+$/, '');
  const i = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\'));
  if (i < 0) return '';
  if (i === 2 && /^[A-Za-z]:/.test(s)) return s.slice(0, 3);
  return s.slice(0, i) || '/';
}

export function joinLocal(base, ...parts) {
  const sep = IS_WIN || String(base).includes('\\') ? '\\' : '/';
  let out = String(base || '').replace(/[\\/]+$/, '');
  for (const part of parts) {
    const clean = String(part || '').replace(/^[\\/]+|[\\/]+$/g, '');
    if (clean) out += sep + clean.replace(/[\\/]+/g, sep);
  }
  return out;
}

export function extname(name) {
  const b = basename(name);
  const i = b.lastIndexOf('.');
  return i > 0 ? b.slice(i).toLowerCase() : '';
}

export function relativeTo(root, full) {
  if (!root || !full) return '';
  const r = String(root).replace(/[\\/]+$/, '');
  const f = String(full);
  if (f.toLowerCase().startsWith(r.toLowerCase())) {
    return f.slice(r.length).replace(/^[\\/]+/, '').replace(/\\/g, '/');
  }
  return f.replace(/\\/g, '/');
}

export function formatBytes(n) {
  const v = Number(n);
  if (!isFinite(v) || v < 0) return '—';
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(v < 10240 ? 1 : 0)} KB`;
  return `${(v / 1024 / 1024).toFixed(2)} MB`;
}

export function formatTimeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 3600 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 7 * 86400 * 1000) return `${Math.floor(diff / 86400000)} 天前`;
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export function timestampCompact() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
