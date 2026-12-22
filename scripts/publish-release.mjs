#!/usr/bin/env node
// 发布脚本：在 GitHub 上创建（或复用）Release 并上传构建产物。
// 用法：
//   GH_TOKEN=xxx node scripts/publish-release.mjs \
//     --repo Asdqq12316/MicroPilot --tag v2.0.0-beta --name "MicroPilot 2.0.0 Beta" \
//     --body-file docs/release-notes-2.0.0-beta.md --prerelease \
//     --assets release/MicroPilot-Setup-2.0.0-beta.exe,release/MicroPilot-Portable-2.0.0-beta.exe
// 可选：
//   --dry-run        只校验 Token / 仓库 / 产物，不创建 Release、不上传
//   --prerelease false  发布为正式版（默认 prerelease=true）
// 说明：Token 只从环境变量 GH_TOKEN（或 GITHUB_TOKEN）读取，不会被写入任何文件。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import https from 'node:https';

const args = process.argv.slice(2);
function opt(name, def = '') {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = args[i + 1];
  return v && !v.startsWith('--') ? v : 'true';
}
function flag(name) { return args.includes(`--${name}`); }

const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
if (!token) { console.error('缺少环境变量 GH_TOKEN（GitHub Personal Access Token）'); process.exit(1); }

function repoFromGit() {
  try {
    const cfg = fs.readFileSync(path.join(process.cwd(), '.git', 'config'), 'utf8');
    const m = /url\s*=\s*.*github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\s*$/m.exec(cfg);
    if (m) return `${m[1]}/${m[2]}`;
  } catch (e) { /* ignore */ }
  return '';
}
const repo = opt('repo', repoFromGit());
const tag = opt('tag');
const name = opt('name', tag);
const bodyFile = opt('body-file');
const prerelease = opt('prerelease', 'false') !== 'false';
const target = opt('target', 'main');
const dryRun = flag('dry-run');
const assets = opt('assets').split(',').map((s) => s.trim()).filter(Boolean);
if (!repo || !tag) { console.error('用法：--repo owner/name --tag vX.Y.Z [--name 标题] [--body-file 文件] [--prerelease] [--assets a.exe,b.exe] [--dry-run]'); process.exit(1); }

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'micropilot-publish-script',
};
const [owner, repoName] = repo.split('/');
const api = `https://api.github.com/repos/${owner}/${repoName}`;
const body = bodyFile && fs.existsSync(bodyFile) ? fs.readFileSync(bodyFile, 'utf8') : '';
if (bodyFile && !body) console.warn('警告：找不到 Release 正文文件 ' + bodyFile + '，将使用空正文');

async function apiFetch(url, init = {}, timeoutMs = 60000) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  return res;
}

function sha256File(file) {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(1024 * 1024);
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

function uploadAsset(reqPath, file, size) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      host: 'uploads.github.com',
      path: reqPath,
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(size),
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (e) { /* ignore */ }
        resolve({ status: res.statusCode, json, text });
      });
    });
    req.on('error', reject);
    const stream = fs.createReadStream(file);
    let sent = 0;
    let nextMark = 25;
    stream.on('data', (chunk) => {
      sent += chunk.length;
      const pct = size ? Math.floor((sent / size) * 100) : 100;
      if (pct >= nextMark) {
        console.log(`  … ${pct}% (${(sent / 1048576).toFixed(1)} MB)`);
        nextMark += 25;
      }
    });
    stream.on('error', reject);
    stream.pipe(req);
  });
}

// 1. 校验 Token 与仓库
const meRes = await apiFetch('https://api.github.com/user', { headers });
if (!meRes.ok) { console.error('Token 无效或已过期：HTTP ' + meRes.status + ' ' + (await meRes.text()).slice(0, 200)); process.exit(1); }
const me = await meRes.json();
const repoRes = await apiFetch(api, { headers });
if (!repoRes.ok) { console.error(`无法访问仓库 ${repo}：HTTP ${repoRes.status}`); process.exit(1); }
const repoInfo = await repoRes.json();
console.log(`账号 ${me.login}，仓库 ${repo} 可访问（默认分支 ${repoInfo.default_branch}），准备发布 ${tag}（prerelease=${prerelease}）`);

