// 법률사무소 진원 — 시안 미리보기용 로컬 서버 (의존성 없음)
//   node dev-server.mjs   →  http://localhost:4173
// 정적 파일(영상은 Range 지원) + 상담 신청 접수 API(/api/consult → .data/consult-requests.json)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const DATA_DIR = path.join(ROOT, '.data');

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
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

function handleConsult(req, res) {
  const chunks = [];
  let size = 0;
  req.on('data', c => { size += c.length; if (size > 20_000) req.destroy(); else chunks.push(c); });
  req.on('end', () => {
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, JSON.stringify({ ok: false, error: 'bad_json' }), { 'Content-Type': TYPES['.json'] }); }
    const phone = String(body.phone || '').replace(/[^\d]/g, '');
    if (phone.length < 9 || phone.length > 11 || body.consent !== true) {
      return send(res, 422, JSON.stringify({ ok: false, error: 'invalid' }), { 'Content-Type': TYPES['.json'] });
    }
    const entry = {
      receivedAt: new Date().toISOString(),
      phone,
      area: String(body.area || '').slice(0, 40),
      consent: true,
    };
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const file = path.join(DATA_DIR, 'consult-requests.json');
    let list = [];
    try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first entry */ }
    list.push(entry);
    fs.writeFileSync(file, JSON.stringify(list, null, 2));
    console.log('[consult] saved', entry.receivedAt, entry.area || '(분야 미선택)');
    send(res, 200, JSON.stringify({ ok: true }), { 'Content-Type': TYPES['.json'] });
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/consult') {
    if (req.method !== 'POST') return send(res, 405, 'Method not allowed');
    return handleConsult(req, res);
  }
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad request'); }
  const file = path.resolve(ROOT, '.' + rel);
  const inside = file === ROOT || file.startsWith(ROOT + path.sep);
  const hidden = path.relative(ROOT, file).split(path.sep).some(seg => seg.startsWith('.'));
  if (!inside || hidden) return send(res, 403, 'Forbidden');
  serveFile(req, res, file);
}).listen(PORT, () => console.log(`법률사무소 진원 시안 → http://localhost:${PORT}`));
