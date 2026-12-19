// Lightweight Python symbol parser (functions / classes / top-level variables) used by the outline view and "Go to Symbol".
const DEF_RE = /^(\s*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/;
const CLASS_RE = /^(\s*)class\s+([A-Za-z_]\w*)/;
const VAR_RE = /^([A-Za-z_]\w*)\s*(?::[^=\n]+)?=(?!=)/;

function indentOf(line) {
  let n = 0;
  for (const ch of line) {
    if (ch === ' ') n += 1;
    else if (ch === '\t') n += 4;
    else break;
  }
  return n;
}

export function parseSymbols(code) {
  const lines = String(code || '').split('\n');
  const list = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    let m = DEF_RE.exec(line);
    let kind = 'function';
    if (!m) { m = CLASS_RE.exec(line); kind = 'class'; }
    if (!m) {
      // top-level assignments (e.g. `count = 0`, `i2c = SoftI2C(...)`) are shown as variables
      const vm = VAR_RE.exec(line);
      if (!vm) continue;
      const vIndent = indentOf(line);
      if (vIndent > 0) continue;
      list.push({
        name: vm[1], kind: 'var', indent: 0, line: i + 1, endLine: i + 1,
        detail: '变量', params: '',
      });
      continue;
    }
    const indent = indentOf(m[1]);
    const name = m[2];
    const params = kind === 'function' ? (m[3] || '').trim() : '';
    // find end line: last subsequent line whose indent > indent (ignoring blank lines)
    let endLine = i;
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j];
      if (!l.trim()) continue;
      if (indentOf(l) > indent) endLine = j;
      else break;
    }
    list.push({
      name, kind, indent, line: i + 1, endLine: endLine + 1,
      detail: kind === 'function' ? `(${params})` : 'class',
      params,
    });
  }
  // Build tree using indentation
  const roots = [];
  const stack = [];
  for (const sym of list) {
    sym.children = [];
    sym.depth = 0;
    while (stack.length && stack[stack.length - 1].indent >= sym.indent) stack.pop();
    if (stack.length) {
      const parent = stack[stack.length - 1];
      parent.children.push(sym);
      sym.parent = parent.name;
      sym.depth = parent.depth + 1;
    } else {
      roots.push(sym);
    }
    stack.push(sym);
  }
  return { list, roots };
}

export function findSymbolAtLine(roots, line) {
  let found = null;
  const walk = (nodes) => {
    for (const n of nodes) {
      if (line >= n.line && line <= n.endLine) {
        found = n;
        walk(n.children || []);
      }
    }
  };
  walk(roots);
  return found;
}

export function flattenTree(roots, out = []) {
  for (const n of roots) {
    out.push(n);
    flattenTree(n.children || [], out);
  }
  return out;
}