// 校验产物存在并打印指纹
for (const file of assets) {
  const abs = path.resolve(process.cwd(), file);
  if (!fs.existsSync(abs)) { console.error('产物不存在：' + abs); process.exit(1); }
  const st = fs.statSync(abs);
  console.log(`产物 ${path.basename(abs)}：${st.size} 字节  sha256=${sha256File(abs)}`);
}
if (dryRun) {
  const ex = await apiFetch(`${api}/releases/tags/${encodeURIComponent(tag)}`, { headers });
  console.log(ex.status === 200 ? 'Release 已存在（正式发布时会复用并补传附件）' : `Release ${tag} 尚未创建（正式发布时会新建）`);
  console.log('dry-run 校验通过，未做任何修改 ✔');
  process.exit(0);
}

// 2. 创建或复用 Release
let rel = null;
const existing = await apiFetch(`${api}/releases/tags/${encodeURIComponent(tag)}`, { headers });
if (existing.status === 200) {
  rel = await existing.json();
  console.log('Release 已存在，复用：' + rel.html_url);
  const upd = await apiFetch(`${api}/releases/${rel.id}`, {
    method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, body: body || rel.body, prerelease, draft: false, make_latest: prerelease ? 'false' : 'true' }),
  });
  if (upd.ok) rel = await upd.json();
} else {
  const created = await apiFetch(`${api}/releases`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ tag_name: tag, target_commitish: target, name, body, draft: false, prerelease, make_latest: prerelease ? 'false' : 'true' }),
  });
  const j = await created.json();
  if (!created.ok) { console.error('创建 Release 失败：', created.status, JSON.stringify(j).slice(0, 400)); process.exit(1); }
  rel = j;
  console.log('已创建 Release：' + rel.html_url);
}

// 3. 上传产物（已存在且大小一致的跳过，大小不同则删除后重传）
for (const file of assets) {
  const abs = path.resolve(process.cwd(), file);
  if (!fs.existsSync(abs)) { console.error('产物不存在：' + abs); process.exit(1); }
  const size = fs.statSync(abs).size;
  const assetName = path.basename(abs);
  const old = (rel.assets || []).find((a) => a.name === assetName);
  if (old && old.state === 'uploaded' && old.size === size) {
    console.log(`已存在跳过：${assetName}（${size} 字节）`);
    continue;
  }
  if (old) {
    await apiFetch(`${api}/releases/assets/${old.id}`, { method: 'DELETE', headers });
    console.log('已删除旧附件：' + assetName);
  }
  console.log(`上传 ${assetName}（${size} 字节）…`);
  const t0 = Date.now();
  const up = await uploadAsset(
    `/repos/${owner}/${repoName}/releases/${rel.id}/assets?name=${encodeURIComponent(assetName)}`,
    abs,
    size,
  );
  if (up.status < 200 || up.status >= 300 || !up.json) {
    console.error('上传失败：', assetName, 'HTTP ' + up.status, (up.text || '').slice(0, 300));
    process.exit(1);
  }
  console.log(`已上传 ${assetName}：state=${up.json.state} size=${up.json.size} 用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

// 4. 校验最终状态
const finalRes = await apiFetch(`${api}/releases/tags/${encodeURIComponent(tag)}`, { headers });
const final = await finalRes.json();
console.log('\n===== 发布结果 =====');
console.log('Release：' + final.html_url);
console.log('名称：' + final.name + ' · prerelease=' + final.prerelease + ' · draft=' + final.draft);
for (const a of final.assets || []) {
  console.log(`- ${a.name}  ${a.size} 字节  state=${a.state}  digest=${a.digest || ''}`);
  console.log('  下载：' + a.browser_download_url);
}
const bad = (final.assets || []).filter((a) => a.state !== 'uploaded');
if (bad.length) { console.error('存在未完成上传的附件：' + bad.map((a) => a.name).join(', ')); process.exit(1); }
console.log('发布完成 ✔');
