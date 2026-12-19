'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { dialog, shell, BrowserWindow } = require('electron');

const SKIP_DIRS = new Set(['node_modules', '.git', '.hg', '.svn', '.venv', 'venv', 'env', '__pycache__', 'dist', 'build', '.idea', '.vscode', '.workbuddy-ai', '.pio']);
const TEXT_EXT = new Set(['.py', '.mpy', '.txt', '.json', '.md', '.toml', '.cfg', '.ini', '.csv', '.html', '.htm', '.css', '.js', '.xml', '.yaml', '.yml', '.log', '.pem', '.sh', '.bat', '.c', '.h', '.cpp']);

function win() {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.getTitle() !== 'MicroPilot Splash') || null;
}

async function openFileDialog() {
  if (process.env.MICROPILOT_TEST_OPEN_FILE) return process.env.MICROPILOT_TEST_OPEN_FILE;
  const res = await dialog.showOpenDialog(win(), {
    title: '打开文件',
    properties: ['openFile'],
    filters: [
      { name: 'MicroPython / Python 文件', extensions: ['py', 'mpy', 'txt', 'json', 'md', 'toml', 'cfg', 'ini', 'csv', 'html', 'js', 'css', 'log'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });
  return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
}

async function openFolderDialog() {
  if (process.env.MICROPILOT_TEST_DIALOG_DIR) return process.env.MICROPILOT_TEST_DIALOG_DIR;
  const res = await dialog.showOpenDialog(win(), { title: '打开项目文件夹', properties: ['openDirectory', 'createDirectory'] });
  return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
}

async function pickDirectory(title = '选择文件夹') {
  if (process.env.MICROPILOT_TEST_DIALOG_DIR) return process.env.MICROPILOT_TEST_DIALOG_DIR;
  const res = await dialog.showOpenDialog(win(), { title, properties: ['openDirectory', 'createDirectory'] });
  return res.canceled || !res.filePaths.length ? null : res.filePaths[0];
}

async function saveDialog(defaultPath) {
  if (process.env.MICROPILOT_TEST_SAVE_PATH) return process.env.MICROPILOT_TEST_SAVE_PATH;
  const res = await dialog.showSaveDialog(win(), {
    title: '另存为',
    defaultPath: defaultPath || 'main.py',
    filters: [
      { name: 'MicroPython / Python 文件', extensions: ['py'] },
      { name: '文本文件', extensions: ['txt', 'json', 'md'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });
  return res.canceled || !res.filePath ? null : res.filePath;
}

function detectBinary(buf) {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

async function readFile(filePath) {
  if (!filePath) throw new Error('无效的文件路径');
  const st = await fsp.stat(filePath);
  if (st.isDirectory()) throw new Error('这是一个文件夹，无法作为文件打开');
  if (st.size > 8 * 1024 * 1024) throw new Error('文件超过 8 MB，编辑器暂不支持打开过大的文件');
  const buf = await fsp.readFile(filePath);
  if (detectBinary(buf)) throw new Error('这是一个二进制文件，无法以文本方式打开');
  let content = buf.toString('utf8');
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
  const eol = content.includes('\r\n') ? 'CRLF' : 'LF';
  const normalized = eol === 'CRLF' ? content.replace(/\r\n/g, '\n') : content;
  return { path: filePath, content: normalized, eol, mtime: st.mtimeMs, size: st.size };
}

async function writeFile(filePath, content, eol = 'LF') {
  if (!filePath) throw new Error('无效的文件路径');
  const text = eol === 'CRLF' ? String(content).replace(/\r?\n/g, '\r\n') : String(content).replace(/\r\n/g, '\n');
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, text, 'utf8');
  const st = await fsp.stat(filePath);
  return { path: filePath, mtime: st.mtimeMs, size: st.size, eol };
}

async function writeBinary(filePath, base64) {
  if (!filePath) throw new Error('无效的文件路径');
  const buf = Buffer.from(String(base64 || ''), 'base64');
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  await fsp.writeFile(filePath, buf);
  return { path: filePath, size: buf.length };
}

async function stat(filePath) {
  try {
    const st = await fsp.stat(filePath);
    return { exists: true, isDir: st.isDirectory(), size: st.size, mtime: st.mtimeMs };
  } catch (e) {
    return { exists: false };
  }
}

async function listDir(dirPath) {
  const entries = await fsp.readdir(dirPath, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    let isDir = ent.isDirectory();
    let size = 0;
    let mtime = 0;
    try {
      const st = await fsp.stat(full);
      isDir = st.isDirectory();
      size = st.size;
      mtime = st.mtimeMs;
    } catch (e) { /* broken symlink etc. */ }
    out.push({ name: ent.name, path: full, isDir, size, mtime, ext: isDir ? '' : path.extname(ent.name).toLowerCase(), hidden: ent.name.startsWith('.') });
  }
  out.sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' }) : a.isDir ? -1 : 1));
  return out;
}

async function createFile(filePath, content = '') {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fsp.access(filePath);
    throw new Error('同名文件已存在');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  await fsp.writeFile(filePath, content, 'utf8');
  return filePath;
}

async function createDir(dirPath) {
  await fsp.mkdir(path.dirname(dirPath), { recursive: true });
  try {
    await fsp.access(dirPath);
    throw new Error('同名文件夹已存在');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  await fsp.mkdir(dirPath);
  return dirPath;
}

async function renamePath(oldPath, newPath) {
  if (oldPath === newPath) return newPath;
  try {
    await fsp.access(newPath);
    throw new Error('目标名称已存在');
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  await fsp.rename(oldPath, newPath);
  return newPath;
}

async function trashPath(target) {
  await shell.trashItem(target);
  return true;
}

function reveal(target) {
  shell.showItemInFolder(target);
  return true;
}

async function walkFiles(root, { skipDirs = SKIP_DIRS, maxFiles = 5000, filter } = {}) {
  const files = [];
  async function walk(dir) {
    if (files.length >= maxFiles) return;
    let entries;
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (files.length >= maxFiles) return;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (skipDirs.has(ent.name)) continue;
        await walk(full);
      } else if (ent.isFile()) {
        if (filter && !filter(full, ent.name)) continue;
        files.push(full);
      }
    }
  }
  await walk(root);
  return files;
}

async function listFiles(root, limit = 4000) {
  const files = await walkFiles(root, { maxFiles: limit });
  return files.map((f) => ({ path: f, relPath: path.relative(root, f).replace(/\\/g, '/') }));
}

async function collectProjectFiles(root, exts) {
  const allowed = new Set((exts && exts.length ? exts : ['.py', '.mpy', '.json', '.txt', '.md', '.html', '.htm', '.css', '.js', '.csv', '.pem', '.der', '.key']).map((e) => e.toLowerCase()));
  const files = await walkFiles(root, { maxFiles: 300, filter: (full) => allowed.has(path.extname(full).toLowerCase()) });
  const out = [];
  for (const f of files) {
    try {
      const st = await fsp.stat(f);
      if (st.size <= 2 * 1024 * 1024) out.push({ path: f, relPath: path.relative(root, f).replace(/\\/g, '/'), size: st.size });
    } catch (e) { /* ignore */ }
  }
  return out;
}

async function search({ root, query, regex = false, caseSensitive = false, wholeWord = false, maxResults = 400 }) {
  const started = Date.now();
  if (!root || !query) return { results: [], filesScanned: 0, truncated: false, elapsed: 0 };
  let pattern;
  try {
    let src = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (wholeWord) src = `\\b(?:${src})\\b`;
    pattern = new RegExp(src, caseSensitive ? 'g' : 'gi');
  } catch (e) {
    throw new Error('正则表达式无效：' + e.message);
  }
  const files = await walkFiles(root, { maxFiles: 5000, filter: (full) => TEXT_EXT.has(path.extname(full).toLowerCase()) });
  const results = [];
  let filesScanned = 0;
  let truncated = false;
  for (const file of files) {
    if (results.length >= maxResults) { truncated = true; break; }
    let st;
    try { st = await fsp.stat(file); } catch (e) { continue; }
    if (st.size > 1024 * 1024) continue;
    let buf;
    try { buf = await fsp.readFile(file); } catch (e) { continue; }
    if (detectBinary(buf)) continue;
    filesScanned++;
    const text = buf.toString('utf8');
    const lines = text.split(/\r?\n/);
    for (let li = 0; li < lines.length; li++) {
      const raw = lines[li];
      if (raw.length > 4000) continue;
      pattern.lastIndex = 0;
      let m;
      let perLine = 0;
      while ((m = pattern.exec(raw)) !== null) {
        if (m[0].length === 0) { pattern.lastIndex++; continue; }
        const idx = m.index;
        const start = Math.max(0, idx - 36);
        const end = Math.min(raw.length, idx + m[0].length + 90);
        const snippet = (start > 0 ? '…' : '') + raw.slice(start, end).trimEnd() + (end < raw.length ? '…' : '');
        results.push({
          file,
          relPath: path.relative(root, file).replace(/\\/g, '/'),
          line: li + 1,
          column: idx + 1,
          matchLength: m[0].length,
          text: snippet,
          matchStart: idx - start + (start > 0 ? 1 : 0),
          matchLen: m[0].length,
        });
        perLine++;
        if (results.length >= maxResults) { truncated = true; break; }
        if (perLine >= 8) break;
      }
      if (truncated) break;
    }
  }
  return { results, filesScanned, truncated, elapsed: Date.now() - started };
}

module.exports = {
  openFileDialog, openFolderDialog, pickDirectory, saveDialog, readFile, writeFile, writeBinary, stat, listDir,
  createFile, createDir, renamePath, trashPath, reveal, listFiles, collectProjectFiles, search, SKIP_DIRS,
};
