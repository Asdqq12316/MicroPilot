import { extname } from './format';

export function toModelUri(filePath) {
  const clean = String(filePath || 'untitled').replace(/\\/g, '/');
  if (/^[A-Za-z]:\//.test(clean)) return `file:///${clean}`;
  if (clean.startsWith('/')) return `file://${clean}`;
  return `file:///${clean}`;
}

export function languageOf(name) {
  const ext = extname(name);
  if (ext === '.py' || ext === '.mpy') return 'python';
  if (ext === '.json') return 'json';
  if (ext === '.md') return 'markdown';
  if (ext === '.html' || ext === '.htm') return 'html';
  if (ext === '.css') return 'css';
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return 'javascript';
  return 'plaintext';
}

export function fileKind(name) {
  const ext = extname(name);
  if (ext === '.py' || ext === '.mpy') return 'py';
  if (ext === '.md') return 'md';
  if (ext === '.json') return 'json';
  if (ext === '.txt' || ext === '.log' || ext === '.csv') return 'txt';
  if (ext === '.html' || ext === '.htm') return 'html';
  if (ext === '.js' || ext === '.mjs') return 'js';
  return 'file';
}
