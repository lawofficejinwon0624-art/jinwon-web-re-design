// 법률사무소 진원 — 시안 미리보기용 로컬 서버 (의존성 없음)
//   node dev-server.mjs   →  http://localhost:4173
// 정적 파일(영상은 Range 지원) + Vercel과 동일한 상담 신청 접수 API
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import handleConsult from './api/consult.js';
import siteModule from './server/site.cjs';
import security from './server/security.cjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const handleSite = siteModule.createSiteHandler();

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function serveFile(req, res, file) {
  let st;
  try { st = fs.statSync(file); } catch { return send(res, 404, 'Not found'); }
  if (st.isDirectory()) return serveFile(req, res, path.join(file, 'index.html'));
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    let start = range[1] ? parseInt(range[1], 10) : 0;
    let end = range[2] ? parseInt(range[2], 10) : st.size - 1;
    if (!range[1] && range[2]) { start = Math.max(0, st.size - parseInt(range[2], 10)); end = st.size - 1; }
    end = Math.min(end, st.size - 1);
    if (start > end) return send(res, 416, '', { 'Content-Range': `bytes */${st.size}` });
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  security.secure(res);
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/consult') {
    return handleConsult(req, res);
  }
  if (url.pathname === '/api/ai/knowledge') return handleSite(req, res);
  if (url.pathname.startsWith('/api/')) return send(res, 404, 'Not found');
  if (path.basename(url.pathname) && fs.existsSync(path.join(ROOT, 'verification', path.basename(url.pathname))) && url.pathname === '/' + path.basename(url.pathname)) return serveFile(req, res, path.join(ROOT, 'verification', path.basename(url.pathname)));
  if (!/^\/(?:css|js|images|videos|review)\//.test(url.pathname)) return handleSite(req, res);
  if (!['GET', 'HEAD'].includes(req.method)) return send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request'); }
  const file = path.resolve(rel.startsWith('/images/cases/cards/') || rel.startsWith('/images/cases/judgments/thumbs/') || /^\/images\/columns\/tools\/[a-z-]+\.png$/.test(rel) ? path.join(ROOT, 'public') : ROOT, '.' + rel);
  const inside = file === ROOT || file.startsWith(ROOT + path.sep);
  const hidden = path.relative(ROOT, file).split(path.sep).some(seg => seg.startsWith('.'));
  if (!inside || hidden) return send(res, 403, 'Forbidden');
  serveFile(req, res, file);
}).listen(PORT, '127.0.0.1', () => console.log(`법률사무소 진원 시안 → http://localhost:${PORT}`));
